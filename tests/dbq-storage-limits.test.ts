import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getTeacherMedia, POST as postTeacherMedia } from "@/app/api/teacher/dbq/media/route";
import { DELETE as deleteTeacherMedia } from "@/app/api/teacher/dbq/media/[mediaId]/route";
import { POST as postTeacherAsset } from "@/app/api/teacher/dbq/assets/route";
import { GET as getTeacherRefs } from "@/app/api/teacher/dbq/references/route";
import { closeDefaultDatabase, getDb, newId } from "@/server/db/connection";
import {
  countDbqMediaItems,
  countVerifiedDbqMediaByTopic,
  createDbqAssetRecord,
  createDbqMediaItem,
  createDbqPrompt,
  getDbqAssetById,
  getDbqMediaItemById,
  isDbqAssetReferenced,
  upsertDbqReferenceSample,
} from "@/server/repositories/dbq";
import { reviewAndApplyDbqMediaItem } from "@/server/services/dbq-media-ai-review";
import {
  resetMaintenanceScheduleForTests,
  runOrphanAssetMaintenance,
} from "@/server/services/maintenance";
import { pruneLocalDbqAssetCache, resolveStorageProvider } from "@/server/storage";
import { mirrorDbqAssetToGcs } from "@/server/storage/dbq-asset-gcs-mirror";
import { StorageError } from "@/server/storage/provider";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

const ENV_KEYS = [
  "APP_DATABASE_PATH",
  "APP_UPLOADS_DIR",
  "HISTORY_ALLOW_UNSAFE_DEMO_MODE",
  "LLM_PROVIDER",
  "GEMINI_API_KEY",
  "VISION_LLM_PROVIDER",
  "VISION_LLM_MODEL",
  "VERTEX_PROJECT_ID",
  "VERTEX_ACCESS_TOKEN",
  "AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "BACKUP_BUCKET",
  "BACKUP_ENABLED",
  "BACKUP_PREFIX",
  "DBQ_ASSET_CACHE_MAX_BYTES",
] as const;

