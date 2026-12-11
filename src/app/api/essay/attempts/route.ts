import { z } from "zod";

import { isStageAllowedInMode } from "@/lib/essay-access";
import { essayStageSchema } from "@/lib/essay-types";
import { isAuthEnabled } from "@/server/auth/guards";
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
        "初中論述自學模式（中一至中三）只開放「審題拆解」與「單段 PEEL 精練」兩個階段。",
        403,
      );
    }

    const prompt = getPublishedEssayPromptForStudent(body.promptId, actor.learnerId);
    if (!prompt) throw new ApiRouteError("找不到此已發布的論述題", 404);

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

    const attempt = findOrCreateEssayAttempt({
      learnerId: actor.learnerId,
      promptId: body.promptId,
      stage: body.stage,
      timedMode: body.timedMode,
    });

    return jsonOk({ attempt }, 201);
  });
}
