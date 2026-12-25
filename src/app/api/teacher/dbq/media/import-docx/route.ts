import { createHash } from "node:crypto";
import path from "node:path";
import JSZip from "jszip";
import mammoth from "mammoth";

import type { DbqMediaItem, DbqSourceType, DbqStage } from "@/lib/dbq-types";
import { tableToChartData } from "@/lib/dbq-table-parser";
import {
  isPublisherReferenceDocument,
  inferHistJuniorTopicId,
  inferHistSeniorTopicId,
  inferHistStageFromPath,
} from "@/lib/hist-dbq-scanner";
import { requireTeacher } from "@/server/auth/guards";
import { newId } from "@/server/db/connection";
import { ApiRouteError, handleRoute, jsonOk } from "@/server/http";
import {
  extractHtmlTablesAsDbqTables,
  inferJuniorTopicId,
  inferSeniorTopicAndTheme,
  inferStageFromPathOrText,
} from "@/server/materials/dbq-docx-import";
import { listDocxImagesInDocumentOrder } from "@/server/materials/docx-images";
import {
  createDbqAssetRecord,
  findDbqAssetBySha256,
  findExistingDbqMediaItem,
  upsertDbqMediaItem,
} from "@/server/repositories/dbq";
import { resolveStorageProvider } from "@/server/storage";

export const runtime = "nodejs";

const MAX_DOCX_BYTES = 15 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 40 * 1024 * 1024;
const MIN_IMAGE_BYTES = 4096;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES_PER_DOCX = 15;
const MAX_TABLES_PER_DOCX = 8;

function detectImageMime(buffer: Buffer): string | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (buffer.length >= 6 && buffer.subarray(0, 4).toString("ascii") === "GIF8") {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // Fail-closed：不再信任副檔名（P2-4）
  return null;
}

function extForMime(mime: string): string {
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  return ".png";
}

function extractYearLabel(text: string): string {
  const range = /\b(1[789]\d{2}|20[0-2]\d)\s*[-–—~]\s*(1[789]\d{2}|20[0-2]\d)\b/.exec(text);
  if (range) return `${range[1]}-${range[2]}`;
  const single = /\b(1[789]\d{2}|20[0-2]\d)\b/.exec(text);
  return single ? single[1] : "";
}

