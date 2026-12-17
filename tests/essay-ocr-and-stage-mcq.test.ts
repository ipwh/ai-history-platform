import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getEssayStageMcq } from "@/app/api/essay/prompts/[promptId]/stage-mcq/route";
import { POST as postHandwritingOcr } from "@/app/api/handwriting/ocr/route";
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
