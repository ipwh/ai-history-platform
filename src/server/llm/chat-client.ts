/**
 * LLM 呼叫的共用層（伺服器端）。
 *
 * 題目生成與 AI 語意批改都需要「送出系統＋使用者訊息，取回 JSON」，
 * 因此把 OpenAI 相容 Chat Completions 及 Gemini generateContent 的細節集中在這裡，
 * 確保兩者使用一致的參數（JSON 模式、token 上限、思考模式、逾時及重試）。
 *
 * 依 DeepSeek「JSON Output」文件：必須設定 response_format = json_object、
 * prompt 內含「json」字樣，並設定 max_tokens 以免 JSON 被中途截斷；
 * JSON 模式偶爾會回傳空白內容，因此支援自動重試。
 */
import { LlmProviderError } from "./provider";
import type { LlmUsage } from "../../lib/types";

export interface ChatImageAttachment {
  mimeType: string;
  base64: string;
  label?: string;
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
  images?: ChatImageAttachment[];
}

function serializeOpenAiMessages(messages: ChatMessage[]) {
  return messages.map((message) => {
    if (!message.images || message.images.length === 0) {
      return { role: message.role, content: message.content };
    }
    const parts: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [{ type: "text", text: message.content }];
    for (const img of message.images) {
      if (img.label) {
        parts.push({ type: "text", text: `[附圖：${img.label}]` });
      }
      parts.push({
        type: "image_url",
        image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
      });
    }
    return { role: message.role, content: parts };
  });
}

function serializeGeminiUserParts(message: ChatMessage) {
  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [{ text: message.content }];
  for (const img of message.images ?? []) {
    if (img.label) {
      parts.push({ text: `[附圖：${img.label}]` });
    }
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64,
      },
    });
  }
  return parts;
}

export interface ChatCompletionOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  /** 認證模式：一般 API key（預設）或 Cloud Run / GCE Metadata ADC token */
  authMode?: "api-key" | "vertex-adc";
  /** 單次回應的 token 上限（null = 不傳送） */
  maxTokens?: number | null;
  /** 思考模式；null = 不傳送此參數（由 API 使用預設值） */
  thinking?: "enabled" | "disabled" | null;
  /** 思考強度，只在思考模式開啟時傳送 */
  reasoningEffort?: string | null;
  /** 回應內容為空時額外重試次數 */
  emptyContentRetries?: number;
  temperature?: number;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string };
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { message?: string };
}

/** API 回報的 token 用量（沒有提供時為 null） */
export interface JsonCompletionResult {
  data: unknown;
  usage: LlmUsage | null;
}

