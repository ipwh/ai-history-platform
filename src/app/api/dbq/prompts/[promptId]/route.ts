import { inferChartDataFromSource } from "@/lib/dbq-chart-inference";
import { applyCuratedDbqImageTranslations } from "@/lib/dbq-source-display";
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

    let prompt = getPublishedDbqPromptForStudent(id, learnerId);
    if (!prompt) {
      throw new ApiRouteError("找不到指定的資料回應題或該題目尚未開放", 404);
    }

    // 避免在學生 GET 請求內觸發未計入配額的付費圖片生成（P1-2）。
    // 保留現有／已核實圖片並套用已核對的外文標籤中譯（非破壞性，保留原圖與英文）。
    const translatedSources = applyCuratedDbqImageTranslations(prompt.id, prompt.sources);
    prompt = {
      ...prompt,
      sources: translatedSources.map((src) => {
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
