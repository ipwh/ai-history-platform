/**
 * 學生紙筆作答拍照／上載轉錄服務（手寫 OCR）。
 *
 * 設計原則：
 *   1. 相片只在記憶體內即時轉錄，絕不寫入伺服器永久儲存層或 Git 倉庫。
 *   2. 優先使用具備多模態視覺能力之 LLM（Gemini / OpenAI 相容視覺模型）按歷史科語境
 *      忠實轉錄繁體中文手寫稿（不代寫、不擴充論點）；若目前為純文字引擎（如 DeepSeek）
 *      或視覺呼叫失敗，而環境已設定 Google Cloud Vision API key，則自動退回 Cloud Vision
 *      `DOCUMENT_TEXT_DETECTION`。
 *   3. 示範／離線模式回傳示範轉錄文字與提醒，方便端對端測試。
 */
import { z } from "zod";

import { getServerConfig, isDemoLlmMode } from "../config";
import {
  requestGeminiJsonCompletion,
  requestJsonCompletion,
  type ChatImageAttachment,
  type ChatMessage,
} from "../llm/chat-client";
import { createGoogleVisionProvider } from "../ocr/google-vision-provider";
import { categorizeLlmError, logLlmUsage } from "./llm-usage";

const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
export const MAX_HANDWRITING_IMAGES = 3;
export const MAX_HANDWRITING_IMAGE_BYTES = 5 * 1024 * 1024;

export interface HandwritingImageInput {
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
}

export interface HandwritingOcrResult {
  text: string;
  provider: "vision-llm" | "google-vision" | "demo";
  warnings: string[];
}

const visionOcrResponseSchema = z.object({
  text: z.string(),
  warnings: z.array(z.string()).optional().default([]),
});

export function detectHandwritingImageMime(
  buffer: Buffer,
  declaredType: string,
  fileName: string,
): string | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 6 && buffer.subarray(0, 4).toString("ascii") === "GIF8") {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  const normalized = declaredType.split(";")[0]?.trim().toLowerCase();
  if (normalized === "image/jpg") return "image/jpeg";
  if (normalized && ALLOWED_MIMES.has(normalized)) return normalized;
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return null;
}

async function transcribeViaVisionLlm(
  images: HandwritingImageInput[],
  contextHint: "essay" | "dbq",
): Promise<HandwritingOcrResult> {
  const config = getServerConfig();
  const vision = config.visionLlm;
  if (!vision.configured || !vision.baseUrl || !vision.model) {
    throw new Error("尚未設定可用的多模態視覺模型。");
  }
  const attachments: ChatImageAttachment[] = images.map((img, idx) => ({
    mimeType: img.mimeType,
    base64: img.buffer.toString("base64"),
    label: `手寫答題紙第 ${idx + 1} 頁`,
  }));

  const contextLabel = contextHint === "dbq" ? "歷史科資料回應題（DBQ）" : "香港中學歷史科論述題";
  const systemPrompt = [
    `你是專業的繁體中文手寫稿轉錄助手，正在協助中學生把紙筆作答的${contextLabel}相片轉錄為可編輯文字。`,
    "必須嚴格遵守以下轉錄規則：",
    "1. **忠實轉錄，嚴禁潤飾、補充論點、改寫句式或代寫任何內容**。",
    "2. 一律使用香港繁體中文（保留學生原本的分段與標點；若有已劃掉的刪改筆跡請略過，若有箭號／插補記號請按箭號順序併入句中）。",
    "3. 若遇確實無法辨認的個別字詞，請標記為 `[字跡模糊]`，切勿憑空臆測歷史人物或年份。",
    "4. 若有多頁圖片，請依第 1 頁至最後一頁順序合併為完整文章，頁與頁之間以換行分隔。",
    "5. 只輸出單一合法 JSON 物件：{ \"text\": \"完整轉錄文字\", \"warnings\": [\"如有字跡模糊或模糊頁碼提示\"] }。",
  ].join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `請忠實轉錄以下 ${attachments.length} 頁手寫作答圖片的繁體中文文字（只回傳 JSON）。`,
      images: attachments,
    },
  ];

  const isGeminiFamily = vision.provider === "gemini" || vision.provider === "vertex-gemini";
  const llmOptions = {
    apiKey: vision.apiKey ?? "",
    baseUrl: vision.baseUrl,
    model: vision.model,
    authMode:
      vision.provider === "vertex-gemini" ? ("vertex-adc" as const) : ("api-key" as const),
    timeoutMs: Math.max(config.llm.requestTimeoutMs, 60_000),
    maxTokens: 4096,
    thinking: isGeminiFamily ? null : config.llm.thinking,
    reasoningEffort: isGeminiFamily ? null : config.llm.reasoningEffort,
    emptyContentRetries: config.llm.emptyContentRetries,
    temperature: 0.1,
  };

  const startedAt = Date.now();
  try {
    const res = isGeminiFamily
      ? await requestGeminiJsonCompletion(llmOptions, messages)
      : await requestJsonCompletion(llmOptions, messages, "handwriting-ocr");

    const parsed = visionOcrResponseSchema.safeParse(res.data);
    if (!parsed.success) {
      throw new Error("視覺模型回傳的轉錄格式不正確。");
    }

    logLlmUsage({
      requestType: "essay-feedback",
      provider: vision.provider,
      model: vision.model,
      topicId: null,
      success: true,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: res.usage,
      errorType: null,
    });

    const cleanText = parsed.data.text.trim();
    const warnings = [...parsed.data.warnings];
    if (!cleanText) {
      warnings.push("未能從圖片辨識出清晰文字，請在光線充足處正對紙張重拍。");
    }
    return { text: cleanText, provider: "vision-llm", warnings };
  } catch (error) {
    logLlmUsage({
      requestType: "essay-feedback",
      provider: vision.provider,
      model: vision.model,
      topicId: null,
      success: false,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: null,
      errorType: categorizeLlmError(error),
    });
    throw error;
  }
}