function inferDocxImageSourceType(fileName: string, bodyText: string): DbqSourceType {
  const probe = `${fileName}\n${bodyText.slice(0, 600)}`;
  if (/地圖|版圖|\bmap\b/i.test(probe)) return "map";
  if (/漫畫|cartoon/i.test(probe)) return "cartoon";
  if (/海報|poster|宣傳畫/i.test(probe)) return "poster";
  return "photo";
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const createdBy = teacher?.email ?? "teacher:demo";
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new ApiRouteError("請使用 multipart/form-data 上載 DOCX 檔案。", 400);
    }

    const form = await request.formData();
    const file = form.get("file");
    const relativePath = String(form.get("relativePath") ?? "").trim();
    const stageParam = String(form.get("stage") ?? "").trim();
    const topicParam = String(form.get("topicId") ?? "").trim();
    const verifiedParam = String(form.get("verifiedForStudents") ?? "").trim() === "true";

    if (!(file instanceof File)) {
      throw new ApiRouteError("請選擇要擷取圖像與表格的 DOCX 檔案。", 400);
    }
    if (!file.name.toLowerCase().endsWith(".docx")) {
      throw new ApiRouteError("僅支援 .docx 格式檔案。", 400);
    }
    if (file.size === 0) {
      throw new ApiRouteError("DOCX 檔案為空。", 400);
    }
    if (file.size > MAX_DOCX_BYTES) {
      throw new ApiRouteError("DOCX 檔案大小不可超過 15 MB。", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const effectivePath = relativePath || file.name;
    const baseName = path.basename(file.name, path.extname(file.name)).trim() || "校本教材";
    const publisherSourcePath = `${effectivePath}\n${file.name}`;

    if (isPublisherReferenceDocument(publisherSourcePath)) {
      throw new ApiRouteError(
        "出版社題庫、模擬卷及歷屆試題不可經一般 DOCX 圖像／表格匯入；請使用參考樣本功能，僅保存題型與結構摘要。",
        400,
      );
    }

    let rawText = "";
    let htmlText = "";
    let zip: JSZip;
    try {
      // 先讀取 ZIP 目錄並檢查解壓總量上限，避免 ZIP 炸彈耗盡容器記憶體（P2-5）。
      zip = await JSZip.loadAsync(buffer);
      let totalUncompressed = 0;
      for (const entry of Object.values(zip.files)) {
        if (entry.dir) continue;
        const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
        if (typeof size === "number" && Number.isFinite(size) && size > 0) {
          totalUncompressed += size;
          if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED_BYTES) {
            throw new ApiRouteError("DOCX 解壓後總容量超出 40 MB 安全上限，已拒絕匯入。", 400);
          }
        }
      }
      const [textRes, htmlRes] = await Promise.all([
        mammoth.extractRawText({ buffer }),
        mammoth.convertToHtml({ buffer }),
      ]);
      rawText = textRes.value ?? "";
      htmlText = htmlRes.value ?? "";
    } catch (error) {
      if (error instanceof ApiRouteError) throw error;
      throw new ApiRouteError(
        `無法解析 DOCX 檔案：${error instanceof Error ? error.message : String(error)}`,
        400,
      );
    }

    if (isPublisherReferenceDocument(publisherSourcePath, rawText)) {
      throw new ApiRouteError(
        "文件內容符合出版社題庫、模擬卷或歷屆試題特徵，不可經一般 DOCX 圖像／表格匯入；請使用參考樣本功能，僅保存題型與結構摘要。",
        400,
      );
    }

    const stage: DbqStage =
      stageParam === "junior" || stageParam === "senior"
        ? stageParam
        : relativePath
          ? inferHistStageFromPath(effectivePath)
          : inferStageFromPathOrText(effectivePath, rawText);

    const topicId =
      topicParam ||
      (stage === "senior"
        ? relativePath
          ? inferHistSeniorTopicId(effectivePath)
          : inferSeniorTopicAndTheme(effectivePath, rawText).topicIds[0]
        : relativePath
          ? inferHistJuniorTopicId(effectivePath)
          : inferJuniorTopicId(effectivePath, rawText));

    const yearLabel = extractYearLabel(`${baseName} ${rawText.slice(0, 300)}`);
    const imageSourceType = inferDocxImageSourceType(baseName, rawText);
    const docContextExcerpt = rawText.replace(/\s+/g, " ").trim().slice(0, 260);

    const items: DbqMediaItem[] = [];
    const createdItemIds: string[] = [];
    let createdImages = 0;
    let createdTables = 0;
    let skippedDuplicates = 0;

    // 1. 擷取內嵌圖像（依文件出現次序，去重且過濾小圖示與非網頁圖檔）
    const orderedMediaPaths = await listDocxImagesInDocumentOrder(buffer);
    const seenPaths = new Set<string>();
    const seenHashes = new Set<string>();
    const storage = resolveStorageProvider();

    let imageIndex = 0;
    for (const mediaPath of orderedMediaPaths) {
      if (imageIndex >= MAX_IMAGES_PER_DOCX) break;
      if (seenPaths.has(mediaPath)) continue;
      seenPaths.add(mediaPath);

      const entry = zip.file(mediaPath);
      if (!entry || entry.dir) continue;
      const imgBytes = await entry.async("nodebuffer");
      if (imgBytes.byteLength < MIN_IMAGE_BYTES || imgBytes.byteLength > MAX_IMAGE_BYTES) {
        continue;
      }

      const mimeType = detectImageMime(imgBytes);
      if (!mimeType) continue;

      const digest = createHash("sha256").update(imgBytes).digest("hex");
      if (seenHashes.has(digest)) continue;
      seenHashes.add(digest);

      imageIndex += 1;
      const title = `${baseName.slice(0, 130)}（圖像 ${imageIndex}）`;
      const existing = findExistingDbqMediaItem({
        stage,
        topicId,
        sourceType: imageSourceType,
        title,
      });
      if (existing) {
        skippedDuplicates += 1;
        items.push(existing);
        continue;
      }

      const existingAsset = findDbqAssetBySha256(digest);
      let assetId: string;
      if (existingAsset && (await storage.exists(existingAsset.storageLocator))) {
        assetId = existingAsset.id;
      } else {
        assetId = newId("dbqimg");
        const key = `dbq-assets/${assetId}${extForMime(mimeType)}`;
        const locator = await storage.save(key, imgBytes);
        createDbqAssetRecord({
          id: assetId,
          promptId: null,
          storageLocator: locator,
          mimeType,
          altText: title,
          contentSha256: digest,
        });
      }

      const res = upsertDbqMediaItem({
        stage,
        topicId,
        sourceType: imageSourceType,
        title,
        provenance: `校本教材（${baseName}）`,
        yearLabel,
        visualSummary: docContextExcerpt
          ? `擷取自校本文件《${baseName}》第 ${imageIndex} 張圖像｜文件脈絡：${docContextExcerpt}`.slice(0, 500)
          : `擷取自校本文件《${baseName}》第 ${imageIndex} 張圖像`,
        assetId,
        originType: "docx-import",
        verifiedForStudents: verifiedParam,
        createdBy,
      });
      if (res.inserted) {
        createdImages += 1;
        createdItemIds.push(res.item.id);
      }
      else skippedDuplicates += 1;
      items.push(res.item);
    }

    // 2. 擷取結構化數據表並自動嘗試產生 SVG 圖表
    const extractedTables = extractHtmlTablesAsDbqTables(htmlText)
      .filter((t) => t.headers.length >= 2 && t.rows.length >= 2)
      .slice(0, MAX_TABLES_PER_DOCX);

    let tableIndex = 0;
    for (const table of extractedTables) {
      tableIndex += 1;
      const title = `${baseName.slice(0, 128)}（數據表 ${tableIndex}）`;
      const looksLikeTimeSeries = table.rows.some((r) => /\b1[789]\d{2}\b|\b20\d{2}\b/.test(r[0] ?? ""));
      const chartData = tableToChartData(
        table,
        looksLikeTimeSeries ? "line" : "bar",
        title,
      );
      const sourceType: DbqSourceType = chartData ? "chart" : "table";

      const res = upsertDbqMediaItem({
        stage,
        topicId,
        sourceType,
        title,
        provenance: `校本教材數據（${baseName}）`,
        yearLabel,
        visualSummary: `欄位：${table.headers.join("｜")}`.slice(0, 200),
        tableData: table,
        chartData,
        originType: "docx-import",
        verifiedForStudents: verifiedParam,
        createdBy,
      });
      if (res.inserted) {
        createdTables += 1;
        createdItemIds.push(res.item.id);
      }
      else skippedDuplicates += 1;
      items.push(res.item);
    }

    return jsonOk(
      {
        items,
        createdItemIds,
        createdImages,
        createdTables,
        skippedDuplicates,
        sourceFile: file.name,
      },
      201,
    );
  });
}
