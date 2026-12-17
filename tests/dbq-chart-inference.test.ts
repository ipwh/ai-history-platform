import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GET as getDbqPrompt } from "@/app/api/dbq/prompts/[promptId]/route";
import {
  coerceLooseChartData,
  inferChartDataFromSource,
} from "@/lib/dbq-chart-inference";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { createDbqPrompt } from "@/server/repositories/dbq";
import { normalizeGeneratedDbqPayload } from "@/server/services/dbq-generator";
import { freshTestDatabasePath } from "./test-database";

describe("DBQ 統計圖／示意圖數列推斷與 chartData 容錯正規化", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-chart-infer");
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalAuthSecret;
    if (originalGoogleClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
    if (originalGoogleClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalGoogleClientSecret;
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
});
