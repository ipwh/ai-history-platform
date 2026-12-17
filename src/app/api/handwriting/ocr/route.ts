import { requireSignInBeforeBody, resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk } from "@/server/http";
import { reserveAiOperation } from "@/server/services/ai-limits";
import {
  detectHandwritingImageMime,
  MAX_HANDWRITING_IMAGE_BYTES,
  MAX_HANDWRITING_IMAGES,
  transcribeHandwrittenImages,
  type HandwritingImageInput,
} from "@/server/services/handwriting-ocr";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireSignInBeforeBody(request);
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new ApiRouteError("請使用 multipart/form-data 上載手寫作答圖片。", 400);
    }

    const form = await request.formData();
    const rawLearnerId = form.get("learnerId");
    const learnerId = await resolveLearnerId(
      request,
      typeof rawLearnerId === "string" ? rawLearnerId : null,
    );
    const contextRaw = String(form.get("contextHint") ?? "essay").trim();
    const contextHint: "essay" | "dbq" = contextRaw === "dbq" ? "dbq" : "essay";

    const collectedFiles: File[] = [];
    for (const entry of form.getAll("files")) {
      if (entry instanceof File) collectedFiles.push(entry);
    }
    const singleFile = form.get("file");
    if (collectedFiles.length === 0 && singleFile instanceof File) {
      collectedFiles.push(singleFile);
    }

    if (collectedFiles.length === 0) {
      throw new ApiRouteError("請至少選擇一張手寫答題紙相片。", 400);
    }
    if (collectedFiles.length > MAX_HANDWRITING_IMAGES) {
      throw new ApiRouteError(`每次最多上載 ${MAX_HANDWRITING_IMAGES} 頁作答相片。`, 400);
    }

    const images: HandwritingImageInput[] = [];
    for (const file of collectedFiles) {
      if (file.size === 0 || file.size > MAX_HANDWRITING_IMAGE_BYTES) {
        throw new ApiRouteError("單張圖片不可空白，且大小不可超過 5 MB。", 400);
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const mimeType = detectHandwritingImageMime(buffer, file.type, file.name);
      if (!mimeType) {
        throw new ApiRouteError("只支援 PNG、JPG、WebP 或 GIF 圖片格式。", 400);
      }
      images.push({ buffer, mimeType, fileName: file.name });
    }

    reserveAiOperation(learnerId, "grading");

    try {
      const result = await transcribeHandwrittenImages({ images, contextHint });
      return jsonOk(result, 200);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "手寫文字轉錄失敗，請稍後再試。",
        502,
      );
    }
  });
}
