import { z } from "zod";

import {
  DBQ_SOURCE_TYPES,
  dbqSourceChartSchema,
  dbqSourceTableSchema,
  dbqStageSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import {
  ApiRouteError,
  handleRoute,
  jsonOk,
  parseJsonBody,
  requireParam,
} from "@/server/http";
import { updateDbqMediaItem } from "@/server/repositories/dbq";
import { deleteDbqMediaItemWithAssetCleanup } from "@/server/services/dbq-asset-cleanup";

export const runtime = "nodejs";

const updateMediaSchema = z.object({
  stage: dbqStageSchema.optional(),
  topicId: z.string().trim().min(1).optional(),
  sourceType: z.enum(DBQ_SOURCE_TYPES).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  provenance: z.string().trim().min(2).max(200).optional(),
  yearLabel: z.string().trim().max(60).optional(),
  visualSummary: z.string().trim().max(1000).optional(),
  tableData: dbqSourceTableSchema.nullable().optional(),
  chartData: dbqSourceChartSchema.nullable().optional(),
  verifiedForStudents: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ mediaId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { mediaId: rawId } = await context.params;
    const mediaId = requireParam(rawId, "mediaId");
    const body = await parseJsonBody(request, updateMediaSchema);
    const updated = updateDbqMediaItem(mediaId, body);
    if (!updated) {
      throw new ApiRouteError("找不到指定的校本非文字史料項目", 404);
    }
    return jsonOk({ item: updated });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ mediaId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { mediaId: rawId } = await context.params;
    const mediaId = requireParam(rawId, "mediaId");
    const deleted = await deleteDbqMediaItemWithAssetCleanup(mediaId);
    if (!deleted) {
      throw new ApiRouteError("找不到指定的校本非文字史料項目", 404);
    }
    return jsonOk({ deleted: true });
  });
}
