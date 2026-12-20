/**
 * HKDSE 歷史統計數據庫第五階段擴充；數值取自世界銀行 WDI API。
 * 軍費與軍事人員指標只能描述所列口徑，不足以單獨推論戰爭原因或政策成效。
 */
import type { DbqSourceChart, DbqSourceTable } from "@/lib/dbq-types";
import type { VerifiedHistoricalStatDataset } from "./hkdse-historical-stats";

interface Input {
  id: string;
  title: string;
  indicator: string;
  unit: string;
  categories: string[];
  series: { name: string; values: number[] }[];
  sourceNote: string;
  context: string;
  angles: string[];
}

function dataset(input: Input): VerifiedHistoricalStatDataset {
  const tableData: DbqSourceTable = {
    headers: ["年份", ...input.series.map((series) => `${series.name}（${input.unit}）`)],
    rows: input.categories.map((year, index) => [
      year,
      ...input.series.map((series) => String(series.values[index])),
    ]),
  };
  const chartData: DbqSourceChart = {
    chartType: "line",
    title: input.title,
    unit: input.unit,
    categories: input.categories,
    series: input.series,
  };

  return {
    id: `stat-exp4-${input.id}`,
    topicId: "hs-topic-4",
    title: input.title,
    provenance: "世界銀行《世界發展指標》（World Development Indicators）",
    sourceUrl: `https://data.worldbank.org/indicator/${input.indicator}`,
    sourceNote: input.sourceNote,
    yearRange: `${input.categories[0]}–${input.categories[input.categories.length - 1]}`,
    preferredChartType: "line",
    unit: input.unit,
    keywords: ["軍事", "軍費", "戰爭與和平", "國際衝突", "國際合作"],
    tableData,
    chartData,
    historicalContextNote: input.context,
    suggestedQuestionAngles: input.angles,
  };
}

const commonAngles = [
  "根據資料比較所列年份及地區的變化，引用數字支持描述。",
  "配合歷史背景解釋可能因素，並指出指標口徑及跨國比較的限制。",
];

export const HKDSE_EXPANSION4_HISTORICAL_STATS: readonly VerifiedHistoricalStatDataset[] = [
  dataset({
    id: "military-expenditure-current-usd",
    title: "美國、英國與日本軍事開支名義金額比較（1960–1996）",
    indicator: "MS.MIL.XPND.CD",
    unit: "十億現價美元",
    categories: ["1960", "1970", "1980", "1990", "1996"],
    series: [
      { name: "美國", values: [47.3, 83.4, 143.7, 325.1, 288] },
      { name: "英國", values: [5.1, 6.8, 28.4, 43.5, 38.6] },
      { name: "日本", values: [0.5, 1.6, 9.7, 28.8, 44] },
    ],
    sourceNote:
      "世界銀行 WDI 指標「Military expenditure (current USD)」，按 API 原值換算為十億現價美元並四捨五入至 0.1。這不是經通脹或購買力平價調整的實質金額；匯率、物價及各地統計方法會影響跨年與跨國比較。",
    context:
      "所列數據呈現冷戰期間及其後美國、英國與日本軍事開支的名義金額。現價美元不能直接代表實質軍事能力或人民承擔，亦不能單獨解釋軍事政策或國際衝突。",
    angles: commonAngles,
  }),
  dataset({
    id: "military-expenditure-government-share",
    title: "中國、日本與英國軍費佔政府開支比率（1990–1996）",
    indicator: "MS.MIL.XPND.ZS",
    unit: "%",
    categories: ["1990", "1992", "1994", "1996"],
    series: [
      { name: "中國", values: [13.75, 16.87, 14.09, 14.95] },
      { name: "日本", values: [3.07, 2.99, 2.76, 2.65] },
      { name: "英國", values: [10.43, 9.4, 8.29, 7.61] },
    ],
    sourceNote:
      "世界銀行 WDI 指標「Military expenditure (% of general government expenditure)」，按 API 原值四捨五入至小數點後兩位。分母是一般政府開支而非 GDP；政府會計範圍及國防開支分類可能不同，不能直接視為各地軍事負擔的完整比較。",
    context:
      "冷戰結束前後，軍事開支佔一般政府開支比率在所列國家呈現不同變化。比率同時受軍費與政府總開支影響，不能單憑升跌判定軍力或政策取向。",
    angles: commonAngles,
  }),
  dataset({
    id: "armed-forces-labor-force-share",
    title: "美國、中國、日本與英國現役軍事人員佔勞動力比率（1990–1996）",
    indicator: "MS.MIL.TOTL.TF.ZS",
    unit: "%",
    categories: ["1990", "1992", "1994", "1996"],
    series: [
      { name: "美國", values: [1.71, 1.47, 1.28, 1.13] },
      { name: "中國", values: [0.55, 0.48, 0.44, 0.61] },
      { name: "日本", values: [0.39, 0.37, 0.35, 0.37] },
      { name: "英國", values: [1.07, 1.03, 0.91, 0.78] },
    ],
    sourceNote:
      "世界銀行 WDI 指標「Armed forces personnel (% of total labor force)」，按 API 原值四捨五入至小數點後兩位。各地現役軍事人員及勞動力統計定義、涵蓋範圍或有差異；數字不等同軍隊總規模，亦不包括所有後備或準軍事力量。",
    context:
      "冷戰結束前後，所列各地現役軍事人員佔勞動力比率有所變化。比率不能直接表示軍隊效能、戰爭風險或國家軍事力量，須配合其他史料理解。",
    angles: commonAngles,
  }),
];
