import { DBQ_CHART_TYPE_LABELS, type DbqSourceChart, type DbqSourceTable } from "@/lib/dbq-types";
import type { ChatImageAttachment } from "../llm/chat-client";
import { getDbqAssetById } from "../repositories/dbq";
import { readStoredFile } from "../storage";

const MAX_VISION_IMAGES = 2;
const MAX_VISION_IMAGE_BYTES = 5 * 1024 * 1024;

function normalizeVisionMimeType(rawMime: string | null | undefined): string {
  const base = (rawMime ?? "").split(";")[0]?.trim().toLowerCase();
  if (base === "image/jpg") return "image/jpeg";
  if (base && base.startsWith("image/")) return base;
  return "image/png";
}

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
      if (!asset) {
        console.warn(`[dbq-media-helper] Asset not found for vision load: ${entry.assetId}`);
        continue;
      }
      const bytes = await readStoredFile(asset.storageLocator);
      if (!bytes || bytes.byteLength === 0) {
        console.warn(`[dbq-media-helper] Empty or missing asset file for vision load: ${entry.assetId}`);
        continue;
      }
      if (bytes.byteLength > MAX_VISION_IMAGE_BYTES) {
        console.warn(
          `[dbq-media-helper] Asset exceeds ${MAX_VISION_IMAGE_BYTES} byte vision limit: ${entry.assetId} (${bytes.byteLength} bytes)`,
        );
        continue;
      }
      attachments.push({
        mimeType: normalizeVisionMimeType(asset.mimeType),
        base64: bytes.toString("base64"),
        label: entry.label,
      });
    } catch (error) {
      console.warn(
        `[dbq-media-helper] Failed to load asset ${entry.assetId} for vision:`,
        error instanceof Error ? error.message : String(error),
      );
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
  const chartLabel = DBQ_CHART_TYPE_LABELS[chart.chartType] ?? "統計圖表";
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
