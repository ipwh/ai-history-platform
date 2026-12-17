import { z } from "zod";

import { DBQ_SOURCE_TYPES, dbqStageSchema } from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  importLocImageToDbqAsset,
  searchLocPublicDomainImages,
  type LocImageCategory,
} from "@/server/services/dbq-web-sources";

export const runtime = "nodejs";

const VALID_CATEGORIES = new Set<LocImageCategory>([
  "all",
  "cartoon",
  "poster",
  "photo",
  "map",
]);

const importLocImageSchema = z.object({
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1, "請選擇課題"),
  sourceType: z.enum(DBQ_SOURCE_TYPES).default("photo"),
  title: z.string().trim().min(2).max(160),
  provenance: z.string().trim().min(2).max(200),
  yearLabel: z.string().trim().max(60).default(""),
  visualSummary: z.string().trim().max(1000).default(""),
  sourceUrl: z.string().trim().url(),
  imageUrl: z.string().trim().url(),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").trim();
    if (query.length < 2) {
      throw new ApiRouteError("請輸入至少 2 個字元的英文或關鍵詞搜尋館藏（例如 World War I poster、Great Depression）。", 400);
    }
    const rawCat = (searchParams.get("category") ?? "all").trim() as LocImageCategory;
    const category: LocImageCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "all";

    try {
      const candidates = await searchLocPublicDomainImages({
        query,
        category,
        limit: 8,
      });
      return jsonOk({ candidates });
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "檢索美國國會圖書館公開館藏失敗",
        502,
      );
    }
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, importLocImageSchema);
    try {
      const item = await importLocImageToDbqAsset({
        ...body,
        createdBy: teacher?.email ?? "teacher:demo",
      });
      return jsonOk({ item }, 201);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "匯入國會圖書館圖像失敗",
        400,
      );
    }
  });
}
