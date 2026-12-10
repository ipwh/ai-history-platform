import { z } from "zod";

import { requireSignInBeforeBody, resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import { getDbqAttemptById, saveDbqAttemptDraft } from "@/server/repositories/dbq";

export const runtime = "nodejs";

const patchAttemptSchema = z.object({
  answers: z.record(z.string(), z.string()),
  learnerId: z.string().trim().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return handleRoute(async () => {
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, patchAttemptSchema);
    const learnerId = await resolveLearnerId(request, body.learnerId);
    const { attemptId } = await context.params;
    const id = requireParam(attemptId, "attemptId");

    const existing = getDbqAttemptById(id);
    if (!existing || existing.learnerId !== learnerId) {
      throw new ApiRouteError("找不到指定的資料回應題草稿", 404);
    }

    const updated = saveDbqAttemptDraft({
      attemptId: id,
      learnerId,
      answers: body.answers,
    });
    return jsonOk({ attempt: updated });
  });
}
