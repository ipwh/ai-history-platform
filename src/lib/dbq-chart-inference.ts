import { parseDelimitedTableText } from "./dbq-table-parser";
import {
  dbqSourceChartSchema,
  type DbqChartSeries,
  type DbqChartType,
  type DbqSource,
  type DbqSourceChart,
  type DbqSourceTable,
} from "./dbq-types";

type ScaleKind = "raw" | "qian" | "wan" | "yi" | "pct";

interface ParsedQuantity {
  value: number;
  scaleKind: ScaleKind;
  unitLabel: string;
}

const CHART_KEYWORD_RE =
  /示意圖|折線圖|柱狀圖|棒形圖|條形圖|圓餅圖|餅圖|統計圖|趨勢圖|增長圖|數據圖|圖表/;
const PIE_KEYWORD_RE = /圓餅|餅圖|比例|佔比|份額|比重/;
const STACKED_BAR_KEYWORD_RE = /堆疊|組成結構|結構比重/;
const HORIZONTAL_BAR_KEYWORD_RE = /橫向棒形|橫向柱狀|條形圖/;
const BAR_KEYWORD_RE = /柱狀|棒形|條形/;
const LINE_KEYWORD_RE = /折線|趨勢|增長|變化|走勢|示意圖/;

const UNIT_PATTERN =
  "(萬人|億人|億美元|萬港元|萬美元|萬元|萬噸|萬艘|萬|億|千|%|％|億美元|港元|美元|元|人|艘|間|噸|倍|成)";
const QUANT_VERB_PATTERN =
  "(?:約為|約|高達|達|逾|超過|突破|增至|上升至|升至|跌至|下降至|降至|減至|僅|共|佔|為)";

function detectScaleAndUnit(rawUnit: string): { scaleKind: ScaleKind; unitLabel: string } {
  const u = rawUnit.trim().replace(/％/g, "%");
  if (!u) return { scaleKind: "raw", unitLabel: "" };
  if (u === "%") return { scaleKind: "pct", unitLabel: "%" };
  if (u.startsWith("億")) return { scaleKind: "yi", unitLabel: u };
  if (u.startsWith("萬")) return { scaleKind: "wan", unitLabel: u };
  if (u.startsWith("千")) return { scaleKind: "qian", unitLabel: u };
  return { scaleKind: "raw", unitLabel: u };
}

function parseQuantityString(raw: unknown): ParsedQuantity | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? { value: raw, scaleKind: "raw", unitLabel: "" } : null;
  }
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;

  const regex = new RegExp(
    `^(?:${QUANT_VERB_PATTERN}|[~～])?\\s*([+-]?\\d+(?:,\\d{3})*(?:\\.\\d+)?)\\s*${UNIT_PATTERN}?$`,
  );
  const match = regex.exec(text);
  if (!match) return null;
  const numStr = match[1].replace(/,/g, "");
  const num = Number(numStr);
  if (!Number.isFinite(num)) return null;
  const { scaleKind, unitLabel } = detectScaleAndUnit(match[2] ?? "");
  return { value: num, scaleKind, unitLabel };
}

function extractBaseUnit(unitLabel: string): string {
  const u = unitLabel.trim().replace(/％/g, "%");
  if (!u) return "";
  if (u === "%") return "%";
  return u.replace(/^[千萬億]/, "");
}

function normalizeScaleValues(
  items: ParsedQuantity[],
): { values: number[]; inferredUnit: string } | null {
  const scales = new Set(items.map((i) => i.scaleKind));
  if (scales.has("pct") && Array.from(scales).some((s) => s !== "pct")) {
    return null;
  }

  const baseUnits = new Set(
    items.map((i) => extractBaseUnit(i.unitLabel)).filter((u) => u.length > 0),
  );
  if (baseUnits.size > 1) {
    return null;
  }

  const units = items.map((i) => i.unitLabel).filter(Boolean);
  const nonEmptyUnit = units[0] ?? "";

  // 若同時出現「萬」與原始大數（例如 600,000 與 220 萬），統一換算為「萬」
  if (scales.has("wan") && (scales.has("raw") || scales.has("qian") || scales.has("yi"))) {
    const values = items.map((i) => {
      if (i.scaleKind === "wan") return i.value;
      if (i.scaleKind === "yi") return Number((i.value * 10000).toFixed(2));
      if (i.scaleKind === "qian") return Number((i.value / 10).toFixed(2));
      if (Math.abs(i.value) >= 1000) return Number((i.value / 10000).toFixed(2));
      return i.value;
    });
    const wanUnit = units.find((u) => u.startsWith("萬")) ?? "萬";
    return { values, inferredUnit: wanUnit };
  }

  // 若同時出現「億」與「萬」以外的純數字大數
  if (scales.has("yi") && scales.has("raw")) {
    const values = items.map((i) => {
      if (i.scaleKind === "yi") return i.value;
      if (Math.abs(i.value) >= 1_000_000) return Number((i.value / 100_000_000).toFixed(3));
      return i.value;
    });
    const yiUnit = units.find((u) => u.startsWith("億")) ?? "億";
    return { values, inferredUnit: yiUnit };
  }

  return {
    values: items.map((i) => i.value),
    inferredUnit: nonEmptyUnit,
  };
}

