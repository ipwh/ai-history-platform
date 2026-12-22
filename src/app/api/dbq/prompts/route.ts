import { dbqStageSchema } from "@/lib/dbq-types";
import { levelFromClassName } from "@/lib/student-level";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { getRequestUser, resolveLearnerId } from "@/server/auth/guards";
import { getServerConfig } from "@/server/config";
import { handleRoute, jsonOk } from "@/server/http";
import {
  countVerifiedDbqMediaByTopic,
  listPublishedDbqPromptsForStudent,
  listVerifiedDbqMediaMetasForTopics,
} from "@/server/repositories/dbq";
import { isTutorWebSearchProviderReady } from "@/server/services/tutor-web-search-provider";
import {
  HKDSE_TO_JUNIOR_TOPIC_IDS,
  JUNIOR_TO_HKDSE_TOPIC_IDS,
  isMaterialEligibleForCrossStageTopic,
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

    const rawCounts = countVerifiedDbqMediaByTopic();
    const verifiedMediaCountsByTopic: Record<string, number> = { ...rawCounts };
    // 初中與高中內容重疊的課題按子範圍精準共用已核實史料，計數須與實際抽題口徑一致。
    const overlapTopicIds = Array.from(
      new Set([
        ...Object.keys(JUNIOR_TO_HKDSE_TOPIC_IDS),
        ...Object.keys(HKDSE_TO_JUNIOR_TOPIC_IDS),
      ]),
    );
    const overlapMetas = listVerifiedDbqMediaMetasForTopics(overlapTopicIds);
    for (const topicId of overlapTopicIds) {
      const related = new Set(relatedTopicIds(topicId));
      verifiedMediaCountsByTopic[topicId] = overlapMetas.filter(
        (meta) =>
          related.has(meta.topicId) &&
          isMaterialEligibleForCrossStageTopic(topicId, {
            topicId: meta.topicId,
            title: meta.title,
            provenance: meta.provenance,
            yearLabel: meta.yearLabel,
            summary: meta.visualSummary,
          }),
      ).length;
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
