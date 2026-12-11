import { z } from "zod";

import { requireSignInBeforeBody, resolveLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  findOrCreateDbqAttempt,
  getPublishedDbqPromptForStudent,
  listDbqSubmissions,
} from "@/server/repositories/dbq";

export const runtime = "nodejs";

const createAttemptSchema = z.object({
  promptId: z.string().min(1),
  learnerId: z.string().trim().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireSignInBeforeBody(request);
    const body = await parseJsonBody(request, createAttemptSchema);
    const learnerId = await resolveLearnerId(request, body.learnerId);

    const prompt = getPublishedDbqPromptForStudent(body.promptId, learnerId);
    if (!prompt) {
      throw new ApiRouteError("找不到指定的資料回應題", 404);
    }

    const attempt = findOrCreateDbqAttempt(learnerId, prompt.id);
    const submissions = listDbqSubmissions(attempt.id);
    return jsonOk({ attempt, submissions });
  });
}