function isTemporalCategory(cat: string): boolean {
  return /(?:18|19|20)\d{2}/.test(cat) || /\d+\s*年代/.test(cat) || /第[一二三四五]階段/.test(cat);
}

function chooseChartType(
  title: string,
  content: string,
  categories: string[],
  series: DbqChartSeries[],
): DbqChartType {
  const combined = `${title} ${content}`;
  const temporalCount = categories.filter(isTemporalCategory).length;
  if (
    temporalCount < 2 &&
    series.length === 1 &&
    PIE_KEYWORD_RE.test(combined) &&
    series[0].values.every((v) => v >= 0) &&
    series[0].values.some((v) => v > 0)
  ) {
    return "pie";
  }
  if (
    series.length > 1 &&
    STACKED_BAR_KEYWORD_RE.test(combined) &&
    series.every((s) => s.values.every((v) => v >= 0))
  ) {
    return "stacked-bar";
  }
  if (HORIZONTAL_BAR_KEYWORD_RE.test(title)) {
    return "horizontal-bar";
  }
  if (BAR_KEYWORD_RE.test(title)) {
    return "bar";
  }
  if (LINE_KEYWORD_RE.test(combined) && temporalCount >= 2) {
    return "line";
  }
  if (series.length > 1 && !LINE_KEYWORD_RE.test(title)) {
    return "bar";
  }
  if (temporalCount >= 3) {
    return "line";
  }
  return "bar";
}

function coerceChartType(rawType: unknown, categories: string[]): DbqChartType {
  if (typeof rawType === "string") {
    const low = rawType.trim().toLowerCase();
    if (low === "line" || low === "折線圖") return "line";
    if (
      low === "horizontal-bar" ||
      low === "horizontal_bar" ||
      low === "hbar" ||
      low === "橫向棒形圖" ||
      low === "橫向柱狀圖" ||
      low === "條形圖"
    ) {
      return "horizontal-bar";
    }
    if (
      low === "stacked-bar" ||
      low === "stacked_bar" ||
      low === "堆疊棒形圖" ||
      low === "堆疊柱狀圖" ||
      low === "結構棒形圖"
    ) {
      return "stacked-bar";
    }
    if (low === "bar" || low === "柱狀圖" || low === "棒形圖") return "bar";
    if (low === "pie" || low === "圓餅圖" || low === "餅圖") return "pie";
  }
  const temporalCount = categories.filter(isTemporalCategory).length;
  return temporalCount >= 2 ? "line" : "bar";
}

/**
 * 容錯解析模型輸出或外部輸入的 chartData（支援 type 別名、字串數值、扁平單系列）。
 */
