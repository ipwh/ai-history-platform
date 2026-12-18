/**
 * DBQ 政治漫畫／海報自動生成與冷啟動資產補繪服務。
 *
 * 解決情境：
 *   1. AI 生成題組或既有題組（如只有文字描述的 cartoon/poster 資料）缺少 `imageUrl` 時，
 *      自動呼叫 Gemini / Vertex AI 原生生圖模型繪製復古報章政治漫畫並寫入 `dbq_assets`。
 *   2. Cloud Run 重啟後 `/tmp/data/uploads` 暫存遺失時，可依原題目資料描述即時重繪寫回原儲存位置。
 */
import { inferCartoonOrPosterSourceType } from "@/lib/dbq-source-display";
import { getServerConfig, isDemoLlmMode, type ServerConfig } from "../config";
import { newId } from "../db/connection";
import {
  fetchGcpMetadataAccessToken,
  requestGeminiJsonCompletion,
  requestJsonCompletion,
  type ChatMessage,
} from "../llm/chat-client";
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

export interface CartoonTextRequirements {
  bottomCaption: string | null;
  requiredLabels: string[];
}

export function extractCartoonTextRequirements(description: string): CartoonTextRequirements {
  const text = description.trim();
  if (!text) {
    return { bottomCaption: null, requiredLabels: [] };
  }

  const bottomMatch =
    /(?:漫畫|圖畫|畫面)?(?:下方|底部|底端|正下方|圖下)(?:有|寫有|寫著|印有|附有|標示|配以)?(?:一行|一段|一句)?(?:文字|標題|旁白|圖說|對白|字句|說明)?[：:\s]*[「『"“]([^」』"”]{2,48})[」』"”]/.exec(
      text,
    ) ??
    /(?:旁白|配文|圖說)(?:寫著|寫道|寫有|為)?[：:\s]*[「『"“]([^」』"”]{2,48})[」』"”]/.exec(
      text,
    );
  const bottomCaption = bottomMatch?.[1]?.trim() || null;

  const labels: string[] = [];
  const seen = new Set<string>();
  const labelRe = /[「『]([^」』]{1,48})[」』]/g;
  let match: RegExpExecArray | null;
  while ((match = labelRe.exec(text)) !== null) {
    const label = match[1].trim();
    if (!label || label === bottomCaption || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }

  return {
    bottomCaption,
    requiredLabels: labels,
  };
}

