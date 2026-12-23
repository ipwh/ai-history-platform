import { z } from "zod";

import {
  DBQ_SOURCE_TYPES,
  dbqMediaOriginSchema,
  dbqSourceChartSchema,
  dbqSourceTableSchema,
  dbqStageSchema,
  isGenericMediaProvenance,
  isGenericOrMalformedYearLabel,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  countDbqMediaItems,
  createDbqMediaItem,
  getDbqAssetById,
  listDbqMediaItems,
  upsertDbqMediaItem,
} from "@/server/repositories/dbq";
import { cleanupUnreferencedDbqAsset } from "@/server/services/dbq-asset-cleanup";

export const runtime = "nodejs";

const createMediaSchema = z.object({
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1, "請選擇課題"),
  sourceType: z.enum(DBQ_SOURCE_TYPES).default("cartoon"),
  title: z.string().trim().min(2, "請輸入史料標題").max(160),
  provenance: z.string().trim().min(2, "請輸入史料出處").max(200),
  yearLabel: z.string().trim().max(60).default(""),
  visualSummary: z.string().trim().max(1000).default(""),
  assetId: z.string().trim().nullable().optional(),
  tableData: dbqSourceTableSchema.nullable().optional(),
  chartData: dbqSourceChartSchema.nullable().optional(),
  sourceUrl: z.string().trim().url().nullable().optional(),
  originType: dbqMediaOriginSchema.default("school-upload"),
  verifiedForStudents: z.boolean().default(false),
  deduplicate: z.boolean().default(false),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { searchParams } = new URL(request.url);
    const stageRaw = searchParams.get("stage");
    const topicId = searchParams.get("topicId") ?? undefined;
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";
    const genericProvenanceOnly = searchParams.get("genericProvenanceOnly") === "true";
    const stage: "junior" | "senior" | undefined =
      stageRaw === "junior" || stageRaw === "senior" ? stageRaw : undefined;
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "100", 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(400, rawLimit)) : 100;
    const rawOffset = Number.parseInt(searchParams.get("offset") ?? "0", 10);
    const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? rawOffset : 0;

    const filter = { stage, topicId, verifiedOnly };
    if (genericProvenanceOnly) {
      const matched: ReturnType<typeof listDbqMediaItems> = [];
      let scanOffset = 0;
      const chunkSize = 500;
      while (scanOffset < 5000) {
        const chunk = listDbqMediaItems({ ...filter, limit: chunkSize, offset: scanOffset });
        for (const item of chunk) {
          if (
            isGenericMediaProvenance(item.provenance) ||
            isGenericOrMalformedYearLabel(item.yearLabel)
          ) {
            matched.push(item);
          }
        }
        if (chunk.length < chunkSize) break;
        scanOffset += chunkSize;
      }
      const total = matched.length;
      const items = matched.slice(offset, offset + limit);
      return jsonOk({
        items,
        total,
        limit,
        offset,
        hasMore: offset + items.length < total,
      });
    }

    const total = countDbqMediaItems(filter);
    const items = listDbqMediaItems({ ...filter, limit, offset });
    return jsonOk({
      items,
      total,
      limit,
      offset,
      hasMore: offset + items.length < total,
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, createMediaSchema);

    if (body.assetId) {
      const asset = getDbqAssetById(body.assetId);
      if (!asset) {
        throw new ApiRouteError("找不到對應的上載圖片資產。", 400);
      }
    }
    if (!body.assetId && !body.tableData && !body.chartData) {
      throw new ApiRouteError("請至少提供上載圖片或結構化數據表。", 400);
    }

    const { deduplicate, ...payload } = body;
    if (deduplicate) {
      const result = upsertDbqMediaItem({
        ...payload,
        createdBy: teacher?.email ?? "teacher:demo",
      });
      if (!result.inserted && body.assetId && body.assetId !== result.item.assetId) {
        await cleanupUnreferencedDbqAsset(body.assetId);
      }
      return jsonOk(
        { item: result.item, inserted: result.inserted },
        result.inserted ? 201 : 200,
      );
    }

    const item = createDbqMediaItem({
      ...payload,
      createdBy: teacher?.email ?? "teacher:demo",
    });
    return jsonOk({ item, inserted: true }, 201);
  });
}
