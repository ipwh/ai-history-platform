import { z } from "zod";

import { isStageAllowedInMode } from "@/lib/essay-access";
import { essayDraftSchema } from "@/lib/essay-types";
import { isAuthEnabled } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import {
  createEssaySubmission,
  getEssayAttemptById,
  getEssayPromptInternal,
  saveEssayAttemptDraft,
} from "@/server/repositories/essays";
import { reserveAiOperation } from "@/server/services/ai-limits";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";
import {
  countDraftChars,
  evaluateEssaySubmission,
} from "@/server/services/essay-feedback";

export const runtime = "nodejs";

const submitFeedbackSchema = z.object({
  draft: essayDraftSchema,
  timedMode: z.boolean().optional(),
  elapsedSeconds: z.number().int().min(0).max(86400).optional(),
  learnerId: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return handleRoute(async () => {
    const { requireSignInBeforeBody } = await import("@/server/auth/guards");
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, submitFeedbackSchema);
    const actor = await requireSeniorEssayAccess(request, body.learnerId);
    const { attemptId } = await context.params;
    const id = requireParam(attemptId, "attemptId");

    const attempt = getEssayAttemptById(id, true);
    if (!attempt || attempt.learnerId !== actor.learnerId) {
      throw new ApiRouteError("找不到指定的論述練習工作階段", 404);
    }
    if (!isStageAllowedInMode(attempt.stage, actor.essayMode)) {
      throw new ApiRouteError(
        "初中論述自學模式（中一至中三）只開放「審題拆解」與「單段 PEEL 精練」兩個階段。",
        403,
      );
    }

    const prompt = getEssayPromptInternal(attempt.promptId);
    if (!prompt || prompt.status !== "published") {
      throw new ApiRouteError("此論述題目前未對學生開放", 404);
    }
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

    const wordCount = countDraftChars(attempt.stage, body.draft);
    if (wordCount < 10) {
      throw new ApiRouteError("請先填寫足夠內容（至少 10 字）再提交取得形成性回饋。", 400);
    }

    // 先保存草稿，確保即使限流或 AI 失敗也不會流失學生心血
    saveEssayAttemptDraft({
      attemptId: id,
      learnerId: actor.learnerId,
      draft: body.draft,
      wordCount,
      timedMode: body.timedMode,
      elapsedSeconds: body.elapsedSeconds,
    });

    // 獨立的論述回饋 AI 配額（先保留、後呼叫）
    reserveAiOperation(actor.learnerId, "essay-feedback");

    const previousSubmission = attempt.submissions?.[0] ?? null;
    const outcome = await evaluateEssaySubmission({
      prompt,
      stage: attempt.stage,
      draft: body.draft,
      previousSubmission,
    });

    const finalFeedback =
      actor.essayMode === "s3-bridge"
        ? { ...outcome.feedback, estimatedBand: null, bandRationale: null, bandCapReasons: [] }
        : outcome.feedback;

    const submission = createEssaySubmission({
      attemptId: id,
      content: body.draft,
      wordCount,
      feedback: finalFeedback,
      promptVersion: outcome.promptVersion,
      provider: outcome.provider,
      model: outcome.model,
      tokensUsed: outcome.tokensUsed,
    });

    const refreshed = getEssayAttemptById(id, true);
    return jsonOk({
      submission,
      attempt: refreshed,
    });
  });
}
