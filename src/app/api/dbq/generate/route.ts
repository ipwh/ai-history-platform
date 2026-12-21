import { z } from "zod";

import {
  dbqDataFormatSchema,
  dbqExamFormatSchema,
  dbqSkillSchema,
  dbqStageSchema,
  dbqSubSkillSchema,
} from "@/lib/dbq-types";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { requireSignInBeforeBody, resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { getPublishedDbqPromptForStudent } from "@/server/repositories/dbq";
import { ALL_CURRICULUM_TOPICS, flatSectionSeeds } from "@/server/seed/curriculum";
import { looksLikeGradingInstruction } from "@/server/services/ai-grading";
import { reserveAiOperation } from "@/server/services/ai-limits";
import { generateDbqPromptDraft } from "@/server/services/dbq-generator";
import { detectExcludedSeniorScope } from "@/server/services/essay-similarity";

export const runtime = "nodejs";

const studentGenerateDbqSchema = z.object({
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1, "請選擇課題"),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  skillType: dbqSkillSchema,
  examFormat: dbqExamFormatSchema.optional(),
  subSkills: z.array(dbqSubSkillSchema).optional(),
  preferredDataFormat: dbqDataFormatSchema.optional(),
  customFocus: z.string().trim().max(200).optional(),
  useWebSources: z.boolean().optional(),
  preferNonTextFromLibrary: z.boolean().optional(),
  learnerId: z.string().trim().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, studentGenerateDbqSchema);
    const learnerId = await resolveLearnerId(request, body.learnerId);

    const topic = ALL_CURRICULUM_TOPICS.find((t) => t.id === body.topicId);
    if (!topic) {
      throw new ApiRouteError("找不到指定的歷史課題，請重新選擇課題後再試。", 400);
    }
    const isTopicSenior = topic.level === SENIOR_SECONDARY_LEVEL;
    if (body.stage === "senior" && !isTopicSenior) {
      throw new ApiRouteError("高中 DBQ 必須選擇高中課題（hs-topic-1 至 hs-topic-5）。", 400);
    }
    if (body.stage === "junior" && isTopicSenior) {
      throw new ApiRouteError("初中 DBQ 必須選擇初中課題（topic-1 至 topic-12）。", 400);
    }

    if (body.sectionIds?.length) {
      const availableSectionIds = new Set(
        flatSectionSeeds(topic.sections).map((section) => section.id),
      );
      if (body.sectionIds.some((sectionId) => !availableSectionIds.has(sectionId))) {
        throw new ApiRouteError("所選練習範圍不屬於此課題，請重新選擇。", 400);
      }
    }

    if (body.customFocus && looksLikeGradingInstruction(body.customFocus)) {
      throw new ApiRouteError("自訂焦點不可包含系統指令或評分指示，請改輸入歷史課題關鍵詞。", 400);
    }

    if (body.stage === "senior" && body.customFocus) {
      const excluded = detectExcludedSeniorScope(body.customFocus);
      if (excluded.length > 0) {
        throw new ApiRouteError(
          `自訂焦點涉及校本高中不設之單元（${excluded.join("、")}），請改輸入校本範圍課題再試。`,
          400,
        );
      }
    }

    reserveAiOperation(learnerId, "generation");

    const outcome = await generateDbqPromptDraft({
      stage: body.stage,
      topicId: body.topicId,
      sectionIds: body.sectionIds,
      skillType: body.skillType,
      examFormat: body.examFormat,
      subSkills: body.subSkills,
      preferredDataFormat: body.preferredDataFormat,
      customFocus: body.customFocus,
      useWebSources: body.useWebSources,
      preferNonTextFromLibrary: body.preferNonTextFromLibrary,
      actorEmail: `student:${learnerId}`,
      status: "published",
      enforceDistributableMaterialsOnly: true,
    });

    const publicPrompt = getPublishedDbqPromptForStudent(outcome.prompt.id, learnerId);
    if (!publicPrompt) {
      throw new ApiRouteError("未能建立個人 DBQ 練習題組，請稍後再試。", 500);
    }

    return jsonOk(
      {
        prompt: publicPrompt,
        usedDemoFallback: outcome.usedDemoFallback,
        warnings: outcome.warnings,
        meta: outcome.meta,
      },
      201,
    );
  });
}
