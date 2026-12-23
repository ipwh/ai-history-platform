import { inferChartDataFromSource } from "./dbq-chart-inference";
import { parseDelimitedTableText } from "./dbq-table-parser";
import type { DbqSource, DbqSourceChart, DbqSourceTable } from "./dbq-types";

const IMAGE_SOURCE_TYPES = new Set<DbqSource["sourceType"]>([
  "cartoon",
  "poster",
  "photo",
  "map",
]);

export interface DbqSourceDisplayPlan {
  effectiveSourceType: DbqSource["sourceType"];
  isImageSource: boolean;
  showImage: boolean;
  showImageFallbackNotice: boolean;
  showChart: boolean;
  showTable: boolean;
  showContent: boolean;
  showImageCaption: boolean;
  showImageTextTranslation: boolean;
  imageAltText: string;
  effectiveChartData: DbqSourceChart | null;
  effectiveTableData: DbqSourceTable | null;
}

const TEXT_EXCERPT_PROTECTION_RE =
  /海報文字|漫畫評論|漫畫研究|漫畫簡介|評論文章|報章評論/;
const CARTOON_SCENE_RE =
  /(?:^(?:【[^】]+】\s*)?(?:這幅|此幅|本幅|該幅)?(?:政治|時事|諷刺)?漫畫(?:中|內|描繪|繪有|畫著|顯示|呈現|刻畫))|(?:(?:漫畫|畫面)(?:中|內|上方|下方|背景|前景|中央|左側|右側)[，,：:\s]*(?:繪有|描繪|畫著|可見|站著|有一|代表|人物|港督|領袖))|(?:背景繪有|手持寫有|高舉「[^」]+」標語|手持「[^」]+」告示牌|寫著「[^」]+」的(?:雨傘|木牌|招牌|盾牌|旗幟|橫額))/;
const CARTOON_META_RE = /(?:政治|時事|諷刺|歷史|報章|政制改革)?漫畫/;
const POSTER_SCENE_RE =
  /(?:^(?:【[^】]+】\s*)?(?:這張|此張|本張|該張)?(?:宣傳|歷史)?海報(?:中|內|描繪|繪有|畫著|中央|上方|下方|印有))|(?:海報(?:中央|背景|上方|下方|畫面)(?:為|繪有|描繪|印有|寫有|寫著))/;
const POSTER_META_RE = /(?:宣傳|歷史|募債|徵兵|戰時|動員)?海報/;

/**
 * 偵測被模型誤標為 `text` 的政治漫畫或歷史海報描述（例如標題或內文已明確描繪漫畫／海報構圖）。
 * 針對引用海報／漫畫文字評論的純文字節錄（如「海報文字與創署宗旨」或「『……」引文）會維持不誤判。
 */
export function inferCartoonOrPosterSourceType(
  source: Pick<
    DbqSource,
    "sourceType" | "title" | "provenance" | "content" | "imageAlt" | "imageCaption" | "tableData" | "chartData"
  >,
): "cartoon" | "poster" | null {
  if (source.sourceType === "cartoon" || source.sourceType === "poster") {
    return source.sourceType;
  }
  if (source.sourceType !== "text" || source.tableData || source.chartData) {
    return null;
  }
  if (TEXT_EXCERPT_PROTECTION_RE.test(source.title)) {
    return null;
  }

  const meta = `${source.title} ${source.provenance}`;
  const sceneText = `${source.imageAlt ?? ""}\n${source.content}`.trim();
  const startsWithQuote = /^[「『“"]/.test(source.content.trim());
  const hasVisualMeta = Boolean(source.imageCaption?.trim() || source.imageAlt?.trim());

  if (
    CARTOON_SCENE_RE.test(sceneText) ||
    (CARTOON_META_RE.test(meta) && (hasVisualMeta || !startsWithQuote))
  ) {
    return "cartoon";
  }

  if (
    POSTER_SCENE_RE.test(sceneText) ||
    (POSTER_META_RE.test(meta) && hasVisualMeta && !startsWithQuote)
  ) {
    return "poster";
  }

  return null;
}

function parseFullWidthPipeTableForDisplay(content: string): DbqSourceTable | null {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[｜|:\s-]+$/.test(l));
  if (lines.length < 2) return null;
  if (!lines.every((l) => l.includes("｜"))) return null;

  const rows = lines.map((l) =>
    l
      .replace(/^｜/, "")
      .replace(/｜$/, "")
      .split("｜")
      .map((cell) => cell.trim()),
  );
  const colCount = rows[0]?.length ?? 0;
  if (colCount < 2) return null;
  if (rows.some((r) => r.length !== colCount)) return null;

  return {
    headers: rows[0].map((h, i) => h || `欄 ${i + 1}`),
    rows: rows.slice(1),
  };
}

