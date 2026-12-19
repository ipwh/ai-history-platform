import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockDnsLookup } = vi.hoisted(() => ({
  mockDnsLookup: vi.fn(),
}));

vi.mock("node:dns/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:dns/promises")>();
  return {
    ...actual,
    lookup: mockDnsLookup,
    default: {
      ...actual,
      lookup: mockDnsLookup,
    },
  };
});

import {
  dbqSourceChartSchema,
  dbqSourceTableSchema,
  type DbqPromptTeacher,
} from "@/lib/dbq-types";
import {
  DBQ_STRATEGY_MICRO_CARDS,
  HKDSE_ATTITUDE_VOCAB_BANK,
  HKDSE_CARTOON_DECODING_GUIDE,
  HKDSE_DBQ_QWORD_MATRIX,
  HKDSE_PURPOSE_DIRECTIONS,
} from "@/lib/history-scaffolds";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  HKDSE_VERIFIED_HISTORICAL_STATS,
  findVerifiedStatsForTopic,
} from "@/server/seed/hkdse-historical-stats";
import { STARTER_DBQ_PROMPTS } from "@/server/seed/dbq-starter-prompts";
import { STARTER_ESSAY_PROMPTS } from "@/server/seed/essay-starter-prompts";
import {
  HKDSE_DBQ_EXTENSION_PROMPTS,
  HKDSE_ESSAY_EXTENSION_PROMPTS,
  seedHkdseDbqStructuralReferences,
} from "@/server/seed/hkdse-starter-extensions";
import {
  HKDSE_HISTORICAL_VISUAL_CATALOG,
  listCuratedVisualsForTopic,
} from "@/server/seed/hkdse-historical-visuals";
import {
  buildCartoonPrompt,
  ensureDbqPromptCartoonImages,
} from "@/server/services/dbq-cartoon-generator";
import {
  createDbqAssetRecord,
  createDbqPrompt,
  getDbqPromptInternal,
} from "@/server/repositories/dbq";
import { applyDbqSubCalibratedGuardrail } from "@/server/services/dbq-feedback";
import {
  generateDbqPromptDraft,
  pickVerifiedMediaForSubSkills,
} from "@/server/services/dbq-generator";
import { loadChatImagesForAssets } from "@/server/services/dbq-media-helper";
import { resolveStorageProvider } from "@/server/storage";
import {
  batchImportCuratedPublicDomainVisuals,
  importPublicDomainImageToDbqAsset,
  isAllowedWikimediaHost,
  parseWikimediaSearchPayload,
} from "@/server/services/dbq-web-sources";
import { freshTestDatabasePath } from "./test-database";