export function coerceLooseChartData(raw: unknown): DbqSourceChart | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const rawCategories = Array.isArray(obj.categories)
    ? obj.categories
        .map((c) => (typeof c === "string" ? c.trim() : String(c ?? "").trim()))
        .filter((c) => c.length > 0)
    : [];
  if (rawCategories.length === 0) return null;

  const chartType = coerceChartType(obj.chartType ?? obj.type, rawCategories);
  const title =
    typeof obj.title === "string" && obj.title.trim().length > 0 ? obj.title.trim() : undefined;
  let unit =
    typeof obj.unit === "string" && obj.unit.trim().length > 0 ? obj.unit.trim() : undefined;

  let rawSeriesList: unknown[] = [];
  if (Array.isArray(obj.series)) {
    rawSeriesList = obj.series;
  } else if (Array.isArray(obj.values)) {
    rawSeriesList = [
      {
        name:
          (typeof obj.name === "string" && obj.name.trim()) ||
          title ||
          "數值",
        values: obj.values,
      },
    ];
  }

  const parsedSeries: DbqChartSeries[] = [];
  for (let idx = 0; idx < rawSeriesList.length; idx += 1) {
    const entry = rawSeriesList[idx];
    if (!entry || typeof entry !== "object") continue;
    const sObj = entry as Record<string, unknown>;
    if (!Array.isArray(sObj.values)) continue;

    const sliced = sObj.values.slice(0, rawCategories.length);
    if (sliced.length !== rawCategories.length) continue;

    const parsedQuantities: ParsedQuantity[] = [];
    let allValid = true;
    for (const v of sliced) {
      const q = parseQuantityString(v);
      if (!q) {
        allValid = false;
        break;
      }
      parsedQuantities.push(q);
    }
    if (!allValid || parsedQuantities.length === 0) continue;

    const normalized = normalizeScaleValues(parsedQuantities);
    if (!normalized) continue;
    const { values, inferredUnit } = normalized;
    if (!unit && inferredUnit) {
      unit = inferredUnit;
    }

    const name =
      typeof sObj.name === "string" && sObj.name.trim().length > 0
        ? sObj.name.trim()
        : `數據 ${idx + 1}`;
    parsedSeries.push({ name, values });
  }

  if (parsedSeries.length === 0) return null;

  const candidate = {
    chartType,
    ...(title ? { title } : {}),
    ...(unit ? { unit } : {}),
    categories: rawCategories,
    series: chartType === "pie" ? [parsedSeries[0]] : parsedSeries,
  };

  if (candidate.chartType === "pie") {
    const vals = candidate.series[0].values;
    if (vals.some((v) => v < 0) || vals.every((v) => v <= 0)) {
      candidate.chartType = "bar";
    }
  } else if (
    candidate.chartType === "stacked-bar" &&
    candidate.series.some((s) => s.values.some((v) => v < 0))
  ) {
    candidate.chartType = "bar";
  }

  const checked = dbqSourceChartSchema.safeParse(candidate);
  return checked.success ? checked.data : null;
}

function parseFullWidthPipeTable(content: string): DbqSourceTable | null {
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

function tableToInferredChart(
  table: DbqSourceTable,
  title: string,
  content: string,
): DbqSourceChart | null {
  if (table.headers.length < 2 || table.rows.length < 2) return null;

  const categories = table.rows.map((r, idx) => r[0]?.trim() || `項目 ${idx + 1}`);
  if (new Set(categories).size < 2) return null;

  const series: DbqChartSeries[] = [];
  let inferredUnit = "";

  for (let col = 1; col < table.headers.length; col += 1) {
    const parsedCells: ParsedQuantity[] = [];
    let validCount = 0;
    for (const row of table.rows) {
      const q = parseQuantityString(row[col] ?? "");
      if (q) {
        parsedCells.push(q);
        validCount += 1;
      } else {
        parsedCells.push({ value: 0, scaleKind: "raw", unitLabel: "" });
      }
    }
    if (validCount < 2) continue;

    const normalized = normalizeScaleValues(parsedCells);
    if (!normalized) continue;
    const { values, inferredUnit: colUnit } = normalized;
    if (!inferredUnit && colUnit) inferredUnit = colUnit;
    series.push({
      name: table.headers[col]?.trim() || `數據 ${col}`,
      values,
    });
  }

  if (series.length === 0) return null;

  const chartType = chooseChartType(title, content, categories, series);
  return {
    chartType,
    ...(title.trim() ? { title: title.trim() } : {}),
    ...(inferredUnit ? { unit: inferredUnit } : {}),
    categories,
    series: chartType === "pie" ? [series[0]] : series,
  };
}

function extractFirstQuantifiedValue(text: string): ParsedQuantity | null {
  const regex = new RegExp(
    `(${QUANT_VERB_PATTERN})?\\s*([+-]?\\d+(?:,\\d{3})*(?:\\.\\d+)?)\\s*${UNIT_PATTERN}?`,
    "g",
  );
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const verb = match[1] ?? "";
    const numToken = match[2];
    const unitToken = match[3] ?? "";
    const afterChar = text.slice(match.index + match[0].length).trimStart();

    // 絕對不把「1953 年」「1960年代」當作數值
    if (!unitToken && /^(?:年|年代|世紀|月|日)/.test(afterChar)) continue;

    const numVal = Number(numToken.replace(/,/g, ""));
    if (!Number.isFinite(numVal)) continue;

    const hasExplicitUnit = unitToken.length > 0;
    const hasRichNumericForm =
      /^[+-]/.test(numToken) || numToken.includes(".") || numToken.includes(",");
    const looksLikeBareYear =
      !hasExplicitUnit && !hasRichNumericForm && numVal >= 1800 && numVal <= 2035;
    if (looksLikeBareYear) continue;

    if (!hasExplicitUnit && !hasRichNumericForm && !verb) continue;

    const { scaleKind, unitLabel } = detectScaleAndUnit(unitToken);
    return { value: numVal, scaleKind, unitLabel };
  }
  return null;
}

