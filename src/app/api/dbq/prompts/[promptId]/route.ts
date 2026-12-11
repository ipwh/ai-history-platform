import { resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, requireParam } from "@/server/http";
import {
  findOrCreateDbqAttempt,
  getPublishedDbqPromptForStudent,
  listDbqSubmissions,
} from "@/server/repositories/dbq";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const learnerId = await resolveLearnerId(
      request,
      url.searchParams.get("learnerId"),
    );
    const { promptId } = await context.params;
    const id = requireParam(promptId, "promptId");

    const prompt = getPublishedDbqPromptForStudent(id, learnerId);
    if (!prompt) {
      throw new ApiRouteError("找不到指定的資料回應題或該題目尚未開放", 404);
    }

    const attempt = findOrCreateDbqAttempt(learnerId, prompt.id);
    const submissions = listDbqSubmissions(attempt.id);

    return jsonOk({
      prompt,
      attempt,
      submissions,
    });
  });
}
