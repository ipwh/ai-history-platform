import type { VerifiedHistoricalStatDataset } from "./hkdse-historical-stats";

const sourceUrl = "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database";
const provenance = "Bolt 和 van Zanden《Maddison Project Database 2023》，經 Our World in Data 整理";
const unit = "2011 年國際元";
const note = "數字為歷史估算，已按購買力及物價調整，並非當年名義收入；人均產出亦不反映收入分配。";

type Series = { name: string; values: number[] };

function dataset(
  id: string,
  topicId: string,
  title: string,
  keywords: string[],
  years: number[],
  series: Series[],
  contextNote = note,
): VerifiedHistoricalStatDataset {
  const categories = years.map(String);
  return {
    id: `stat-maddison-${id}`,
    topicId,
    title,
    provenance,
    sourceUrl,
    yearRange: `${years[0]}–${years[years.length - 1]}`,
    preferredChartType: "line",
    unit,
    keywords,
    tableData: {
      headers: ["年份", ...series.map((item) => `${item.name}（${unit}）`)],
      rows: categories.map((year, index) => [
        year,
        ...series.map((item) => String(item.values[index])),
      ]),
    },
    chartData: { chartType: "line", title, unit, categories, series },
    historicalContextNote: contextNote,
    suggestedQuestionAngles: ["描述或比較人均產出估算的變化", "結合歷史背景分析數據變化，並指出指標的局限"],
  };
}

const postwar = [1950, 1960, 1970, 1980, 1990];
const hk = [4082, 5088, 9250, 17086, 27960];
const china = [799, 1057, 1398, 1930, 2982];
const japan = [3062, 6354, 15484, 21404, 29949];
const france = [8266, 11792, 18187, 23537, 28129];
const germany = [6186, 12282, 17277, 22497, 25391];
const uk = [11061, 13780, 17162, 20612, 26189];
const us = [15240, 18057, 23958, 29611, 36982];
const reconstructionYears = [1940, 1945, 1946, 1950, 1952, 1955, 1960];
const japanReconstruction = [4882.3984, 3677.67, 2771.37, 3062, 3724, 4417, 6354];
const germanyReconstruction = [8612, 7195, 3534, 6186, 7257, 9240, 12282];
const franceReconstruction = [6443, 4101, 6145, 8266, 8869, 9881, 11792];
const reconstructionNote = `${note} 戰時及戰後的國界與估算方法可能改變，不能單憑數據判定某項政策或援助的成效。`;
const series = (name: string, values: number[]): Series => ({ name, values });

