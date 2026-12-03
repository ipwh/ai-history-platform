import { z } from "zod";

import { essayDraftSchema } from "@/lib/essay-types";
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
  serializeEssayDraftForReview,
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
    const body = await parseJsonBody(request, submitFeedbackSchema);
    const actor = await requireSeniorEssayAccess(request, body.learnerId);
    const { attemptId } = await context.params;
    const id = requireParam(attemptId, "attemptId");

    const attempt = getEssayAttemptById(id, true);
    if (!attempt || attempt.learnerId !== actor.learnerId) {
      throw new ApiRouteError("找不到指定的論述練習工作階段", 404);
    }

    const prompt = getEssayPromptInternal(attempt.promptId);
    if (!prompt || prompt.status !== "published") {
      throw new ApiRouteError("此論述題目前未對學生開放", 404);
    }

    const serialized = serializeEssayDraftForReview(attempt.stage, body.draft);
    const wordCount = countDraftChars(attempt.stage, body.draft);
    if (serialized.trim().length < 10) {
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

    const submission = createEssaySubmission({
      attemptId: id,
      content: body.draft,
      wordCount,
      feedback: outcome.feedback,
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
