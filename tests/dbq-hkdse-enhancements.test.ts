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
  selectVerifiedStatsForTopic,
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
  relatedStageTopicPairs,
  relatedTopicIds,
} from "@/server/seed/stage-overlap";
import {
  buildCartoonPrompt,
  ensureDbqPromptCartoonImages,
} from "@/server/services/dbq-cartoon-generator";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  createDbqPrompt,
  getDbqPromptInternal,
  getPublishedDbqPromptForStudent,
} from "@/server/repositories/dbq";
import { findCuratedImageTextTranslation } from "@/server/seed/hkdse-public-domain-files";
import { resolveDbqSourceDisplay } from "@/lib/dbq-source-display";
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
  searchWikimediaPublicDomainImages,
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
    vi.unstubAllEnvs();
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
    expect(isAllowedWikimediaHost("thumb.wikimedia.org")).toBe(true);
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

  it("Wikimedia 搜尋略過非商業授權，並避免匯入放大的縮圖", () => {
    const imageInfo = {
      mime: "image/jpeg",
      url: "https://upload.wikimedia.org/wikipedia/commons/original.jpg",
      thumburl: "https://thumb.wikimedia.org/wikipedia/commons/enlarged.jpg",
      descriptionurl: "https://commons.wikimedia.org/wiki/File:Example.jpg",
      width: 800,
      thumbwidth: 1920,
    };
    const payload = {
      query: {
        pages: {
          "1": {
            pageid: 1,
            title: "File:Example.jpg",
            imageinfo: [{ ...imageInfo, extmetadata: { LicenseShortName: { value: "Public domain" } } }],
          },
          "2": {
            pageid: 2,
            title: "File:Noncommercial.jpg",
            imageinfo: [{ ...imageInfo, extmetadata: { LicenseShortName: { value: "CC BY-NC 4.0" } } }],
          },
          "3": {
            pageid: 3,
            title: "File:Restricted.jpg",
            imageinfo: [{ ...imageInfo, extmetadata: {
              LicenseShortName: { value: "CC BY 4.0" },
              UsageTerms: { value: "Non-commercial use only" },
            } }],
          },
        },
      },
    };
    const candidates = parseWikimediaSearchPayload(payload);
    expect(candidates.map((candidate) => candidate.id)).toEqual(["wm-1"]);
    expect(candidates[0].imageUrl).toBe(imageInfo.url);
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
    expect(listCuratedVisualsForTopic().length).toBe(1033);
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

  it("新統計涵蓋五課題及多個指標，數表、圖表與來源一致", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-social-"));
    expect(additions).toHaveLength(176);
    expect(new Set(additions.map((ds) => ds.id)).size).toBe(additions.length);
    expect(new Set(additions.map((ds) => ds.topicId)).size).toBe(5);
    expect(new Set(additions.map((ds) => ds.sourceUrl)).size).toBe(27);
    for (const ds of additions) {
      expect(ds.historicalContextNote).toBeTruthy();
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((s, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(s.values);
      });
    }
    const hkTrade = additions.find((ds) => ds.id === "stat-social-hk-trade");
    expect(hkTrade?.chartData.series[0].values).toEqual([52.18, 65.86, 68.33, 106.95]);
    expect(hkTrade?.historicalContextNote).toContain("超過 100%");
  });

  it("第二階段擴充的 100 組歷史統計覆蓋五課題、齊備來源口徑並與數表一致", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-exp-"));
    expect(additions).toHaveLength(100);
    expect(new Set(additions.map((ds) => ds.id)).size).toBe(additions.length);
    for (const topicId of ["hs-topic-1", "hs-topic-2", "hs-topic-3", "hs-topic-4", "hs-topic-5"]) {
      expect(additions.filter((ds) => ds.topicId === topicId).length).toBeGreaterThanOrEqual(14);
    }
    for (const ds of additions) {
      expect(ds.sourceNote?.trim()).toBeTruthy();
      expect(ds.historicalContextNote.trim()).not.toBe("");
      expect(ds.suggestedQuestionAngles.length).toBeGreaterThan(0);
      if (ds.sourceUrl) expect(ds.sourceUrl).toMatch(/^https:\/\//);
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((series, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(series.values);
      });
    }
    const bankFailures = additions.find((ds) => ds.id === "stat-exp-wa-us-bank-failures-1929-1933");
    expect(bankFailures?.chartData.series[0].values).toEqual([659, 1350, 2293, 1453, 4000]);
    expect(bankFailures?.sourceNote).toContain("停業");
    const tankProduction = additions.find((ds) => ds.id === "stat-exp-wa-ww2-tank-production-edb");
    expect(tankProduction?.chartData.series[0].values).toEqual([46000, 99000, 102800]);
    expect(tankProduction?.sourceNote).toContain("時段不同");
    expect(tankProduction?.sourceUrl).toContain("EDB_Military");
    const hkPopulation = additions.find((ds) => ds.id === "stat-exp-hk-population-1941-1945");
    expect(hkPopulation?.chartData.series[0].values).toEqual([1639000, 600000]);
    expect(hkPopulation?.sourceNote).toContain("估計");
  });

  it("第三階段擴充的 113 組歷史統計涵蓋五課題、保留來源並與數表一致", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-exp2-"));
    expect(additions).toHaveLength(113);
    expect(new Set(additions.map((ds) => ds.id)).size).toBe(additions.length);
    const byTopic = additions.reduce<Record<string, number>>((acc, ds) => {
      acc[ds.topicId] = (acc[ds.topicId] ?? 0) + 1;
      return acc;
    }, {});
    for (const topicId of ["hs-topic-1", "hs-topic-2", "hs-topic-3", "hs-topic-4", "hs-topic-5"]) {
      expect(byTopic[topicId] ?? 0).toBeGreaterThanOrEqual(4);
    }
    for (const ds of additions) {
      expect(ds.sourceNote?.trim()).toBeTruthy();
      expect(ds.historicalContextNote.trim()).not.toBe("");
      expect(ds.suggestedQuestionAngles.length).toBeGreaterThan(0);
      if (ds.sourceUrl) expect(ds.sourceUrl).toMatch(/^https:\/\//);
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((series, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(series.values);
      });
    }
    const aircraft = additions.find((ds) => ds.id === "stat-exp2-wa-ww2-aircraft-production");
    expect(aircraft?.chartData.series[0].values).toEqual([354750, 157261, 131549, 119371, 76320, 11122, 5276]);
    expect(aircraft?.sourceNote).toContain("機種");
    const lendLease = additions.find((ds) => ds.id === "stat-exp2-wa-lend-lease-aid");
    expect(lendLease?.chartData.series[0].values).toEqual([31.4, 11.3, 3.2, 1.6, 2.6]);
    expect(lendLease?.sourceNote).toContain("名義美元");
    const grain = additions.find((ds) => ds.id === "stat-exp2-cn-grain-output-1957-1961");
    expect(grain?.chartData.series[0].values).toEqual([195.05, 197.66, 169.69, 143.86, 136.51]);
    expect(grain?.sourceNote).toContain("糧食");
    const nuclear = additions.find((ds) => ds.id === "stat-exp2-wa-nuclear-warheads-1945-1990");
    expect(nuclear?.chartData.series[0].values).toEqual([2, 299, 2422, 18638, 31139, 26008, 27519, 24104, 23368, 21392]);
    expect(nuclear?.sourceNote).toContain("估算");
  });

  it("第四階段 36 組 WDI 統計涵蓋五課題，年份、來源及表圖數據一致", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-exp3-"));
    expect(additions).toHaveLength(36);
    expect(new Set(additions.map((ds) => ds.id)).size).toBe(additions.length);
    const byTopic = additions.reduce<Record<string, number>>((acc, ds) => {
      acc[ds.topicId] = (acc[ds.topicId] ?? 0) + 1;
      return acc;
    }, {});
    expect(byTopic).toEqual({
      "hs-topic-1": 8,
      "hs-topic-2": 8,
      "hs-topic-3": 8,
      "hs-topic-4": 2,
      "hs-topic-5": 10,
    });
    for (const ds of additions) {
      expect(ds.provenance).toContain("世界銀行");
      expect(ds.sourceUrl).toMatch(/^https:\/\/data\.worldbank\.org\/indicator\//);
      expect(ds.sourceNote).toContain("WDI");
      expect(ds.sourceNote).toContain("不能由相關性直接推斷因果");
      expect(ds.yearRange).toMatch(/^19[6-9]\d–19\d\d$/);
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((series, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(series.values);
      });
    }
  });

  it("第五階段 3 組 WDI 軍事統計保留 API 數值、來源及指標口徑", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-exp4-"));
    expect(additions).toHaveLength(3);
    expect(additions.every((ds) => ds.topicId === "hs-topic-4")).toBe(true);

    const expenditure = additions.find((ds) => ds.id === "stat-exp4-military-expenditure-current-usd");
    expect(expenditure?.chartData.series.map((series) => series.values)).toEqual([
      [47.3, 83.4, 143.7, 325.1, 288],
      [5.1, 6.8, 28.4, 43.5, 38.6],
      [0.5, 1.6, 9.7, 28.8, 44],
    ]);
    expect(expenditure?.sourceNote).toContain("現價美元");

    const governmentShare = additions.find((ds) => ds.id === "stat-exp4-military-expenditure-government-share");
    expect(governmentShare?.chartData.categories).toEqual(["1990", "1992", "1994", "1996"]);
    expect(governmentShare?.sourceNote).toContain("一般政府開支而非 GDP");

    const personnel = additions.find((ds) => ds.id === "stat-exp4-armed-forces-labor-force-share");
    expect(personnel?.chartData.series[0]?.values).toEqual([1.71, 1.47, 1.28, 1.13]);
    expect(personnel?.sourceNote).toContain("勞動力");

    for (const ds of additions) {
      expect(ds.sourceUrl).toMatch(/^https:\/\/data\.worldbank\.org\/indicator\//);
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((series, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(series.values);
      });
    }
  });

  it("新增人口、教育與軍費資料保留口徑及來源", () => {
    const datasets = HKDSE_VERIFIED_HISTORICAL_STATS;
    const school = datasets.find((ds) => ds.id === "stat-social-hk-cn-school");
    expect(school?.chartData.series.map((s) => s.values)).toEqual([
      [35.93, 59, 87, 95],
      [32.9, 68.19, 68.19, 80.44],
    ]);
    expect(school?.sourceNote).toContain("調整後毛入學率");
    const military = datasets.find((ds) => ds.id === "stat-social-war-us-jp-military");
    expect(military?.chartData.series.map((s) => s.values)).toEqual([
      [8.99, 8.03, 5.15, 5.61],
      [1.08, 0.77, 0.91, 0.94],
    ]);
    expect(military?.sourceNote).toContain("並非軍費總額");
    expect(datasets.find((ds) => ds.id === "stat-social-hk-population-un")?.chartData.series[0].values[0]).toBe(1978347);
    expect(datasets.find((ds) => ds.id === "stat-social-coop-world-child")?.sourceNote).toContain("不能單憑");
  });

  it("戰前及戰時數據保留模型不確定性和歷史估算口徑", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter(
      (ds) => ds.id.startsWith("stat-social-early-"),
    );
    expect(additions).toHaveLength(23);
    expect(new Set(additions.map((ds) => ds.topicId)).size).toBe(5);
    const military = additions.find((ds) => ds.id === "stat-social-early-war-ww1-military");
    expect(military?.chartData.categories).toEqual(["1910", "1913", "1914", "1918", "1920"]);
    expect(military?.chartData.series[1].values).toEqual([2.07, 2.44, 8.2, 48.44, 1.4]);
    expect(military?.sourceNote).toContain("只列點估計");
    const population = additions.find((ds) => ds.id === "stat-social-early-hk-population");
    expect(population?.chartData.series[0].values).toEqual([310869, 445944, 639683, 825680, 1746891]);
    expect(population?.sourceNote).toContain("歷史人口估計");
  });

  it("疫苗及臭氧數據區分估計比例和相對指數", () => {
    const datasets = HKDSE_VERIFIED_HISTORICAL_STATS;
    const vaccine = datasets.find((ds) => ds.id === "stat-social-health-world-measles");
    expect(vaccine?.chartData.series[0].values).toEqual([16, 46, 73, 73, 71]);
    expect(vaccine?.sourceNote).toContain("並非疾病發生率");
    const ozone = datasets.find((ds) => ds.id === "stat-social-environment-compare-ozone");
    expect(ozone?.chartData.series[0].values).toEqual([100, 128.18, 237.3, 195.21, 66.93, 45.94]);
    expect(ozone?.sourceNote).toContain("不能以指數比較實際消耗規模");
  });

  it("食物、老年人口和軍事人員資料保留統計口徑", () => {
    const datasets = HKDSE_VERIFIED_HISTORICAL_STATS;
    const food = datasets.find((ds) => ds.id === "stat-social-food-cn");
    expect(food?.chartData.series[0].values).toEqual([1426.08, 1820.44, 2147.95, 2529.43, 2831.55]);
    expect(food?.sourceNote).toContain("並非實際攝取量");
    const older = datasets.find((ds) => ds.id === "stat-social-older-hk");
    expect(older?.chartData.series[0].values).toEqual([49199, 84407, 155831, 318312, 479089]);
    expect(older?.sourceNote).toContain("並非佔總人口的比例");
    const military = datasets.find((ds) => ds.id === "stat-social-personnel-europe");
    expect(military?.chartData.series[2].values).toEqual([673000, 859000, 862000, 8000000, 114000]);
    expect(military?.sourceNote).toContain("每年 1 月 1 日");
    for (const ds of datasets.filter((item) => /^stat-social-(food|older|personnel)-/.test(item.id))) {
      expect(ds.tableData.rows).toEqual(ds.chartData.categories.map((year, index) => [
        year,
        ...ds.chartData.series.map((series) => String(series.values[index])),
      ]));
    }
  });

  it("能源、識字、互聯網及地區天花資料保留來源局限", () => {
    const datasets = HKDSE_VERIFIED_HISTORICAL_STATS;
    const coal = datasets.find((ds) => ds.id === "stat-social-coal-uk-de");
    expect(coal?.chartData.series[1].values).toEqual([923.58, 1167.71, 934.57, 1075.81, 1399.55]);
    expect(coal?.sourceNote).toContain("並非重量");
    const internet = datasets.find((ds) => ds.id === "stat-social-internet-cn");
    expect(internet?.chartData.series[0].values).toEqual([0.03, 0.17, 0.71, 1.78]);
    expect(internet?.sourceNote).toContain("過去三個月");
    const literacy = datasets.find((ds) => ds.id === "stat-social-literacy-cn");
    expect(literacy?.chartData.categories).toEqual(["1982", "1990", "2000"]);
    expect(literacy?.sourceNote).toContain("15 歲及以上");
    const smallpox = datasets.find((ds) => ds.id === "stat-social-regional-pox-africa");
    expect(smallpox?.chartData.series[0].values).toEqual([28337, 15427, 41328, 17987, 2609, 3234]);
    expect(smallpox?.sourceNote).toContain("呈報零宗不必然代表沒有病例");
  });

  it("通訊及世界貿易資料保留訂用數與指數口徑", () => {
    const phone = HKDSE_VERIFIED_HISTORICAL_STATS.find((ds) => ds.id === "stat-social-phone-hk");
    expect(phone?.chartData.series[0].values).toEqual([79145, 473000, 1278866, 2474998, 3925843]);
    expect(phone?.sourceNote).toContain("並非使用人數");
    const trade = HKDSE_VERIFIED_HISTORICAL_STATS.find((ds) => ds.id === "stat-social-trade-volume-long");
    expect(trade?.chartData.series[0].values).toEqual([41.83, 55.5, 47.82, 50.02, 238.2, 582.59]);
    expect(trade?.sourceNote).toContain("1939–1949 年缺值");
  });

  it("粗鋼、發電及旅遊資料保留單位、來源及比較限制", () => {
    const datasets = HKDSE_VERIFIED_HISTORICAL_STATS;
    const steel = datasets.find((ds) => ds.id === "stat-social-steel-cn-jp");
    expect(steel?.chartData.series.map((series) => series.values)).toEqual([
      [18000000, 37120000, 66350000, 127236100],
      [93322000, 111395000, 110331331, 106444468],
    ]);
    expect(steel?.sourceUrl).toContain("mineral=steel");
    expect(steel?.sourceNote).toContain("並非鋼材消耗量");
    const power = datasets.find((ds) => ds.id === "stat-social-electricity-war-world");
    expect(power?.chartData.series[0].values).toEqual([116.38, 282.87, 493.81, 604.18, 946.84]);
    expect(power?.sourceNote).toContain("歷史重建估計");
    const tourism = datasets.find((ds) => ds.id === "stat-social-tourism-hk");
    expect(tourism?.chartData.series[0].values).toEqual([8007000, 9983000, 8200000, 7137000, 7837000, 8814000]);
    expect(tourism?.sourceNote).toContain("同一人多次到訪會重複計算");
    expect(tourism?.sourceNote).toContain("不可直接相加");
    const latePower = datasets.find((ds) => ds.id === "stat-social-electricity-cn-jp-late");
    expect(latePower?.chartData.series.map((series) => series.values)).toEqual([
      [621.2, 753.94, 927.8, 1081.31, 1167, 1355.6],
      [881.5, 916.79, 984.49, 1029.86, 1059.66, 1099.67],
    ]);
    const europeanTourism = datasets.find((ds) => ds.id === "stat-social-tourism-fr-uk");
    expect(europeanTourism?.chartData.series[1].values).toEqual([21719000, 22936000, 23215000, 23710000, 23341000, 23212000]);
  });

  it("已核實具體圖像的中文譯註可供學生查看並保存，未知來源不套用", async () => {
    const filename = '"Bundles for Berlin More Production!" War Production Board poster, U. S Government Printing Office, 1942 (Melbourne Brindle).jpg';
    const url = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename).replace(/%20/g, "_")}`;
    expect(findCuratedImageTextTranslation(url)).toContain("增加生產");
    expect(findCuratedImageTextTranslation(url.replace("commons.wikimedia.org", "example.com"))).toBeUndefined();
    expect(findCuratedImageTextTranslation("https://commons.wikimedia.org/wiki/File:Another.jpg")).toBeUndefined();
    expect(findCuratedImageTextTranslation("not a URL")).toBeUndefined();
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const locator = await resolveStorageProvider().save("dbq-assets/translation-test.png", bytes);
    createDbqAssetRecord({ id: "translation-test", promptId: null, storageLocator: locator, mimeType: "image/png", altText: "戰時生產海報" });
    const media = createDbqMediaItem({
      stage: "senior", topicId: "hs-topic-4", sourceType: "poster",
      title: "戰時生產海報", provenance: "Wikimedia Commons", assetId: "translation-test",
      sourceUrl: url, originType: "wikimedia-public-domain", verifiedForStudents: true,
    });
    const outcome = await generateDbqPromptDraft({
      stage: "senior", topicId: "hs-topic-4", skillType: "clue-inference",
      attachedMediaIds: [media.id], useWebSources: false,
      actorEmail: "student:translation-test", status: "published", enforceDistributableMaterialsOnly: true,
    });
    const source = outcome.prompt.sources[0];
    expect(source.imageTextTranslation).toContain("增加生產");
    expect(resolveDbqSourceDisplay(source).showImageTextTranslation).toBe(true);
    expect(resolveDbqSourceDisplay(source, { imageFailed: true }).showImageTextTranslation).toBe(false);
    expect(getDbqPromptInternal(outcome.prompt.id)?.sources[0].imageTextTranslation).toBe(source.imageTextTranslation);
    expect(getPublishedDbqPromptForStudent(outcome.prompt.id, "translation-test")?.sources[0].imageTextTranslation).toBe(source.imageTextTranslation);
  });

  it.each([
    { visionFails: false, curated: false },
    { visionFails: true, curated: false },
    { visionFails: false, curated: true },
  ])("譯註須來自實圖或精確索引：$visionFails / $curated", async ({ visionFails, curated }) => {
    vi.stubEnv("LLM_PROVIDER", "openai-compatible");
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_BASE_URL", "https://llm.test.invalid");
    vi.stubEnv("LLM_ALLOW_MOCK_FALLBACK", "false");
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const locator = await resolveStorageProvider().save("dbq-assets/vision-translation.png", bytes);
    createDbqAssetRecord({ id: "vision-translation", promptId: null, storageLocator: locator, mimeType: "image/png", altText: "測試海報" });
    const media = createDbqMediaItem({
      stage: "senior", topicId: "hs-topic-4", sourceType: "poster",
      title: "測試海報", provenance: "測試", assetId: "vision-translation",
      ...(curated ? { sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent('"Bundles for Berlin More Production!" War Production Board poster, U. S Government Printing Office, 1942 (Melbourne Brindle).jpg')}` } : {}),
      verifiedForStudents: true,
    });
    const template = STARTER_DBQ_PROMPTS.find(
      (prompt) => prompt.stage === "senior" && prompt.topicId === "hs-topic-4" && prompt.sources.length >= 2 && prompt.subQuestions.length === 3,
    )!;
    const aiPayload = {
      ...template,
      sources: [
        {
          label: "資料 A",
          title: "測試海報",
          provenance: "測試",
          sourceType: "poster",
          content:
            "海報畫面描繪工廠工人與戰時生產標語，背景可見廠房煙囪與運輸車輛，反映戰時動員社會投入軍需生產的宣傳信息。",
          imageTextTranslation: "實圖譯文",
        },
        {
          label: "資料 B",
          title: "文字資料",
          provenance: "測試",
          sourceType: "text",
          content:
            "這是一則用於測試圖片譯註顯示規則的文字史料節錄，內容說明戰時生產動員、政府宣傳與社會回應，並提供不同群體的觀點與立場作分析；同時交代政策背景、推行過程及歷史影響。",
          imageTextTranslation: "不應顯示",
        },
      ],
    };
    const response = () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(aiPayload) } }] }), {
      status: 200, headers: { "content-type": "application/json" },
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    if (visionFails) fetchMock.mockResolvedValueOnce(new Response("failed", { status: 400 }));
    fetchMock.mockImplementation(async () => response());
    const outcome = await generateDbqPromptDraft({
      stage: "senior", topicId: "hs-topic-4", skillType: "clue-inference",
      attachedMediaIds: [media.id], useWebSources: false, actorEmail: "teacher@school.edu.hk",
    });
    if (curated) expect(outcome.prompt.sources[0].imageTextTranslation).toContain("增加生產");
    else expect(outcome.prompt.sources[0].imageTextTranslation).toBe(visionFails ? undefined : "實圖譯文");
    expect(outcome.prompt.sources[1].imageTextTranslation).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(visionFails ? 2 : 1);
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(firstBody.messages[1].content.some((part: { type: string }) => part.type === "image_url")).toBe(true);
    if (visionFails) {
      const secondBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
      expect(typeof secondBody.messages[1].content).toBe("string");
    }
  });

  it("具體公有領域圖像索引覆蓋五課題，並以檔案名稱精確查找", async () => {
    const files = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-"));
    expect(files).toHaveLength(918);
    expect(new Set(files.map((item) => item.topicId)).size).toBe(5);
    expect(new Set(files.map((item) => item.searchQuery)).size).toBe(files.length);
    expect(files.find((item) => item.id === "vis-file-war-portuguese-peace")).toMatchObject({
      sourceType: "cartoon",
      searchQuery: "File:A Paz - O Século Cómico (30Jun1919).png",
    });
    expect(files.find((item) => item.id === "vis-file-cn-ww2-allied-friend")).toMatchObject({
      topicId: "hs-topic-2",
      sourceType: "poster",
    });
    expect(files.find((item) => item.id === "vis-file-jp-surrender")?.searchQuery)
      .toBe("File:Surrender of Japan - USS Missouri.jpg");
    const posterTitle = '"Bonds Build Ships^- Buy War Bonds" - NARA - 514008.jpg';
    expect(findCuratedImageTextTranslation(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(posterTitle)}`))
      .toContain("購買戰爭債券");
    const newPosterTitle = "4 minute men, a message from the government at Washington LCCN2003652827.jpg";
    expect(findCuratedImageTextTranslation(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(newPosterTitle)}`))
      .toContain("四分鐘演說者");
    const chinaCartoonTitle = "China safe - for the present - J.S. Pughe. LCCN2010651587.jpg";
    expect(findCuratedImageTextTranslation(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(chinaCartoonTitle)}`))
      .toContain("中國暫時安全");
    const chinaTradeTitle = "As to China - J.S. Pughe. LCCN2010651571.jpg";
    expect(findCuratedImageTextTranslation(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(chinaTradeTitle)}`))
      .toContain("對華貿易");
    const japanCartoonTitle = "Bushnell cartoon about the Japanese victory over the Russian fleet at Port Arthur.jpg";
    expect(findCuratedImageTextTranslation(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(japanCartoonTitle)}`))
      .toContain("波羅的海艦隊");
    const search = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ query: { pages: { "123": {
        pageid: 123,
        title: "File:Jalta 1945.jpg",
        imageinfo: [{
          mime: "image/jpeg",
          url: "https://upload.wikimedia.org/wikipedia/commons/yalta.jpg",
          thumburl: "https://thumb.wikimedia.org/wikipedia/commons/yalta.jpg",
          descriptionurl: "https://commons.wikimedia.org/wiki/File:Jalta_1945.jpg",
          extmetadata: { LicenseShortName: { value: "Public domain" } },
        }],
      } } } }), { status: 200 }),
    );
    const result = await searchWikimediaPublicDomainImages({ query: "File:Jalta 1945.jpg" });
    expect(search).toHaveBeenCalledTimes(1);
    const url = new URL(String(search.mock.calls[0][0]));
    expect(url.searchParams.get("titles")).toBe("File:Jalta 1945.jpg");
    expect(url.searchParams.get("iiurlwidth")).toBe("1920");
    expect(url.searchParams.has("generator")).toBe(false);
    expect(result[0].imageUrl).toContain("thumb.wikimedia.org");
    search.mockResolvedValueOnce(new Response(JSON.stringify({ query: { pages: { "123": {
      pageid: 123,
      title: "File:Jalta 1945.jpg",
      imageinfo: [{
        mime: "image/jpeg",
        url: "https://upload.wikimedia.org/wikipedia/commons/yalta.jpg",
        descriptionurl: "https://commons.wikimedia.org/wiki/File:Jalta_1945.jpg",
        extmetadata: { LicenseShortName: { value: "CC BY 4.0" } },
      }],
    } } } }), { status: 200 }));
    expect(await searchWikimediaPublicDomainImages({ query: "File:Jalta 1945.jpg" })).toEqual([]);
  });

  it("第二階段擴充的 193 項具體公有領域圖像涵蓋政治漫畫、宣傳海報、照片及地圖", () => {
    const expanded = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-exp-"));
    expect(expanded).toHaveLength(193);
    expect(new Set(expanded.map((item) => item.id)).size).toBe(expanded.length);
    expect(new Set(expanded.map((item) => item.topicId)).size).toBe(5);
    for (const item of expanded) {
      expect(item.provider).toBe("wikimedia");
      expect(item.searchQuery).toMatch(/^File:.+\.(?:jpe?g|png)$/i);
      expect(item.rightsNote).toMatch(/public domain|cc0/i);
      expect(item.visualSummaryZh.trim().length).toBeGreaterThan(10);
      expect(item.suggestedDbqAngles.length).toBeGreaterThan(0);
    }
    expect(expanded.filter((item) => item.sourceType === "cartoon").length).toBeGreaterThanOrEqual(20);
    expect(expanded.filter((item) => item.sourceType === "poster").length).toBeGreaterThanOrEqual(90);
    expect(expanded.filter((item) => item.sourceType === "map").length).toBeGreaterThanOrEqual(5);
    expect(expanded.find((item) => item.id === "vis-file-exp-hk-battle-map-1941")).toMatchObject({
      topicId: "hs-topic-1",
      sourceType: "map",
      searchQuery: "File:Hong Kong 18-25 December 1941.jpg",
    });
    expect(expanded.find((item) => item.id === "vis-file-exp-ww1-cartoon-der-stanker")).toMatchObject({
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      searchQuery: "File:Der Stänker.png",
    });
    expect(findCuratedImageTextTranslation(
      `https://commons.wikimedia.org/wiki/File:${encodeURIComponent("HK Industrial Safety Poster (keep clean) 1955.jpg")}`,
    )).toContain("保持地面清潔");
    const files = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-"));
    expect(new Set(files.map((item) => item.searchQuery)).size).toBe(files.length);
  });

  it("第三階段擴充的 274 項具體公有領域圖像以政治漫畫、宣傳海報、照片及地圖為主", () => {
    const expanded = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-exp2-"));
    expect(expanded).toHaveLength(274);
    expect(new Set(expanded.map((item) => item.id)).size).toBe(expanded.length);
    expect(new Set(expanded.map((item) => item.topicId)).size).toBe(5);
    expect(new Set(expanded.map((item) => item.searchQuery)).size).toBe(expanded.length);
    for (const item of expanded) {
      expect(item.provider).toBe("wikimedia");
      expect(item.searchQuery).toMatch(/^File:.+\.(?:jpe?g|png|gif|webp)$/i);
      expect(item.searchQuery.length).toBeLessThanOrEqual(260);
      expect(item.rightsNote).toMatch(/public domain|cc0/i);
      expect(item.visualSummaryZh.trim().length).toBeGreaterThan(10);
      expect(item.suggestedDbqAngles.length).toBeGreaterThan(0);
    }
    expect(expanded.filter((item) => item.sourceType === "cartoon").length).toBeGreaterThanOrEqual(40);
    expect(expanded.filter((item) => item.sourceType === "poster").length).toBeGreaterThanOrEqual(60);
    expect(expanded.filter((item) => item.sourceType === "photo").length).toBeGreaterThanOrEqual(120);
    expect(expanded.filter((item) => item.sourceType === "map").length).toBeGreaterThanOrEqual(20);
    expect(expanded.find((item) => item.id === "vis-file-exp2-league-punch-overweighted-1919")).toMatchObject({
      topicId: "hs-topic-5",
      sourceType: "cartoon",
      searchQuery: "File:Punch dove and branch.png",
    });
    expect(expanded.find((item) => item.id === "vis-file-exp2-ww1-serbien-muss-sterbien-1914")).toMatchObject({
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      searchQuery: "File:Serbien muss sterbien.jpg",
    });
    expect(expanded.find((item) => item.id === "vis-file-exp2-ww1-satirical-europe-map-1914")).toMatchObject({
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      searchQuery: "File:Satyrische Europa Karte Weltkrieg 1914 - Zeichnung v. Entwurf, E. Zimmermann, Hamburg, 6. LCCN2009631644.jpg",
    });
  });

  it("第四階段擴充的 170 項具體圖像有唯一 Commons 檔案、合資格授權及正確類型", () => {
    const expanded = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-exp3-"));
    expect(expanded).toHaveLength(170);
    expect(new Set(expanded.map((item) => item.id)).size).toBe(expanded.length);
    expect(new Set(expanded.map((item) => item.searchQuery)).size).toBe(expanded.length);
    expect(expanded.every((item) => item.searchQuery.startsWith("File:"))).toBe(true);
    expect(expanded.every((item) => /Public domain|CC0/.test(item.rightsNote))).toBe(true);
    expect(expanded.every((item) => !/(?:18|20)\d{2} 年/.test(item.yearLabel))).toBe(true);
    expect(expanded.reduce<Record<string, number>>((counts, item) => {
      counts[item.sourceType] = (counts[item.sourceType] ?? 0) + 1;
      return counts;
    }, {})).toEqual({ poster: 45, photo: 25, cartoon: 28, chart: 1, map: 71 });
    expect(expanded.filter((item) => item.topicId === "hs-topic-4")).toHaveLength(143);
    expect(expanded.filter((item) => item.topicId === "hs-topic-5")).toHaveLength(27);
    expect(expanded.find((item) => item.searchQuery === "File:Europa 1914-mobilisatie.GIF")).toMatchObject({
      sourceType: "chart",
      yearLabel: "1914 年",
    });
  });

  it("第五階段新增 60 張中日戰爭與國共內戰地圖索引", () => {
    const expanded = HKDSE_HISTORICAL_VISUAL_CATALOG.filter((item) => item.id.startsWith("vis-file-exp4-"));
    expect(expanded).toHaveLength(60);
    expect(new Set(expanded.map((item) => item.id)).size).toBe(expanded.length);
    expect(new Set(expanded.map((item) => item.searchQuery)).size).toBe(expanded.length);
    expect(expanded.every((item) => item.sourceType === "map")).toBe(true);
    expect(expanded.every((item) => /Public domain|CC0/.test(item.rightsNote))).toBe(true);
    expect(new Set(expanded.map((item) => item.topicId))).toEqual(new Set(["hs-topic-2", "hs-topic-3"]));
    expect(expanded.some((item) => item.searchQuery === "File:Communist China 14 December 1949 - DPLA - 96c46fc755f7c2c9d8637659fe17a37f.jpg")).toBe(true);
    expect(expanded.some((item) => item.searchQuery === "File:Map of the Battle of Nanshan.jpg")).toBe(true);
  });

  it("初中與高中重疊課題按子範圍精準共用已核實統計、圖像索引及跨階段素材", () => {
    expect(relatedTopicIds("topic-8")).toEqual(["topic-8"]);
    expect(relatedTopicIds("topic-9")).toEqual(["topic-9", "hs-topic-4"]);
    expect(relatedTopicIds("hs-topic-4")).toEqual(["hs-topic-4", "topic-9", "topic-10"]);
    expect(relatedStageTopicPairs("junior", "topic-9")).toEqual([
      { stage: "junior", topicId: "topic-9" },
      { stage: "senior", topicId: "hs-topic-4" },
    ]);

    // topic-8 不再共用 hs-topic-1 的 20 世紀統計或圖像
    expect(findVerifiedStatsForTopic("topic-8")).toHaveLength(0);
    expect(listCuratedVisualsForTopic("topic-8")).toHaveLength(0);

    // topic-9 僅共用兩次大戰子集，排除冷戰
    const topic9Stats = findVerifiedStatsForTopic("topic-9");
    const hs4Stats = findVerifiedStatsForTopic("hs-topic-4");
    expect(topic9Stats.length).toBeGreaterThan(30);
    expect(topic9Stats.length).toBeLessThan(hs4Stats.length);
    expect(topic9Stats.some((ds) => ds.id === "stat-war-battle-deaths-project-mars")).toBe(true);
    expect(listCuratedVisualsForTopic("topic-9").some((item) => item.id === "vis-file-exp2-ww1-serbien-muss-sterbien-1914")).toBe(true);

    // topic-10 僅共用冷戰子集
    const topic10Stats = findVerifiedStatsForTopic("topic-10");
    expect(topic10Stats.length).toBeGreaterThan(15);
    expect(topic10Stats.length).toBeLessThan(hs4Stats.length);
    expect(topic10Stats.some((ds) => ds.id === "stat-war-battle-deaths-project-mars")).toBe(false);

    // topic-11 共用全球／聯合國協作，排除 5.1 歐洲經濟統合（如馬歇爾計劃）
    const topic11Stats = findVerifiedStatsForTopic("topic-11");
    expect(topic11Stats.length).toBeGreaterThan(100);
    expect(topic11Stats.some((ds) => ds.id === "stat-exp2-wa-marshall-plan-aid")).toBe(false);

    // topic-12 完整共用 hs-topic-1
    expect(listCuratedVisualsForTopic("topic-12").length).toBe(listCuratedVisualsForTopic("hs-topic-1").length);
    expect(listCuratedVisualsForTopic("topic-12").some((item) => item.id.startsWith("vis-file-exp2-"))).toBe(true);
  });

  it("Wikimedia API 的錯誤會明確回報", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ error: { info: "Search temporarily unavailable" } }),
      { status: 200 },
    ));
    await expect(searchWikimediaPublicDomainImages({ query: "Berlin" }))
      .rejects.toThrow("Search temporarily unavailable");
  });

  it("精確查找保留超過一般搜尋長度的完整 Commons 檔名", async () => {
    const item = HKDSE_HISTORICAL_VISUAL_CATALOG.find((entry) => entry.id === "vis-file-jp-russo-yamato");
    expect(item?.searchQuery.length).toBeGreaterThan(200);
    if (!item) throw new Error("缺少日俄戰爭漫畫索引");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ query: { pages: {} } }), { status: 200 }),
    );
    await searchWikimediaPublicDomainImages({ query: item.searchQuery });
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("titles")).toBe(item.searchQuery);
    await expect(searchWikimediaPublicDomainImages({ query: `File:${"a".repeat(256)}` }))
      .rejects.toThrow("檔案名稱過長");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("兩次大戰戰死數保留原始估計與統計範圍", () => {
    const data = HKDSE_VERIFIED_HISTORICAL_STATS.find((item) => item.id === "stat-war-battle-deaths-project-mars");
    expect(data?.chartData.series[0].values).toEqual([7107951, 21058660]);
    expect(data?.sourceNote).toContain("不包括平民死亡");
    expect(data?.sourceUrl).toContain("deaths-in-wars-by-war-1800-2011-bar-chart");
  });

  it("香港普查新增數據保留原始數值與範圍", () => {
    const industry = HKDSE_VERIFIED_HISTORICAL_STATS.find((item) => item.id === "stat-hk-manufacturing-sectors-1971");
    expect(industry?.chartData.series[0].values).toEqual([303746, 89276, 58782, 56075, 19761, 18490, 18014]);
    expect(industry?.sourceNote).toContain("並非全部製造業");
    const population = HKDSE_VERIFIED_HISTORICAL_STATS.find((item) => item.id === "stat-hk-population-regions-1981-1991");
    expect(population?.chartData.series.map((series) => series.values)).toEqual([
      [1215700, 2515400, 1329000],
      [1251000, 2030700, 2374800],
    ]);
    expect(population?.sourceNote).toContain("不包括水上人口");
  });

  it("新普查及戰時生產數據保留口徑和不同統計時段", () => {
    const ids = [
      "stat-hk-manufacturing-size-1971",
      "stat-hk-manufacturing-sex-1971",
      "stat-hk-household-tenure-1981-1986",
      "stat-ww2-armoured-production-edb",
    ];
    const datasets = ids.map((id) => {
      const dataset = HKDSE_VERIFIED_HISTORICAL_STATS.find((item) => item.id === id);
      if (!dataset) throw new Error(`缺少數據：${id}`);
      return dataset;
    });
    for (const dataset of datasets) {
      expect(dataset.tableData.rows.map((row) => row[0])).toEqual(dataset.chartData.categories);
      dataset.chartData.series.forEach((series, index) => {
        expect(dataset.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(series.values);
      });
    }
    expect(datasets[0].chartData.series.map((series) => series.values)).toEqual([[62.7, 9.1], [11.6, 66.5]]);
    expect(datasets[0].sourceNote).toContain("分母不同");
    expect(datasets[1].chartData.series[0].values).toEqual([332818, 338490]);
    expect(datasets[2].chartData.series.map((series) => series.values)).toEqual([[27.9, 44, 5.6, 11.7], [35.1, 45.4, 5.9, 5.1]]);
    expect(datasets[2].sourceNote).toContain("樣本調查");
    expect(datasets[3].chartData.series[0].values).toEqual([46000, 99000]);
    expect(datasets[3].sourceNote).toContain("兩段長度及終點不同");
    expect(datasets[3].chartData.categories).toEqual(["德國（1939–1945 年 5 月）", "美國（1941 年 12 月–1945 年 8 月）"]);
  });

  it("香港地區人口數據按焦點出題並保存來源及統計範圍", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "香港主要地區居住人口（1981 及 1991）",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = getDbqPromptInternal(outcome.prompt.id)?.sources.find(
      (item) => item.sourceType === "table",
    );
    expect(source?.title).toBe("香港主要地區居住人口（1981 及 1991）");
    expect(source?.sourceUrl).toContain("B11200731991");
    expect(source?.sourceNote).toContain("不包括水上人口");
    expect(source?.tableData?.rows).toContainEqual(["新界", "1329000", "2374800"]);
  });

  it("新增時序數據不會被誤畫為圓餅圖", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-5",
      skillType: "source-and-knowledge",
      preferredDataFormat: "pie",
      customFocus: "全球呈報天花病例（1950–1980）",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = outcome.prompt.sources.find((item) => item.sourceType === "chart");
    expect(source?.chartData?.chartType).toBe("line");
    expect(source?.chartData?.series[0].values).toEqual([426006, 67146, 33706, 0]);
    expect(source?.sourceUrl).toContain("global-smallpox-cases");
    expect(source?.sourceNote).toContain("通報不完整");
    const savedSource = getDbqPromptInternal(outcome.prompt.id)?.sources.find(
      (item) => item.sourceType === "chart",
    );
    expect(savedSource?.sourceNote).toBe(source?.sourceNote);
  });

  it("新教育數據能按焦點生成並保存來源和口徑", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "香港與中國小學適齡入學比例（1950–1980）",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = getDbqPromptInternal(outcome.prompt.id)?.sources.find(
      (item) => item.sourceType === "table",
    );
    expect(source?.title).toBe("香港與中國小學適齡入學比例（1950–1980）");
    expect(source?.sourceUrl).toContain("primary-enrollment-selected-countries");
    expect(source?.sourceNote).toContain("調整後毛入學率");
    expect(source?.tableData?.rows[0]).toEqual(["1950", "35.93", "32.9"]);
  });

  it("一戰軍費模型估算能按焦點生成並保存不確定性說明", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "一戰前後英法德軍費佔 GDP 比率模型估算",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = getDbqPromptInternal(outcome.prompt.id)?.sources.find(
      (item) => item.sourceType === "table",
    );
    expect(source?.title).toBe("一戰前後英法德軍費佔 GDP 比率模型估算");
    expect(source?.sourceUrl).toContain("military-spending-as-a-share-of-gdp-gmsd");
    expect(source?.sourceNote).toContain("只列點估計");
    expect(source?.tableData?.rows[2]).toEqual(["1914", "7.83", "8.2", "8.83"]);
  });

  it("臭氧數據生成題目時保存指數基準與比較限制", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-5",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "世界受管制臭氧消耗物質消耗指數（1986–2010）",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = getDbqPromptInternal(outcome.prompt.id)?.sources.find(
      (item) => item.sourceType === "table",
    );
    expect(source?.sourceUrl).toContain("ozone-depleting-substances-index");
    expect(source?.sourceNote).toContain("不能以指數比較實際消耗規模");
    expect(source?.tableData?.rows[1]).toEqual(["1990", "75.07"]);
  });

  it("新增 Maddison 估算的表格、圖表與出處一致，並可按焦點檢索", () => {
    const additions = HKDSE_VERIFIED_HISTORICAL_STATS.filter((ds) => ds.id.startsWith("stat-maddison-"));
    expect(additions).toHaveLength(27);
    expect(new Set(additions.map((ds) => ds.topicId)).size).toBe(5);
    for (const ds of additions) {
      expect(ds.sourceUrl).toContain("ourworldindata.org");
      expect(ds.unit).toBe("2011 年國際元");
      expect(ds.historicalContextNote).toContain("估算");
      expect(ds.tableData.rows.map((row) => row[0])).toEqual(ds.chartData.categories);
      ds.chartData.series.forEach((s, index) => {
        expect(ds.tableData.rows.map((row) => Number(row[index + 1]))).toEqual(s.values);
      });
    }
    const focused = findVerifiedStatsForTopic("hs-topic-2", "改革開放前後中國人均產出估算");
    expect(focused[0].id).toBe("stat-maddison-china-reform");
    expect(focused[0].chartData.series[0].values).toEqual([1398, 1744, 1930, 2982]);
    const reconstruction = additions.find((ds) => ds.id === "stat-maddison-japan-germany-reconstruction");
    expect(reconstruction?.chartData.categories).toEqual(["1940", "1945", "1946", "1950", "1952", "1955", "1960"]);
    expect(reconstruction?.chartData.series[0].values).toEqual([4882.3984, 3677.67, 2771.37, 3062, 3724, 4417, 6354]);
    expect(reconstruction?.historicalContextNote).toContain("國界");
    const membership = HKDSE_VERIFIED_HISTORICAL_STATS.find((ds) => ds.id === "stat-coop-un-membership-1945-1995");
    expect(membership?.tableData.rows.find((row) => row[0] === "1965")?.[1]).toBe("117");
  });

  it("無自訂焦點時可選取不同統計資料；有焦點時維持相關度排序", () => {
    const matches = findVerifiedStatsForTopic("hs-topic-2");
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const offset = Math.floor(0.99 * matches.length);
    expect(selectVerifiedStatsForTopic("hs-topic-2")[0].id).toBe(matches[offset].id);
    expect(selectVerifiedStatsForTopic("hs-topic-2", "改革開放前後中國人均產出估算")[0].id)
      .toBe("stat-maddison-china-reform");
  });

  it("指定新數據出題時保留估算標題、來源及表格", async () => {
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-2",
      skillType: "source-and-knowledge",
      preferredDataFormat: "table",
      customFocus: "改革開放前後中國人均產出估算",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
    });
    const source = outcome.prompt.sources.find((item) => item.sourceType === "table");
    expect(source?.title).toBe("改革開放前後中國人均產出估算");
    expect(source?.sourceUrl).toContain("ourworldindata.org");
    expect(source?.tableData?.rows).toContainEqual(["1978", "1744"]);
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

  it("統計數據、5 題 DBQ 與 5 題論述題擴充、結構參考幂等寫入", () => {
    expect(HKDSE_VERIFIED_HISTORICAL_STATS).toHaveLength(542);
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
    expect(first.imported[0].title).toBe("Sample Hong Kong 1900");
    expect(first.imported[0].yearLabel).toBe("1900");
    expect(first.imported[0].verifiedForStudents).toBe(false);
    expect(first.skipped).toHaveLength(0);
    expect(first.failed).toHaveLength(0);

    getDb()
      .prepare("UPDATE dbq_media_library SET created_at = ?, verified_for_students = 1 WHERE id = ?")
      .run("2000-01-01T00:00:00.000Z", first.imported[0].id);
    for (let index = 0; index < 501; index += 1) {
      createDbqMediaItem({
        stage: "senior",
        topicId: "hs-topic-1",
        sourceType: "photo",
        title: `其他圖片 ${index}`,
        provenance: "測試館藏",
      });
    }

    const second = await batchImportCuratedPublicDomainVisuals({
      topicId: "hs-topic-1",
      limit: 2,
      delayMs: 0,
      createdBy: "teacher@school.edu.hk",
    });
    expect(second.imported).toHaveLength(0);
    expect(second.skipped).toHaveLength(2);
    expect(
      getDb()
        .prepare("SELECT verified_for_students FROM dbq_media_library WHERE id = ?")
        .get(first.imported[0].id),
    ).toEqual({ verified_for_students: 1 });

    vi.mocked(globalThis.fetch).mockClear();
    const laterBatch = await batchImportCuratedPublicDomainVisuals({
      topicId: "hs-topic-1",
      offset: 1,
      limit: 1,
      delayMs: 0,
      createdBy: "teacher@school.edu.hk",
    });
    expect(laterBatch.skipped).toHaveLength(1);
    expect(vi.mocked(globalThis.fetch).mock.calls[0][0].toString()).toMatch(/Des(?:\+|%20)Voeux/);

    vi.mocked(globalThis.fetch).mockClear();
    await batchImportCuratedPublicDomainVisuals({
      topicId: "hs-topic-1",
      exactFilesOnly: true,
      limit: 1,
      delayMs: 0,
      createdBy: "teacher@school.edu.hk",
    });
    const url = new URL(String(vi.mocked(globalThis.fetch).mock.calls[0][0]));
    expect(url.searchParams.get("titles")).toBe("File:City of Victoria, Hong Kong.jpg");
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
    const media = [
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
      ] satisfies Parameters<typeof pickVerifiedMediaForSubSkills>[0];
    const picked = pickVerifiedMediaForSubSkills(
      media,
      ["cartoon-reading"],
      "同盟制度與一戰爆發",
    );
    expect(picked?.id).toBe("m2");
    expect(
      pickVerifiedMediaForSubSkills(
        media,
        ["cartoon-reading"],
        "同盟制度與一戰爆發",
        "同盟制度",
      )?.id,
    ).toBe("m2");
    expect(
      pickVerifiedMediaForSubSkills(
        media,
        ["cartoon-reading"],
        "同盟制度與一戰爆發",
        "冷戰",
      ),
    ).toBeNull();
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    expect(pickVerifiedMediaForSubSkills(media, ["cartoon-reading"])?.id).toBe("m2");
  });
});