describe("HKDSE 增強：公有領域圖庫、Wikimedia 匯入、統計數據與評改規則", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalUploadsDir = process.env.APP_UPLOADS_DIR;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-hkdse-enh");
    process.env.LLM_PROVIDER = "mock";
    process.env.APP_UPLOADS_DIR = `${process.env.APP_DATABASE_PATH}.uploads`;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalUploadsDir === undefined) delete process.env.APP_UPLOADS_DIR;
    else process.env.APP_UPLOADS_DIR = originalUploadsDir;
  });

  it("isAllowedWikimediaHost 僅接受 commons/upload.wikimedia.org 並拒絕外部網域與 IP", () => {
    expect(isAllowedWikimediaHost("commons.wikimedia.org")).toBe(true);
    expect(isAllowedWikimediaHost("upload.wikimedia.org")).toBe(true);
    expect(isAllowedWikimediaHost("en.wikipedia.org")).toBe(false);
    expect(isAllowedWikimediaHost("evil-wikimedia.org")).toBe(false);
    expect(isAllowedWikimediaHost("127.0.0.1")).toBe(false);
  });

  it("parseWikimediaSearchPayload 正確過濾 SVG／非自由檔案、剝除 HTML 並優先選用 thumburl", () => {
    const payload = {
      query: {
        pages: {
          "101": {
            pageid: 101,
            title: "File:Chain_of_Friendship_1914.jpg",
            imageinfo: [
              {
                mime: "image/jpeg",
                url: "https://upload.wikimedia.org/wikipedia/commons/full/chain.jpg",
                thumburl: "https://upload.wikimedia.org/wikipedia/commons/thumb/chain-1200px.jpg",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Chain_of_Friendship_1914.jpg",
                extmetadata: {
                  LicenseShortName: { value: "Public domain" },
                  Artist: { value: "<a href='https://example.com'>Brooklyn Eagle</a>" },
                  DateTimeOriginal: { value: "July 1914" },
                  ImageDescription: { value: "<p>Alliance system <b>cartoon</b>&amp;satire</p>" },
                },
              },
            ],
          },
          "102": {
            pageid: 102,
            title: "File:Map_vector.svg",
            imageinfo: [
              {
                mime: "image/svg+xml",
                url: "https://upload.wikimedia.org/wikipedia/commons/map.svg",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Map_vector.svg",
                extmetadata: {
                  LicenseShortName: { value: "CC0" },
                },
              },
            ],
          },
          "103": {
            pageid: 103,
            title: "File:Restricted_photo.png",
            imageinfo: [
              {
                mime: "image/png",
                url: "https://upload.wikimedia.org/wikipedia/commons/restricted.png",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Restricted_photo.png",
                extmetadata: {
                  LicenseShortName: { value: "Fair use" },
                },
              },
            ],
          },
          "104": {
            pageid: 104,
            title: "File:Yalta_1945.png",
            imageinfo: [
              {
                mime: "image/png",
                url: "https://upload.wikimedia.org/wikipedia/commons/yalta.png",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Yalta_1945.png",
                extmetadata: {
                  LicenseShortName: { value: "CC BY 4.0" },
                  DateTimeOriginal: { value: "1945" },
                },
              },
            ],
          },
        },
      },
    };

    const candidates = parseWikimediaSearchPayload(payload, "all");
    expect(candidates).toHaveLength(2);

    const chain = candidates.find((c) => c.id === "wm-101");
    expect(chain).toBeDefined();
    expect(chain?.provider).toBe("wikimedia");
    expect(chain?.title).toBe("Chain of Friendship 1914");
    expect(chain?.imageUrl).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/chain-1200px.jpg");
    expect(chain?.description).not.toContain("<");
    expect(chain?.description).toContain("Brooklyn Eagle");
    expect(chain?.description).toContain("cartoon &satire");
    expect(chain?.suggestedSourceType).toBe("cartoon");

    const yalta = candidates.find((c) => c.id === "wm-104");
    expect(yalta).toBeDefined();
    expect(yalta?.imageUrl).toBe("https://upload.wikimedia.org/wikipedia/commons/yalta.png");
  });

  it("importPublicDomainImageToDbqAsset 支援 Wikimedia 落盤且拒絕私有 IP（SSRF）", async () => {
    const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(512, 0x01)]);

    mockDnsLookup.mockReset();
    mockDnsLookup.mockResolvedValue([{ address: "198.35.26.96", family: 4 }]);

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(fakePng, {
        status: 200,
        headers: { "content-type": "image/png" },
      }),
    );

    const item = await importPublicDomainImageToDbqAsset({
      provider: "wikimedia",
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "1914 友誼之鏈漫畫",
      provenance: "取材自 Wikimedia Commons 公有領域館藏",
      yearLabel: "1914",
      visualSummary: "各國互相牽制的同盟漫畫",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Chain_of_Friendship_1914.jpg",
      imageUrl: "https://upload.wikimedia.org/wikipedia/commons/chain.png",
      createdBy: "teacher@school.edu.hk",
    });

    expect(item.originType).toBe("wikimedia-public-domain");
    expect(item.verifiedForStudents).toBe(false);
    expect(item.assetId).toBeTruthy();

    mockDnsLookup.mockResolvedValue([{ address: "127.0.0.1", family: 4 }]);

    await expect(
      importPublicDomainImageToDbqAsset({
        provider: "wikimedia",
        stage: "senior",
        topicId: "hs-topic-4",
        sourceType: "photo",
        title: "SSRF 測試",
        provenance: "test",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Test.png",
        imageUrl: "https://upload.wikimedia.org/wikipedia/commons/test.png",
        createdBy: "teacher@school.edu.hk",
      }),
    ).rejects.toThrow(/安全網域檢查/);
  });

  it("HKDSE_HISTORICAL_VISUAL_CATALOG 與 HKDSE_VERIFIED_HISTORICAL_STATS 覆蓋 hs-topic-1 至 hs-topic-5 且符合 schema", () => {
    const requiredTopics = ["hs-topic-1", "hs-topic-2", "hs-topic-3", "hs-topic-4", "hs-topic-5"];
    for (const topicId of requiredTopics) {
      expect(listCuratedVisualsForTopic(topicId).length).toBeGreaterThanOrEqual(15);
      expect(findVerifiedStatsForTopic(topicId).length).toBeGreaterThanOrEqual(14);
    }
    expect(listCuratedVisualsForTopic().length).toBe(85);
    expect(listCuratedVisualsForTopic().length).toBe(HKDSE_HISTORICAL_VISUAL_CATALOG.length);

    for (const ds of HKDSE_VERIFIED_HISTORICAL_STATS) {
      const tableCheck = dbqSourceTableSchema.safeParse(ds.tableData);
      expect(tableCheck.success).toBe(true);
      const chartCheck = dbqSourceChartSchema.safeParse(ds.chartData);
      expect(chartCheck.success).toBe(true);
      for (const s of ds.chartData.series) {
        expect(s.values.length).toBe(ds.chartData.categories.length);
      }
    }
  });

  it("generateDbqPromptDraft 在高中指定 preferredDataFormat 時會自動注入經驗證歷史數據", async () => {
    const outcomeBar = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "source-and-knowledge",
      preferredDataFormat: "bar",
      customFocus: "一戰前軍費競賽與同盟",
      useWebSources: false,
      preferNonTextFromLibrary: false,
      actorEmail: "teacher@school.edu.hk",
    });

    const chartSource = outcomeBar.prompt.sources.find((s) => s.sourceType === "chart");
    expect(chartSource).toBeDefined();
    expect(chartSource?.chartData?.chartType).toBe("bar");
    expect(chartSource?.chartData?.categories).toEqual(["1890", "1900", "1910", "1914"]);

    const outcomeTable = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "香港人口增長與都市化",
      useWebSources: false,
      preferNonTextFromLibrary: false,
      actorEmail: "teacher@school.edu.hk",
    });

    const tableSource = outcomeTable.prompt.sources.find((s) => s.sourceType === "table");
    expect(tableSource).toBeDefined();
    expect(tableSource?.tableData?.headers.length).toBeGreaterThanOrEqual(2);
    expect(tableSource?.tableData?.rows.some((r) => r[0] === "1945")).toBe(true);
  });

  it("新增微攻略卡與態度／目的微卡指引可正常掛載且不會額外扣分", () => {
    expect(DBQ_STRATEGY_MICRO_CARDS["vague-attitude-word"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["purpose-missing-direction"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["out-of-time-bound"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["sk-imbalance"]).toBeDefined();
    expect(HKDSE_ATTITUDE_VOCAB_BANK.critical.length).toBeGreaterThanOrEqual(3);
    expect(HKDSE_PURPOSE_DIRECTIONS.length).toBe(4);

    const mockPrompt: DbqPromptTeacher = {
      id: "dbq-test-1",
      stage: "senior",
      topicId: "hs-topic-4",
      sectionIds: [],
      title: "態度與目的測試題",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "1914 年政治漫畫",
          provenance: "1914 年英國報刊",
          sourceType: "text",
          content: "描繪列強角力的文字摘要",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 A，作者對同盟制度抱持甚麼態度？試援引線索解釋。",
          marks: 3,
          skillHint: "寫出精準態度詞並引線索。",
          markingPoints: ["指出諷刺／憂慮態度並引線索"],
        },
        {
          id: "q2",
          label: "(b)",
          question: "資料 A 的發表目的是甚麼？試解釋你的答案。",
          marks: 4,
          skillHint: "交代意圖方向與對象背景。",
          markingPoints: ["交代呼籲／醜化／辯護等目的並引線索"],
        },
      ],
      maxMarks: 7,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const guardedAttitude = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q1",
        label: "(a)",
        score: 2,
        maxMarks: 3,
        strengths: ["有引用線索"],
        gaps: ["態度詞過於空泛"],
        suggestion: "改用精準態度詞",
        referencePoints: ["諷刺／憂慮"],
      },
      sub: mockPrompt.subQuestions[0],
      prompt: mockPrompt,
      answer: "根據資料 A，作者對同盟制度持負面態度，因為圖中反映各國互相牽制衝突不斷。",
      verbatim: false,
    });
    expect(guardedAttitude.score).toBe(2);
    expect(guardedAttitude.strategyTipKey).toBe("vague-attitude-word");

    const guardedPurpose = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q2",
        label: "(b)",
        score: 2.5,
        maxMarks: 4,
        strengths: ["有交代背景"],
        gaps: ["欠明確受眾對象"],
        suggestion: "點出意圖方向與對象",
        referencePoints: ["呼籲支持／醜化對手"],
      },
      sub: mockPrompt.subQuestions[1],
      prompt: mockPrompt,
      answer: "根據資料 A，作者想說明列強衝突加劇，提醒大家注意當時局勢。",
      verbatim: false,
    });
    expect(guardedPurpose.score).toBe(2.5);
    expect(guardedPurpose.strategyTipKey).toBe("purpose-missing-direction");
  });

  it("Wave 2 新增微攻略卡、漫畫解讀框架、Q-word 矩陣與 4 項 hs-topic-4 公有領域視覺史料", () => {
    expect(DBQ_STRATEGY_MICRO_CARDS["cartoon-missing-analogy"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["view-vs-attitude-confusion"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["language-vs-argument-confusion"]).toBeDefined();
    expect(DBQ_STRATEGY_MICRO_CARDS["nature-vs-feature-confusion"]).toBeDefined();
    expect(HKDSE_CARTOON_DECODING_GUIDE.fourWs).toHaveLength(4);
    expect(HKDSE_CARTOON_DECODING_GUIDE.visualCheckpoints.length).toBeGreaterThanOrEqual(4);
    expect(HKDSE_CARTOON_DECODING_GUIDE.commonSymbols.length).toBeGreaterThanOrEqual(6);
    expect(HKDSE_DBQ_QWORD_MATRIX).toHaveLength(5);

    const topic4Ids = listCuratedVisualsForTopic("hs-topic-4").map((v) => v.id);
    expect(topic4Ids).toContain("vis-interwar-versailles-1919");
    expect(topic4Ids).toContain("vis-interwar-league-1930s");
    expect(topic4Ids).toContain("vis-ww2-munich-1938");
    expect(topic4Ids).toContain("vis-cw-cuban-missile-1962");

    const promptWave2: DbqPromptTeacher = {
      id: "dbq-wave2-test",
      stage: "senior",
      topicId: "hs-topic-4",
      sectionIds: [],
      title: "Wave 2 題型微卡測試",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "1935 年政治漫畫",
          provenance: "1935 年英國報刊",
          sourceType: "cartoon",
          content: "畫面描繪護士與侏儒",
          imageUrl: "/api/dbq/assets/fake-cartoon-id",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "參考資料 A 的用語和論據，作者是否支持該協定？",
          marks: 4,
          skillHint: "用語與論據分開作答。",
          markingPoints: ["用語情感色彩", "論據客觀理由"],
        },
        {
          id: "q2",
          label: "(b)",
          question: "從資料 A 推斷該政權管治的性質。",
          marks: 3,
          skillHint: "從行為推論內在理念。",
          markingPoints: ["抽象歸納管治性質"],
        },
        {
          id: "q3",
          label: "(c)",
          question: "漫畫家對國際聯盟作為維和機構持甚麼看法？",
          marks: 3,
          skillHint: "描述畫面並作類比翻譯。",
          markingPoints: ["畫面線索＋歷史現實類比"],
        },
      ],
      maxMarks: 10,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const guardedLang = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q1",
        label: "(a)",
        score: 2,
        maxMarks: 4,
        strengths: ["有引詞"],
        gaps: ["未分開寫論據"],
        suggestion: "分兩段回應",
        referencePoints: ["用語＋論據"],
      },
      sub: promptWave2.subQuestions[0],
      prompt: promptWave2,
      answer: "根據資料 A，作者用了負面的形容詞，所以反對該協定。",
      verbatim: false,
    });
    expect(guardedLang.score).toBe(2);
    expect(guardedLang.strategyTipKey).toBe("language-vs-argument-confusion");

    const guardedNature = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q2",
        label: "(b)",
        score: 1.5,
        maxMarks: 3,
        strengths: ["有列舉政策"],
        gaps: ["未抽象歸納本質"],
        suggestion: "概括核心管治哲學",
        referencePoints: ["性質推論"],
      },
      sub: promptWave2.subQuestions[1],
      prompt: promptWave2,
      answer: "根據資料 A，當局容許媒體自由並放寬審查限制。",
      verbatim: false,
    });
    expect(guardedNature.score).toBe(1.5);
    expect(guardedNature.strategyTipKey).toBe("nature-vs-feature-confusion");

    const guardedCartoon = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q3",
        label: "(c)",
        score: 2,
        maxMarks: 3,
        strengths: ["有描寫畫面"],
        gaps: ["未交代符號對應的歷史現實"],
        suggestion: "補充類比翻譯",
        referencePoints: ["符號類比"],
      },
      sub: promptWave2.subQuestions[2],
      prompt: promptWave2,
      answer: "根據資料 A 漫畫，圖中女子拿著藥瓶但男子拒絕飲用，顯示雙方發生爭拗。",
      verbatim: false,
    });
    expect(guardedCartoon.score).toBe(2);
    expect(guardedCartoon.strategyTipKey).toBe("cartoon-missing-analogy");
  });

  it("Wave 3–7：80 組經驗證統計數據、5 題 DBQ 與 5 題論述題擴充、結構參考幂等寫入", () => {
    expect(HKDSE_VERIFIED_HISTORICAL_STATS).toHaveLength(80);
    for (const ds of HKDSE_VERIFIED_HISTORICAL_STATS) {
      expect(dbqSourceTableSchema.safeParse(ds.tableData).success).toBe(true);
      expect(dbqSourceChartSchema.safeParse(ds.chartData).success).toBe(true);
    }

    expect(HKDSE_DBQ_EXTENSION_PROMPTS).toHaveLength(5);
    const dbqIds = new Set(STARTER_DBQ_PROMPTS.map((p) => p.id));
    for (const prompt of HKDSE_DBQ_EXTENSION_PROMPTS) {
      expect(dbqIds.has(prompt.id)).toBe(true);
      expect(prompt.stage).toBe("senior");
      expect(prompt.sources.length).toBeGreaterThanOrEqual(2);
      const totalMarks = prompt.subQuestions.reduce((acc, q) => acc + q.marks, 0);
      expect(totalMarks).toBe(15);
    }

    expect(HKDSE_ESSAY_EXTENSION_PROMPTS).toHaveLength(5);
    const essayIds = new Set(STARTER_ESSAY_PROMPTS.map((p) => p.id));
    for (const prompt of HKDSE_ESSAY_EXTENSION_PROMPTS) {
      expect(essayIds.has(prompt.id)).toBe(true);
      expect(prompt.origin).toBe("school-starter");
      expect(prompt.blueprint.timeBounds.startYear).not.toBeNull();
      expect(prompt.blueprint.timeBounds.endYear).not.toBeNull();
    }

    const firstSeed = seedHkdseDbqStructuralReferences();
    expect(firstSeed).toEqual({ inserted: 5, skipped: 0 });
    const secondSeed = seedHkdseDbqStructuralReferences();
    expect(secondSeed).toEqual({ inserted: 0, skipped: 5 });
  });

  it("batchImportCuratedPublicDomainVisuals 具幂等性並正確匯入公有領域圖像", async () => {
    const fakePng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(512, 0x02),
    ]);
    mockDnsLookup.mockReset();
    mockDnsLookup.mockResolvedValue([{ address: "198.35.26.96", family: 4 }]);

    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes("commons.wikimedia.org/w/api.php")) {
        const isSecond = u.includes("Des%20Voeux") || u.includes("Des+Voeux");
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                [isSecond ? "778" : "777"]: {
                  pageid: isSecond ? 778 : 777,
                  title: isSecond
                    ? "File:Sample_Des_Voeux_1910.png"
                    : "File:Sample_Hong_Kong_1900.png",
                  imageinfo: [
                    {
                      mime: "image/png",
                      url: isSecond
                        ? "https://upload.wikimedia.org/wikipedia/commons/sample-dv.png"
                        : "https://upload.wikimedia.org/wikipedia/commons/sample-hk.png",
                      descriptionurl: isSecond
                        ? "https://commons.wikimedia.org/wiki/File:Sample_Des_Voeux_1910.png"
                        : "https://commons.wikimedia.org/wiki/File:Sample_Hong_Kong_1900.png",
                      extmetadata: {
                        LicenseShortName: { value: "Public domain" },
                        DateTimeOriginal: { value: isSecond ? "1910" : "1900" },
                      },
                    },
                  ],
                },
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(fakePng, {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    });

    const first = await batchImportCuratedPublicDomainVisuals({
      topicId: "hs-topic-1",
      limit: 2,
      delayMs: 0,
      createdBy: "teacher@school.edu.hk",
    });
    expect(first.imported).toHaveLength(2);
    expect(first.skipped).toHaveLength(0);
    expect(first.failed).toHaveLength(0);

    const second = await batchImportCuratedPublicDomainVisuals({
      topicId: "hs-topic-1",
      limit: 2,
      delayMs: 0,
      createdBy: "teacher@school.edu.hk",
    });
    expect(second.imported).toHaveLength(0);
    expect(second.skipped).toHaveLength(2);
  });

  it("Wave 5：政治漫畫無指定文字或亂碼重試失敗時啟用 STRICT NO-TEXT RULE 回退", async () => {
    const noLabelPrompt = buildCartoonPrompt({
      sourceType: "cartoon",
      title: "1938 年綏靖漫畫",
      provenance: "1938 年英國報刊",
      content: "一名外交官拿著雨傘走向張口咆哮的猛虎，眼神顯得憂慮",
    });
    expect(noLabelPrompt).toContain("STRICT NO-TEXT RULE");
    expect(noLabelPrompt).not.toContain("MANDATORY IN-SCENE TEXT LABELS");

    const fallbackPrompt = buildCartoonPrompt(
      {
        sourceType: "cartoon",
        title: "1938 年綏靖漫畫",
        provenance: "1938 年英國報刊",
        content: "外交官拿著寫有「綏靖」的雨傘走向猛虎",
      },
      "移除亂碼",
      { textFreeFallback: true },
    );
    expect(fallbackPrompt).toContain("STRICT NO-TEXT RULE");
    expect(fallbackPrompt).not.toContain("MANDATORY IN-SCENE TEXT LABELS");

    const origGemini = process.env.GEMINI_API_KEY;
    const origVision = process.env.VISION_LLM_PROVIDER;
    const origVisionModel = process.env.VISION_LLM_MODEL;
    process.env.GEMINI_API_KEY = "fake-key-for-cartoon-test";
    process.env.VISION_LLM_PROVIDER = "gemini";
    process.env.VISION_LLM_MODEL = "gemini-2.5-flash";

    const fakePngB64 = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(32, 0x01),
    ]).toString("base64");

    const imagePromptsSeen: string[] = [];
    let visionChecks = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      const bodyStr = typeof init?.body === "string" ? init.body : "";
      if (String(url).includes("image:generateContent")) {
        imagePromptsSeen.push(bodyStr);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ inlineData: { mimeType: "image/png", data: fakePngB64 } }],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      visionChecks += 1;
      const passedOnThird = visionChecks === 3;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      passed: passedOnThird,
                      hasGarbledText: !passedOnThird,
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

    try {
      const created = createDbqPrompt({
        title: "亂碼偵測與無字回退測試題",
        stage: "senior",
        topicId: "hs-topic-4",
        sectionIds: ["hs-topic-4-world-war-two"],
        skillType: "clue-inference",
        sources: [
          {
            label: "資料 B",
            title: "綏靖政策漫畫",
            provenance: "校本模擬漫畫",
            sourceType: "cartoon",
            content: "外交官拿著寫有「綏靖」的雨傘站在猛虎前",
          },
        ],
        subQuestions: [
          {
            id: "q1",
            label: "(a)",
            question: "漫畫家對綏靖政策有何態度？",
            marks: 3,
            skillHint: "觀察人物動作。",
            markingPoints: ["指出憂慮或諷刺態度"],
          },
        ],
        rubricNotes: "",
        status: "draft",
        createdBy: "teacher@school.edu.hk",
      });

      // (a) 無字回退通過視覺亂碼檢查 → 儲存乾淨無字漫畫
      const outcome = await ensureDbqPromptCartoonImages(created.id);
      expect(outcome.updated).toBe(true);
      expect(outcome.generatedCount).toBe(1);
      expect(visionChecks).toBe(3);
      expect(imagePromptsSeen.length).toBe(3);
      expect(imagePromptsSeen[2]).toContain("STRICT NO-TEXT RULE");
      const saved = getDbqPromptInternal(created.id);
      expect(saved?.sources[0].imageUrl).toMatch(/^\/api\/dbq\/assets\//);

      // (b) 三次生成全部仍含亂碼 → 嚴格拒絕保存任何亂碼圖像
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        if (String(url).includes("image:generateContent")) {
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [{ inlineData: { mimeType: "image/png", data: fakePngB64 } }],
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
                        passed: false,
                        hasGarbledText: true,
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

      const alwaysGarbled = createDbqPrompt({
        title: "持續亂碼拒絕儲存測試題",
        stage: "senior",
        topicId: "hs-topic-4",
        sectionIds: ["hs-topic-4-world-war-two"],
        skillType: "clue-inference",
        sources: [
          {
            label: "資料 B",
            title: "持續亂碼漫畫",
            provenance: "校本模擬漫畫",
            sourceType: "cartoon",
            content: "外交官拿著雨傘站在猛虎前",
          },
        ],
        subQuestions: [
          {
            id: "q1",
            label: "(a)",
            question: "漫畫家對局勢有何態度？",
            marks: 3,
            skillHint: "觀察人物動作。",
            markingPoints: ["指出憂慮或諷刺態度"],
          },
        ],
        rubricNotes: "",
        status: "draft",
        createdBy: "teacher@school.edu.hk",
      });
      const rejected = await ensureDbqPromptCartoonImages(alwaysGarbled.id);
      expect(rejected).toEqual({ updated: false, generatedCount: 0 });
      const stillEmpty = getDbqPromptInternal(alwaysGarbled.id);
      expect(stillEmpty?.sources[0].imageUrl).toBeUndefined();
    } finally {
      if (origGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = origGemini;
      if (origVision === undefined) delete process.env.VISION_LLM_PROVIDER;
      else process.env.VISION_LLM_PROVIDER = origVision;
      if (origVisionModel === undefined) delete process.env.VISION_LLM_MODEL;
      else process.env.VISION_LLM_MODEL = origVisionModel;
    }
  });

  it("Wave 7：loadChatImagesForAssets 正規化 image/jpg 並支援 4.5MB 圖檔，pickVerifiedMediaForSubSkills 按焦點優先選圖", async () => {
    const bigBytes = Buffer.alloc(4.5 * 1024 * 1024, 0x11);
    const locator = await resolveStorageProvider().save("dbq-assets/wave7-big.jpg", bigBytes);
    createDbqAssetRecord({
      id: "wave7-big-asset",
      promptId: null,
      storageLocator: locator,
      mimeType: "image/jpg",
      altText: "4.5MB 測試史料",
    });

    const loaded = await loadChatImagesForAssets([
      { label: "資料 A", assetId: "wave7-big-asset" },
    ]);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].mimeType).toBe("image/jpeg");
    expect(loaded[0].base64.length).toBeGreaterThan(0);

    const now = new Date().toISOString();
    const picked = pickVerifiedMediaForSubSkills(
      [
        {
          id: "m1",
          stage: "senior",
          topicId: "hs-topic-4",
          sourceType: "photo",
          title: "1945 年雅爾塔會議合影",
          provenance: "美軍檔案",
          yearLabel: "1945",
          visualSummary: "邱吉爾、羅斯福與史太林合影",
          assetId: "a1",
          imageUrl: "/api/dbq/assets/a1",
          tableData: null,
          chartData: null,
          sourceUrl: null,
          originType: "wikimedia-public-domain",
          verifiedForStudents: true,
          createdBy: "teacher",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "m2",
          stage: "senior",
          topicId: "hs-topic-4",
          sourceType: "cartoon",
          title: "1914 年《友誼之鏈》漫畫",
          provenance: "美國報刊",
          yearLabel: "1914",
          visualSummary: "諷刺同盟制度把巴爾幹爭端推向全面大戰",
          assetId: "a2",
          imageUrl: "/api/dbq/assets/a2",
          tableData: null,
          chartData: null,
          sourceUrl: null,
          originType: "wikimedia-public-domain",
          verifiedForStudents: true,
          createdBy: "teacher",
          createdAt: now,
          updatedAt: now,
        },
      ],
      ["cartoon-reading"],
      "同盟制度與一戰爆發",
    );
    expect(picked?.id).toBe("m2");
  });
});
