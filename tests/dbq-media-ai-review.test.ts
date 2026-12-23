import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDefaultDatabase, getDb, newId } from "@/server/db/connection";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  getDbqMediaItemById,
} from "@/server/repositories/dbq";
import {
  buildMediaSourceProvenance,
  hasTitleYearConflict,
  isGenericMediaProvenance,
  isGenericOrMalformedYearLabel,
  isSuspiciousModernUploadYearLabel,
  isUntranslatedEnglishTitle,
  needsMediaMetadataRepair,
} from "@/lib/dbq-types";
import { reviewAndApplyDbqMediaItem } from "@/server/services/dbq-media-ai-review";
import { resolveStorageProvider } from "@/server/storage";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

describe("DBQ 校本史料 AI 讀圖與文件脈絡自動核實", () => {
  let tempDir: string;
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    closeDefaultDatabase();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hk-history-dbq-aireview-"));
    for (const key of [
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
    ]) {
      savedEnv[key] = process.env[key];
    }
    process.env.APP_DATABASE_PATH = path.join(tempDir, "test.db");
    process.env.APP_UPLOADS_DIR = path.join(tempDir, "uploads");
    process.env.HISTORY_ALLOW_UNSAFE_DEMO_MODE = "true";
    process.env.LLM_PROVIDER = "mock";
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    getDb();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    closeDefaultDatabase();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function seedImageMediaItem(overrides: Partial<{ title: string; provenance: string; visualSummary: string; topicId: string }> = {}) {
    const assetId = newId("dbqimg");
    const locator = await resolveStorageProvider().save(`dbq-assets/${assetId}.png`, TINY_PNG);
    createDbqAssetRecord({
      id: assetId,
      promptId: null,
      storageLocator: locator,
      mimeType: "image/png",
      altText: overrides.title ?? "Theme A-p120-map-C",
    });
    return createDbqMediaItem({
      stage: "senior",
      topicId: overrides.topicId ?? "hs-topic-4",
      sourceType: "map",
      title: overrides.title ?? "Theme A-p120-map-C",
      provenance: overrides.provenance ?? "高中教學地圖（1 香港的現代化與蛻變）",
      visualSummary: overrides.visualSummary ?? "文件脈絡：1970年代香港工業邨與新市鎮發展地圖",
      assetId,
      originType: "school-upload",
      verifiedForStudents: false,
    });
  }

  it("未設定視覺模型時保守回傳 needs-review，絕不自動開放給學生", async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.VISION_LLM_PROVIDER;
    delete process.env.VERTEX_PROJECT_ID;

    const item = await seedImageMediaItem();
    const outcome = await reviewAndApplyDbqMediaItem(item, { autoApprove: true });

    expect(outcome.decision).toBe("needs-review");
    expect(outcome.item?.verifiedForStudents).toBe(false);
    expect(getDbqMediaItemById(item.id)?.verifiedForStudents).toBe(false);
  });

  it("Vertex Vision AI 讀圖與文件脈絡判定通過時，自動精準命名、修正課題並核實開放", async () => {
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "test-project";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "fake-vertex-token";

    const item = await seedImageMediaItem();

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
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
                      reason: "地圖清晰顯示 1970 年代香港新市鎮與工業分佈，屬高中課題一教學內容。",
                      stage: "senior",
                      topicId: "hs-topic-1",
                      sourceType: "map",
                      suggestedTitle: "1970年代香港新市鎮與工業邨分佈圖",
                      suggestedProvenance: "高中香港史地圖（Theme A p120）",
                      suggestedYearLabel: "1970年代",
                      visualSummary: "圖示標示沙田、屯門及荃灣新市鎮與工業區擴展情況。",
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
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const outcome = await reviewAndApplyDbqMediaItem(item, { autoApprove: true });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const reqInit = fetchSpy.mock.calls[0]?.[1];
    const reqBody = JSON.parse(String(reqInit?.body)) as {
      contents: { parts: { inlineData?: { mimeType: string; data: string }; text?: string }[] }[];
    };
    expect(
      reqBody.contents[0]?.parts.some((p) => p.inlineData?.mimeType === "image/png"),
    ).toBe(true);

    expect(outcome.decision).toBe("approve");
    expect(outcome.updated).toBe(true);
    expect(outcome.item?.verifiedForStudents).toBe(true);
    expect(outcome.item?.topicId).toBe("hs-topic-1");
    expect(outcome.item?.title).toBe("1970年代香港新市鎮與工業邨分佈圖");
    expect(getDbqMediaItemById(item.id)?.verifiedForStudents).toBe(true);
  });

  it("教師審閱模式不會自動開放，也不以 AI 猜測覆蓋原始出處及年份", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";
    const item = await seedImageMediaItem({ provenance: "教師提供的原始出處" });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({
          decision: "approve",
          confidence: "high",
          reason: "圖像符合課題，出處及授權仍須查證。",
          stage: "senior",
          topicId: "hs-topic-1",
          sourceType: "map",
          suggestedTitle: "香港地圖",
          suggestedProvenance: "AI 猜測的出處",
          suggestedYearLabel: "1970",
          visualSummary: "香港地圖",
          flags: {
            isExcludedScope: false,
            isAnswerKeyOrTeacherOnly: false,
            isDecorativeOrIrrelevant: false,
            hasStudentPii: false,
          },
        }) }] } }],
      }), { status: 200, headers: { "content-type": "application/json" } }),
    );

    const outcome = await reviewAndApplyDbqMediaItem(item, { autoApprove: false });
    const saved = getDbqMediaItemById(item.id);
    expect(outcome.decision).toBe("approve");
    expect(saved?.verifiedForStudents).toBe(false);
    expect(saved?.provenance).toBe(item.provenance);
    expect(saved?.yearLabel).toBe(item.yearLabel);
  });

  it("確定性安全護欄：即使模型誤判 approve，只要觸發不教範圍／答案頁旗標即強制 reject 並可自動刪除", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const excludedItem = await seedImageMediaItem({
      title: "東南亞殖民獨立地圖",
      visualSummary: "1954年越南與印尼獨立運動範圍",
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
                      reason: "此圖涉及 3.2 東南亞獨立進程，屬不教單元。",
                      stage: "senior",
                      topicId: "hs-topic-3",
                      sourceType: "map",
                      suggestedTitle: "東南亞殖民獨立地圖",
                      suggestedProvenance: "教學地圖",
                      suggestedYearLabel: "1954",
                      visualSummary: "越南與印尼地圖",
                      flags: {
                        isExcludedScope: true,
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
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const outcome = await reviewAndApplyDbqMediaItem(excludedItem, {
      autoApprove: true,
      autoDeleteRejected: true,
    });

    expect(outcome.decision).toBe("reject");
    expect(outcome.deleted).toBe(true);
    expect(getDbqMediaItemById(excludedItem.id)).toBeNull();
  });

  it("POST /api/teacher/dbq/media/ai-review 端點支援批次審核數據表史料", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const tableItem = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-2",
      sourceType: "table",
      title: "1978-1990 深圳工業產值",
      provenance: "校本工作紙數據",
      tableData: {
        headers: ["年份", "工業總產值（億元）"],
        rows: [
          ["1978", "0.6"],
          ["1990", "161.3"],
        ],
      },
      verifiedForStudents: false,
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
                      reason: "清晰顯示改革開放後深圳經濟特區工業產值增長，切合課題二。",
                      stage: "senior",
                      topicId: "hs-topic-2",
                      sourceType: "table",
                      suggestedTitle: "1978–1990年深圳工業總產值統計表",
                      suggestedProvenance: "校本中國改革開放教材",
                      suggestedYearLabel: "1978–1990",
                      visualSummary: "數據顯示 1978 至 1990 年深圳工業總產值大幅增長。",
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
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const route = await import("@/app/api/teacher/dbq/media/ai-review/route");
    const res = await route.POST(
      new Request("http://localhost/api/teacher/dbq/media/ai-review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: [tableItem.id],
          autoApprove: true,
          autoDeleteRejected: false,
        }),
      }),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      summary: { approved: number; needsReview: number; rejected: number };
      results: { decision: string; item: { verifiedForStudents: boolean; title: string } }[];
    };
    expect(body.summary.approved).toBe(1);
    expect(body.results[0]?.item.verifiedForStudents).toBe(true);
    expect(body.results[0]?.item.title).toBe("1978–1990年深圳工業總產值統計表");
  });

  it("isGenericMediaProvenance／isGenericOrMalformedYearLabel／buildMediaSourceProvenance 精準辨識無意義標籤且不重複年份", () => {
    expect(isGenericMediaProvenance("校本教材（1935年漫畫）")).toBe(true);
    expect(isGenericMediaProvenance("校本考試卷")).toBe(true);
    expect(isGenericMediaProvenance("校本教學圖像（Screenshots）")).toBe(true);
    expect(isGenericMediaProvenance("中三歷史科上學期考試卷.docx")).toBe(true);
    expect(isGenericMediaProvenance("")).toBe(true);

    expect(isGenericMediaProvenance("教師提供的原始出處")).toBe(false);
    expect(isGenericMediaProvenance("1935年英國雜誌政治漫畫")).toBe(false);
    expect(isGenericMediaProvenance("美國國會圖書館")).toBe(false);
    expect(isGenericMediaProvenance("Wikimedia Commons")).toBe(false);

    expect(isGenericOrMalformedYearLabel("")).toBe(true);
    expect(isGenericOrMalformedYearLabel("date QS:+1938-00-00T00:00:00Z/9")).toBe(true);
    expect(isGenericOrMalformedYearLabel("24 February 2007 (original upload date)")).toBe(true);
    expect(isGenericOrMalformedYearLabel("年份不詳")).toBe(true);
    expect(isGenericOrMalformedYearLabel("2026-12-21")).toBe(true);
    expect(isGenericOrMalformedYearLabel("1936")).toBe(false);
    expect(isGenericOrMalformedYearLabel("1939年4月")).toBe(false);

    expect(
      buildMediaSourceProvenance({
        provenance: "校本考試卷",
        yearLabel: "1936",
        sourceType: "cartoon",
      }),
    ).toBe("1936 政治漫畫");
    expect(
      buildMediaSourceProvenance({
        provenance: "1936年英國雜誌漫畫",
        yearLabel: "1936",
        sourceType: "cartoon",
      }),
    ).toBe("1936年英國雜誌漫畫");
    expect(
      buildMediaSourceProvenance({
        provenance: "美國國會圖書館",
        yearLabel: "date QS:+1919-00-00T00:00:00Z/9",
        sourceType: "poster",
      }),
    ).toBe("美國國會圖書館");
  });

  it("fixGenericMetadata: true 時自動修正無意義出處與異常年份，並保留已核實開放狀態", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const genericVerified = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "1935漫畫",
      provenance: "校本考試卷",
      yearLabel: "date QS:+1935-00-00T00:00:00Z/9",
      visualSummary: "舊摘要",
      assetId: (await seedImageMediaItem()).assetId,
      originType: "school-upload",
      verifiedForStudents: true,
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
                      reason: "圖旁清楚標示取材自 1935 年英國雜誌漫畫。",
                      stage: "senior",
                      topicId: "hs-topic-4",
                      sourceType: "cartoon",
                      suggestedTitle: "1935年墨索里尼拒絕安神藥漫畫",
                      suggestedProvenance: "1935年英國雜誌政治漫畫",
                      suggestedYearLabel: "1935",
                      visualSummary: "護士代表國際聯盟嘗試餵墨索里尼服安神藥，遭對方推開。",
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
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const outcome = await reviewAndApplyDbqMediaItem(genericVerified, {
      autoApprove: false,
      fixGenericMetadata: true,
    });

    expect(outcome.decision).toBe("approve");
    expect(outcome.item?.provenance).toBe("1935年英國雜誌政治漫畫");
    expect(outcome.item?.yearLabel).toBe("1935");
    expect(outcome.item?.verifiedForStudents).toBe(true);
    expect(getDbqMediaItemById(genericVerified.id)?.verifiedForStudents).toBe(true);
  });

  it("fixGenericMetadata: true 時不覆蓋原本已具具體歷史出處，且拒絕寫入 AI 回傳的無意義標籤", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const specificItem = await seedImageMediaItem({
      provenance: "1939年4月英國報章政治漫畫",
    });
    const badAiItem = await seedImageMediaItem({
      provenance: "校本教材（Screenshots）",
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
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
                        reason: "有效漫畫。",
                        stage: "senior",
                        topicId: "hs-topic-4",
                        sourceType: "cartoon",
                        suggestedTitle: "希特拉擁抱地球",
                        suggestedProvenance: "AI 改寫出處",
                        suggestedYearLabel: "1939",
                        visualSummary: "希特拉雙臂環抱地球儀。",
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
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        decision: "approve",
                        confidence: "medium",
                        reason: "可見歷史元素。",
                        stage: "senior",
                        topicId: "hs-topic-4",
                        sourceType: "cartoon",
                        suggestedTitle: "歐洲政治漫畫",
                        suggestedProvenance: "校本教材",
                        suggestedYearLabel: "年份不詳",
                        visualSummary: "歐洲政治人物漫畫。",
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
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    await reviewAndApplyDbqMediaItem(specificItem, {
      autoApprove: false,
      fixGenericMetadata: true,
    });
    expect(getDbqMediaItemById(specificItem.id)?.provenance).toBe("1939年4月英國報章政治漫畫");

    await reviewAndApplyDbqMediaItem(badAiItem, {
      autoApprove: false,
      fixGenericMetadata: true,
    });
    expect(getDbqMediaItemById(badAiItem.id)?.provenance).toBe("校本教材（Screenshots）");
    expect(getDbqMediaItemById(badAiItem.id)?.yearLabel).toBe("");
  });

  it("清除試卷學年與截圖年份污染（2026 → 1939年4月、2022-2023 → 空字串），且 buildMediaSourceProvenance 略過上載年", async () => {
    expect(isSuspiciousModernUploadYearLabel("2026")).toBe(true);
    expect(isSuspiciousModernUploadYearLabel("2022-2023")).toBe(true);
    expect(isSuspiciousModernUploadYearLabel("2022/23")).toBe(true);
    expect(isSuspiciousModernUploadYearLabel("1939")).toBe(false);
    expect(isSuspiciousModernUploadYearLabel("1939年4月")).toBe(false);
    expect(isSuspiciousModernUploadYearLabel("1945–1991")).toBe(false);
    expect(needsMediaMetadataRepair({ provenance: "1939年4月英國出版政治漫畫", yearLabel: "2026" })).toBe(true);
    expect(needsMediaMetadataRepair({ provenance: "1939年4月英國出版政治漫畫", yearLabel: "1939年4月" })).toBe(false);
    expect(
      buildMediaSourceProvenance({
        provenance: "1939年4月英國出版政治漫畫",
        yearLabel: "2026",
        sourceType: "cartoon",
      }),
    ).toBe("1939年4月英國出版政治漫畫");

    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const screenshotItem = createDbqMediaItem({
      stage: "junior",
      topicId: "topic-9",
      sourceType: "cartoon",
      title: "1939年英國漫畫",
      provenance: "1939年4月英國出版政治漫畫",
      yearLabel: "2026",
      visualSummary: "舊摘要",
      assetId: (await seedImageMediaItem()).assetId,
      originType: "school-upload",
      verifiedForStudents: true,
    });
    const mapItem = createDbqMediaItem({
      stage: "junior",
      topicId: "topic-2",
      sourceType: "map",
      title: "古希臘地圖",
      provenance: "現代歷史教學地圖",
      yearLabel: "2022-2023",
      visualSummary: "古希臘地理環境",
      assetId: (await seedImageMediaItem()).assetId,
      originType: "school-upload",
      verifiedForStudents: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({
              decision: "approve",
              confidence: "high",
              reason: "經典 1939 年漫畫。",
              stage: "junior",
              topicId: "topic-9",
              sourceType: "cartoon",
              suggestedTitle: "1939年4月英國諷刺希特拉漫畫",
              suggestedProvenance: "1939年4月英國出版政治漫畫",
              suggestedYearLabel: "1939年4月",
              visualSummary: "希特拉擁抱地球。",
              flags: { isExcludedScope: false, isAnswerKeyOrTeacherOnly: false, isDecorativeOrIrrelevant: false, hasStudentPii: false },
            }) }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({
              decision: "approve",
              confidence: "high",
              reason: "清晰古希臘地圖。",
              stage: "junior",
              topicId: "topic-2",
              sourceType: "map",
              suggestedTitle: "古代希臘地理環境與城邦分佈地圖",
              suggestedProvenance: "現代歷史教學地圖",
              suggestedYearLabel: "",
              visualSummary: "古希臘地形與主要城邦。",
              flags: { isExcludedScope: false, isAnswerKeyOrTeacherOnly: false, isDecorativeOrIrrelevant: false, hasStudentPii: false },
            }) }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    await reviewAndApplyDbqMediaItem(screenshotItem, { autoApprove: false, fixGenericMetadata: true });
    expect(getDbqMediaItemById(screenshotItem.id)?.yearLabel).toBe("1939年4月");
    expect(getDbqMediaItemById(screenshotItem.id)?.verifiedForStudents).toBe(true);

    await reviewAndApplyDbqMediaItem(mapItem, { autoApprove: false, fixGenericMetadata: true });
    expect(getDbqMediaItemById(mapItem.id)?.yearLabel).toBe("");
    expect(getDbqMediaItemById(mapItem.id)?.verifiedForStudents).toBe(true);
  });

  it("偵測未翻譯純英文標題與標題／年份矛盾，且僅於高信心時覆蓋明顯矛盾的舊繼承年份", async () => {
    expect(isUntranslatedEnglishTitle("Dead men tell no tales - Jay N. Darling")).toBe(true);
    expect(isUntranslatedEnglishTitle("1918TankPoster")).toBe(true);
    expect(isUntranslatedEnglishTitle("1918年美國政治漫畫（Jay N. Darling）")).toBe(false);
    expect(hasTitleYearConflict("1937年由檳城寄往廣州航空實寄信封", "1921")).toBe(true);
    expect(hasTitleYearConflict("1930年代民國女子美術教育相片", "1901-1910")).toBe(true);
    expect(hasTitleYearConflict("1954年至1972年香港各類房屋統計表", "1921")).toBe(true);
    expect(hasTitleYearConflict("1936年英國政治漫畫《鵝步》", "1936")).toBe(false);
    expect(hasTitleYearConflict("1948年歐洲經濟合作公約", "1945-1950")).toBe(false);
    expect(needsMediaMetadataRepair({ title: "1918TankPoster", provenance: "Wikimedia Commons 館藏", yearLabel: "1918" })).toBe(true);
    expect(needsMediaMetadataRepair({ title: "1937年實寄信封", provenance: "歷史檔案", yearLabel: "1921" })).toBe(true);

    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.LLM_PROVIDER = "gemini";

    const highConfItem = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-1",
      sourceType: "cartoon",
      title: "反映香港市民投資心態與公共交通競爭的諷刺漫畫",
      provenance: "20世紀後期香港報刊生活諷刺漫畫",
      yearLabel: "1921",
      visualSummary: "舊摘要",
      assetId: (await seedImageMediaItem()).assetId,
      originType: "docx-import",
      verifiedForStudents: true,
    });
    const medConfItem = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-1",
      sourceType: "photo",
      title: "香港歷史街景",
      provenance: "20世紀初香港照片",
      yearLabel: "1921",
      visualSummary: "舊摘要",
      assetId: (await seedImageMediaItem()).assetId,
      originType: "docx-import",
      verifiedForStudents: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({
              decision: "approve",
              confidence: "high",
              reason: "原年份標籤 1921 有誤，實為 1980 年代漫畫。",
              stage: "senior",
              topicId: "hs-topic-1",
              sourceType: "cartoon",
              suggestedTitle: "反映1980年代香港市民投資心態與交通競爭的諷刺漫畫",
              suggestedProvenance: "1980年代香港報刊諷刺漫畫",
              suggestedYearLabel: "1980年代",
              visualSummary: "描繪地鐵與九巴競爭及市民股市投資。",
              flags: { isExcludedScope: false, isAnswerKeyOrTeacherOnly: false, isDecorativeOrIrrelevant: false, hasStudentPii: false },
            }) }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({
              decision: "approve",
              confidence: "medium",
              reason: "年份難以確定。",
              stage: "senior",
              topicId: "hs-topic-1",
              sourceType: "photo",
              suggestedTitle: "香港歷史街景",
              suggestedProvenance: "20世紀香港照片",
              suggestedYearLabel: "1960年代",
              visualSummary: "街道建築照片。",
              flags: { isExcludedScope: false, isAnswerKeyOrTeacherOnly: false, isDecorativeOrIrrelevant: false, hasStudentPii: false },
            }) }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    await reviewAndApplyDbqMediaItem(highConfItem, { autoApprove: false, fixGenericMetadata: true });
    expect(getDbqMediaItemById(highConfItem.id)?.yearLabel).toBe("1980年代");
    expect(getDbqMediaItemById(highConfItem.id)?.verifiedForStudents).toBe(true);

    await reviewAndApplyDbqMediaItem(medConfItem, { autoApprove: false, fixGenericMetadata: true });
    expect(getDbqMediaItemById(medConfItem.id)?.yearLabel).toBe("1921");
  });
});