function toNumberOrNull(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function toProviderError(error: unknown, label: string): LlmProviderError {
  if (error instanceof LlmProviderError) return error;
  if (isAbortError(error)) {
    return new LlmProviderError(`${label} 回應逾時，請稍後再試`, { retryable: true });
  }
  return new LlmProviderError(
    `呼叫 ${label} 失敗：${error instanceof Error ? error.message : String(error)}`,
    { retryable: true },
  );
}

function isTransientHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function tryParseJson<T>(rawText: string): T | null {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

export function parseJsonFromLlmText(text: string): unknown {
  const trimmed = text.trim();
  const fenceMatch = /^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n?```\s*$/i.exec(trimmed);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * 呼叫 OpenAI 相容的 chat/completions，並把回應內容解析成 JSON。
 * 適用於 OpenAI、DeepSeek 及其他相容服務。
 */
export async function requestJsonCompletion(
  options: ChatCompletionOptions,
  messages: ChatMessage[],
  label = "LLM API",
): Promise<JsonCompletionResult> {
  const url = `${options.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const maxEmptyAttempts = 1 + Math.max(0, options.emptyContentRetries ?? 0);

  const body: Record<string, unknown> = {
    model: options.model,
    response_format: { type: "json_object" },
    messages: serializeOpenAiMessages(messages),
  };
  // 思考模式不支援 temperature（傳送亦不會生效），因此只在非思考模式時傳送
  if (options.thinking !== "enabled") body.temperature = options.temperature ?? 0.6;
  if (options.maxTokens !== null && options.maxTokens !== undefined) {
    body.max_tokens = options.maxTokens;
  }
  if (options.thinking !== null && options.thinking !== undefined) {
    body.thinking = { type: options.thinking };
    if (options.thinking === "enabled" && options.reasoningEffort) {
      body.reasoning_effort = options.reasoningEffort;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    let emptyResponses = 0;
    let transientHttpRetries = 0;

    while (true) {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: ["Bearer", options.apiKey].join(" "),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const rawText = await response.text();
      const payload = tryParseJson<ChatCompletionResponse>(rawText);

      if (!response.ok) {
        const message = payload?.error?.message ?? `HTTP ${response.status}`;
        if (
          isTransientHttpStatus(response.status) &&
          transientHttpRetries < 1 &&
          !controller.signal.aborted
        ) {
          transientHttpRetries += 1;
          await sleep(600, controller.signal);
          continue;
        }
        throw new LlmProviderError(`${label} 回應錯誤：${message}`, {
          retryable: response.status === 429 || response.status >= 500,
        });
      }

      if (!payload) {
        throw new LlmProviderError(`${label} 回應格式不正確（非 JSON）`, { retryable: true });
      }

      const text = payload.choices?.[0]?.message?.content ?? "";
      if (text.trim().length === 0) {
        // JSON 模式偶爾會回傳空白內容，重試通常可以成功
        emptyResponses += 1;
        if (emptyResponses < maxEmptyAttempts && !controller.signal.aborted) {
          continue;
        }
        break;
      }

      return {
        data: parseJsonFromLlmText(text),
        usage: {
          inputTokens: toNumberOrNull(payload.usage?.prompt_tokens),
          outputTokens: toNumberOrNull(payload.usage?.completion_tokens),
        },
      };
    }

    throw new LlmProviderError(
      `${label} 連續 ${emptyResponses} 次沒有回傳內容（JSON 模式的已知偶發問題），請稍後再試`,
      { retryable: true },
    );
  } catch (error) {
    throw toProviderError(error, label);
  } finally {
    clearTimeout(timer);
  }
}

const GCP_METADATA_TOKEN_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

let cachedMetadataToken: { token: string; expiresAtMs: number } | null = null;

/** 讀取本機覆寫或 Cloud Run / GCE Metadata Server 的 ADC access token（附記憶體快取） */
export async function fetchGcpMetadataAccessToken(signal?: AbortSignal): Promise<string> {
  const overrideToken = process.env.VERTEX_ACCESS_TOKEN?.trim();
  if (overrideToken) return overrideToken;

  const now = Date.now();
  if (cachedMetadataToken && now < cachedMetadataToken.expiresAtMs - 60_000) {
    return cachedMetadataToken.token;
  }

  const metaController = new AbortController();
  const metaTimer = setTimeout(() => metaController.abort(), 5_000);
  const forwardAbort = () => metaController.abort();
  signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetch(GCP_METADATA_TOKEN_URL, {
      method: "GET",
      headers: { "Metadata-Flavor": "Google" },
      signal: metaController.signal,
    });
    if (!response.ok) {
      throw new LlmProviderError(`無法取得 Cloud Run ADC 憑證（HTTP ${response.status}）`, {
        retryable: response.status >= 500,
      });
    }
    const payload = (await response.json()) as { access_token?: string; expires_in?: number };
    const token = payload.access_token?.trim();
    if (!token) {
      throw new LlmProviderError("Cloud Run Metadata Server 未回傳有效 access_token", {
        retryable: true,
      });
    }
    const expiresInSeconds =
      typeof payload.expires_in === "number" && payload.expires_in > 0
        ? payload.expires_in
        : 3600;
    cachedMetadataToken = {
      token,
      expiresAtMs: Date.now() + expiresInSeconds * 1000,
    };
    return token;
  } finally {
    clearTimeout(metaTimer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

/** 呼叫 Google Gemini（或 Vertex AI Gemini）的 generateContent，並把回應內容解析成 JSON */
export async function requestGeminiJsonCompletion(
  options: ChatCompletionOptions,
  messages: ChatMessage[],
): Promise<JsonCompletionResult> {
  const useVertexAdc = options.authMode === "vertex-adc";
  const label = useVertexAdc ? "Vertex Gemini API" : "Gemini API";
  const url = `${options.baseUrl.replace(/\/$/, "")}/models/${encodeURIComponent(
    options.model,
  )}:generateContent`;

  const systemMessages = messages.filter((message) => message.role === "system");
  const userMessages = messages.filter((message) => message.role === "user");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const authHeaders: Record<string, string> = {
      "content-type": "application/json",
    };
    if (useVertexAdc) {
      const token = await fetchGcpMetadataAccessToken(controller.signal);
      authHeaders.authorization = ["Bearer", token].join(" ");
    } else {
      authHeaders["x-goog-api-key"] = options.apiKey;
    }

    const response = await fetch(url, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        systemInstruction: {
          parts: systemMessages.map((message) => ({ text: message.content })),
        },
        contents: userMessages.map((message) => ({
          role: "user",
          parts: serializeGeminiUserParts(message),
        })),
        generationConfig: {
          temperature: options.temperature ?? 0.6,
          responseMimeType: "application/json",
          ...(options.maxTokens ? { maxOutputTokens: options.maxTokens } : {}),
        },
      }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    const payload = tryParseJson<GeminiResponse>(rawText);

    if (!response.ok) {
      const message = payload?.error?.message ?? `HTTP ${response.status}`;
      throw new LlmProviderError(`${label} 回應錯誤：${message}`, {
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    if (!payload) {
      throw new LlmProviderError(`${label} 回應格式不正確（非 JSON）`, { retryable: true });
    }

    const text =
      payload.candidates?.[0]?.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text ?? "")
        .join("") ?? "";
    if (text.trim().length === 0) {
      throw new LlmProviderError(`${label} 沒有回傳任何內容`, { retryable: true });
    }

    return {
      data: parseJsonFromLlmText(text),
      usage: {
        inputTokens: toNumberOrNull(payload.usageMetadata?.promptTokenCount),
        outputTokens: toNumberOrNull(payload.usageMetadata?.candidatesTokenCount),
      },
    };
  } catch (error) {
    throw toProviderError(error, label);
  } finally {
    clearTimeout(timer);
  }
}
