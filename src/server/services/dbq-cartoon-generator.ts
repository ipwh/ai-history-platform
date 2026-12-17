/**
 * DBQ 政治漫畫／海報自動生成與冷啟動資產補繪服務。
 *
 * 解決情境：
 *   1. AI 生成題組或既有題組（如只有文字描述的 cartoon/poster 資料）缺少 `imageUrl` 時，
 *      自動呼叫 Gemini / Vertex AI 原生生圖模型繪製復古報章政治漫畫並寫入 `dbq_assets`。
 *   2. Cloud Run 重啟後 `/tmp/data/uploads` 暫存遺失時，可依原題目資料描述即時重繪寫回原儲存位置。
 */
import { getServerConfig, isDemoLlmMode, type ServerConfig } from "../config";
import { newId } from "../db/connection";
import { fetchGcpMetadataAccessToken } from "../llm/chat-client";
import {
  createDbqAssetRecord,
  getDbqAssetById,
  getDbqPromptInternal,
  updateDbqPrompt,
  type DbqAssetRecord,
} from "../repositories/dbq";
import { readStoredFile, resolveStorageProvider } from "../storage";
import { extractAssetIdFromSource } from "./dbq-media-helper";

const DEFAULT_CARTOON_IMAGE_MODELS = [
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
] as const;

const CARTOON_GENERATION_TIMEOUT_MS = 25_000;

interface ImageGenerationEndpoint {
  baseUrl: string;
  authMode: "vertex-adc" | "api-key";
  apiKey: string | null;
}

interface GeminiInlineImagePart {
  thought?: boolean;
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
  inline_data?: {
    mime_type?: string;
    data?: string;
  };
}

interface GeminiImageResponse {
  candidates?: {
    content?: {
      parts?: GeminiInlineImagePart[];
    };
  }[];
  error?: {
    message?: string;
  };
}

const inFlightByPrompt = new Map<
  string,
  Promise<{ updated: boolean; generatedCount: number }>
>();

const inFlightByAsset = new Map<string, Promise<Buffer | null>>();

export function canGenerateDbqCartoonImage(config: ServerConfig = getServerConfig()): boolean {
  if (
    config.visionLlm.configured &&
    (config.visionLlm.provider === "vertex-gemini" || config.visionLlm.provider === "gemini") &&
    Boolean(config.visionLlm.baseUrl)
  ) {
    return true;
  }
  if (!isDemoLlmMode(config) && config.llm.provider === "gemini" && config.llm.configured) {
    return Boolean(config.llm.baseUrl && config.llm.apiKey);
  }
  return false;
}

function resolveImageEndpoint(config: ServerConfig): ImageGenerationEndpoint | null {
  if (
    config.visionLlm.configured &&
    (config.visionLlm.provider === "vertex-gemini" || config.visionLlm.provider === "gemini") &&
    config.visionLlm.baseUrl
  ) {
    return {
      baseUrl: config.visionLlm.baseUrl,
      authMode: config.visionLlm.provider === "vertex-gemini" ? "vertex-adc" : "api-key",
      apiKey: config.visionLlm.apiKey,
    };
  }
  if (
    !isDemoLlmMode(config) &&
    config.llm.provider === "gemini" &&
    config.llm.configured &&
    config.llm.baseUrl &&
    config.llm.apiKey
  ) {
    return {
      baseUrl: config.llm.baseUrl,
      authMode: "api-key",
      apiKey: config.llm.apiKey,
    };
  }
  return null;
}

function resolveCartoonImageModels(): string[] {
  const custom = process.env.CARTOON_IMAGE_MODEL?.trim();
  const list = custom
    ? [custom, ...DEFAULT_CARTOON_IMAGE_MODELS]
    : [...DEFAULT_CARTOON_IMAGE_MODELS];
  return Array.from(new Set(list));
}

