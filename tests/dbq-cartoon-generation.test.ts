import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getDbqAsset } from "@/app/api/dbq/assets/[assetId]/route";
import { GET as getDbqPrompt } from "@/app/api/dbq/prompts/[promptId]/route";
import {
  inferCartoonOrPosterSourceType,
  resolveDbqSourceDisplay,
} from "@/lib/dbq-source-display";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  createDbqPrompt,
  ensureStarterDbqPrompts,
  getDbqAssetById,
  getDbqPromptInternal,
} from "@/server/repositories/dbq";
import { STARTER_DBQ_PROMPTS } from "@/server/seed/dbq-starter-prompts";
import {
  buildCartoonPrompt,
  canGenerateDbqCartoonImage,
  ensureDbqPromptCartoonImages,
  extractCartoonTextRequirements,
} from "@/server/services/dbq-cartoon-generator";
import { normalizeGeneratedDbqPayload } from "@/server/services/dbq-generator";
import { removeStoredFile } from "@/server/storage";
import { freshTestDatabasePath } from "./test-database";

const ONE_BY_ONE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

describe("DBQ 政治漫畫自動生圖、冷啟動補繪與內建種子漫畫圖檔", () => {
  const originalEnv = {
    APP_DATABASE_PATH: process.env.APP_DATABASE_PATH,
    APP_UPLOADS_DIR: process.env.APP_UPLOADS_DIR,
    LLM_PROVIDER: process.env.LLM_PROVIDER,
    VISION_LLM_PROVIDER: process.env.VISION_LLM_PROVIDER,
    VERTEX_PROJECT_ID: process.env.VERTEX_PROJECT_ID,
    VERTEX_LOCATION: process.env.VERTEX_LOCATION,
    VISION_LLM_MODEL: process.env.VISION_LLM_MODEL,
    VERTEX_ACCESS_TOKEN: process.env.VERTEX_ACCESS_TOKEN,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    AUTH_SECRET: process.env.AUTH_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    CARTOON_IMAGE_MODEL: process.env.CARTOON_IMAGE_MODEL,
  };

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-cartoon-gen");
    process.env.APP_UPLOADS_DIR = `${process.env.APP_DATABASE_PATH}.uploads`;
    process.env.LLM_PROVIDER = "mock";
    delete process.env.VISION_LLM_PROVIDER;
    delete process.env.VERTEX_PROJECT_ID;
    delete process.env.VERTEX_LOCATION;
    delete process.env.VISION_LLM_MODEL;
    delete process.env.VERTEX_ACCESS_TOKEN;
    delete process.env.GEMINI_API_KEY;
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.CARTOON_IMAGE_MODEL;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    for (const [key, val] of Object.entries(originalEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  });

  it("未設定視覺生圖引擎時 canGenerateDbqCartoonImage 回傳 false；設定 Vertex AI 後正確生圖並冪等快取", async () => {
    expect(canGenerateDbqCartoonImage()).toBe(false);

    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "test-adc-token";

    expect(canGenerateDbqCartoonImage()).toBe(true);

    const prompt = createDbqPrompt({
      title: "冷戰初期美蘇對立漫畫題",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "1948 年柏林危機漫畫",
          provenance: "改編自戰後西方報章漫畫",
          sourceType: "cartoon",
          content: "漫畫描繪一隻北極熊用鐵鎖封鎖通往柏林西區的鐵路，上方飛過多架美英運輸機。",
        },
        {
          label: "資料 B",
          title: "杜魯門演說摘要",
          provenance: "1947 年美國國會演說",
          sourceType: "speech",
          content: "「美國必須支援自由民族抵抗外來壓力。」",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "資料 A 的漫畫傳達甚麼訊息？",
          marks: 3,
          skillHint: "先描述畫面線索再推論態度。",
          markingPoints: ["指出蘇聯封鎖與西方空運"],
        },
      ],
      status: "published",
      createdBy: "student:stu-1",
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("gemini-3.1-flash-image:generateContent")) {
        const body = JSON.parse(String(init?.body ?? "{}"));
        expect(body.generationConfig?.responseModalities).toEqual(["IMAGE"]);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "image/png",
                        data: ONE_BY_ONE_PNG_BASE64,
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      passed: true,
                      hasGarbledText: false,
                      missingTexts: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await ensureDbqPromptCartoonImages(prompt.id);
    expect(first).toEqual({ updated: true, generatedCount: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const updatedPrompt = getDbqPromptInternal(prompt.id)!;
    expect(updatedPrompt.sources[0].imageUrl).toMatch(/^\/api\/dbq\/assets\/dbqimg_/);
    expect(updatedPrompt.sources[0].assetId).toBeTruthy();

    // 第二次呼叫完全冪等，不再打 AI API
    const second = await ensureDbqPromptCartoonImages(prompt.id);
    expect(second).toEqual({ updated: false, generatedCount: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("當首選模型回傳 404 時自動回退至 gemini-2.5-flash-image 成功生成漫畫", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";

    const prompt = createDbqPrompt({
      title: "歐洲統合漫畫題",
      stage: "senior",
      topicId: "hs-topic-5",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "1957 年歐洲共同市場漫畫",
          provenance: "改編自西方時事漫畫",
          sourceType: "cartoon",
          content: "漫畫描繪法德兩國領袖共同推動一輛寫有「關稅同盟」的貨車前進。",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 A，漫畫家對歐洲合作有何看法？",
          marks: 3,
          skillHint: "觀察領袖合作推車的畫面。",
          markingPoints: ["法德和解推進經濟合作"],
        },
      ],
      status: "published",
      createdBy: "teacher:t1",
    });

    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes("gemini-3.1-flash-image")) {
        return new Response(JSON.stringify({ error: { message: "Model not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/png",
                      data: ONE_BY_ONE_PNG_BASE64,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await ensureDbqPromptCartoonImages(prompt.id);
    expect(res).toEqual({ updated: true, generatedCount: 1 });
    expect(calledUrls.some((u) => u.includes("gemini-3.1-flash-image"))).toBe(true);
    expect(calledUrls.some((u) => u.includes("gemini-2.5-flash-image"))).toBe(true);
  });

  it("GET /api/dbq/prompts/[promptId] 自動補繪既有純文字漫畫題；檔案遺失後 GET /api/dbq/assets/[assetId] 自動重繪並回傳 200", async () => {
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "test-adc-token";

    const prompt = createDbqPrompt({
      id: "dbq_f87bc9fa6f594219",
      title: "戰後冷戰漫畫模擬題",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "冷戰鐵幕漫畫",
          provenance: "改編自 1946 年報章漫畫",
          sourceType: "cartoon",
          content: "漫畫描繪一道寫著「鐵幕」的厚重鐵幕橫跨歐洲大陸。",
        },
        {
          label: "資料 B",
          title: "馬歇爾計劃演說",
          provenance: "1947 年哈佛大學演講",
          sourceType: "speech",
          content: "「我們的政策不是針對任何國家或主義，而是針對飢餓、貧困與混亂。」",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "資料 A 反映了當時歐洲怎樣的局面？",
          marks: 3,
          skillHint: "引述畫面線索。",
          markingPoints: ["東西歐分裂對立"],
        },
      ],
      status: "published",
      createdBy: "student:stu-demo",
    });

    const imageGenUrls: string[] = [];
    const visionCheckUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("gemini-3.8-flash")) {
        visionCheckUrls.push(url);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ passed: true, missingTexts: [] }) }],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      imageGenUrls.push(url);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/png",
                      data: ONE_BY_ONE_PNG_BASE64,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    // 1. P1-2：學生 GET 讀取題目不會觸發未計入配額的付費圖片生成
    const getBeforeRes = await getDbqPrompt(
      new Request(`http://localhost:3000/api/dbq/prompts/${prompt.id}?learnerId=stu-demo`),
      { params: Promise.resolve({ promptId: prompt.id }) },
    );
    expect(getBeforeRes.status).toBe(200);
    expect(imageGenUrls).toHaveLength(0);

    // 2. 明確呼叫伺服器端補繪函式後，GET 可正常回傳圖片資產
    const genResult = await ensureDbqPromptCartoonImages(prompt.id);
    expect(genResult.updated).toBe(true);
    const promptRes = await getDbqPrompt(
      new Request(`http://localhost:3000/api/dbq/prompts/${prompt.id}?learnerId=stu-demo`),
      { params: Promise.resolve({ promptId: prompt.id }) },
    );
    expect(promptRes.status).toBe(200);
    const promptJson = await promptRes.json();
    const imageUrl: string = promptJson.prompt.sources[0].imageUrl;
    const assetId: string = promptJson.prompt.sources[0].assetId;
    expect(imageUrl).toBe(`/api/dbq/assets/${assetId}`);
    expect(imageGenUrls).toHaveLength(1);
    expect(visionCheckUrls).toHaveLength(1);

    // 3. 模擬 /tmp 暫存檔遺失：GET /api/dbq/assets 不應再觸發未計入配額的付費重繪（回傳 404）
    const assetRecord = getDbqAssetById(assetId)!;
    await removeStoredFile(assetRecord.storageLocator);

    const assetRes = await getDbqAsset(
      new Request(`http://localhost:3000${imageUrl}?learnerId=stu-demo`),
      { params: Promise.resolve({ assetId }) },
    );
    expect(assetRes.status).toBe(404);
    expect(imageGenUrls).toHaveLength(1);
    expect(visionCheckUrls).toHaveLength(1);
  });

  it("所有內建種子漫畫題均附有存在於 public/dbq-cartoons 的 SVG 圖檔，且 ensureStarterDbqPrompts 冪等回填舊資料庫", () => {
    const cartoonSources = STARTER_DBQ_PROMPTS.flatMap((p) =>
      p.sources
        .filter((s) => s.sourceType === "cartoon")
        .map((s) => ({ promptId: p.id, source: s })),
    );
    expect(cartoonSources.length).toBeGreaterThanOrEqual(5);

    for (const entry of cartoonSources) {
      expect(entry.source.imageUrl).toMatch(/^\/dbq-cartoons\/.+\.svg$/);
      const relPath = entry.source.imageUrl!.replace(/^\//, "");
      const absPath = path.join(process.cwd(), "public", relPath);
      expect(fs.existsSync(absPath)).toBe(true);
    }

    // 模擬舊資料庫：先把其中一則種子漫畫的 imageUrl 拿掉，再呼叫 ensureStarterDbqPrompts 應自動回填
    ensureStarterDbqPrompts();
    const targetSeed = cartoonSources[0];
    const before = getDbqPromptInternal(targetSeed.promptId)!;
    const strippedSources = before.sources.map((s) => {
      if (s.sourceType !== "cartoon") return s;
      const copy = { ...s };
      delete copy.imageUrl;
      delete copy.imageAlt;
      delete copy.imageCaption;
      return copy;
    });
    getDb()
      .prepare("UPDATE dbq_prompts SET sources_json = ? WHERE id = ?")
      .run(JSON.stringify(strippedSources), targetSeed.promptId);

    const rawBeforeBackfill = getDb()
      .prepare("SELECT sources_json FROM dbq_prompts WHERE id = ?")
      .get(targetSeed.promptId) as { sources_json: string };
    expect(
      (JSON.parse(rawBeforeBackfill.sources_json) as { sourceType: string; imageUrl?: string }[]).find(
        (s) => s.sourceType === "cartoon",
      )?.imageUrl,
    ).toBeUndefined();

    ensureStarterDbqPrompts();
    const restored = getDbqPromptInternal(targetSeed.promptId)!;
    expect(restored.sources.find((s) => s.sourceType === "cartoon")?.imageUrl).toBe(
      targetSeed.source.imageUrl,
    );
  });

  it("extractCartoonTextRequirements 與 buildCartoonPrompt 強制納入畫面標籤與底部文字且不允許以符號代替", () => {
    const desc =
      "背景中英、法兩國領袖站在遠處，神情猶豫，其中一人手持寫有「綏靖政策」的雨傘。漫畫下方有一行文字：「他以為英法不會為波蘭而戰？」";
    const reqs = extractCartoonTextRequirements(desc);
    expect(reqs.requiredLabels).toEqual(["綏靖政策"]);
    expect(reqs.bottomCaption).toBe("他以為英法不會為波蘭而戰？");

    const promptText = buildCartoonPrompt({
      sourceType: "cartoon",
      title: "1939 年歐洲危機政治漫畫",
      provenance: "改編自戰間期報章漫畫",
      content: desc,
    });
    expect(promptText).toContain("MANDATORY IN-SCENE TEXT LABELS");
    expect(promptText).toContain("「綏靖政策」");
    expect(promptText).toContain("MANDATORY BOTTOM CAPTION BAR");
    expect(promptText).toContain("「他以為英法不會為波蘭而戰？」");
    expect(promptText).not.toContain("symbolic emblems");
  });

  it("當視覺模型檢查發現漫畫遺漏「綏靖政策」或底部文字時，自動帶入修正指示重繪一次並保留新圖", async () => {
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "test-adc-token";

    const desc =
      "背景中英、法兩國領袖站在遠處，神情猶豫，其中一人手持寫有「綏靖政策」的雨傘。漫畫下方有一行文字：「他以為英法不會為波蘭而戰？」";
    const prompt = createDbqPrompt({
      id: "dbq_fcac12e032fb4b7a",
      title: "二戰前夕歐洲局勢",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "1939 年波蘭危機政治漫畫",
          provenance: "改編自西方時事漫畫",
          sourceType: "cartoon",
          content: desc,
        },
        {
          label: "資料 B",
          title: "歐洲局勢述評",
          provenance: "校本整理",
          sourceType: "text",
          content: "「英法最終因德國入侵波蘭而對德宣戰。」",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "資料 A 的漫畫傳達甚麼訊息？",
          marks: 3,
          skillHint: "觀察雨傘文字與下方標題。",
          markingPoints: ["指出「綏靖政策」與對波蘭危機的誤判"],
        },
      ],
      status: "published",
      createdBy: "student:stu-fcac",
    });

    const FIRST_PNG = Buffer.from("first-image").toString("base64");
    const RETRIED_PNG = Buffer.from("retried-image-with-labels").toString("base64");
    const imageGenPrompts: string[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}"));
      if (url.includes("gemini-3.8-flash")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        passed: false,
                        missingTexts: ["綏靖政策", "他以為英法不會為波蘭而戰？"],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      const promptStr = String(body.contents?.[0]?.parts?.[0]?.text ?? "");
      imageGenPrompts.push(promptStr);
      const isRetry = imageGenPrompts.length === 2;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/png",
                      data: isRetry ? RETRIED_PNG : FIRST_PNG,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await ensureDbqPromptCartoonImages(prompt.id);
    expect(outcome).toEqual({ updated: true, generatedCount: 1 });
    expect(imageGenPrompts).toHaveLength(2);
    expect(imageGenPrompts[1]).toContain("CRITICAL CORRECTION FROM PREVIOUS DRAFT");
    expect(imageGenPrompts[1]).toContain("「綏靖政策」");
    expect(imageGenPrompts[1]).toContain("「他以為英法不會為波蘭而戰？」");

    const updated = getDbqPromptInternal(prompt.id)!;
    const assetRes = await getDbqAsset(
      new Request(`http://localhost:3000${updated.sources[0].imageUrl}?learnerId=stu-fcac`),
      { params: Promise.resolve({ assetId: updated.sources[0].assetId! }) },
    );
    expect(assetRes.status).toBe(200);
    const savedText = Buffer.from(await assetRes.arrayBuffer()).toString("utf8");
    expect(savedText).toBe("retried-image-with-labels");
    // 確認未自動把 title 寫進 imageCaption
    expect(updated.sources[0].imageCaption).toBeUndefined();
  });

  it("誤標為 text 的政治漫畫（如 dbq_f87bc9fa6f594219 資料 B）會自動修復為 cartoon 並補繪圖片，且不誤判純文字海報引文", async () => {
    const misclassifiedCartoon = {
      label: "資料 B",
      title: "戰後香港政制改革漫畫",
      provenance: "改寫自1960年代香港報章政治漫畫",
      sourceType: "text" as const,
      imageCaption: "戰後改革呼聲與殖民管治的張力。",
      content:
        "漫畫中，港督站在標示「立法局」的講台上，手持「委任議員」名單。台下有代表「華人社會」的人群高舉「要求民選代表」標語，另一旁代表「英國政府」的人物則手持「循序漸進」告示牌。背景繪有「楊慕琦計劃」文件被放入標示「擱置」的抽屜，而「葛量洪改革」則以小型諮詢委員會形式出現。",
    };

    expect(inferCartoonOrPosterSourceType(misclassifiedCartoon)).toBe("cartoon");

    // 所有內建種子純文字史料（含「1974 年廉政公署宣傳海報文字與創署宗旨」）均不得被誤判為漫畫或海報
    for (const seed of STARTER_DBQ_PROMPTS) {
      for (const src of seed.sources) {
        if (src.sourceType === "text") {
          expect(
            inferCartoonOrPosterSourceType(src),
            `${seed.id} ${src.label} (${src.title}) 不應被誤判`,
          ).toBeNull();
        }
      }
    }

    // normalizeGeneratedDbqPayload 會把新生成但誤標為 text 的政治漫畫自動更正為 cartoon
    const normalized = normalizeGeneratedDbqPayload(
      {
        title: "戰後香港政制改革",
        sources: [
          {
            label: "資料 A",
            title: "港督講話節錄",
            provenance: "1952 年香港官方文件",
            sourceType: "text",
            content: "「香港應維持行政穩定。」",
          },
          misclassifiedCartoon,
        ],
        subQuestions: [
          { label: "(a)", question: "根據資料 A，港督立場為何？", marks: 3, markingPoints: ["維持穩定"] },
          { label: "(b)", question: "根據資料 B 的漫畫，指出民意與政府立場差異。", marks: 4, markingPoints: ["民選與循序漸進"] },
          { label: "(c)", question: "參考資料 A 及 B，並就你所知，評析戰後香港政制改革。", marks: 8, markingPoints: ["結合史實"] },
        ],
      },
      { stage: "senior", skillType: "compare-sources" },
    ) as { sources: { sourceType: string; imageAlt?: string }[] };
    expect(normalized.sources[1].sourceType).toBe("cartoon");
    expect(normalized.sources[1].imageAlt).toContain("港督站在標示「立法局」的講台上");

    // 模擬資料庫已存在誤標為 text 且缺圖的既有題組 dbq_f87bc9fa6f594219
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "test-adc-token";

    createDbqPrompt({
      id: "dbq_f87bc9fa6f594219",
      title: "戰後香港政制演變",
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "compare-sources",
      sources: [
        {
          label: "資料 A",
          title: "1950 年代香港憲制報告",
          provenance: "改寫自香港檔案",
          sourceType: "text",
          content: "「當時立法局議員仍由港督委任產生。」",
        },
        misclassifiedCartoon,
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 B，漫畫反映香港政制存在甚麼張力？",
          marks: 3,
          skillHint: "觀察標語與告示牌。",
          markingPoints: ["華人要求民選代表 vs 英國政府主張循序漸進"],
        },
      ],
      status: "published",
      createdBy: "student:stu-f87",
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("gemini-3.8-flash")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ passed: true, missingTexts: [] }) }],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/png",
                      data: ONE_BY_ONE_PNG_BASE64,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    // P1-2：先由明確伺服器端補繪函式修復，再由 GET 讀取驗證學生呈現
    await ensureDbqPromptCartoonImages("dbq_f87bc9fa6f594219");
    const res = await getDbqPrompt(
      new Request("http://localhost:3000/api/dbq/prompts/dbq_f87bc9fa6f594219?learnerId=stu-f87"),
      { params: Promise.resolve({ promptId: "dbq_f87bc9fa6f594219" }) },
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    const repairedSource = json.prompt.sources[1];
    expect(repairedSource.sourceType).toBe("cartoon");
    expect(repairedSource.imageUrl).toMatch(/^\/api\/dbq\/assets\/dbqimg_/);

    const display = resolveDbqSourceDisplay(repairedSource);
    expect(display.effectiveSourceType).toBe("cartoon");
    expect(display.showImage).toBe(true);
    expect(display.showContent).toBe(false);
    expect(display.showImageCaption).toBe(false);
  });
});
