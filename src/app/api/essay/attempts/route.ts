import { z } from "zod";

import { isStageAllowedInMode } from "@/lib/essay-access";
import { essayStageSchema } from "@/lib/essay-types";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  findOrCreateEssayAttempt,
  getPublishedEssayPromptForStudent,
} from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";

export const runtime = "nodejs";

const startAttemptSchema = z.object({
  promptId: z.string().trim().min(1),
  stage: essayStageSchema,
  timedMode: z.boolean().optional(),
  learnerId: z.string().trim().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = await parseJsonBody(request, startAttemptSchema);
    const actor = await requireSeniorEssayAccess(request, body.learnerId);

    if (!isStageAllowedInMode(body.stage, actor.essayMode)) {
      throw new ApiRouteError(
        "中三論述銜接模式只開放「審題拆解」與「單段 PEEL 精練」兩個階段。",
        403,
      );
    }

    const prompt = getPublishedEssayPromptForStudent(body.promptId, actor.learnerId);
    if (!prompt) throw new ApiRouteError("找不到此已發布的論述題", 404);

    const attempt = findOrCreateEssayAttempt({
      learnerId: actor.learnerId,
      promptId: body.promptId,
      stage: body.stage,
      timedMode: body.timedMode,
    });

    return jsonOk({ attempt }, 201);
  });
}
