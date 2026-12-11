import { z } from "zod";

import { requireSignInBeforeBody, resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import {
  createDbqSubmission,
  getDbqAttemptById,
  getDbqPromptInternal,
  listDbqSubmissions,
  saveDbqAttemptDraft,
} from "@/server/repositories/dbq";
import { reserveAiOperation } from "@/server/services/ai-limits";
import { evaluateDbqSubmission } from "@/server/services/dbq-feedback";

export const runtime = "nodejs";

const feedbackSchema = z.object({
  answers: z
    .record(z.string().max(64), z.string().max(6000, "單一分題作答不可超過 6000 字"))
    .refine((obj) => Object.keys(obj).length <= 10, "分題數量超出上限"),
  learnerId: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return handleRoute(async () => {
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, feedbackSchema);
    const learnerId = await resolveLearnerId(request, body.learnerId);
    const { attemptId } = await context.params;
    const id = requireParam(attemptId, "attemptId");

    const attempt = getDbqAttemptById(id);
    if (!attempt || attempt.learnerId !== learnerId) {
      throw new ApiRouteError("找不到指定的資料回應題作答紀錄", 404);
    }

    const prompt = getDbqPromptInternal(attempt.promptId);
    if (
      !prompt ||
      prompt.status !== "published" ||
      (prompt.createdBy.startsWith("student:") && prompt.createdBy !== `student:${learnerId}`)
    ) {
      throw new ApiRouteError("此資料回應題目前未對學生開放", 404);
    }

    const totalChars = Object.values(body.answers)
      .map((v) => v.trim())
      .join("").length;
    if (totalChars < 6) {
      throw new ApiRouteError("請先在至少一個分題作答（不少於 6 字）再提交批改。", 400);
    }

    saveDbqAttemptDraft({
      attemptId: id,
      learnerId,
      answers: body.answers,
    });

    reserveAiOperation(learnerId, "essay-feedback");

    const prevSubmissions = listDbqSubmissions(id);
    const previousSubmission = prevSubmissions[0] ?? null;
    const outcome = await evaluateDbqSubmission({
      prompt,
      answers: body.answers,
      previousSubmission,
    });

    const submission = createDbqSubmission({
      attemptId: id,
      learnerId,
      promptId: prompt.id,
      answers: body.answers,
      feedback: outcome.feedback,
    });

    const refreshed = getDbqAttemptById(id);
    const submissions = listDbqSubmissions(id);
    return jsonOk({
      submission,
      attempt: refreshed,
      submissions,
      provider: outcome.provider,
    });
  });
}
