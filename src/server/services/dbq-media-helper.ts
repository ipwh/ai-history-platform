import type { DbqSourceChart, DbqSourceTable } from "@/lib/dbq-types";
import type { ChatImageAttachment } from "../llm/chat-client";
import { getDbqAssetById } from "../repositories/dbq";
import { readStoredFile } from "../storage";

const MAX_VISION_IMAGES = 2;
const MAX_VISION_IMAGE_BYTES = 4 * 1024 * 1024;

export function extractAssetIdFromSource(source: {
  assetId?: string;
  imageUrl?: string;
}): string | null {
  if (source.assetId && source.assetId.trim()) return source.assetId.trim();
  if (!source.imageUrl) return null;
  const match = /\/api\/dbq\/assets\/([^/?#]+)/.exec(source.imageUrl);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function loadChatImagesForAssets(
  entries: { label: string; assetId: string }[],
): Promise<ChatImageAttachment[]> {
  const attachments: ChatImageAttachment[] = [];
  for (const entry of entries) {
    if (attachments.length >= MAX_VISION_IMAGES) break;
    try {
      const asset = getDbqAssetById(entry.assetId);
      if (!asset) continue;
      const bytes = await readStoredFile(asset.storageLocator);
      if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_VISION_IMAGE_BYTES) continue;
      attachments.push({
        mimeType: asset.mimeType || "image/png",
        base64: bytes.toString("base64"),
        label: entry.label,
      });
    } catch {
      // 圖片讀取失敗時不阻斷文字流程
    }
  }
  return attachments;
}

export function formatTableDataForPrompt(table: DbqSourceTable): string {
  return (
    `[表格欄目] ${table.headers.join("｜")}\n` +
    table.rows.map((r) => r.join("｜")).join("\n")
  );
}

export function formatChartDataForPrompt(chart: DbqSourceChart): string {
  const chartLabel =
    chart.chartType === "bar" ? "柱狀圖" : chart.chartType === "line" ? "折線圖" : "圓餅圖";
  const unitSuffix = chart.unit ? `（單位：${chart.unit}）` : "";
  const seriesLines = chart.series
    .map(
      (s) =>
        `${s.name}：${chart.categories
          .map((cat, idx) => `${cat}=${s.values[idx] ?? 0}`)
          .join("、")}`,
    )
    .join("\n");
  return `[統計圖表（${chartLabel}）：${chart.title ?? "數據圖表"}${unitSuffix}]\n${seriesLines}`;
}
