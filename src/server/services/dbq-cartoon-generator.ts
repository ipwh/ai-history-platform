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
  options?: { textFreeFallback?: boolean },
): string {
  const kindText =
    source.sourceType === "poster"
      ? "historical propaganda or public notice poster illustration"
      : "classic 20th-century editorial political cartoon";
  const description = source.imageAlt?.trim() || source.content.trim();
  const requirements = extractCartoonTextRequirements(description);
  const useNoTextMode =
    Boolean(options?.textFreeFallback) ||
    (requirements.requiredLabels.length === 0 && !requirements.bottomCaption);

  const lines = [
    `Create a clear, high-contrast ${kindText} suitable for a secondary school history exam (HKDSE DBQ).`,
    "Visual style: vintage newspaper ink-line drawing with subtle cross-hatching and muted sepia/parchment paper tone, clean composition, no watermarks, no modern UI frames.",
    `Title / Topic: ${source.title}`,
    `Historical context / Provenance: ${source.provenance}`,
    `Scene details to depict faithfully (include EVERY character, object, action, and prop described): ${description}`,
  ];

  if (useNoTextMode) {
    lines.push(
      "STRICT NO-TEXT RULE: Do NOT draw ANY text, letters, numbers, Chinese characters, speech bubbles, banners, or captions anywhere in the image. Convey the satire purely through clear visual symbols, costumes, props, facial expressions, and actions.",
    );
  } else {
    lines.push(
      "Typography rule: Render ONLY the exact required Traditional Chinese (繁體中文) lettering listed below in crisp, bold, legible dark-ink strokes — NEVER add any extra unrequested words, tiny background text, newspapers with text, or decorative speech bubbles that cause garbled strokes, and NEVER convert to Simplified Chinese or gibberish.",
    );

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
  }

  if (retryFeedback?.trim()) {
    lines.push(
      `CRITICAL CORRECTION FROM PREVIOUS DRAFT: ${retryFeedback.trim()}`,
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
): Promise<{ passed: boolean; hasGarbledText: boolean; missingTexts: string[] }> {
  const expectedTexts = [
    ...requirements.requiredLabels,
    ...(requirements.bottomCaption ? [requirements.bottomCaption] : []),
  ];
  const v = config.visionLlm;
  if (!v.configured || !v.baseUrl || !v.model) {
    return { passed: true, hasGarbledText: false, missingTexts: [] };
  }

  try {
    const checklistLines =
      expectedTexts.length > 0
        ? [
            "1. 嚴格檢查圖片內任何位置的所有文字（包含標題、標牌、對話框、報紙、背景小字）是否出現**任何亂碼、筆劃扭曲、錯亂缺劃、偽中文符號、重複怪字、無意義英文字母或無法辨識字元**；只要有任何一處可疑，請務必設 hasGarbledText: true。",
            "2. 逐項核對以下必備繁體中文文字是否已在附圖中清晰可見：",
            ...expectedTexts.map((t, i) => `   ${i + 1}. 「${t}」`),
            "若有任一項缺失或無法辨識，請於 missingTexts 列出遺漏的文字字串。",
          ]
        : [
            "1. 此漫畫**不應包含任何文字**；請嚴格檢查圖片內任何位置是否出現任何亂碼、偽中文符號、錯亂缺劃、筆劃扭曲字元、無意義英文字母、重複怪字或雜亂標牌。",
            "2. 只要出現任何亂碼或不可辨識文字，請務必設 hasGarbledText: true、passed: false。",
          ];

    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          "你是歷史科政治漫畫品質核查員。請嚴格檢查附圖是否有亂碼／筆劃扭曲／不可辨識文字，以及（如有指定）必備繁體中文標語是否清晰完整。只輸出單一 JSON 物件：{ passed: boolean, hasGarbledText: boolean, missingTexts: string[], notes?: string }。",
      },
      {
        role: "user",
        content: [
          `漫畫主題：${source.title}`,
          ...checklistLines,
          "若畫面清晰、無任何亂碼（hasGarbledText: false）且無缺失必備文字（missingTexts: []），請設 passed: true。",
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
    const hasGarbledText = Boolean(obj.hasGarbledText);
    const missingTexts = Array.isArray(obj.missingTexts)
      ? obj.missingTexts
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
      : [];
    const passed = Boolean(obj.passed) && !hasGarbledText && missingTexts.length === 0;

    if (passed) {
      return { passed: true, hasGarbledText: false, missingTexts: [] };
    }
    return {
      passed: false,
      hasGarbledText,
      missingTexts:
        missingTexts.length > 0
          ? missingTexts
          : !hasGarbledText && expectedTexts.length > 0
            ? expectedTexts
            : [],
    };
  } catch (err) {
    console.warn(
      "[dbq-cartoon-generator] Vision verification skipped after error:",
      err instanceof Error ? err.message : String(err),
    );
    return { passed: true, hasGarbledText: false, missingTexts: [] };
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
  const expectedTexts = [
    ...requirements.requiredLabels,
    ...(requirements.bottomCaption ? [requirements.bottomCaption] : []),
  ];
  const promptText = buildCartoonPrompt(source);

  const firstImage = await requestImageFromModels(endpoint, models, promptText);
  if (!firstImage) return null;

  const verification = await verifyCartoonImageWithVision(
    firstImage,
    source,
    requirements,
    config,
  );
  if (verification.passed) {
    return firstImage;
  }

  const reasons: string[] = [];
  if (verification.hasGarbledText) {
    reasons.push("上一次生成出現亂碼、筆劃扭曲或不可辨識文字，請徹底移除所有多餘與雜亂字元。");
  }
  if (verification.missingTexts.length > 0) {
    reasons.push(
      `上一次生成遺漏或未能清晰辨識以下必備繁體中文文字：${verification.missingTexts
        .map((t) => `「${t}」`)
        .join("、")}。`,
    );
  }
  console.warn(
    `[dbq-cartoon-generator] Vision check flagged cartoon quality issue (garbled=${verification.hasGarbledText}, missing=${verification.missingTexts.join("、")}); retrying once.`,
  );

  const runTextFreeFallback = async (): Promise<{ bytes: Buffer; mimeType: string } | null> => {
    const fallbackPrompt = buildCartoonPrompt(
      source,
      "前次草圖仍含亂碼文字，本次嚴禁出現任何中英文字、標牌、對白框或底部字條，純以畫面人物、道具與象徵動作表達含意。",
      { textFreeFallback: true },
    );
    const cleanImage = await requestImageFromModels(endpoint, models, fallbackPrompt);
    if (!cleanImage) return null;
    const thirdCheck = await verifyCartoonImageWithVision(
      cleanImage,
      source,
      { bottomCaption: null, requiredLabels: [] },
      config,
    );
    if (thirdCheck.hasGarbledText) {
      console.warn(
        "[dbq-cartoon-generator] Text-free fallback still flagged garbled text; refusing to save image.",
      );
      return null;
    }
    return cleanImage;
  };

  const retryPrompt = buildCartoonPrompt(source, reasons.join(" "));
  const retriedImage = await requestImageFromModels(endpoint, models, retryPrompt);
  if (retriedImage) {
    const secondCheck = await verifyCartoonImageWithVision(
      retriedImage,
      source,
      requirements,
      config,
    );
    if (secondCheck.passed) {
      return retriedImage;
    }
    if (secondCheck.hasGarbledText || expectedTexts.length === 0) {
      console.warn(
        "[dbq-cartoon-generator] Retry still flagged garbled/invalid text; falling back to strict text-free cartoon.",
      );
      return await runTextFreeFallback();
    }
    return retriedImage;
  }

  if (verification.hasGarbledText) {
    return await runTextFreeFallback();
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
      try {
        await storage.save(existingAsset.storageLocator, generated.bytes);
      } catch (err) {
        console.warn(
          `[dbq-cartoon-generator] Failed to save regenerated cartoon ${existingAsset.id}:`,
          err instanceof Error ? err.message : String(err),
        );
        continue;
      }
      nextSources[idx] = {
        ...src,
        sourceType: visualType,
        sourceAuthenticity: "ai-reconstruction",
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
    let locator: string;
    try {
      locator = await storage.save(`dbq-assets/${assetId}${ext}`, generated.bytes);
    } catch (err) {
      console.warn(
        `[dbq-cartoon-generator] Failed to save generated cartoon ${assetId}:`,
        err instanceof Error ? err.message : String(err),
      );
      continue;
    }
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
      sourceAuthenticity: "ai-reconstruction",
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
