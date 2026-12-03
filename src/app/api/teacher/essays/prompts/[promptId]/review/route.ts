import { z } from "zod";

import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import { recordEssayPromptReview } from "@/server/repositories/essays";

export const runtime = "nodejs";

const reviewSchema = z.object({
  decision: z.enum(["approved", "returned", "disabled"]),
  reason: z.string().trim().max(500).default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const { promptId } = await context.params;
    const body = await parseJsonBody(request, reviewSchema);

    const outcome = recordEssayPromptReview({
      promptId: requireParam(promptId, "promptId"),
      decision: body.decision,
      reason: body.reason,
      actorEmail: teacher?.email ?? "teacher:demo",
      actorRole: teacher?.role ?? "teacher",
    });

    if (!outcome) throw new ApiRouteError("找不到指定的論述題", 404);
    return jsonOk(outcome);
  });
}
