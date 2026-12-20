import { z } from "zod";

import { DBQ_SOURCE_TYPES, dbqStageSchema } from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { listCuratedVisualsForTopic } from "@/server/seed/hkdse-historical-visuals";
import {
  batchImportCuratedPublicDomainVisuals,
  importPublicDomainImageToDbqAsset,
  searchLocPublicDomainImages,
  searchWikimediaPublicDomainImages,
  type LocImageCategory,
  type PublicDomainImageProvider,
} from "@/server/services/dbq-web-sources";

export const runtime = "nodejs";

const VALID_CATEGORIES = new Set<LocImageCategory>([
  "all",
  "cartoon",
  "poster",
  "photo",
  "map",
]);

const VALID_PROVIDERS = new Set<PublicDomainImageProvider>(["loc", "wikimedia"]);

const importPublicDomainImageSchema = z.object({
  provider: z.enum(["loc", "wikimedia"]).default("loc"),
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
    if (searchParams.get("catalog") === "1") {
      const topicId = (searchParams.get("topicId") ?? "").trim() || undefined;
      return jsonOk({ catalog: listCuratedVisualsForTopic(topicId) });
    }
    const query = (searchParams.get("q") ?? "").trim();
    if (query.length < 2) {
      throw new ApiRouteError("請輸入至少 2 個字元的英文或關鍵詞搜尋館藏（例如 World War I poster、Great Depression）。", 400);
    }
    const rawCat = (searchParams.get("category") ?? "all").trim() as LocImageCategory;
    const category: LocImageCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "all";
    const rawProvider = (searchParams.get("provider") ?? "loc").trim() as PublicDomainImageProvider;
    const provider: PublicDomainImageProvider = VALID_PROVIDERS.has(rawProvider)
      ? rawProvider
      : "loc";

    try {
      const candidates =
        provider === "wikimedia"
          ? await searchWikimediaPublicDomainImages({
              query,
              category,
              limit: 8,
            })
          : await searchLocPublicDomainImages({
              query,
              category,
              limit: 8,
            });
      return jsonOk({ candidates });
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error
          ? error.message
          : provider === "wikimedia"
            ? "檢索 Wikimedia Commons 公有領域館藏失敗"
            : "檢索美國國會圖書館公開館藏失敗",
        502,
      );
    }
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, importPublicDomainImageSchema);
    try {
      const item = await importPublicDomainImageToDbqAsset({
        ...body,
        createdBy: teacher?.email ?? "teacher:demo",
      });
      return jsonOk({ item }, 201);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error
          ? error.message
          : body.provider === "wikimedia"
            ? "匯入 Wikimedia Commons 圖像失敗"
            : "匯入國會圖書館圖像失敗",
        400,
      );
    }
  });
}

const batchImportSchema = z.object({
  stage: dbqStageSchema.optional(),
  topicId: z.string().trim().min(1).optional(),
  limit: z.number().int().min(1).max(20).default(6),
  offset: z.number().int().min(0).default(0),
});

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, batchImportSchema);
    try {
      const result = await batchImportCuratedPublicDomainVisuals({
        stage: body.stage,
        topicId: body.topicId,
        limit: body.limit,
        offset: body.offset,
        createdBy: teacher?.email ?? "teacher:demo",
      });
      return jsonOk(result);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "批次匯入公有領域歷史圖像失敗",
        502,
      );
    }
  });
}
