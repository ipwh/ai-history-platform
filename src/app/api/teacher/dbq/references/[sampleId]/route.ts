import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, requireParam } from "@/server/http";
import { deleteDbqReferenceSample } from "@/server/repositories/dbq";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ sampleId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { sampleId } = await context.params;
    const id = requireParam(sampleId, "sampleId");
    const removed = deleteDbqReferenceSample(id);
    if (!removed) throw new ApiRouteError("找不到指定的 DBQ 參考樣本", 404);
    return jsonOk({ ok: true, id });
  });
}