export function buildCartoonPrompt(
  source: {
    sourceType: string;
    title: string;
    provenance: string;
    content: string;
    imageAlt?: string;
  },
  retryFeedback?: string,
): string {
  const kindText =
    source.sourceType === "poster"
      ? "historical propaganda or public notice poster illustration"
      : "classic 20th-century editorial political cartoon";
  const description = source.imageAlt?.trim() || source.content.trim();
  const requirements = extractCartoonTextRequirements(description);

  const lines = [
    `Create a clear, high-contrast ${kindText} suitable for a secondary school history exam (HKDSE DBQ).`,
    "Visual style: vintage newspaper ink-line drawing with subtle cross-hatching and muted sepia/parchment paper tone, clean composition, no watermarks, no modern UI frames.",
    `Title / Topic: ${source.title}`,
    `Historical context / Provenance: ${source.provenance}`,
    `Scene details to depict faithfully (include EVERY character, object, action, and prop described): ${description}`,
    "Typography rule: ALL in-scene labels, signs, speech bubbles, and captions MUST be rendered in crisp, bold, legible Traditional Chinese (繁體中文) dark-ink lettering — NEVER omit them, NEVER replace them with blank shapes, and NEVER convert to Simplified Chinese or gibberish.",
  ];

  if (requirements.requiredLabels.length > 0) {
    lines.push(
      `MANDATORY IN-SCENE TEXT LABELS (every single item below MUST appear clearly inside the scene on its corresponding object, umbrella, sign, or speech bubble): ${requirements.requiredLabels
        .map((label) => `「${label}」`)
        .join("、")}.`,
    );
  }

  if (requirements.bottomCaption) {
    lines.push(
      `MANDATORY BOTTOM CAPTION BAR: Along the bottom edge inside the cartoon border, reserve a clean horizontal off-white/parchment caption strip and print this EXACT Traditional Chinese text centered in large, crisp dark-ink lettering: 「${requirements.bottomCaption}」.`,
    );
  }

  if (retryFeedback?.trim()) {
    lines.push(
      `CRITICAL CORRECTION FROM PREVIOUS DRAFT: ${retryFeedback.trim()} Ensure every missing or illegible Traditional Chinese word is prominently and unmistakably drawn.`,
    );
  }

  return lines.join("\n");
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

async function requestImageFromModels(
  endpoint: ImageGenerationEndpoint,
  models: string[],
  promptText: string,
): Promise<{ bytes: Buffer; mimeType: string } | null> {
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

async function verifyCartoonImageWithVision(
  image: { bytes: Buffer; mimeType: string },
  source: { title: string },
  requirements: CartoonTextRequirements,
  config: ServerConfig,
): Promise<{ passed: boolean; missingTexts: string[] }> {
  const expectedTexts = [
    ...requirements.requiredLabels,
    ...(requirements.bottomCaption ? [requirements.bottomCaption] : []),
  ];
  if (expectedTexts.length === 0) {
    return { passed: true, missingTexts: [] };
  }
  const v = config.visionLlm;
  if (!v.configured || !v.baseUrl || !v.model) {
    return { passed: true, missingTexts: [] };
  }

  try {
    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          "你是歷史科政治漫畫品質核查員。請檢查附圖是否已清晰繪出所有指定繁體中文標語與底部文字。只輸出單一 JSON 物件：{ passed: boolean, missingTexts: string[], notes?: string }。",
      },
      {
        role: "user",
        content: [
          `漫畫主題：${source.title}`,
          "請逐項核對以下必備繁體中文文字是否已在附圖中清晰可見（不可遺漏、不可嚴重亂碼或變成無意義字元）：",
          ...expectedTexts.map((t, i) => `${i + 1}. 「${t}」`),
          "若全部皆可辨識，請回傳 { \"passed\": true, \"missingTexts\": [] }；若有任一項缺失或無法辨識，請設 passed: false 並於 missingTexts 列出遺漏的文字字串。",
        ].join("\n"),
        images: [
          {
            mimeType: image.mimeType,
            base64: image.bytes.toString("base64"),
            label: source.title,
          },
        ],
      },
    ];

    const vOpts = {
      apiKey: v.apiKey ?? "",
      baseUrl: v.baseUrl,
      model: v.model,
      authMode: v.provider === "vertex-gemini" ? ("vertex-adc" as const) : ("api-key" as const),
      timeoutMs: 15_000,
      maxTokens: 512,
      thinking: null,
      reasoningEffort: null,
      temperature: 0,
    };

    const res =
      v.provider === "openai-compatible"
        ? await requestJsonCompletion(vOpts, messages, "dbq-cartoon-verify")
        : await requestGeminiJsonCompletion(vOpts, messages);

    const obj = (res.data ?? {}) as Record<string, unknown>;
    const passed = Boolean(obj.passed);
    const missingTexts = Array.isArray(obj.missingTexts)
      ? obj.missingTexts
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
      : [];

    if (passed) {
      return { passed: true, missingTexts: [] };
    }
    return {
      passed: false,
      missingTexts: missingTexts.length > 0 ? missingTexts : expectedTexts,
    };
  } catch (err) {
    console.warn(
      "[dbq-cartoon-generator] Vision verification skipped after error:",
      err instanceof Error ? err.message : String(err),
    );
    return { passed: true, missingTexts: [] };
  }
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
  const description = source.imageAlt?.trim() || source.content.trim();
  const requirements = extractCartoonTextRequirements(description);
  const promptText = buildCartoonPrompt(source);

  const firstImage = await requestImageFromModels(endpoint, models, promptText);
  if (!firstImage) return null;

  if (requirements.requiredLabels.length > 0 || requirements.bottomCaption !== null) {
    const verification = await verifyCartoonImageWithVision(
      firstImage,
      source,
      requirements,
      config,
    );
    if (!verification.passed && verification.missingTexts.length > 0) {
      console.warn(
        `[dbq-cartoon-generator] Vision check flagged missing cartoon text (${verification.missingTexts.join("、")}); retrying once.`,
      );
      const retryPrompt = buildCartoonPrompt(
        source,
        `上一次生成遺漏或未能清晰辨識以下必備繁體中文文字：${verification.missingTexts
          .map((t) => `「${t}」`)
          .join("、")}`,
      );
      const retriedImage = await requestImageFromModels(endpoint, models, retryPrompt);
      if (retriedImage) return retriedImage;
    }
  }

  return firstImage;
}

