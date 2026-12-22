import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as listDbqPrompts } from "@/app/api/dbq/prompts/route";
import { GET as getDbqPrompt } from "@/app/api/dbq/prompts/[promptId]/route";
import {
  coerceLooseChartData,
  inferChartDataFromSource,
} from "@/lib/dbq-chart-inference";
import {
  inferTableDataFromSource,
  resolveDbqSourceDisplay,
} from "@/lib/dbq-source-display";
import { tableToChartData } from "@/lib/dbq-table-parser";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  createDbqPrompt,
  ensureStarterDbqPrompts,
  getDbqPromptInternal,
} from "@/server/repositories/dbq";
import { STARTER_DBQ_PROMPTS } from "@/server/seed/dbq-starter-prompts";
import {
  generateDbqPromptDraft,
  normalizeGeneratedDbqPayload,
} from "@/server/services/dbq-generator";
import { freshTestDatabasePath } from "./test-database";

describe("DBQ 統計圖／示意圖數列推斷與 chartData 容錯正規化", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalDeepseekKey = process.env.DEEPSEEK_API_KEY;
  const originalLlmModel = process.env.LLM_MODEL;
  const originalTutorWebEnabled = process.env.TUTOR_WEB_SUPPLEMENT_ENABLED;
  const originalTutorWebMode = process.env.TUTOR_WEB_MODE;
  const originalTutorWebProvider = process.env.TUTOR_WEB_SEARCH_PROVIDER;
  const originalTutorWebApiKey = process.env.TUTOR_WEB_SEARCH_API_KEY;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-chart-infer");
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    process.env.LLM_PROVIDER = "mock";
    delete process.env.DEEPSEEK_API_KEY;
    delete process.env.LLM_MODEL;
    delete process.env.TUTOR_WEB_SUPPLEMENT_ENABLED;
    delete process.env.TUTOR_WEB_MODE;
    delete process.env.TUTOR_WEB_SEARCH_PROVIDER;
    delete process.env.TUTOR_WEB_SEARCH_API_KEY;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalAuthSecret;
    if (originalGoogleClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
    if (originalGoogleClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalGoogleClientSecret;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalDeepseekKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = originalDeepseekKey;
    if (originalLlmModel === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = originalLlmModel;
    if (originalTutorWebEnabled === undefined) delete process.env.TUTOR_WEB_SUPPLEMENT_ENABLED;
    else process.env.TUTOR_WEB_SUPPLEMENT_ENABLED = originalTutorWebEnabled;
    if (originalTutorWebMode === undefined) delete process.env.TUTOR_WEB_MODE;
    else process.env.TUTOR_WEB_MODE = originalTutorWebMode;
    if (originalTutorWebProvider === undefined) delete process.env.TUTOR_WEB_SEARCH_PROVIDER;
    else process.env.TUTOR_WEB_SEARCH_PROVIDER = originalTutorWebProvider;
    if (originalTutorWebApiKey === undefined) delete process.env.TUTOR_WEB_SEARCH_API_KEY;
    else process.env.TUTOR_WEB_SEARCH_API_KEY = originalTutorWebApiKey;
  });

  it("能從「戰後香港人口增長示意圖」行內文字自動抽出時間序列與單位並產生折線圖", () => {
    const chart = inferChartDataFromSource({
      title: "戰後香港人口增長示意圖",
      provenance: "改編自戰後香港人口統計概要",
      sourceType: "chart",
      content:
        "1945 年約 60 萬人，1950 年增至 220 萬人，1961 年突破 313 萬人，1971 年達 394 萬人。",
    });

    expect(chart).not.toBeNull();
    expect(chart?.chartType).toBe("line");
    expect(chart?.categories).toEqual(["1945年", "1950年", "1961年", "1971年"]);
    expect(chart?.series[0].values).toEqual([60, 220, 313, 394]);
    expect(chart?.unit).toBe("萬人");
  });

  it("能統一混用「原始大數」與「萬」的尺度（如 600,000 與 220萬）避免比例失真", () => {
    const chart = inferChartDataFromSource({
      title: "戰後香港人口增長趨勢圖",
      provenance: "校本統計資料",
      sourceType: "chart",
      content: "1945 年約 600,000 人，1950 年增至 220 萬人，1961 年達 313 萬人。",
    });

    expect(chart).not.toBeNull();
    expect(chart?.unit).toBe("萬人");
    expect(chart?.series[0].values).toEqual([60, 220, 313]);
  });

  it("支援多行「年份：數值」含正負百分比與雙系列對照", () => {
    const growthChart = inferChartDataFromSource({
      title: "1914–1931 年日本實質國民生產總值（GNP）年均增長率",
      provenance: "戰間期經濟統計",
      sourceType: "table",
      content: [
        "1914–1919 年（一戰時期）：年均增長約 +6.2%（紡織出口激增）",
        "1920–1929 年（戰後調整）：年均增長放緩至約 +2.4%",
        "1930–1931 年（大蕭條衝擊）：年均增長跌至約 -1.8%",
      ].join("\n"),
    });

    expect(growthChart).not.toBeNull();
    expect(growthChart?.chartType).toBe("line");
    expect(growthChart?.unit).toBe("%");
    expect(growthChart?.series[0].values).toEqual([6.2, 2.4, -1.8]);

    const navalChart = inferChartDataFromSource({
      title: "1906–1914 年英德無畏艦建造數量",
      provenance: "戰前海軍軍備統計",
      sourceType: "table",
      content: [
        "1906–1908 年：英國累計建造 6 艘，德國累計建造 4 艘。",
        "1909–1911 年：英國累計建造 18 艘，德國累計建造 13 艘。",
        "1912–1914 年：英國累計建造 29 艘，德國累計建造 17 艘。",
      ].join("\n"),
    });

    expect(navalChart).not.toBeNull();
    expect(navalChart?.chartType).toBe("bar");
    expect(navalChart?.unit).toBe("艘");
    expect(navalChart?.series).toEqual([
      { name: "英國", values: [6, 18, 29] },
      { name: "德國", values: [4, 13, 17] },
    ]);
  });

  it("支援全形｜分隔表格文字自動轉換為結構化圖表", () => {
    const chart = inferChartDataFromSource({
      title: "1978 至 1995 年中國對外貿易統計圖",
      provenance: "改革開放統計資料",
      sourceType: "chart",
      content: [
        "年份｜對外貿易總額(億美元)｜農業佔GDP比重(%)",
        "1978｜206｜28%",
        "1985｜696｜28%",
        "1995｜2800｜20%",
      ].join("\n"),
    });

    expect(chart).not.toBeNull();
    expect(chart?.categories).toEqual(["1978", "1985", "1995"]);
    expect(chart?.series).toHaveLength(2);
    expect(chart?.series[0].values).toEqual([206, 696, 2800]);
    expect(chart?.series[1].values).toEqual([28, 28, 20]);
  });

  it("coerceLooseChartData 容錯解析字串數值、type 別名與扁平單系列", () => {
    const coerced = coerceLooseChartData({
      type: "折線圖",
      title: "香港製造業工廠數目",
      categories: ["1950", "1960", "1970"],
      values: ["1,400間", "5,300間", "16,500間"],
    });

    expect(coerced).not.toBeNull();
    expect(coerced?.chartType).toBe("line");
    expect(coerced?.unit).toBe("間");
    expect(coerced?.series).toEqual([{ name: "香港製造業工廠數目", values: [1400, 5300, 16500] }]);
  });

  it("一般歷史敘事文字（只提年份、非圖表統計數列）絕不誤判產生圖表", () => {
    const narrative = inferChartDataFromSource({
      title: "戰後香港社會轉變節錄",
      provenance: "校本歷史資料",
      sourceType: "text",
      content:
        "1953 年石硤尾大火後港府開始興建徙置大廈，1961 年人口普查後推行更多社會服務，1974 年成立廉政公署。",
    });
    expect(narrative).toBeNull();

    const yearConfusion = inferChartDataFromSource({
      title: "1945–1971 年大事年表",
      provenance: "校本歷史資料",
      sourceType: "text",
      content: "1945 年戰事結束，1950 年代工業轉型，1961 年至 1971 年都市急速擴展。",
    });
    expect(yearConfusion).toBeNull();
  });

  it("normalizeGeneratedDbqPayload 與 GET /api/dbq/prompts/[promptId] 會自動補上遺漏的示意圖 chartData", async () => {
    const normalized = normalizeGeneratedDbqPayload(
      {
        title: "戰後香港人口與房屋發展",
        sources: [
          {
            label: "資料 A",
            title: "戰後香港人口增長示意圖",
            provenance: "改寫自香港人口統計",
            sourceType: "chart",
            content: "1945年約60萬人，1951年約200萬人，1961年達313萬人，1971年增至394萬人。",
          },
          {
            label: "資料 B",
            title: "1953 年房屋政策評論",
            provenance: "改寫自當年報章社論",
            sourceType: "text",
            content: "「木屋區居民眾多，急需政府介入興建永久徙置大廈。」",
          },
        ],
        subQuestions: [
          {
            label: "(a)",
            question: "根據資料 A，描述戰後香港人口的變化趨勢。",
            marks: 3,
            markingPoints: ["1945至1971年人口持續急增"],
          },
          {
            label: "(b)",
            question: "根據資料 B，指出當時香港面對甚麼民生問題？",
            marks: 4,
            markingPoints: ["木屋擠迫與房屋短缺"],
          },
          {
            label: "(c)",
            question: "參考資料 A 及 B，並就你所知，分析人口增長如何推動戰後香港房屋政策演變。",
            marks: 8,
            markingPoints: ["人口急增與石硤尾大火促成公屋發展"],
          },
        ],
      },
      { stage: "senior", skillType: "source-and-knowledge" },
    ) as { sources: { chartData?: unknown }[] };

    expect(normalized.sources[0].chartData).toEqual({
      chartType: "line",
      title: "戰後香港人口增長示意圖",
      unit: "萬人",
      categories: ["1945年", "1951年", "1961年", "1971年"],
      series: [{ name: "戰後香港人口增長示意圖", values: [60, 200, 313, 394] }],
    });

    // 模擬資料庫已存在像 dbq_c6bff12f0f7b4be9 一樣只有數字描述而缺 chartData 的舊題組
    const created = createDbqPrompt({
      id: "dbq_c6bff12f0f7b4be9",
      title: "戰後香港人口與都市發展",
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "戰後香港人口增長示意圖",
          provenance: "改編自香港人口普查資料",
          sourceType: "chart",
          content: "1945 年約 60 萬人；1950 年達 220 萬人；1961 年突破 313 萬人；1971 年增至 394 萬人。",
        },
        {
          label: "資料 B",
          title: "1970 年代新市鎮規劃簡介",
          provenance: "改寫自政府新聞處資料",
          sourceType: "text",
          content: "「十年建屋計劃旨在紓緩市區擠迫並在新界建設沙田、屯門等新市鎮。」",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 A，戰後香港人口呈現甚麼趨勢？",
          marks: 3,
          skillHint: "引述起訖年份與數字變化。",
          markingPoints: ["人口大幅攀升"],
        },
      ],
      status: "published",
      createdBy: "student:stu-chart",
    });

    const res = await getDbqPrompt(
      new Request(`http://localhost:3000/api/dbq/prompts/${created.id}?learnerId=stu-chart`),
      { params: Promise.resolve({ promptId: created.id }) },
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.prompt.sources[0].chartData).toEqual({
      chartType: "line",
      title: "戰後香港人口增長示意圖",
      unit: "萬人",
      categories: ["1945年", "1950年", "1961年", "1971年"],
      series: [{ name: "戰後香港人口增長示意圖", values: [60, 220, 313, 394] }],
    });
  });

  it("拒絕將混用不同單位（如 28% 與 2,800 億美元）或編年時間序列誤判為圓餅圖", () => {
    const mixedUnits = inferChartDataFromSource({
      title: "1978 年至 1995 年中國經濟發展概況統計摘要",
      provenance: "統計概要",
      sourceType: "table",
      content: [
        "年份 1978 年：農業佔國內生產總值約 28%，對外貿易總額約 206 億美元。",
        "年份 1985 年：農業比重約 28%，對外貿易總額增至約 696 億美元。",
        "年份 1995 年：外貿總額突破 2,800 億美元。",
      ].join("\n"),
    });
    expect(mixedUnits).toBeNull();

    const temporalWithShareWords = inferChartDataFromSource({
      title: "1870–1900 年香港轉口貿易比重趨勢圖",
      provenance: "商會統計",
      sourceType: "chart",
      content:
        "1870 年轉口貿易佔總貿易額 45%，1885 年佔 58%，1900 年佔 72%。",
    });
    expect(temporalWithShareWords).not.toBeNull();
    expect(temporalWithShareWords?.chartType).toBe("line");
    expect(temporalWithShareWords?.chartType).not.toBe("pie");
  });

  it("inferTableDataFromSource 解析管道表格與多行「項目：內容」為結構化表格", () => {
    const pipeTable = inferTableDataFromSource({
      sourceType: "table",
      content: "時期｜英國無畏艦｜德國無畏艦\n1906–1908｜6 艘｜4 艘\n1912–1914｜29 艘｜17 艘",
    });
    expect(pipeTable).toEqual({
      headers: ["時期", "英國無畏艦", "德國無畏艦"],
      rows: [
        ["1906–1908", "6 艘", "4 艘"],
        ["1912–1914", "29 艘", "17 艘"],
      ],
    });

    const kvTable = inferTableDataFromSource({
      sourceType: "table",
      content:
        "建設成就：收回部分關稅自主權、1935 年法幣改革。\n面對困境：內戰消耗軍費及 1931 年九一八事變外患。",
    });
    expect(kvTable).toEqual({
      headers: ["項目", "內容"],
      rows: [
        ["建設成就", "收回部分關稅自主權、1935 年法幣改革。"],
        ["面對困境", "內戰消耗軍費及 1931 年九一八事變外患。"],
      ],
    });
  });

  it("resolveDbqSourceDisplay：漫畫有圖時不顯示文字與圖說亦不洩漏 imageAlt；圖表／表格有資料時不顯示文字描述", () => {
    const cartoonWithImage = resolveDbqSourceDisplay({
      label: "資料 A",
      title: "1939 年波蘭危機政治漫畫",
      provenance: "西方報章漫畫",
      sourceType: "cartoon",
      imageUrl: "/api/dbq/assets/dbqimg_test",
      imageAlt: "英法領袖手持寫有「綏靖政策」的雨傘，下方寫著「他以為英法不會為波蘭而戰？」",
      imageCaption: "1939 年波蘭危機政治漫畫",
      content: "英法領袖手持寫有「綏靖政策」的雨傘，下方寫著「他以為英法不會為波蘭而戰？」",
    });
    expect(cartoonWithImage.showImage).toBe(true);
    expect(cartoonWithImage.showContent).toBe(false);
    expect(cartoonWithImage.showImageCaption).toBe(false);
    expect(cartoonWithImage.imageAltText).toBe("1939 年波蘭危機政治漫畫");

    const cartoonFailed = resolveDbqSourceDisplay(
      {
        label: "資料 A",
        title: "1939 年波蘭危機政治漫畫",
        provenance: "西方報章漫畫",
        sourceType: "cartoon",
        imageUrl: "/api/dbq/assets/dbqimg_test",
        content: "漫畫描寫畫面",
      },
      { imageFailed: true },
    );
    expect(cartoonFailed.showImage).toBe(false);
    expect(cartoonFailed.showImageFallbackNotice).toBe(true);
    expect(cartoonFailed.showContent).toBe(true);

    const chartPlan = resolveDbqSourceDisplay({
      label: "資料 B",
      title: "十九世紀末香港轉口貿易趨勢圖",
      provenance: "海關統計",
      sourceType: "chart",
      content: "圖中另標示轉銷中國內地商品至美國、澳洲等地的比重日益增加。",
      chartData: {
        chartType: "line",
        unit: "百萬港元",
        categories: ["1880", "1890", "1900"],
        series: [{ name: "轉口貿易額", values: [40, 68, 105] }],
      },
    });
    expect(chartPlan.showChart).toBe(true);
    expect(chartPlan.showContent).toBe(false);

    const tablePlan = resolveDbqSourceDisplay({
      label: "資料 A",
      title: "1978–1995 年中國經濟發展概況統計摘要",
      provenance: "統計概要",
      sourceType: "table",
      tableData: {
        headers: ["年份", "外貿總額"],
        rows: [
          ["1978 年", "206 億美元"],
          ["1995 年", "2,800 億美元"],
        ],
      },
      content: "1978 年外貿 206 億美元，1995 年 2,800 億美元。",
    });
    expect(tablePlan.showTable).toBe(true);
    expect(tablePlan.showContent).toBe(false);

    const textPlan = resolveDbqSourceDisplay({
      label: "資料 A",
      title: "外交文件節錄",
      provenance: "外交檔案",
      sourceType: "text",
      content: "「英法應共同維護歐洲均勢。」",
    });
    expect(textPlan.showContent).toBe(true);
  });

  it("所有內建 table 種子題均具備結構化 tableData，且 ensureStarterDbqPrompts 冪等回填舊資料庫", () => {
    const tableSeeds = STARTER_DBQ_PROMPTS.flatMap((p) =>
      p.sources
        .filter((s) => s.sourceType === "table")
        .map((s) => ({ promptId: p.id, source: s })),
    );
    expect(tableSeeds.length).toBeGreaterThanOrEqual(19);
    for (const item of tableSeeds) {
      expect(item.source.tableData).toBeDefined();
      expect(item.source.tableData!.headers.length).toBeGreaterThanOrEqual(2);
      expect(item.source.tableData!.rows.length).toBeGreaterThanOrEqual(2);
    }

    ensureStarterDbqPrompts();
    const target = tableSeeds[0];
    const before = getDbqPromptInternal(target.promptId)!;
    const stripped = before.sources.map((s) => {
      if (s.sourceType !== "table") return s;
      const copy = { ...s };
      delete copy.tableData;
      return copy;
    });
    getDb()
      .prepare("UPDATE dbq_prompts SET sources_json = ? WHERE id = ?")
      .run(JSON.stringify(stripped), target.promptId);

    ensureStarterDbqPrompts();
    const restored = getDbqPromptInternal(target.promptId)!;
    expect(restored.sources[0].tableData).toEqual(target.source.tableData);
  });

  it("dbq-generator 若發現 chart 在 content 偷藏「圖中另標示……」未繪製維度會自動重試補全", async () => {
    process.env.LLM_PROVIDER = "deepseek";
    process.env.DEEPSEEK_API_KEY = "sk-test-chart-consistency";
    process.env.LLM_MODEL = "deepseek-flash";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: "十九世紀末香港轉口貿易",
                    sources: [
                      {
                        label: "資料 A",
                        title: "開埠初期香港商情記錄",
                        provenance: "校本整理",
                        sourceType: "text",
                        content:
                          "香港作為自由港，吸引中外商船停泊與貿易；華商透過南北行及金山莊網絡經營轉口業務，連接中國內地、東南亞與歐美市場，帶動碼頭、倉庫及金融服務發展。",
                      },
                      {
                        label: "資料 B",
                        title: "十九世紀末香港轉口貿易趨勢圖",
                        provenance: "海關統計摘要",
                        sourceType: "chart",
                        content: "圖中另標示轉銷中國內地商品至美國、澳洲等地的比重日益增加。",
                        chartData: {
                          chartType: "line",
                          unit: "百萬港元",
                          categories: ["1880", "1890", "1900"],
                          series: [{ name: "轉口貿易額", values: [40, 68, 105] }],
                        },
                      },
                    ],
                    subQuestions: [
                      { label: "(a)", question: "根據資料 A，香港有何港口優勢？", marks: 3, markingPoints: ["自由港"] },
                      { label: "(b)", question: "根據資料 B，轉口貿易呈現甚麼趨勢？", marks: 4, markingPoints: ["貨值上升且美國澳洲比重增加"] },
                      { label: "(c)", question: "參考資料 A 及 B，並就你所知，評析香港作為轉口港的角色。", marks: 8, markingPoints: ["結合資料與史實"] },
                    ],
                  }),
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
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: "十九世紀末香港轉口貿易",
                    sources: [
                      {
                        label: "資料 A",
                        title: "開埠初期香港商情記錄",
                        provenance: "校本整理",
                        sourceType: "text",
                        content:
                          "香港作為自由港，吸引中外商船停泊與貿易；華商透過南北行及金山莊網絡經營轉口業務，連接中國內地、東南亞與歐美市場，帶動碼頭、倉庫及金融服務發展。",
                      },
                      {
                        label: "資料 B",
                        title: "十九世紀末香港轉口貿易趨勢圖",
                        provenance: "海關統計摘要",
                        sourceType: "chart",
                        content:
                          "資料 B 顯示 1880 至 1900 年轉口貿易額持續上升，同時轉銷美國及澳洲等地的商品比重明顯增加，反映香港轉口市場逐步多元化。",
                        chartData: {
                          chartType: "line",
                          unit: "%",
                          categories: ["1880", "1890", "1900"],
                          series: [
                            { name: "轉口中國內地商品比重", values: [52, 58, 63] },
                            { name: "轉銷美國及澳洲比重", values: [12, 19, 27] },
                          ],
                        },
                      },
                    ],
                    subQuestions: [
                      { label: "(a)", question: "根據資料 A，香港有何港口優勢？", marks: 3, markingPoints: ["自由港"] },
                      { label: "(b)", question: "根據資料 B，轉口貿易呈現甚麼趨勢？", marks: 4, markingPoints: ["美澳方向比重增加"] },
                      { label: "(c)", question: "參考資料 A 及 B，並就你所知，評析香港作為轉口港的角色。", marks: 8, markingPoints: ["結合資料與史實"] },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "clue-inference",
      useWebSources: false,
      actorEmail: "student:stu-chart-retry",
      status: "published",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(outcome.usedDemoFallback).toBe(false);
    expect(outcome.prompt.sources[1].chartData?.series).toHaveLength(2);
    expect(outcome.prompt.sources[1].chartData?.series[1].name).toBe("轉銷美國及澳洲比重");
  });

  it("supports horizontal-bar and stacked-bar across coercion, inference, and table conversion", () => {
    const horizontal = coerceLooseChartData({
      chartType: "橫向棒形圖",
      title: "1960年代香港主要工業就業人數",
      unit: "千人",
      categories: ["紡織業", "製衣業", "塑膠業"],
      series: [{ name: "1966年", values: [105, 92, 61] }],
    });
    expect(horizontal?.chartType).toBe("horizontal-bar");

    const stacked = coerceLooseChartData({
      chartType: "stacked_bar",
      title: "港英時期政府開支構成",
      unit: "百萬港元",
      categories: ["1955", "1965"],
      series: [
        { name: "房屋及社會福利", values: [120, 280] },
        { name: "工務及基建", values: [95, 190] },
      ],
    });
    expect(stacked?.chartType).toBe("stacked-bar");

    const inferredStacked = inferChartDataFromSource({
      sourceType: "chart",
      title: "堆疊棒形圖：香港入口貨品來源比例",
      provenance: "教學示例數據",
      content: "1960年：中國內地 35%，日本 18%\n1970年：中國內地 22%，日本 26%",
    });
    expect(inferredStacked?.chartType).toBe("stacked-bar");

    const inferredHorizontal = inferChartDataFromSource({
      sourceType: "chart",
      title: "橫向棒形圖：各國軍費開支比較",
      provenance: "教學示例數據",
      content: "德國：52%\n英國：28%\n法國：20%",
    });
    expect(inferredHorizontal?.chartType).toBe("horizontal-bar");

    const positiveTable = {
      headers: ["年份", "輕工業", "轉口貿易"],
      rows: [
        ["1955", "40", "60"],
        ["1965", "72", "28"],
      ],
    };
    expect(tableToChartData(positiveTable, "horizontal-bar", "產業結構", "%")?.chartType).toBe(
      "horizontal-bar",
    );
    expect(tableToChartData(positiveTable, "stacked-bar", "產業結構", "%")?.chartType).toBe(
      "stacked-bar",
    );

    const negativeTable = {
      headers: ["年份", "貿易差額"],
      rows: [
        ["1955", "-12"],
        ["1965", "18"],
      ],
    };
    expect(tableToChartData(negativeTable, "stacked-bar", "貿易差額", "百萬港元")?.chartType).toBe(
      "bar",
    );
  });

  it("exposes verified media counts per topic and webSourcesEnabled in GET /api/dbq/prompts", async () => {
    process.env.TUTOR_WEB_SUPPLEMENT_ENABLED = "true";
    process.env.DEEPSEEK_API_KEY = "sk-test-web";

    const verifiedAsset = createDbqAssetRecord({
      storageLocator: "data:image/png;base64,iVBORw0KGgo=",
      mimeType: "image/png",
      altText: "戰後香港碼頭歷史照片",
    });
    createDbqMediaItem({
      title: "戰後香港碼頭歷史照片",
      sourceType: "photo",
      stage: "senior",
      topicId: "hs-topic-1",
      assetId: verifiedAsset.id,
      provenance: "校本史料庫",
      yearLabel: "1950年代",
      visualSummary: "1950年代維多利亞港貨運碼頭",
      verifiedForStudents: true,
      createdBy: "teacher@school.edu.hk",
    });

    const unverifiedAsset = createDbqAssetRecord({
      storageLocator: "data:image/png;base64,iVBORw0KGgo=",
      mimeType: "image/png",
      altText: "待核實檔案照片",
    });
    createDbqMediaItem({
      title: "待核實檔案照片",
      sourceType: "photo",
      stage: "senior",
      topicId: "hs-topic-1",
      assetId: unverifiedAsset.id,
      provenance: "Library of Congress",
      yearLabel: "1955年",
      visualSummary: "尚未核實",
      verifiedForStudents: false,
      createdBy: "teacher@school.edu.hk",
    });

    const response = await listDbqPrompts(
      new Request("http://localhost:3000/api/dbq/prompts?learnerId=stu-cap"),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      aiCapabilities?: {
        verifiedMediaCountsByTopic?: Record<string, number>;
        webSourcesEnabled?: boolean;
      };
    };
    expect(body.aiCapabilities?.verifiedMediaCountsByTopic?.["hs-topic-1"]).toBe(1);
    expect(body.aiCapabilities?.webSourcesEnabled).toBe(true);
  });

  it("passes preferredDataFormat to the LLM prompt and returns library/web capability meta", async () => {
    process.env.LLM_PROVIDER = "deepseek";
    process.env.DEEPSEEK_API_KEY = "sk-test-key";
    process.env.LLM_MODEL = "deepseek-chat";

    const verifiedAsset = createDbqAssetRecord({
      storageLocator: "data:image/png;base64,iVBORw0KGgo=",
      mimeType: "image/png",
      altText: "1960年代香港工廠實景照片",
    });
    createDbqMediaItem({
      title: "1960年代香港工廠實景照片",
      sourceType: "photo",
      stage: "senior",
      topicId: "hs-topic-1",
      assetId: verifiedAsset.id,
      provenance: "香港歷史檔案處",
      yearLabel: "1966年",
      visualSummary: "戰後香港工業發展時期的製衣廠車間。",
      verifiedForStudents: true,
      createdBy: "teacher@school.edu.hk",
    });

    let capturedUserPrompt = "";
    const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
      const reqBody = JSON.parse(String(init?.body ?? "{}")) as {
        messages?: Array<{ role?: string; content?: string }>;
      };
      capturedUserPrompt = reqBody.messages?.[1]?.content ?? "";

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: "戰後香港工業與貿易轉型",
                  subtitle: "測試多樣化數據圖表及校本核實史料",
                  difficulty: "DSE 進階",
                  questionType: "comparison",
                  skillType: "clue-inference",
                  estimatedMinutes: 15,
                  sources: [
                    {
                      label: "資料 A",
                      title: "1960年代香港工廠實景照片",
                      sourceType: "photo",
                      provenance: "香港歷史檔案處",
                      caption: "戰後香港工業發展時期的製衣廠車間。",
                      content:
                        "1960 年代香港製衣廠車間實景照片，可見大量女工在縫紉機旁密集作業，廠房空間有限但生產線分工清晰，反映當時勞工密集的出口工業模式。",
                    },
                    {
                      label: "資料 B",
                      title: "1966年香港主要製造業僱員人數",
                      sourceType: "chart",
                      provenance: "整理自香港統計年報（教學示例數據）",
                      caption: "比較三大製造業部門的就業規模。",
                      content: "",
                      chartData: {
                        chartType: "horizontal-bar",
                        title: "1966年香港主要製造業僱員人數",
                        unit: "千人",
                        categories: ["紡織業", "製衣業", "塑膠製品業"],
                        series: [{ name: "僱員人數", values: [105, 92, 61] }],
                      },
                    },
                  ],
                  subQuestions: [
                    {
                      label: "(a)",
                      question: "根據資料 A，指出1960年代香港製衣業的一項生產特徵。",
                      marks: 3,
                      markingPoints: ["勞工密集產業，依賴大量工廠女工。"],
                    },
                    {
                      label: "(b)",
                      question: "根據資料 B，比較三大製造業部門的僱員人數差距。",
                      marks: 4,
                      markingPoints: ["紡織業人數最多，其次為製衣業，塑膠製品業較少。"],
                    },
                    {
                      label: "(c)",
                      question: "參考資料 A 及資料 B，並就你所知，分析1960年代香港工業迅速發展的原因。",
                      marks: 8,
                      markingPoints: ["戰後移民帶來勞動力與資金。", "轉口貿易受限促使經濟轉型。"],
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "clue-inference",
      preferredDataFormat: "horizontal-bar",
      preferNonTextFromLibrary: true,
      useWebSources: false,
      actorEmail: "student:stu-fmt",
      status: "published",
    });

    expect(capturedUserPrompt).toContain("橫向棒形圖");
    expect(outcome.usedDemoFallback).toBe(false);
    expect(outcome.prompt.sources[1].chartData?.chartType).toBe("horizontal-bar");
    expect(outcome.meta).toEqual({
      matchedVerifiedMediaCount: 1,
      webSourcesCount: 0,
      webSourcesStatus: "disabled",
    });
  });
});
