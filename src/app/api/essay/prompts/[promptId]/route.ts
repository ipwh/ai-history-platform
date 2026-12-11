import { ApiRouteError, handleRoute, jsonOk, requireParam } from "@/server/http";
import {
  getPublishedEssayPromptForStudent,
  listEssayAttemptsForLearner,
} from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const { promptId } = await context.params;
    const id = requireParam(promptId, "promptId");

    const prompt = getPublishedEssayPromptForStudent(id, actor.learnerId);
    if (!prompt) throw new ApiRouteError("找不到此已發布的論述題", 404);

    const attempts = listEssayAttemptsForLearner(actor.learnerId, id);
    return jsonOk({
      staffPreview: actor.staffPreview,
      essayMode: actor.essayMode,
      prompt,
      attempts,
    });
  });
}