function inferFromMultilineKeyValue(
  title: string,
  content: string,
): DbqSourceChart | null {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return null;

  const lineEntries: { category: string; rest: string }[] = [];
  for (const line of lines) {
    const colonMatch = /^([^：:]{2,36})[：:]\s*(.+)$/.exec(line);
    if (!colonMatch) continue;
    lineEntries.push({
      category: colonMatch[1].trim(),
      rest: colonMatch[2].trim(),
    });
  }
  if (lineEntries.length < 2) return null;

  // 先嘗試偵測是否每行有多組「主體＋數值」（例如：英國累計建造 6 艘，德國累計建造 4 艘）
  const multiClauseRows = lineEntries.map((entry) => {
    const clauses = entry.rest
      .split(/[，,；;]/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    const seriesMatches: { seriesName: string; q: ParsedQuantity }[] = [];
    for (const rawClause of clauses) {
      const clause = rawClause.replace(/[。．.]+$/, "").trim();
      if (!clause) continue;
      const m = new RegExp(
        `^([\\u4e00-\\u9fffA-Za-z0-9]{1,12}?)\\s*(?:累計|建造|增至|升至|達|約|共|為|佔)*\\s*([+-]?\\d+(?:,\\d{3})*(?:\\.\\d+)?)\\s*${UNIT_PATTERN}$`,
      ).exec(clause);
      if (m) {
        const seriesName = m[1]
          .replace(/(?:累計|建造|增至|升至|達|約|共|為|佔)+$/g, "")
          .trim();
        const num = Number(m[2].replace(/,/g, ""));
        if (seriesName && Number.isFinite(num)) {
          const { scaleKind, unitLabel } = detectScaleAndUnit(m[3]);
          seriesMatches.push({
            seriesName,
            q: { value: num, scaleKind, unitLabel },
          });
        }
      }
    }
    return seriesMatches;
  });

  const firstRowCount = multiClauseRows[0]?.length ?? 0;
  if (
    firstRowCount >= 2 &&
    multiClauseRows.every((r) => r.length === firstRowCount)
  ) {
    const seriesNames = multiClauseRows[0].map((m) => m.seriesName);
    const sameNames = multiClauseRows.every((r) =>
      r.every((m, idx) => m.seriesName === seriesNames[idx]),
    );
    if (sameNames) {
      const categories = lineEntries.map((e) => e.category);
      const series: DbqChartSeries[] = [];
      let inferredUnit = "";
      let mixedUnitDetected = false;
      for (let sIdx = 0; sIdx < firstRowCount; sIdx += 1) {
        const quantities = multiClauseRows.map((r) => r[sIdx].q);
        const normalized = normalizeScaleValues(quantities);
        if (!normalized) {
          mixedUnitDetected = true;
          break;
        }
        const { values, inferredUnit: u } = normalized;
        if (!inferredUnit && u) inferredUnit = u;
        series.push({ name: seriesNames[sIdx], values });
      }
      if (!mixedUnitDetected && series.length > 0) {
        const chartType = chooseChartType(title, content, categories, series);
        return {
          chartType,
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(inferredUnit ? { unit: inferredUnit } : {}),
          categories,
          series,
        };
      }
    }
  }

  // 單系列多行：每行提取一個主要量化數值
  const categories: string[] = [];
  const quantities: ParsedQuantity[] = [];
  for (const entry of lineEntries) {
    const q = extractFirstQuantifiedValue(entry.rest);
    if (!q) continue;
    categories.push(entry.category);
    quantities.push(q);
  }

  if (categories.length < 2 || new Set(categories).size < 2) return null;

  const normalized = normalizeScaleValues(quantities);
  if (!normalized) return null;
  const { values, inferredUnit } = normalized;
  const series: DbqChartSeries[] = [{ name: title.trim() || "數值", values }];
  const chartType = chooseChartType(title, content, categories, series);

  return {
    chartType,
    ...(title.trim() ? { title: title.trim() } : {}),
    ...(inferredUnit ? { unit: inferredUnit } : {}),
    categories,
    series: chartType === "pie" ? [series[0]] : series,
  };
}

function inferFromInlineChronology(
  title: string,
  content: string,
): DbqSourceChart | null {
  const yearMarkerRe =
    /((?:18\d{2}|19\d{2}|20[0-2]\d)(?:\s*[–\-－—~至]\s*(?:18\d{2}|19\d{2}|20[0-2]\d))?\s*年(?:代(?:初|中|末)?)?)/g;

  const markers: { label: string; endIndex: number; startIndex: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = yearMarkerRe.exec(content)) !== null) {
    markers.push({
      label: m[1].replace(/\s+/g, ""),
      startIndex: m.index,
      endIndex: m.index + m[0].length,
    });
  }

  if (markers.length < 2) return null;

  const categories: string[] = [];
  const quantities: ParsedQuantity[] = [];

  for (let i = 0; i < markers.length; i += 1) {
    const curr = markers[i];
    const nextStart = i + 1 < markers.length ? markers[i + 1].startIndex : content.length;
    const rawSlice = content.slice(curr.endIndex, nextStart);
    const clause = rawSlice.split(/[。！？\n]/)[0] ?? rawSlice;
    const q = extractFirstQuantifiedValue(clause);
    if (!q) continue;
    if (categories.includes(curr.label)) continue;
    categories.push(curr.label);
    quantities.push(q);
  }

  if (categories.length < 2) return null;

  const normalized = normalizeScaleValues(quantities);
  if (!normalized) return null;
  const { values, inferredUnit } = normalized;
  const series: DbqChartSeries[] = [{ name: title.trim() || "統計數據", values }];
  const chartType = chooseChartType(title, content, categories, series);

  return {
    chartType,
    ...(title.trim() ? { title: title.trim() } : {}),
    ...(inferredUnit ? { unit: inferredUnit } : {}),
    categories,
    series: chartType === "pie" ? [series[0]] : series,
  };
}

