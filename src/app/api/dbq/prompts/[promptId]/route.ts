import { inferChartDataFromSource } from "@/lib/dbq-chart-inference";
import { inferCartoonOrPosterSourceType } from "@/lib/dbq-source-display";
import { resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, requireParam } from "@/server/http";
import {
  findOrCreateDbqAttempt,
  getPublishedDbqPromptForStudent,
  listDbqSubmissions,
} from "@/server/repositories/dbq";
import { ensureDbqPromptCartoonImages } from "@/server/services/dbq-cartoon-generator";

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

    let prompt = getPublishedDbqPromptForStudent(id, learnerId);
    if (!prompt) {
      throw new ApiRouteError("找不到指定的資料回應題或該題目尚未開放", 404);
    }

    const hasMissingCartoonImage = prompt.sources.some(
      (src) =>
        inferCartoonOrPosterSourceType(src) !== null &&
        !src.imageUrl?.trim() &&
        !inferChartDataFromSource(src),
    );
    if (hasMissingCartoonImage) {
      const generated = await ensureDbqPromptCartoonImages(prompt.id);
      if (generated.updated) {
        prompt = getPublishedDbqPromptForStudent(id, learnerId) ?? prompt;
      }
    }

    prompt = {
      ...prompt,
      sources: prompt.sources.map((src) => {
        if (src.chartData) return src;
        const inferred = inferChartDataFromSource(src);
        return inferred ? { ...src, chartData: inferred } : src;
      }),
    };

    const attempt = findOrCreateDbqAttempt(learnerId, prompt.id);
    const submissions = listDbqSubmissions(attempt.id);

    return jsonOk({
      prompt,
      attempt,
      submissions,
    });
  });
}
