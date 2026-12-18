import type { DbqChartSeries, DbqChartType, DbqSourceChart, DbqSourceTable } from "./dbq-types";

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isMarkdownSeparatorRow(line: string): boolean {
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(line.trim());
}

/**
 * 解析教師貼上的 TSV（Excel／試算表複製）、CSV（支援雙引號）或 Markdown 管道表格文字。
 * 要求至少包含 2 欄及 2 列（1 列標題＋至少 1 列數據），否則回傳 null。
 */
export function parseDelimitedTableText(raw: string): DbqSourceTable | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isMarkdownSeparatorRow(l));

  if (lines.length < 2) return null;

  const first = lines[0];
  const isPipe = first.includes("|") && lines.every((l) => l.includes("|"));
  const isTsv = !isPipe && first.includes("\t");

  const splitRow = (line: string): string[] => {
    if (isPipe) {
      const stripped = line.replace(/^\|/, "").replace(/\|$/, "");
      return stripped.split("|").map((cell) => cell.trim());
    }
    if (isTsv) {
      return line.split("\t").map((cell) => cell.trim());
    }
    return parseCsvLine(line);
  };

  const parsedRows = lines.map(splitRow);
  const colCount = parsedRows[0]?.length ?? 0;
  if (colCount < 2) return null;

  const headers = parsedRows[0].map((h, idx) => h || `欄 ${idx + 1}`);
  const dataRows = parsedRows
    .slice(1)
    .map((row) => {
      if (row.length === colCount) return row;
      if (row.length < colCount) {
        return [...row, ...Array<string>(colCount - row.length).fill("")];
      }
      return row.slice(0, colCount);
    })
    .filter((row) => row.some((cell) => cell.length > 0));

  if (dataRows.length === 0) return null;
  return { headers, rows: dataRows };
}

function parseNumericCell(cell: string): number | null {
  const cleaned = cell
    .trim()
    .replace(/,/g, "")
    .replace(/[%％$＄]/g, "")
    .replace(/^[約~～]+/, "");
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * 將結構化數據表轉換為純 SVG 統計圖表規格（第 1 欄為類別／年份，第 2 欄起為數值系列）。
 * 圓餅圖僅取首個數值系列（且值必須大於或等於 0）。若無法抽出有效數值系列則回傳 null。
 */
export function tableToChartData(
  table: DbqSourceTable,
  chartType: DbqChartType,
  title?: string,
  unit?: string,
): DbqSourceChart | null {
  if (table.headers.length < 2 || table.rows.length === 0) return null;

  const categories = table.rows.map((r, idx) => r[0]?.trim() || `項目 ${idx + 1}`);
  const series: DbqChartSeries[] = [];

  const maxCols = chartType === "pie" ? 2 : table.headers.length;
  for (let col = 1; col < maxCols; col += 1) {
    const values: number[] = [];
    let validCount = 0;
    for (const row of table.rows) {
      const parsed = parseNumericCell(row[col] ?? "");
      if (parsed === null) {
        values.push(0);
      } else {
        values.push(parsed);
        validCount += 1;
      }
    }
    if (validCount === 0) continue;
    if (chartType === "pie" && values.every((v) => v <= 0)) continue;
    series.push({
      name: table.headers[col]?.trim() || `數據 ${col}`,
      values: chartType === "pie" ? values.map((v) => Math.max(0, v)) : values,
    });
  }

  if (series.length === 0) return null;

  const resolvedChartType: DbqChartType =
    chartType === "stacked-bar" && series.some((s) => s.values.some((v) => v < 0))
      ? "bar"
      : chartType;

  return {
    chartType: resolvedChartType,
    ...(title?.trim() ? { title: title.trim() } : {}),
    ...(unit?.trim() ? { unit: unit.trim() } : {}),
    categories,
    series,
  };
}
