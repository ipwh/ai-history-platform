import { dbqStageSchema } from "@/lib/dbq-types";
import { levelFromClassName } from "@/lib/student-level";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { getRequestUser, resolveLearnerId } from "@/server/auth/guards";
import { getServerConfig } from "@/server/config";
import { handleRoute, jsonOk } from "@/server/http";
import {
  listDbqMediaItems,
  listPublishedDbqPromptsForStudent,
} from "@/server/repositories/dbq";
import { isTutorWebSearchProviderReady } from "@/server/services/tutor-web-search-provider";
import {
  JUNIOR_TO_HKDSE_TOPIC_IDS,
  relatedTopicIds,
} from "@/server/seed/stage-overlap";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const user = await getRequestUser(request);
    const learnerId = await resolveLearnerId(request, url.searchParams.get("learnerId"));
    const stageParam = url.searchParams.get("stage");
    const parsedStage = stageParam ? dbqStageSchema.safeParse(stageParam) : null;
    const prompts = listPublishedDbqPromptsForStudent(
      learnerId,
      parsedStage && parsedStage.success ? parsedStage.data : undefined,
    );

    const detectedLevel = user?.className ? levelFromClassName(user.className) : null;
    const defaultStage =
      detectedLevel === SENIOR_SECONDARY_LEVEL || (user && user.role !== "student")
        ? "senior"
        : detectedLevel !== null
          ? "junior"
          : "senior";

    const verifiedItems = listDbqMediaItems({ verifiedOnly: true, limit: 200 });
    const verifiedMediaCountsByTopic: Record<string, number> = {};
    for (const item of verifiedItems) {
      verifiedMediaCountsByTopic[item.topicId] =
        (verifiedMediaCountsByTopic[item.topicId] ?? 0) + 1;
    }
    // 初中與高中內容重疊的課題共用已核實史料，計數須一併反映共用部分。
    for (const juniorTopicId of Object.keys(JUNIOR_TO_HKDSE_TOPIC_IDS)) {
      verifiedMediaCountsByTopic[juniorTopicId] = relatedTopicIds(juniorTopicId).reduce(
        (sum, relatedId) => sum + (verifiedMediaCountsByTopic[relatedId] ?? 0),
        0,
      );
    }

    const webCfg = getServerConfig().webSupplement;
    const webSourcesEnabled =
      webCfg.enabled &&
      webCfg.mode !== "off" &&
      webCfg.allowlist.length > 0 &&
      (webCfg.searchEndpoint !== null ||
        isTutorWebSearchProviderReady(webCfg.provider) ||
        (webCfg.provider.fallback != null &&
          isTutorWebSearchProviderReady(webCfg.provider.fallback)));

    return jsonOk({
      defaultStage,
      prompts,
      aiCapabilities: {
        verifiedMediaCountsByTopic,
        webSourcesEnabled,
      },
    });
  });
}
