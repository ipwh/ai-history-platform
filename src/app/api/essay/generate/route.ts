import { z } from "zod";

import {
  essayPromptStageSchema,
  essayQuestionFormatSchema,
  essayTypeSchema,
  normalizeEssayQuestionFormat,
  type EssayPromptStage,
} from "@/lib/essay-types";
import { isAuthEnabled } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { getPublishedEssayPromptForStudent } from "@/server/repositories/essays";
import { CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import { SENIOR_CURRICULUM_TOPICS } from "@/server/seed/senior-curriculum";
import { looksLikeGradingInstruction } from "@/server/services/ai-grading";
import { reserveAiOperation } from "@/server/services/ai-limits";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";
import { generateEssayPromptDraft } from "@/server/services/essay-generator";
import { detectExcludedSeniorScope } from "@/server/services/essay-similarity";

export const runtime = "nodejs";

const studentGenerateEssaySchema = z.object({
  stage: essayPromptStageSchema.optional(),
  topicIds: z.array(z.string().trim().min(1)).min(1, "請至少選擇一個課題").max(2),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  essayType: essayTypeSchema,
  questionFormat: essayQuestionFormatSchema.optional(),
  customFocus: z.string().trim().max(200).optional(),
  learnerId: z.string().trim().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const { requireSignInBeforeBody } = await import("@/server/auth/guards");
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, studentGenerateEssaySchema);
    const actor = await requireSeniorEssayAccess(request, body.learnerId);

    const allJunior = body.topicIds.every((id) => CURRICULUM_TOPICS.some((t) => t.id === id));
    const allSenior = body.topicIds.every((id) => SENIOR_CURRICULUM_TOPICS.some((t) => t.id === id));

    let effectiveStage: EssayPromptStage;
    if (actor.essayMode === "s3-bridge") {
      effectiveStage = "junior";
      if (!allJunior) {
        throw new ApiRouteError("初中論述自學模式（中一至中三）只可使用初中課題（課題 1 至 12）。", 400);
      }
    } else if (!actor.staffPreview && isAuthEnabled()) {
      effectiveStage = "senior";
      if (!allSenior) {
        throw new ApiRouteError("請至少選擇一個有效的高中課題（hs-topic-1 至 hs-topic-5）", 400);
      }
    } else {
      effectiveStage = body.stage ?? (allJunior ? "junior" : "senior");
      if (effectiveStage === "junior" && !allJunior) {
        throw new ApiRouteError("初中論述自學模式（中一至中三）只可使用初中課題（課題 1 至 12）。", 400);
      }
      if (effectiveStage === "senior" && !allSenior) {
        throw new ApiRouteError("請至少選擇一個有效的高中課題（hs-topic-1 至 hs-topic-5）", 400);
      }
    }

    if (body.customFocus && looksLikeGradingInstruction(body.customFocus)) {
      throw new ApiRouteError("自訂焦點不可包含系統指令或評分指示，請改輸入歷史課題關鍵詞。", 400);
    }

    if (effectiveStage === "senior" && body.customFocus) {
      const excluded = detectExcludedSeniorScope(body.customFocus);
      if (excluded.length > 0) {
        throw new ApiRouteError(
          `自訂焦點涉及校本高中不設之單元（${excluded.join("、")}），請改輸入校本範圍課題再試。`,
          400,
        );
      }
    }

    reserveAiOperation(actor.learnerId, "generation");

    const outcome = await generateEssayPromptDraft({
      stage: effectiveStage,
      topicIds: body.topicIds,
      sectionIds: body.sectionIds,
      essayType: body.essayType,
      questionFormat: normalizeEssayQuestionFormat(effectiveStage, body.questionFormat),
      customFocus: body.customFocus,
      actorEmail: `student:${actor.learnerId}`,
      status: "published",
      enforceDistributableMaterialsOnly: true,
    });

    const publicPrompt = getPublishedEssayPromptForStudent(outcome.prompt.id, actor.learnerId);
    if (!publicPrompt) {
      throw new ApiRouteError("未能建立個人論述練習題，請稍後再試。", 500);
    }

    return jsonOk(
      {
        prompt: publicPrompt,
        usedDemoFallback: outcome.usedDemoFallback,
        warnings: outcome.warnings,
      },
      201,
    );
  });
}
