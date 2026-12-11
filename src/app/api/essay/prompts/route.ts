import { essayPromptStageSchema, type EssayPromptStage } from "@/lib/essay-types";
import { levelFromClassName } from "@/lib/student-level";
import { isAuthEnabled } from "@/server/auth/guards";
import { handleRoute, jsonOk } from "@/server/http";
import {
  listEssayAttemptsForLearner,
  listPublishedEssayPromptsForStudent,
} from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const stageParam = url.searchParams.get("stage");
    const parsedStage = stageParam ? essayPromptStageSchema.safeParse(stageParam) : null;

    let stageFilter: EssayPromptStage | undefined;
    if (actor.essayMode === "s3-bridge") {
      stageFilter = "junior";
    } else if (!actor.staffPreview && isAuthEnabled()) {
      stageFilter = "senior";
    } else if (parsedStage?.success) {
      stageFilter = parsedStage.data;
    }

    const prompts = listPublishedEssayPromptsForStudent(actor.learnerId, stageFilter);
    const attempts = listEssayAttemptsForLearner(actor.learnerId);

    const progressByPrompt = new Map<
      string,
      {
        completedStages: string[];
        draftStages: string[];
        latestUpdatedAt: string;
        latestBand: string | null;
      }
    >();

    for (const attempt of attempts) {
      const current = progressByPrompt.get(attempt.promptId) ?? {
        completedStages: [],
        draftStages: [],
        latestUpdatedAt: attempt.updatedAt,
        latestBand: null,
      };
      if (attempt.status === "submitted" || attempt.status === "revised") {
        if (!current.completedStages.includes(attempt.stage)) {
          current.completedStages.push(attempt.stage);
        }
      } else if (attempt.wordCount > 0) {
        if (!current.draftStages.includes(attempt.stage)) {
          current.draftStages.push(attempt.stage);
        }
      }
      if (attempt.updatedAt > current.latestUpdatedAt) {
        current.latestUpdatedAt = attempt.updatedAt;
      }
      const latestSub = attempt.submissions?.[0];
      if (latestSub?.estimatedBand && current.latestBand === null) {
        current.latestBand = latestSub.estimatedBand;
      }
      progressByPrompt.set(attempt.promptId, current);
    }

    return jsonOk({
      staffPreview: actor.staffPreview,
      canSwitchStage: actor.staffPreview || !isAuthEnabled(),
      essayMode: actor.essayMode,
      studentLevel: actor.user?.className ? levelFromClassName(actor.user.className) : null,
      prompts: prompts.map((prompt) => ({
        ...prompt,
        progress: progressByPrompt.get(prompt.id) ?? {
          completedStages: [],
          draftStages: [],
          latestUpdatedAt: null,
          latestBand: null,
        },
      })),
    });
  });
}