async function transcribeViaGoogleVision(
  images: HandwritingImageInput[],
): Promise<HandwritingOcrResult> {
  const config = getServerConfig();
  if (!config.ocr.apiKey) {
    throw new Error("尚未設定 Google Cloud Vision API key。");
  }
  const provider = createGoogleVisionProvider({
    apiKey: config.ocr.apiKey,
    baseUrl: config.ocr.baseUrl,
    timeoutMs: Math.max(config.ocr.imageTimeoutMs, 15_000),
  });

  const texts: string[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < images.length; i += 1) {
    const res = await provider.recognizeImage({
      label: `手寫第 ${i + 1} 頁`,
      data: images[i].buffer,
      mimeType: images[i].mimeType,
    });
    if (res.text.trim()) texts.push(res.text.trim());
    if (res.note) warnings.push(`第 ${i + 1} 頁：${res.note}`);
  }

  return {
    text: texts.join("\n\n").trim(),
    provider: "google-vision",
    warnings,
  };
}

export async function transcribeHandwrittenImages(input: {
  images: HandwritingImageInput[];
  contextHint?: "essay" | "dbq";
}): Promise<HandwritingOcrResult> {
  if (input.images.length === 0) {
    throw new Error("請至少選擇一張手寫作答圖片。");
  }
  if (input.images.length > MAX_HANDWRITING_IMAGES) {
    throw new Error(`每次最多上載 ${MAX_HANDWRITING_IMAGES} 頁作答相片。`);
  }
  for (const img of input.images) {
    if (img.buffer.byteLength === 0 || img.buffer.byteLength > MAX_HANDWRITING_IMAGE_BYTES) {
      throw new Error("單張圖片大小須介於 1 Byte 至 5 MB 之間。");
    }
  }

  const config = getServerConfig();
  const contextHint = input.contextHint ?? "essay";

  if (isDemoLlmMode(config) || !config.llm.configured) {
    if (config.ocr.apiKey) {
      return transcribeViaGoogleVision(input.images);
    }
    return {
      text:
        contextHint === "dbq"
          ? "【示範 OCR 轉錄】根據資料 A，當時社會各階層對改革措施持不同態度，反映轉型時期的矛盾。"
          : "【示範 OCR 轉錄】我同意此說法。就時期變化而言，1970 年代麥理浩推出的十年建屋計劃與成立廉政公署，大幅改善了香港市民的居住環境與社會廉潔風氣。",
      provider: "demo",
      warnings: ["目前為示範／離線模式，實際啟用 Gemini 視覺模型或 Cloud Vision 後會即時辨識手寫照片。"],
    };
  }

  const canUseVisionLlm =
    config.visionLlm.configured &&
    Boolean(
      config.visionLlm.baseUrl &&
        config.visionLlm.model &&
        (config.visionLlm.provider === "vertex-gemini" || config.visionLlm.apiKey),
    );

  if (canUseVisionLlm) {
    try {
      return await transcribeViaVisionLlm(input.images, contextHint);
    } catch (visionErr) {
      if (config.ocr.apiKey) {
        return transcribeViaGoogleVision(input.images);
      }
      throw visionErr;
    }
  }

  if (config.ocr.apiKey) {
    return transcribeViaGoogleVision(input.images);
  }

  throw new Error(
    "目前 AI 引擎為純文字模式（DeepSeek）且未設定 Vertex AI／Gemini 視覺副引擎或 Google Cloud Vision OCR，暫未能辨識手寫圖片。",
  );
}