describe("DBQ 上載及儲存限制改善", () => {
  let tempDir: string;
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    closeDefaultDatabase();
    resetMaintenanceScheduleForTests();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hk-history-dbq-limits-"));
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
    }
    process.env.APP_DATABASE_PATH = path.join(tempDir, "test.db");
    process.env.APP_UPLOADS_DIR = path.join(tempDir, "uploads");
    process.env.HISTORY_ALLOW_UNSAFE_DEMO_MODE = "true";
    process.env.LLM_PROVIDER = "mock";
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.BACKUP_BUCKET;
    delete process.env.BACKUP_ENABLED;
    delete process.env.BACKUP_PREFIX;
    delete process.env.DBQ_ASSET_CACHE_MAX_BYTES;
    getDb();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    closeDefaultDatabase();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Windows 暫存檔清理容錯
    }
  });

  it("AI 讀圖審閱接受 4.5 MB 圖片並拒絕超過 5 MB 圖片", async () => {
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "test-project";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "fake-token";

    const storage = resolveStorageProvider();

    const okBytes = Buffer.alloc(Math.floor(4.5 * 1024 * 1024), 0xaa);
    const okAssetId = newId("dbqimg");
    const okLocator = await storage.save(`dbq-assets/${okAssetId}.png`, okBytes);
    createDbqAssetRecord({ id: okAssetId, storageLocator: okLocator, mimeType: "image/png" });
    const okItem = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "map",
      title: "4.5MB 地圖",
      provenance: "校本教材",
      assetId: okAssetId,
    });

    const overBytes = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xbb);
    const overAssetId = newId("dbqimg");
    const overLocator = await storage.save(`dbq-assets/${overAssetId}.png`, overBytes);
    createDbqAssetRecord({ id: overAssetId, storageLocator: overLocator, mimeType: "image/png" });
    const overItem = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "map",
      title: "超額地圖",
      provenance: "校本教材",
      assetId: overAssetId,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decision: "approve",
                      confidence: "high",
                      reason: "清晰歷史地圖",
                      stage: "senior",
                      topicId: "hs-topic-4",
                      sourceType: "map",
                      suggestedTitle: "4.5MB 歷史地圖",
                      suggestedProvenance: "校本教材",
                      suggestedYearLabel: "1914",
                      visualSummary: "一戰前歐洲局勢",
                      flags: {
                        isExcludedScope: false,
                        isAnswerKeyOrTeacherOnly: false,
                        isDecorativeOrIrrelevant: false,
                        hasStudentPii: false,
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const okOutcome = await reviewAndApplyDbqMediaItem(okItem, { autoApprove: false });
    expect(okOutcome.decision).toBe("approve");

    const overOutcome = await reviewAndApplyDbqMediaItem(overItem, { autoApprove: false });
    expect(overOutcome.decision).toBe("needs-review");
    expect(overOutcome.reason).toContain("5 MB");
  });

  it("圖片資產上載以 SHA-256 跨檔去重並重用既有 dbq_assets", async () => {
    const buildReq = (name: string) => {
      const form = new FormData();
      form.append("file", new File([TINY_PNG], name, { type: "image/png" }));
      form.append("altText", name);
      return new Request("http://localhost/api/teacher/dbq/assets", {
        method: "POST",
        body: form,
      });
    };

    const res1 = await postTeacherAsset(buildReq("first.png"));
    expect(res1.status).toBe(201);
    const json1 = (await res1.json()) as { asset: { id: string }; deduplicated: boolean };
    expect(json1.deduplicated).toBe(false);

    const res2 = await postTeacherAsset(buildReq("second-copy.png"));
    expect(res2.status).toBe(201);
    const json2 = (await res2.json()) as { asset: { id: string }; deduplicated: boolean };
    expect(json2.deduplicated).toBe(true);
    expect(json2.asset.id).toBe(json1.asset.id);
    expect(getDbqAssetById(json1.asset.id)?.contentSha256).toBe(
      createHash("sha256").update(TINY_PNG).digest("hex"),
    );
  });

  it("刪除史料時清除未引用資產與檔案，保留仍被題組引用的資產", async () => {
    const storage = resolveStorageProvider();

    // Case 1: unreferenced after delete -> should remove dbq_assets and file
    const orphanId = newId("dbqimg");
    const orphanLocator = await storage.save(`dbq-assets/${orphanId}.png`, TINY_PNG);
    createDbqAssetRecord({ id: orphanId, storageLocator: orphanLocator, mimeType: "image/png" });
    const orphanMedia = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "孤兒測試漫畫",
      provenance: "校本",
      assetId: orphanId,
    });

    const delRes = await deleteTeacherMedia(
      new Request(`http://localhost/api/teacher/dbq/media/${orphanMedia.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ mediaId: orphanMedia.id }) },
    );
    expect(delRes.status).toBe(200);
    expect(getDbqMediaItemById(orphanMedia.id)).toBeNull();
    expect(getDbqAssetById(orphanId)).toBeNull();
    expect(await storage.exists(orphanLocator)).toBe(false);

    // Case 2: referenced by a prompt -> keep dbq_assets and file
    const sharedId = newId("dbqimg");
    const sharedLocator = await storage.save(`dbq-assets/${sharedId}.png`, TINY_PNG);
    createDbqAssetRecord({ id: sharedId, storageLocator: sharedLocator, mimeType: "image/png" });
    const sharedMedia = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "共用測試漫畫",
      provenance: "校本",
      assetId: sharedId,
    });
    createDbqPrompt({
      title: "引用漫畫題組",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "漫畫",
          provenance: "校本",
          content: "漫畫",
          sourceType: "cartoon",
          assetId: sharedId,
          imageUrl: `/api/dbq/assets/${sharedId}`,
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "作者立場為何？",
          marks: 4,
          skillHint: "",
          markingPoints: ["指出線索"],
        },
      ],
      createdBy: "teacher",
    });
    expect(isDbqAssetReferenced(sharedId)).toBe(true);

    const delRes2 = await deleteTeacherMedia(
      new Request(`http://localhost/api/teacher/dbq/media/${sharedMedia.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ mediaId: sharedMedia.id }) },
    );
    expect(delRes2.status).toBe(200);
    expect(getDbqAssetById(sharedId)).not.toBeNull();
    expect(await storage.exists(sharedLocator)).toBe(true);
  });

  it("重複批次 POST media（deduplicate: true）會回收新上載的孤兒資產", async () => {
    const storage = resolveStorageProvider();
    const asset1 = newId("dbqimg");
    const loc1 = await storage.save(`dbq-assets/${asset1}.png`, Buffer.from("img-1"));
    createDbqAssetRecord({ id: asset1, storageLocator: loc1, mimeType: "image/png" });

    const asset2 = newId("dbqimg");
    const loc2 = await storage.save(`dbq-assets/${asset2}.png`, Buffer.from("img-2"));
    createDbqAssetRecord({ id: asset2, storageLocator: loc2, mimeType: "image/png" });

    const makeBody = (assetId: string) =>
      JSON.stringify({
        stage: "senior",
        topicId: "hs-topic-4",
        sourceType: "photo",
        title: "重複標題照片",
        provenance: "校本",
        assetId,
        deduplicate: true,
      });

    const first = await postTeacherMedia(
      new Request("http://localhost/api/teacher/dbq/media", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: makeBody(asset1),
      }),
    );
    expect(first.status).toBe(201);

    const dup = await postTeacherMedia(
      new Request("http://localhost/api/teacher/dbq/media", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: makeBody(asset2),
      }),
    );
    expect(dup.status).toBe(200);
    expect(getDbqAssetById(asset1)).not.toBeNull();
    expect(getDbqAssetById(asset2)).toBeNull();
    expect(await storage.exists(loc2)).toBe(false);
  });

  it("GCS 鏡像遇暫時 503 重試 2 次；全部失敗時 fail-closed 清除本機檔並拋出 StorageError(502)", async () => {
    const backupConfig = {
      enabled: true,
      bucket: "test-bucket",
      prefix: "history",
      intervalSeconds: 300,
      minSpacingSeconds: 60,
      restoreOnStart: true,
      preferCloud: true,
    };

    let calls = 0;
    const retryOk = await mirrorDbqAssetToGcs("dbq-assets/dbqimg_retry.png", TINY_PNG, {
      backupConfig,
      tokenProvider: async () => "fake-token",
      retryAttempts: 2,
      retryBaseDelayMs: 0,
      fetchImpl: async () => {
        calls += 1;
        return new Response(calls < 3 ? "busy" : "ok", { status: calls < 3 ? 503 : 200 });
      },
    });
    expect(retryOk).toBe(true);
    expect(calls).toBe(3);

    // Fail-closed through MirroredLocalStorageProvider.save
    process.env.BACKUP_BUCKET = "test-bucket";
    process.env.BACKUP_ENABLED = "true";
    process.env.BACKUP_PREFIX = "history";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("metadata.google.internal")) {
        return new Response(JSON.stringify({ access_token: "fake-token" }), { status: 200 });
      }
      return new Response("error", { status: 503 });
    });

    const storage = resolveStorageProvider();
    let caught: unknown = null;
    try {
      await storage.save("dbq-assets/dbqimg_fail.png", TINY_PNG);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(StorageError);
    expect((caught as StorageError).status).toBe(502);
    expect(fs.existsSync(path.join(tempDir, "uploads", "dbq-assets", "dbqimg_fail.png"))).toBe(
      false,
    );
  });

  it("SQL GROUP BY 準確統計超過 200 筆已核實史料，且媒體與參考 API 正確分頁", async () => {
    for (let i = 0; i < 210; i += 1) {
      createDbqMediaItem({
        stage: "senior",
        topicId: i < 150 ? "hs-topic-4" : "hs-topic-5",
        sourceType: "table",
        title: `史料統計項 ${i}`,
        provenance: "校本",
        tableData: { headers: ["年份", "值"], rows: [["1950", String(i)]] },
        verifiedForStudents: true,
      });
    }
    const counts = countVerifiedDbqMediaByTopic();
    expect(counts["hs-topic-4"]).toBe(150);
    expect(counts["hs-topic-5"]).toBe(60);
    expect(countDbqMediaItems({ verifiedOnly: true })).toBe(210);

    const page1 = await getTeacherMedia(
      new Request("http://localhost/api/teacher/dbq/media?limit=100&offset=0"),
    );
    const j1 = (await page1.json()) as { items: unknown[]; total: number; hasMore: boolean };
    expect(j1.items.length).toBe(100);
    expect(j1.total).toBe(210);
    expect(j1.hasMore).toBe(true);

    const page3 = await getTeacherMedia(
      new Request("http://localhost/api/teacher/dbq/media?limit=100&offset=200"),
    );
    const j3 = (await page3.json()) as { items: unknown[]; total: number; hasMore: boolean };
    expect(j3.items.length).toBe(10);
    expect(j3.total).toBe(210);
    expect(j3.hasMore).toBe(false);

    for (let i = 0; i < 55; i += 1) {
      upsertDbqReferenceSample({
        stage: "senior",
        topicId: "hs-topic-4",
        skillType: "clue-inference",
        title: `參考 ${i}`,
        promptFingerprint: `fp-${i}`,
      });
    }
    const refPage = await getTeacherRefs(
      new Request("http://localhost/api/teacher/dbq/references?limit=50&offset=0"),
    );
    const refJson = (await refPage.json()) as {
      references: unknown[];
      total: number;
      hasMore: boolean;
    };
    expect(refJson.references.length).toBe(50);
    expect(refJson.total).toBe(55);
    expect(refJson.hasMore).toBe(true);
  });

  it("LRU 本機快取清理會移除最舊檔案並保留 keepFileName，孤兒維護只清除逾越寬限期資產", async () => {
    const cacheDir = path.join(tempDir, "uploads", "dbq-assets");
    fs.mkdirSync(cacheDir, { recursive: true });
    const oldFile = path.join(cacheDir, "dbqimg_old.png");
    const midFile = path.join(cacheDir, "dbqimg_mid.png");
    const newFile = path.join(cacheDir, "dbqimg_new.png");
    fs.writeFileSync(oldFile, Buffer.alloc(600, 1));
    fs.writeFileSync(midFile, Buffer.alloc(600, 2));
    fs.writeFileSync(newFile, Buffer.alloc(600, 3));
    fs.utimesSync(oldFile, new Date(1000), new Date(1000));
    fs.utimesSync(midFile, new Date(2000), new Date(2000));
    fs.utimesSync(newFile, new Date(3000), new Date(3000));

    const pruned = pruneLocalDbqAssetCache(path.join(tempDir, "uploads"), 1000, "dbqimg_old.png");
    expect(pruned.removed).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(oldFile)).toBe(true);
    expect(fs.existsSync(midFile)).toBe(false);

    // Orphan maintenance: one old orphan (>60m), one fresh orphan (<60m)
    const storage = resolveStorageProvider();
    const oldOrphanId = newId("dbqimg");
    const oldOrphanLoc = await storage.save(`dbq-assets/${oldOrphanId}.png`, TINY_PNG);
    createDbqAssetRecord({ id: oldOrphanId, storageLocator: oldOrphanLoc, mimeType: "image/png" });
    getDb()
      .prepare("UPDATE dbq_assets SET created_at = ? WHERE id = ?")
      .run(new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), oldOrphanId);

    const freshOrphanId = newId("dbqimg");
    const freshOrphanLoc = await storage.save(`dbq-assets/${freshOrphanId}.png`, TINY_PNG);
    createDbqAssetRecord({
      id: freshOrphanId,
      storageLocator: freshOrphanLoc,
      mimeType: "image/png",
    });

    const maintRes = await runOrphanAssetMaintenance({ force: true, gracePeriodMinutes: 60 });
    expect(maintRes.error).toBeNull();
    expect(maintRes.deleted).toBe(1);
    expect(getDbqAssetById(oldOrphanId)).toBeNull();
    expect(getDbqAssetById(freshOrphanId)).not.toBeNull();
  });
});