function buildCartoonPrompt(source: {
  sourceType: string;
  title: string;
  provenance: string;
  content: string;
  imageAlt?: string;
}): string {
  const kindText =
    source.sourceType === "poster"
      ? "historical propaganda or public notice poster illustration"
      : "classic 20th-century editorial political cartoon";
  const description = source.imageAlt?.trim() || source.content.trim();
  return [
    `Create a clear, high-contrast ${kindText} suitable for a secondary school history exam (HKDSE DBQ).`,
    "Visual style: vintage newspaper ink-line drawing with subtle cross-hatching and muted sepia/parchment paper tone, clean composition, no watermarks, no modern UI frames.",
    `Title / Topic: ${source.title}`,
    `Historical context / Provenance: ${source.provenance}`,
    `Scene details to depict faithfully: ${description}`,
    "If there are labels, signs, or speech bubbles shown in the scene description, render short, legible Traditional Chinese labels matching the description (or clear symbolic emblems if labels are long).",
  ].join("\n");
}

function extractImageFromResponse(
  payload: GeminiImageResponse,
): { bytes: Buffer; mimeType: string } | null {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.thought) continue;
    const inline = part.inlineData ?? part.inline_data;
    const base64 = inline?.data?.trim();
    if (!base64) continue;
    const bytes = Buffer.from(base64, "base64");
    if (bytes.byteLength === 0) continue;
    const rawMime =
      ("mimeType" in (inline ?? {}) ? part.inlineData?.mimeType : part.inline_data?.mime_type) ??
      "image/png";
    const mimeType = rawMime.startsWith("image/") ? rawMime : "image/png";
    return { bytes, mimeType };
  }
  return null;
}

function extFromMime(mimeType: string): string {
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  return ".png";
}