async function runEnsureDbqPromptCartoonImages(
  promptId: string,
): Promise<{ updated: boolean; generatedCount: number }> {
  const prompt = getDbqPromptInternal(promptId);
  if (!prompt) return { updated: false, generatedCount: 0 };

  const visualEntries: { index: number; visualType: "cartoon" | "poster" }[] = [];
  for (let i = 0; i < prompt.sources.length; i += 1) {
    const src = prompt.sources[i];
    const visualType = inferCartoonOrPosterSourceType(src);
    if (!visualType) continue;
    if (!src.imageUrl?.trim()) {
      visualEntries.push({ index: i, visualType });
      continue;
    }
    if (src.imageUrl.startsWith("/api/dbq/assets/")) {
      const assetId = extractAssetIdFromSource(src);
      if (!assetId) {
        visualEntries.push({ index: i, visualType });
        continue;
      }
      const asset = getDbqAssetById(assetId);
      if (!asset) {
        visualEntries.push({ index: i, visualType });
        continue;
      }
      const existingBytes = await readStoredFile(asset.storageLocator);
      if (!existingBytes) {
        visualEntries.push({ index: i, visualType });
      }
    }
  }

  if (visualEntries.length === 0) {
    return { updated: false, generatedCount: 0 };
  }
  if (!canGenerateDbqCartoonImage()) {
    return { updated: false, generatedCount: 0 };
  }

  const nextSources = prompt.sources.map((s) => ({ ...s }));
  const storage = resolveStorageProvider();
  let generatedCount = 0;

  for (const { index: idx, visualType } of visualEntries) {
    const src = nextSources[idx];
    const generated = await generateCartoonImage({ ...src, sourceType: visualType });
    if (!generated) continue;

    const existingAssetId = extractAssetIdFromSource(src);
    const existingAsset = existingAssetId ? getDbqAssetById(existingAssetId) : null;

    if (existingAsset) {
      await storage.save(existingAsset.storageLocator, generated.bytes);
      nextSources[idx] = {
        ...src,
        sourceType: visualType,
        assetId: existingAsset.id,
        imageUrl: `/api/dbq/assets/${existingAsset.id}`,
        imageAlt: src.imageAlt || src.content || src.title,
        ...(src.imageCaption ? { imageCaption: src.imageCaption } : {}),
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
      sourceType: visualType,
      assetId,
      imageUrl: `/api/dbq/assets/${assetId}`,
      imageAlt: src.imageAlt || src.content || src.title,
      ...(src.imageCaption ? { imageCaption: src.imageCaption } : {}),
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
            inferCartoonOrPosterSourceType(src) !== null &&
            extractAssetIdFromSource(src) === asset.id,
        ) ??
        prompt.sources.find((src) => inferCartoonOrPosterSourceType(src) !== null);

      if (!matchingSource) return null;

      const resolvedType =
        inferCartoonOrPosterSourceType(matchingSource) ?? matchingSource.sourceType;
      const generated = await generateCartoonImage({
        ...matchingSource,
        sourceType: resolvedType,
      });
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