export const HKDSE_MADDISON_STATS: readonly VerifiedHistoricalStatDataset[] = [
  dataset("hk-growth", "hs-topic-1", "香港戰後人均產出估算（1950–1990）", ["香港", "戰後", "經濟增長", "人均產出"], postwar, [series("香港", hk)]),
  dataset("hk-china", "hs-topic-1", "香港與中國人均產出估算（1950–1990）", ["香港", "中國", "經濟比較", "人均產出"], postwar, [series("香港", hk), series("中國", china)]),
  dataset("hk-japan", "hs-topic-1", "香港與日本人均產出估算（1950–1990）", ["香港", "日本", "經濟比較"], postwar, [series("香港", hk), series("日本", japan)]),
  dataset("hk-uk", "hs-topic-1", "香港與英國人均產出估算（1950–1990）", ["香港", "英國", "經濟比較"], postwar, [series("香港", hk), series("英國", uk)]),
  dataset("china-growth", "hs-topic-2", "中國人均產出估算（1950–1990）", ["中國", "經濟增長", "人均產出"], postwar, [series("中國", china)]),
  dataset("china-reform", "hs-topic-2", "改革開放前後中國人均產出估算", ["中國", "改革開放", "鄧小平", "1978"], [1970, 1978, 1980, 1990], [series("中國", [1398, 1744, 1930, 2982])]),
  dataset("china-japan", "hs-topic-2", "中國與日本人均產出估算（1950–1990）", ["中國", "日本", "現代化", "經濟比較"], postwar, [series("中國", china), series("日本", japan)]),
  dataset("china-hk", "hs-topic-2", "中國與香港人均產出估算（1950–1990）", ["中國", "香港", "經濟比較"], postwar, [series("中國", china), series("香港", hk)]),
  dataset("japan-growth", "hs-topic-3", "日本戰後人均產出估算（1950–1990）", ["日本", "戰後", "經濟增長", "人均產出"], postwar, [series("日本", japan)]),
  dataset("japan-us", "hs-topic-3", "日本與美國人均產出估算（1950–1990）", ["日本", "美國", "戰後", "經濟比較"], postwar, [series("日本", japan), series("美國", us)]),
  dataset("japan-germany", "hs-topic-3", "日本與德國人均產出估算（1950–1990）", ["日本", "德國", "戰後重建", "經濟比較"], postwar, [series("日本", japan), series("德國", germany)]),
  dataset("japan-china", "hs-topic-3", "日本與中國人均產出估算（1950–1990）", ["日本", "中國", "現代化", "經濟比較"], postwar, [series("日本", japan), series("中國", china)]),
  dataset("depression-us", "hs-topic-4", "美國大蕭條前後人均產出估算", ["美國", "經濟大蕭條", "經濟危機", "1929"], [1929, 1933, 1938], [series("美國", [11954.235, 8048.2246, 10526.134])]),
  dataset("depression-europe", "hs-topic-4", "大蕭條前後英法德人均產出估算", ["大蕭條", "經濟危機", "英國", "法國", "德國", "1929"], [1929, 1933, 1938], [series("英國", [8772, 8411, 9988]), series("法國", [7508, 6757, 7119]), series("德國", [6457, 5668, 7960])]),
  dataset("postwar-europe", "hs-topic-4", "戰後英法德人均產出估算", ["冷戰", "歐洲", "戰後重建", "英國", "法國", "德國"], postwar, [series("英國", uk), series("法國", france), series("德國", germany)]),
  dataset("postwar-us-japan", "hs-topic-4", "戰後美日人均產出估算", ["冷戰", "美國", "日本", "戰後"], postwar, [series("美國", us), series("日本", japan)]),
  dataset("coop-europe", "hs-topic-5", "戰後法德人均產出估算", ["歐洲", "歐洲統合", "法國", "德國", "經濟合作"], postwar, [series("法國", france), series("德國", germany)]),
  dataset("coop-atlantic", "hs-topic-5", "戰後英美人均產出估算", ["國際合作", "英國", "美國", "經濟比較"], postwar, [series("英國", uk), series("美國", us)]),
  dataset("coop-east-west", "hs-topic-5", "戰後日本與西歐人均產出估算", ["國際合作", "日本", "法國", "德國", "經濟比較"], postwar, [series("日本", japan), series("法國", france), series("德國", germany)]),
  dataset("coop-global", "hs-topic-5", "戰後中美人均產出估算", ["國際合作", "中國", "美國", "發展差距"], postwar, [series("中國", china), series("美國", us)]),
  dataset("hk-early-postwar", "hs-topic-1", "香港戰後初期人均產出估算（1950–1960）", ["香港", "戰後", "工業化", "經濟"], [1950, 1952, 1955, 1960], [series("香港", [4082, 3846, 4280, 5088])]),
  dataset("china-early-postwar", "hs-topic-2", "中國戰前與戰後初期人均產出估算", ["中國", "戰前", "戰後", "經濟", "社會主義"], [1937, 1950, 1952, 1955, 1960], [series("中國", [1034, 799, 1047, 1119, 1057])], `${reconstructionNote} 表中年份間隔不等，並沒有列出其間各年的數值。`),
  dataset("japan-reconstruction", "hs-topic-3", "日本二戰前後人均產出估算（1940–1960）", ["日本", "二戰", "戰後重建", "經濟"], reconstructionYears, [series("日本", japanReconstruction)], reconstructionNote),
  dataset("japan-germany-reconstruction", "hs-topic-3", "日本與德國二戰前後人均產出估算", ["日本", "德國", "二戰", "戰後重建", "經濟比較"], reconstructionYears, [series("日本", japanReconstruction), series("德國", germanyReconstruction)], reconstructionNote),
  dataset("germany-reconstruction", "hs-topic-4", "德國二戰前後人均產出估算（1940–1960）", ["德國", "二戰", "戰後重建", "冷戰"], reconstructionYears, [series("德國", germanyReconstruction)], reconstructionNote),
  dataset("france-reconstruction", "hs-topic-4", "法國二戰前後人均產出估算（1940–1960）", ["法國", "二戰", "戰後重建", "經濟"], reconstructionYears, [series("法國", franceReconstruction)], reconstructionNote),
  dataset("france-germany-reconstruction", "hs-topic-5", "法德二戰前後人均產出估算（1940–1960）", ["法國", "德國", "戰後重建", "歐洲合作"], reconstructionYears, [series("法國", franceReconstruction), series("德國", germanyReconstruction)], reconstructionNote),
];