/**
 * 當 `sourceType` 為 `table` 且缺少結構化 `tableData` 時，嘗試從全形／半形分隔表、TSV/CSV 或
 * 整齊多行「標籤：內容」條列解析為結構化表格資料。
 */
export function inferTableDataFromSource(
  source: Pick<DbqSource, "sourceType" | "content" | "tableData" | "chartData">,
): DbqSourceTable | null {
  if (source.tableData && source.tableData.headers.length > 0 && source.tableData.rows.length > 0) {
    return source.tableData;
  }
  if (source.sourceType !== "table" || source.chartData) {
    return null;
  }

  const content = source.content.trim();
  if (!content) return null;

  const fullWidth = parseFullWidthPipeTableForDisplay(content);
  if (fullWidth && fullWidth.rows.length > 0) return fullWidth;

  const delimited = parseDelimitedTableText(content);
  if (delimited && delimited.rows.length > 0) return delimited;

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return null;

  const keyValueRows: [string, string][] = [];
  for (const line of lines) {
    const match = /^([^：:]{2,36})[：:]\s*(.+)$/.exec(line);
    if (!match) return null;
    keyValueRows.push([match[1].trim(), match[2].trim()]);
  }

  return {
    headers: ["項目", "內容"],
    rows: keyValueRows,
  };
}

/**
 * 統一決定學生作答介面中每一則 DBQ 史料的視覺呈現規則：
 * - 政治漫畫／圖像載入實圖時不顯示畫面分析 (`content`、`imageAlt`)；可顯示獨立的圖中文字譯註。
 * - 統計圖表／數據表只要可呈現圖表或表格，只顯示圖表／表格，絕不在下方附帶文字描述 (`content`)。
 */
export function resolveDbqSourceDisplay(
  source: DbqSource,
  options?: { imageFailed?: boolean },
): DbqSourceDisplayPlan {
  const effectiveSourceType = inferCartoonOrPosterSourceType(source) ?? source.sourceType;
  const isImageSource = IMAGE_SOURCE_TYPES.has(effectiveSourceType);
  const showImage = Boolean(source.imageUrl?.trim() && !options?.imageFailed);

  const effectiveTableData =
    source.tableData && source.tableData.headers.length > 0 && source.tableData.rows.length > 0
      ? source.tableData
      : source.sourceType === "table" && !source.chartData
        ? inferTableDataFromSource(source)
        : null;

  const effectiveChartData =
    source.chartData ??
    (showImage
      ? null
      : inferChartDataFromSource({
          ...source,
          tableData: effectiveTableData ?? undefined,
        }));

  const showChart = Boolean(effectiveChartData);
  const showTable = Boolean(
    effectiveTableData &&
      effectiveTableData.headers.length > 0 &&
      effectiveTableData.rows.length > 0,
  );
  const showImageFallbackNotice =
    !showImage &&
    !showChart &&
    (effectiveSourceType === "cartoon" || effectiveSourceType === "poster");

  let showContent: boolean;
  if (showChart || showTable) {
    showContent = false;
  } else if (isImageSource) {
    showContent = !showImage;
  } else {
    showContent = true;
  }

  const captionTrimmed = source.imageCaption?.trim() ?? "";
  const showImageCaption =
    effectiveSourceType === "cartoon"
      ? false
      : Boolean(captionTrimmed && captionTrimmed !== source.title.trim());

  return {
    effectiveSourceType,
    isImageSource,
    showImage,
    showImageFallbackNotice,
    showChart,
    showTable,
    showContent,
    showImageCaption,
    showImageTextTranslation: Boolean(isImageSource && showImage && source.imageTextTranslation?.trim()),
    imageAltText: source.title,
    effectiveChartData,
    effectiveTableData,
  };
}
