import { handleRoute, jsonOk } from "@/server/http";
import { listStudentEssayRecords } from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const records = listStudentEssayRecords(actor.learnerId);
    return jsonOk({
      staffPreview: actor.staffPreview,
      essayMode: actor.essayMode,
      records,
    });
  });
}