/**
 * 當 DBQ 史料屬圖表／統計表或標題標明為示意圖／統計圖但缺乏 `chartData` 時，
 * 從結構化表格或數字文字描述自動抽取數列並推斷 SVG 圖表規格。
 */
export function inferChartDataFromSource(
  source: Pick<
    DbqSource,
    "title" | "provenance" | "sourceType" | "content" | "tableData" | "chartData" | "imageUrl"
  >,
): DbqSourceChart | null {
  if (source.chartData) {
    const coerced = coerceLooseChartData(source.chartData);
    if (coerced) return coerced;
  }

  if (source.imageUrl?.trim()) return null;

  const isChartOrTableType = source.sourceType === "chart" || source.sourceType === "table";
  const hasChartKeyword = CHART_KEYWORD_RE.test(`${source.title} ${source.provenance}`);
  if (!isChartOrTableType && !hasChartKeyword) return null;

  // 策略 A：tableData 或內文表格（全形 ｜ 或半形 | / TSV / CSV）
  if (source.tableData && (source.sourceType === "chart" || hasChartKeyword)) {
    const fromTable = tableToInferredChart(source.tableData, source.title, source.content);
    if (fromTable) return fromTable;
  }
  if (source.tableData && source.sourceType === "table" && !hasChartKeyword) {
    return null;
  }
  const fullWidthTable = parseFullWidthPipeTable(source.content);
  if (fullWidthTable) {
    const fromFullTable = tableToInferredChart(fullWidthTable, source.title, source.content);
    if (fromFullTable) return fromFullTable;
  }
  const delimitedTable = parseDelimitedTableText(source.content);
  if (delimitedTable) {
    const fromDelimited = tableToInferredChart(delimitedTable, source.title, source.content);
    if (fromDelimited) return fromDelimited;
  }

  // 策略 B：多行「年份／時期：數值」列表
  const fromMultiline = inferFromMultilineKeyValue(source.title, source.content);
  if (fromMultiline) return fromMultiline;

  // 策略 C：行內編年數值描述（例如「戰後香港人口增長示意圖」）
  return inferFromInlineChronology(source.title, source.content);
}
