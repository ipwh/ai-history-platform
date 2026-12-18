import { z } from "zod";

import {
  DBQ_SOURCE_TYPES,
  dbqMediaOriginSchema,
  dbqSourceChartSchema,
  dbqSourceTableSchema,
  dbqStageSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  createDbqMediaItem,
  getDbqAssetById,
  listDbqMediaItems,
  upsertDbqMediaItem,
} from "@/server/repositories/dbq";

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
    const stage = stageRaw === "junior" || stageRaw === "senior" ? stageRaw : undefined;
    return jsonOk({
      items: listDbqMediaItems({ stage, topicId, verifiedOnly, limit: 400 }),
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