async function generateCartoonImage(source: {
  sourceType: string;
  title: string;
  provenance: string;
  content: string;
  imageAlt?: string;
}): Promise<{ bytes: Buffer; mimeType: string } | null> {
  const config = getServerConfig();
  const endpoint = resolveImageEndpoint(config);
  if (!endpoint) return null;

  const models = resolveCartoonImageModels();
  const promptText = buildCartoonPrompt(source);

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CARTOON_GENERATION_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (endpoint.authMode === "vertex-adc") {
        const token = await fetchGcpMetadataAccessToken(controller.signal);
        headers.authorization = ["Bearer", token].join(" ");
      } else if (endpoint.apiKey) {
        headers["x-goog-api-key"] = endpoint.apiKey;
      }

      const url = `${endpoint.baseUrl.replace(/\/$/, "")}/models/${encodeURIComponent(
        model,
      )}:generateContent`;

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: promptText }],
            },
          ],
          generationConfig: {
            responseModalities: ["IMAGE"],
          },
        }),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let payload: GeminiImageResponse | null = null;
      try {
        payload = JSON.parse(rawText) as GeminiImageResponse;
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const msg = payload?.error?.message ?? `HTTP ${response.status}`;
        console.warn(`[dbq-cartoon-generator] Model ${model} failed (${response.status}): ${msg}`);
        continue;
      }

      if (!payload) {
        console.warn(`[dbq-cartoon-generator] Model ${model} returned non-JSON response.`);
        continue;
      }

      const image = extractImageFromResponse(payload);
      if (image) return image;

      console.warn(`[dbq-cartoon-generator] Model ${model} returned no inline image part.`);
    } catch (err) {
      console.warn(
        `[dbq-cartoon-generator] Model ${model} request error:`,
        err instanceof Error ? err.message : String(err),
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

async function runEnsureDbqPromptCartoonImages(
  promptId: string,
): Promise<{ updated: boolean; generatedCount: number }> {
  const prompt = getDbqPromptInternal(promptId);
  if (!prompt) return { updated: false, generatedCount: 0 };

  const visualIndices: number[] = [];
  for (let i = 0; i < prompt.sources.length; i += 1) {
    const src = prompt.sources[i];
    if (src.sourceType !== "cartoon" && src.sourceType !== "poster") continue;
    if (!src.imageUrl?.trim()) {
      visualIndices.push(i);
      continue;
    }
    if (src.imageUrl.startsWith("/api/dbq/assets/")) {
      const assetId = extractAssetIdFromSource(src);
      if (!assetId) {
        visualIndices.push(i);
        continue;
      }
      const asset = getDbqAssetById(assetId);
      if (!asset) {
        visualIndices.push(i);
        continue;
      }
      const existingBytes = await readStoredFile(asset.storageLocator);
      if (!existingBytes) {
        visualIndices.push(i);
      }
    }
  }

  if (visualIndices.length === 0) {
    return { updated: false, generatedCount: 0 };
  }
  if (!canGenerateDbqCartoonImage()) {
    return { updated: false, generatedCount: 0 };
  }

  const nextSources = prompt.sources.map((s) => ({ ...s }));
  const storage = resolveStorageProvider();
  let generatedCount = 0;

  for (const idx of visualIndices) {
    const src = nextSources[idx];
    const generated = await generateCartoonImage(src);
    if (!generated) continue;

    const existingAssetId = extractAssetIdFromSource(src);
    const existingAsset = existingAssetId ? getDbqAssetById(existingAssetId) : null;

    if (existingAsset) {
      await storage.save(existingAsset.storageLocator, generated.bytes);
      nextSources[idx] = {
        ...src,
        assetId: existingAsset.id,
        imageUrl: `/api/dbq/assets/${existingAsset.id}`,
        imageAlt: src.imageAlt || src.content || src.title,
        imageCaption: src.imageCaption || src.title,
      };
      generatedCount += 1;
      continue;
    }

    const assetId = newId("dbqimg");
    const ext = extFromMime(generated.mimeType);
    const locator = await storage.save(`dbq-assets/${assetId}${ext}`, generated.bytes);
    createDbqAssetRecord({
      id: assetId,
      promptId: prompt.id,
      storageLocator: locator,
      mimeType: generated.mimeType,
      altText: (src.imageAlt || src.content || src.title).slice(0, 500),
    });
    nextSources[idx] = {
      ...src,
      assetId,
      imageUrl: `/api/dbq/assets/${assetId}`,
      imageAlt: src.imageAlt || src.content || src.title,
      imageCaption: src.imageCaption || src.title,
    };
    generatedCount += 1;
  }

  if (generatedCount > 0) {
    updateDbqPrompt(prompt.id, { sources: nextSources });
    return { updated: true, generatedCount };
  }

  return { updated: false, generatedCount: 0 };
}

/**
 * 檢查並補齊指定 DBQ 題組內缺少實圖（或檔案遺失）的漫畫／海報資料。
 */
export async function ensureDbqPromptCartoonImages(
  promptId: string,
): Promise<{ updated: boolean; generatedCount: number }> {
  const existing = inFlightByPrompt.get(promptId);
  if (existing) return existing;

  const task = runEnsureDbqPromptCartoonImages(promptId).finally(() => {
    inFlightByPrompt.delete(promptId);
  });
  inFlightByPrompt.set(promptId, task);
  return task;
}

/**
 * 當 Cloud Run 容器重啟導致 `/tmp/data/uploads` 資產檔案遺失時，依題目描述重繪並寫回儲存層。
 */
export async function regenerateMissingCartoonAsset(
  asset: DbqAssetRecord,
): Promise<Buffer | null> {
  if (!asset.promptId) return null;
  if (!canGenerateDbqCartoonImage()) return null;

  const existing = inFlightByAsset.get(asset.id);
  if (existing) return existing;

  const task = (async (): Promise<Buffer | null> => {
    try {
      const prompt = getDbqPromptInternal(asset.promptId!);
      if (!prompt) return null;

      const matchingSource =
        prompt.sources.find(
          (src) =>
            (src.sourceType === "cartoon" || src.sourceType === "poster") &&
            extractAssetIdFromSource(src) === asset.id,
        ) ??
        prompt.sources.find(
          (src) => src.sourceType === "cartoon" || src.sourceType === "poster",
        );

      if (!matchingSource) return null;

      const generated = await generateCartoonImage(matchingSource);
      if (!generated) return null;

      await resolveStorageProvider().save(asset.storageLocator, generated.bytes);
      return generated.bytes;
    } catch (err) {
      console.warn(
        `[dbq-cartoon-generator] Failed to regenerate missing asset ${asset.id}:`,
        err instanceof Error ? err.message : String(err),
      );
      return null;
    } finally {
      inFlightByAsset.delete(asset.id);
    }
  })();

  inFlightByAsset.set(asset.id, task);
  return task;
}
