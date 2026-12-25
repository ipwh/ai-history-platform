/**
 * 自動搜尋本機歷史科 HIST 資料夾並批次上載 DBQ 圖片、數據表、校本 DOCX 內嵌素材及出版社題庫參考。
 *
 * 雙軌隔離：
 *   1. 校本圖片／地圖／CSV／校本 DOCX 內嵌圖片與統計表 -> 寫入 `dbq_media_library`（預設待核實，可用 --verify 開放）
 *   2. 出版社題庫／模擬卷／歷屆試題 -> 僅寫入伺服器端 `dbq_reference_samples`（學生端永不可見）
 *   3. 自動排除學生名單（.xlsx）、學生佳作、行政文件、0 引言、3.2 東南亞、4.3.2 其他主要衝突及論述題檔
 *
 * 用法：
 *   npm run dbq:scan-hist -- --dry-run
 *   npm run dbq:scan-hist -- --apply-local
 *   npm run dbq:scan-hist -- --remote https://history-self-study-4sija7xvrq-df.a.run.app --admin-token "<ADMIN_TOKEN>"
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import mammoth from "mammoth";

import type { DbqSourceType } from "../src/lib/dbq-types";
import { parseDelimitedTableText, tableToChartData } from "../src/lib/dbq-table-parser";
import {
  classifyHistDbqFile,
  type HistClassifiedFile,
  type HistScanOptions,
} from "../src/lib/hist-dbq-scanner";
import {
  readCliDatabaseFlag,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";
import { closeDefaultDatabase, getDb, newId } from "../src/server/db/connection";
import {
  extractHtmlTablesAsDbqTables,
  parsePipeDbqDocx,
} from "../src/server/materials/dbq-docx-import";
import { listDocxImagesInDocumentOrder } from "../src/server/materials/docx-images";
import {
  createDbqAssetRecord,
  findExistingDbqMediaItem,
  upsertDbqMediaItem,
  upsertDbqReferenceSample,
} from "../src/server/repositories/dbq";
import { extractTextFromReferenceUpload } from "../src/server/services/essay-reference-import";
import { resolveStorageProvider } from "../src/server/storage";

const DEFAULT_HIST_DIR =
  "C:\\Users\\TC-37\\OneDrive - PO CHIU CATHOLIC SECONDARY SCHOOL\\HIST";

interface CliArgs {
  dir: string;
  mode: "dry-run" | "apply-local" | "remote";
  remoteUrl: string;
  cookie: string;
  adminToken: string;
  verify: boolean;
  options: HistScanOptions;
}

function parseCliArgs(argv: string[]): CliArgs {
  let dir = DEFAULT_HIST_DIR;
  let mode: CliArgs["mode"] = "dry-run";
  let remoteUrl = "";
  let cookie = "";
  let adminToken = "";
  let verify = false;
  const options: HistScanOptions = {
    includeSchoolImages: true,
    includeSchoolDocx: true,
    includePublisherRefs: true,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      dir = path.resolve(argv[++i]);
    } else if (arg === "--apply-local") {
      mode = "apply-local";
    } else if (arg === "--remote" && argv[i + 1]) {
      mode = "remote";
      remoteUrl = argv[++i].replace(/\/+$/, "");
    } else if (arg === "--cookie" && argv[i + 1]) {
      cookie = argv[++i];
    } else if (arg === "--admin-token" && argv[i + 1]) {
      adminToken = argv[++i];
    } else if (arg === "--verify") {
      verify = true;
    } else if (arg === "--no-publisher") {
      options.includePublisherRefs = false;
    } else if (arg === "--dry-run") {
      mode = "dry-run";
    }
  }

  return { dir, mode, remoteUrl, cookie, adminToken, verify, options };
}

function walkFiles(rootDir: string, warnings: string[]): { fullPath: string; relativePath: string; size: number }[] {
  if (!fs.existsSync(rootDir)) return [];
  const results: { fullPath: string; relativePath: string; size: number }[] = [];
  const stack = [rootDir];
  const rootBase = path.basename(rootDir);

  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (error) {
      warnings.push(`無法讀取目錄 ${current}：${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".")) continue;
        stack.push(fullPath);
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(fullPath);
          const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, "/");
          results.push({
            fullPath,
            relativePath: `${rootBase}/${relFromRoot}`,
            size: stat.size,
          });
        } catch (error) {
          warnings.push(`無法讀取檔案資訊 ${fullPath}：${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }
  }

  return results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

function detectMimeFromBuffer(buf: Buffer, fileName: string): string | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 6 && buf.subarray(0, 4).toString("ascii") === "GIF8") {
    return "image/gif";
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return null;
}

function extForMime(mime: string): string {
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  return ".png";
}

async function applyLocalItem(
  item: { fullPath: string; meta: HistClassifiedFile },
  verify: boolean,
  stats: { imagesAdded: number; tablesAdded: number; refsAdded: number; duplicatesSkipped: number },
): Promise<void> {
  const { fullPath, meta } = item;
  const storage = resolveStorageProvider();

  if (meta.track === "media-image") {
    const existing = findExistingDbqMediaItem({
      stage: meta.stage,
      topicId: meta.topicId,
      sourceType: meta.sourceType,
      title: meta.title,
    });
    if (existing) {
      stats.duplicatesSkipped += 1;
      return;
    }
    const bytes = fs.readFileSync(fullPath);
    if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) {
      throw new Error(`圖片大小超出 5 MB 限制（${bytes.byteLength} bytes）`);
    }
    const mimeType = detectMimeFromBuffer(bytes, meta.fileName);
    if (!mimeType) throw new Error("不支援的圖片格式");

    const assetId = newId("dbqimg");
    const locator = await storage.save(`dbq-assets/${assetId}${extForMime(mimeType)}`, bytes);
    createDbqAssetRecord({
      id: assetId,
      promptId: null,
      storageLocator: locator,
      mimeType,
      altText: meta.title,
    });
    const res = upsertDbqMediaItem({
      stage: meta.stage,
      topicId: meta.topicId,
      sourceType: meta.sourceType,
      title: meta.title,
      provenance: meta.provenance,
      yearLabel: meta.yearLabel,
      visualSummary: `${meta.provenance}（${meta.relativePath}）`.slice(0, 500),
      assetId,
      originType: "school-upload",
      verifiedForStudents: verify,
      createdBy: "cli:scan-upload-hist-dbq",
    });
    if (res.inserted) stats.imagesAdded += 1;
    else stats.duplicatesSkipped += 1;
    return;
  }

  if (meta.track === "media-table") {
    const text = fs.readFileSync(fullPath, "utf8");
    const parsedTable = parseDelimitedTableText(text);
    if (!parsedTable) throw new Error("CSV/TSV 表格無法解析");
    const looksLikeTimeSeries = parsedTable.rows.some((r) => /\b1[789]\d{2}\b|\b20\d{2}\b/.test(r[0] ?? ""));
    const chartData = tableToChartData(parsedTable, looksLikeTimeSeries ? "line" : "bar", meta.title);
    const res = upsertDbqMediaItem({
      stage: meta.stage,
      topicId: meta.topicId,
      sourceType: chartData ? "chart" : "table",
      title: meta.title,
      provenance: meta.provenance,
      yearLabel: meta.yearLabel,
      visualSummary: `欄位：${parsedTable.headers.join("｜")}`.slice(0, 300),
      tableData: parsedTable,
      chartData,
      originType: "school-upload",
      verifiedForStudents: verify,
      createdBy: "cli:scan-upload-hist-dbq",
    });
    if (res.inserted) stats.tablesAdded += 1;
    else stats.duplicatesSkipped += 1;
    return;
  }

  if (meta.track === "school-docx") {
    const buffer = fs.readFileSync(fullPath);
    const baseName = path.basename(meta.fileName, ".docx").trim() || "校本教材";
    const [textRes, htmlRes, zip] = await Promise.all([
      mammoth.extractRawText({ buffer }),
      mammoth.convertToHtml({ buffer }),
      JSZip.loadAsync(buffer),
    ]);
    const rawText = textRes.value ?? "";
    const ordered = await listDocxImagesInDocumentOrder(buffer);
    const seenPaths = new Set<string>();
    const seenHashes = new Set<string>();
    const imgSourceType: DbqSourceType = /地圖/.test(baseName)
      ? "map"
      : /漫畫/.test(rawText.slice(0, 400))
        ? "cartoon"
        : "photo";

    let idx = 0;
    for (const mp of ordered) {
      if (idx >= 15) break;
      if (seenPaths.has(mp)) continue;
      seenPaths.add(mp);
      const entry = zip.file(mp);
      if (!entry || entry.dir) continue;
      const imgBytes = await entry.async("nodebuffer");
      if (imgBytes.byteLength < 4096 || imgBytes.byteLength > 5 * 1024 * 1024) continue;
      const mimeType = detectMimeFromBuffer(imgBytes, mp);
      if (!mimeType) continue;
      const digest = createHash("sha256").update(imgBytes).digest("hex");
      if (seenHashes.has(digest)) continue;
      seenHashes.add(digest);

      idx += 1;
      const title = `${baseName.slice(0, 130)}（圖像 ${idx}）`;
      const existing = findExistingDbqMediaItem({
        stage: meta.stage,
        topicId: meta.topicId,
        sourceType: imgSourceType,
        title,
      });
      if (existing) {
        stats.duplicatesSkipped += 1;
        continue;
      }
      const assetId = newId("dbqimg");
      const locator = await storage.save(`dbq-assets/${assetId}${extForMime(mimeType)}`, imgBytes);
      createDbqAssetRecord({
        id: assetId,
        promptId: null,
        storageLocator: locator,
        mimeType,
        altText: title,
      });
      const res = upsertDbqMediaItem({
        stage: meta.stage,
        topicId: meta.topicId,
        sourceType: imgSourceType,
        title,
        provenance: `校本教材（${baseName}）`,
        yearLabel: meta.yearLabel,
        visualSummary: `擷取自校本文件《${baseName}》第 ${idx} 張圖像`,
        assetId,
        originType: "docx-import",
        verifiedForStudents: verify,
        createdBy: "cli:scan-upload-hist-dbq",
      });
      if (res.inserted) stats.imagesAdded += 1;
      else stats.duplicatesSkipped += 1;
    }

    const tables = extractHtmlTablesAsDbqTables(htmlRes.value ?? "")
      .filter((t) => t.headers.length >= 2 && t.rows.length >= 2)
      .slice(0, 8);
    let tIdx = 0;
    for (const tbl of tables) {
      tIdx += 1;
      const title = `${baseName.slice(0, 128)}（數據表 ${tIdx}）`;
      const looksLikeTimeSeries = tbl.rows.some((r) => /\b1[789]\d{2}\b|\b20\d{2}\b/.test(r[0] ?? ""));
      const chartData = tableToChartData(tbl, looksLikeTimeSeries ? "line" : "bar", title);
      const res = upsertDbqMediaItem({
        stage: meta.stage,
        topicId: meta.topicId,
        sourceType: chartData ? "chart" : "table",
        title,
        provenance: `校本教材數據（${baseName}）`,
        yearLabel: meta.yearLabel,
        visualSummary: `欄位：${tbl.headers.join("｜")}`.slice(0, 200),
        tableData: tbl,
        chartData,
        originType: "docx-import",
        verifiedForStudents: verify,
        createdBy: "cli:scan-upload-hist-dbq",
      });
      if (res.inserted) stats.tablesAdded += 1;
      else stats.duplicatesSkipped += 1;
    }
    return;
  }

  if (meta.track === "publisher-ref-docx") {
    const buffer = fs.readFileSync(fullPath);
    const extracted = await extractTextFromReferenceUpload(meta.fileName, buffer);
    const parsed = parsePipeDbqDocx(extracted.text, {
      filePath: meta.relativePath,
      originType: meta.originType === "past-paper" ? "past-paper" : "publisher",
    });
    for (const ref of parsed) {
      const res = upsertDbqReferenceSample({
        ...ref,
        createdBy: "cli:scan-upload-hist-dbq",
      });
      if (res.inserted) stats.refsAdded += 1;
      else stats.duplicatesSkipped += 1;
    }
  }
}

async function uploadRemoteItem(
  item: { fullPath: string; meta: HistClassifiedFile },
  args: CliArgs,
  stats: { imagesAdded: number; tablesAdded: number; refsAdded: number; duplicatesSkipped: number },
): Promise<void> {
  const { fullPath, meta } = item;
  const authHeaders: Record<string, string> = {};
  if (args.cookie) authHeaders.cookie = args.cookie;
  if (args.adminToken) authHeaders["x-admin-token"] = args.adminToken;

  if (meta.track === "media-image") {
    const bytes = fs.readFileSync(fullPath);
    if (bytes.byteLength > 5 * 1024 * 1024) {
      throw new Error(`圖片超過 5 MB（${bytes.byteLength} bytes），請用網頁介面自動壓縮或手動縮小`);
    }
    const mimeType = detectMimeFromBuffer(bytes, meta.fileName) ?? "image/png";
    const assetForm = new FormData();
    assetForm.append("file", new Blob([new Uint8Array(bytes)], { type: mimeType }), meta.fileName);
    assetForm.append("altText", meta.title);
    const assetRes = await fetch(`${args.remoteUrl}/api/teacher/dbq/assets`, {
      method: "POST",
      headers: authHeaders,
      body: assetForm,
    });
    const assetJson = (await assetRes.json()) as { asset?: { id: string }; error?: string };
    if (!assetRes.ok || !assetJson.asset) {
      throw new Error(assetJson.error || `HTTP ${assetRes.status}`);
    }

    const mediaRes = await fetch(`${args.remoteUrl}/api/teacher/dbq/media`, {
      method: "POST",
      headers: { ...authHeaders, "content-type": "application/json" },
      body: JSON.stringify({
        stage: meta.stage,
        topicId: meta.topicId,
        sourceType: meta.sourceType,
        title: meta.title,
        provenance: meta.provenance,
        yearLabel: meta.yearLabel,
        visualSummary: `${meta.provenance}（${meta.relativePath}）`.slice(0, 500),
        assetId: assetJson.asset.id,
        originType: "school-upload",
        verifiedForStudents: args.verify,
        deduplicate: true,
      }),
    });
    const mediaJson = (await mediaRes.json()) as { inserted?: boolean; error?: string };
    if (!mediaRes.ok) throw new Error(mediaJson.error || `HTTP ${mediaRes.status}`);
    if (mediaJson.inserted === false) stats.duplicatesSkipped += 1;
    else stats.imagesAdded += 1;
    return;
  }

  if (meta.track === "media-table") {
    const text = fs.readFileSync(fullPath, "utf8");
    const parsedTable = parseDelimitedTableText(text);
    if (!parsedTable) throw new Error("CSV/TSV 表格無法解析");
    const looksLikeTimeSeries = parsedTable.rows.some((r) => /\b1[789]\d{2}\b|\b20\d{2}\b/.test(r[0] ?? ""));
    const chartData = tableToChartData(parsedTable, looksLikeTimeSeries ? "line" : "bar", meta.title);
    const mediaRes = await fetch(`${args.remoteUrl}/api/teacher/dbq/media`, {
      method: "POST",
      headers: { ...authHeaders, "content-type": "application/json" },
      body: JSON.stringify({
        stage: meta.stage,
        topicId: meta.topicId,
        sourceType: chartData ? "chart" : "table",
        title: meta.title,
        provenance: meta.provenance,
        yearLabel: meta.yearLabel,
        visualSummary: `欄位：${parsedTable.headers.join("｜")}`.slice(0, 300),
        tableData: parsedTable,
        chartData,
        originType: "school-upload",
        verifiedForStudents: args.verify,
        deduplicate: true,
      }),
    });
    const mediaJson = (await mediaRes.json()) as { inserted?: boolean; error?: string };
    if (!mediaRes.ok) throw new Error(mediaJson.error || `HTTP ${mediaRes.status}`);
    if (mediaJson.inserted === false) stats.duplicatesSkipped += 1;
    else stats.tablesAdded += 1;
    return;
  }

  if (meta.track === "school-docx") {
    const bytes = fs.readFileSync(fullPath);
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(bytes)], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      meta.fileName,
    );
    form.append("relativePath", meta.relativePath);
    form.append("stage", meta.stage);
    form.append("topicId", meta.topicId);
    if (args.verify) form.append("verifiedForStudents", "true");
    const resp = await fetch(`${args.remoteUrl}/api/teacher/dbq/media/import-docx`, {
      method: "POST",
      headers: authHeaders,
      body: form,
    });
    const json = (await resp.json()) as {
      createdImages?: number;
      createdTables?: number;
      skippedDuplicates?: number;
      error?: string;
    };
    if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
    stats.imagesAdded += json.createdImages ?? 0;
    stats.tablesAdded += json.createdTables ?? 0;
    stats.duplicatesSkipped += json.skippedDuplicates ?? 0;
    return;
  }

  if (meta.track === "publisher-ref-docx") {
    const bytes = fs.readFileSync(fullPath);
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(bytes)], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      meta.fileName,
    );
    form.append("relativePath", meta.relativePath);
    form.append(
      "originType",
      meta.originType === "past-paper" ? "past-paper" : "publisher",
    );
    const resp = await fetch(`${args.remoteUrl}/api/teacher/dbq/references`, {
      method: "POST",
      headers: authHeaders,
      body: form,
    });
    const json = (await resp.json()) as {
      insertedCount?: number;
      skippedDuplicatesCount?: number;
      count?: number;
      error?: string;
    };
    if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
    stats.refsAdded += json.insertedCount ?? json.count ?? 0;
    stats.duplicatesSkipped += json.skippedDuplicatesCount ?? 0;
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const args = parseCliArgs(argv);
  const warnings: string[] = [];

  const cliDbFlag = readCliDatabaseFlag(argv);
  if (args.mode === "remote") {
    if (cliDbFlag !== null) {
      throw new Error("--remote 不可與 --database 同時使用，以免混淆本機與遠端目標。");
    }
  } else {
    const databasePath = resolveExplicitDatabasePath({
      cliArg: cliDbFlag,
      envPath: process.env.APP_DATABASE_PATH,
      purpose: "搜尋及分流本機 HIST DBQ 素材",
    });
    process.env.APP_DATABASE_PATH = databasePath;
  }

  if (!fs.existsSync(args.dir)) {
    console.error(`找不到目標資料夾：${args.dir}`);
    process.exitCode = 1;
    return;
  }

  const rawFiles = walkFiles(args.dir, warnings);
  const classified = rawFiles.map((file) => ({
    ...file,
    meta: classifyHistDbqFile(
      { relativePath: file.relativePath, size: file.size },
      args.options,
    ),
  }));

  const byTrack = {
    "media-image": 0,
    "media-table": 0,
    "school-docx": 0,
    "publisher-ref-docx": 0,
    skip: 0,
  };
  const byTopic: Record<string, number> = {};
  const skipReasons: Record<string, number> = {};

  for (const item of classified) {
    byTrack[item.meta.track] += 1;
    if (item.meta.track === "skip") {
      const reason = item.meta.skipReason ?? "其他";
      skipReasons[reason] = (skipReasons[reason] ?? 0) + 1;
    } else {
      const key = `${item.meta.stage}:${item.meta.topicId}`;
      byTopic[key] = (byTopic[key] ?? 0) + 1;
    }
  }

  const uploadStats = {
    imagesAdded: 0,
    tablesAdded: 0,
    refsAdded: 0,
    duplicatesSkipped: 0,
    errors: [] as string[],
  };

  if (args.mode === "apply-local") {
    getDb();
    for (const item of classified) {
      if (item.meta.track === "skip") continue;
      try {
        await applyLocalItem(item, args.verify, uploadStats);
      } catch (error) {
        uploadStats.errors.push(
          `${item.meta.relativePath}：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  } else if (args.mode === "remote") {
    if (!args.remoteUrl) {
      throw new Error("使用 --remote 時必須指定伺服器網址");
    }
    for (const item of classified) {
      if (item.meta.track === "skip") continue;
      try {
        await uploadRemoteItem(item, args, uploadStats);
      } catch (error) {
        uploadStats.errors.push(
          `${item.meta.relativePath}：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  console.log("=== HIST DBQ 素材自動搜尋及分流報告 ===");
  console.log(
    JSON.stringify(
      {
        mode: args.mode,
        targetDir: args.dir,
        totalFilesScanned: classified.length,
        byTrack,
        byTopic,
        skipReasons,
        uploadStats: args.mode === "dry-run" ? null : uploadStats,
        warningsCount: warnings.length,
        warningsSample: warnings.slice(0, 10),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    closeDefaultDatabase();
  });
