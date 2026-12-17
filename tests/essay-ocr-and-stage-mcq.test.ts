import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getEssayStageMcq } from "@/app/api/essay/prompts/[promptId]/stage-mcq/route";
import { POST as postHandwritingOcr } from "@/app/api/handwriting/ocr/route";
import { getServerConfig } from "@/server/config";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  ensureStarterEssayPrompts,
  getCachedEssayStageMcq,
  getEssayPromptInternal,
  listPublishedEssayPromptsForStudent,
} from "@/server/repositories/essays";
import {
  buildDeterministicStageMcqPack,
  getOrGenerateEssayStageMcq,
} from "@/server/services/essay-stage-mcq";
import {
  detectHandwritingImageMime,
  transcribeHandwrittenImages,
} from "@/server/services/handwriting-ocr";
import { freshTestDatabasePath } from "./test-database";

describe("論述／DBQ 紙筆拍照 OCR 與分階段審題／大綱 MCQ 引導", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalLlmApiKey = process.env.LLM_API_KEY;
  const originalLlmBaseUrl = process.env.LLM_BASE_URL;
  const originalLlmModel = process.env.LLM_MODEL;
  const originalDeepseekApiKey = process.env.DEEPSEEK_API_KEY;
  const originalGeminiApiKey = process.env.GEMINI_API_KEY;
  const originalVisionLlmProvider = process.env.VISION_LLM_PROVIDER;
  const originalVertexProjectId = process.env.VERTEX_PROJECT_ID;
  const originalVertexLocation = process.env.VERTEX_LOCATION;
  const originalVisionLlmModel = process.env.VISION_LLM_MODEL;
  const originalVertexAccessToken = process.env.VERTEX_ACCESS_TOKEN;
  const originalOcrKey = process.env.OCR_API_KEY;
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("essay-ocr-mcq");
    process.env.LLM_PROVIDER = "mock";
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_MODEL;
    delete process.env.DEEPSEEK_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.VISION_LLM_PROVIDER;
    delete process.env.VERTEX_PROJECT_ID;
    delete process.env.VERTEX_LOCATION;
    delete process.env.VISION_LLM_MODEL;
    delete process.env.VERTEX_ACCESS_TOKEN;
    delete process.env.OCR_API_KEY;
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalLlmApiKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = originalLlmApiKey;
    if (originalLlmBaseUrl === undefined) delete process.env.LLM_BASE_URL;
    else process.env.LLM_BASE_URL = originalLlmBaseUrl;
    if (originalLlmModel === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = originalLlmModel;
    if (originalDeepseekApiKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = originalDeepseekApiKey;
    if (originalGeminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiApiKey;
    if (originalVisionLlmProvider === undefined) delete process.env.VISION_LLM_PROVIDER;
    else process.env.VISION_LLM_PROVIDER = originalVisionLlmProvider;
    if (originalVertexProjectId === undefined) delete process.env.VERTEX_PROJECT_ID;
    else process.env.VERTEX_PROJECT_ID = originalVertexProjectId;
    if (originalVertexLocation === undefined) delete process.env.VERTEX_LOCATION;
    else process.env.VERTEX_LOCATION = originalVertexLocation;
    if (originalVisionLlmModel === undefined) delete process.env.VISION_LLM_MODEL;
    else process.env.VISION_LLM_MODEL = originalVisionLlmModel;
    if (originalVertexAccessToken === undefined) delete process.env.VERTEX_ACCESS_TOKEN;
    else process.env.VERTEX_ACCESS_TOKEN = originalVertexAccessToken;
    if (originalOcrKey === undefined) delete process.env.OCR_API_KEY;
    else process.env.OCR_API_KEY = originalOcrKey;
    if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalAuthSecret;
    if (originalGoogleClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
    if (originalGoogleClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalGoogleClientSecret;
  });

  it("detectHandwritingImageMime 正確驗證魔術位元並拒絕偽造格式", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const html = Buffer.from("<html><script>alert(1)</script></html>");

    expect(detectHandwritingImageMime(png, "application/octet-stream", "page1.bin")).toBe("image/png");
    expect(detectHandwritingImageMime(jpg, "", "photo.bin")).toBe("image/jpeg");
    expect(detectHandwritingImageMime(html, "text/html", "evil.html")).toBeNull();
  });

  it("transcribeHandwrittenImages 支援 Gemini Vision 轉錄、DeepSeek＋Cloud Vision 後備及示範模式", async () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02, 0x03]);

    // 1. 示範模式
    const demoRes = await transcribeHandwrittenImages({
      images: [{ buffer: jpg, mimeType: "image/jpeg" }],
      contextHint: "essay",
    });
    expect(demoRes.provider).toBe("demo");
    expect(demoRes.text).toContain("示範 OCR 轉錄");

    // 2. Gemini Vision 模式
    process.env.LLM_PROVIDER = "gemini";
    process.env.LLM_API_KEY = "test-gemini-key";
    process.env.LLM_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    process.env.LLM_MODEL = "gemini-2.5-flash";

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      text: "我很大程度上同意此說法。1974 年港府成立廉政公署有效改善貪污問題。",
                      warnings: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const visionRes = await transcribeHandwrittenImages({
      images: [{ buffer: jpg, mimeType: "image/jpeg" }],
      contextHint: "essay",
    });
    expect(visionRes.provider).toBe("vision-llm");
    expect(visionRes.text).toContain("1974 年港府成立廉政公署");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 3. DeepSeek（純文字）自動改用 Google Cloud Vision OCR
    process.env.LLM_PROVIDER = "deepseek";
    process.env.LLM_BASE_URL = "https://api.deepseek.com";
    process.env.LLM_MODEL = "deepseek-chat";
    process.env.OCR_API_KEY = "test-cloud-vision-key";

    const cvFetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          responses: [
            { fullTextAnnotation: { text: "資料 A 顯示工業產值大幅上升。" } },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", cvFetchMock);

    const cvRes = await transcribeHandwrittenImages({
      images: [{ buffer: jpg, mimeType: "image/jpeg" }],
      contextHint: "dbq",
    });
    expect(cvRes.provider).toBe("google-vision");
    expect(cvRes.text).toContain("資料 A 顯示工業產值大幅上升");

    // 4. DeepSeek 主模型 + Vertex AI Gemini 3.8 Flash 視覺副引擎（過濾 thought 片段）
    delete process.env.OCR_API_KEY;
    process.env.LLM_PROVIDER = "deepseek";
    process.env.DEEPSEEK_API_KEY = "test-ds-key";
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    process.env.VERTEX_ACCESS_TOKEN = "test-vertex-adc-token";

    const vertexFetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(String(input)).toBe(
        "https://aiplatform.googleapis.com/v1/projects/pccss-ai-history/locations/global/publishers/google/models/gemini-3.8-flash:generateContent",
      );
      expect(headers.get("authorization")).toBe("Bearer test-vertex-adc-token");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "先分析筆跡..." },
                  {
                    text: JSON.stringify({
                      text: "1945 年後美蘇冷戰對峙逐步加劇。",
                      warnings: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", vertexFetchMock);

    const vertexRes = await transcribeHandwrittenImages({
      images: [{ buffer: jpg, mimeType: "image/jpeg" }],
      contextHint: "dbq",
    });
    expect(vertexRes.provider).toBe("vision-llm");
    expect(vertexRes.text).toContain("1945 年後美蘇冷戰對峙逐步加劇");
  });

  it("getServerConfig 正確解析 DeepSeek＋Vertex AI／Gemini 視覺副引擎與無視覺設定情境", () => {
    process.env.LLM_PROVIDER = "deepseek";
    process.env.DEEPSEEK_API_KEY = "test-ds-key";

    // 未設視覺副引擎
    expect(getServerConfig().visionLlm.configured).toBe(false);
    expect(getServerConfig().visionLlm.provider).toBe("none");

    // DeepSeek + Vertex AI sidecar
    process.env.VISION_LLM_PROVIDER = "vertex";
    process.env.VERTEX_PROJECT_ID = "pccss-ai-history";
    process.env.VERTEX_LOCATION = "global";
    process.env.VISION_LLM_MODEL = "gemini-3.8-flash";
    const vertexCfg = getServerConfig().visionLlm;
    expect(vertexCfg).toEqual({
      configured: true,
      provider: "vertex-gemini",
      apiKey: null,
      baseUrl: "https://aiplatform.googleapis.com/v1/projects/pccss-ai-history/locations/global/publishers/google",
      model: "gemini-3.8-flash",
    });

    // DeepSeek + GEMINI_API_KEY sidecar
    delete process.env.VISION_LLM_PROVIDER;
    delete process.env.VERTEX_PROJECT_ID;
    delete process.env.VERTEX_LOCATION;
    delete process.env.VISION_LLM_MODEL;
    process.env.GEMINI_API_KEY = "test-gemini-sidecar-key";
    const geminiCfg = getServerConfig().visionLlm;
    expect(geminiCfg.configured).toBe(true);
    expect(geminiCfg.provider).toBe("gemini");
    expect(geminiCfg.model).toBe("gemini-3.8-flash");
  });

  it("POST /api/handwriting/ocr 在啟用登入時拒絕未授權呼叫（401），並於合法上傳後回傳轉錄文字", async () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02, 0x03]);
    const form = new FormData();
    form.append("contextHint", "essay");
    form.append("learnerId", "stu-ocr-1");
    form.append("files", new File([jpg], "page1.jpg", { type: "image/jpeg" }));

    const okRes = await postHandwritingOcr(
      new Request("http://localhost:3000/api/handwriting/ocr", {
        method: "POST",
        body: form,
      }),
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.text).toBeTruthy();

    process.env.AUTH_SECRET = "test-secret-0123456789abcdefghijklmnop";
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    const blockedRes = await postHandwritingOcr(
      new Request("http://localhost:3000/api/handwriting/ocr", {
        method: "POST",
        body: new FormData(),
      }),
    );
    expect(blockedRes.status).toBe(401);
  });

  it("buildDeterministicStageMcqPack 與 getOrGenerateEssayStageMcq 正確快取且 API 絕不洩露 blueprint", async () => {
    ensureStarterEssayPrompts();
    const prompts = listPublishedEssayPromptsForStudent("stu-mcq-1");
    const seniorPrompt = prompts.find((p) => p.stage === "senior");
    expect(seniorPrompt).toBeDefined();

    const internal = getEssayPromptInternal(seniorPrompt!.id)!;
    const deterministic = buildDeterministicStageMcqPack(internal);
    expect(deterministic.items.length).toBe(7);
    expect(deterministic.items.some((i) => i.fieldKey === "stance")).toBe(true);
    expect(deterministic.items.some((i) => i.options.some((o) => o.kind === "pitfall"))).toBe(true);

    // 初次呼叫寫入 metadata_json 快取，第二次命中快取不重複呼叫 LLM
    const first = await getOrGenerateEssayStageMcq(internal);
    expect(getCachedEssayStageMcq(internal.id)).not.toBeNull();
    const second = await getOrGenerateEssayStageMcq(internal);
    expect(second.generatedAt).toBe(first.generatedAt);

    const apiRes = await getEssayStageMcq(
      new Request(
        `http://localhost:3000/api/essay/prompts/${encodeURIComponent(internal.id)}/stage-mcq?learnerId=stu-mcq-1`,
      ),
      { params: Promise.resolve({ promptId: internal.id }) },
    );
    expect(apiRes.status).toBe(200);
    const body = await apiRes.json();
    expect(body.mcqPack.items.length).toBe(7);
    expect(body.blueprint).toBeUndefined();
    expect(body.prompt).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("keyFactsChecklist");
    expect(JSON.stringify(body)).not.toContain("timeBounds");
  });
});
