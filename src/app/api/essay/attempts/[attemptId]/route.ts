import { z } from "zod";

import { isStageAllowedInMode } from "@/lib/essay-access";
import { essayDraftSchema } from "@/lib/essay-types";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import { getEssayAttemptById, saveEssayAttemptDraft } from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";
import { countDraftChars } from "@/server/services/essay-feedback";

export const runtime = "nodejs";

const saveDraftSchema = z.object({
  draft: essayDraftSchema,
  timedMode: z.boolean().optional(),
  elapsedSeconds: z.number().int().min(0).max(86400).optional(),
  learnerId: z.string().trim().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const { attemptId } = await context.params;
    const attempt = getEssayAttemptById(requireParam(attemptId, "attemptId"), true);
    if (!attempt || attempt.learnerId !== actor.learnerId) {
      throw new ApiRouteError("找不到指定的論述草稿", 404);
    }
    return jsonOk({ attempt });
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return handleRoute(async () => {
    const { requireSignInBeforeBody } = await import("@/server/auth/guards");
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, saveDraftSchema);
    const actor = await requireSeniorEssayAccess(request, body.learnerId);
    const { attemptId } = await context.params;
    const id = requireParam(attemptId, "attemptId");

    const existing = getEssayAttemptById(id, false);
    if (!existing || existing.learnerId !== actor.learnerId) {
      throw new ApiRouteError("找不到指定的論述草稿", 404);
    }
    if (!isStageAllowedInMode(existing.stage, actor.essayMode)) {
      throw new ApiRouteError(
        "初中論述自學模式（中一至中三）只開放「審題拆解」與「單段 PEEL 精練」兩個階段。",
        403,
      );
    }

    const wordCount = countDraftChars(existing.stage, body.draft);
    const updated = saveEssayAttemptDraft({
      attemptId: id,
      learnerId: actor.learnerId,
      draft: body.draft,
      wordCount,
      timedMode: body.timedMode,
      elapsedSeconds: body.elapsedSeconds,
    });
    if (!updated) throw new ApiRouteError("未能更新草稿", 404);
    return jsonOk({ attempt: updated });
  });
}
