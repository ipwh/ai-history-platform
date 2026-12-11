import { isAuthEnabled } from "@/server/auth/guards";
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

    if (actor.essayMode === "s3-bridge" && prompt.stage !== "junior") {
      throw new ApiRouteError("初中論述自學模式（中一至中三）只開放初中課題論述題。", 403);
    }
    if (
      actor.essayMode === "full" &&
      !actor.staffPreview &&
      isAuthEnabled() &&
      prompt.stage !== "senior"
    ) {
      throw new ApiRouteError("高中 DSE 論述工作坊請選擇高中課題題目。", 403);
    }

    const attempts = listEssayAttemptsForLearner(actor.learnerId, id);
    return jsonOk({
      staffPreview: actor.staffPreview,
      essayMode: actor.essayMode,
      prompt,
      attempts,
    });
  });
}
