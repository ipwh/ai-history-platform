import { z } from "zod";

import {
  essayBlueprintSchema,
  essayPromptStatusSchema,
  essayStudentHintsSchema,
  essayThemeScopeSchema,
  essayTypeSchema,
} from "@/lib/essay-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import {
  getEssayPromptInternal,
  listEssayReferenceSamples,
  updateEssayPrompt,
} from "@/server/repositories/essays";
import { checkPromptSimilarityAgainstReferences } from "@/server/services/essay-similarity";

export const runtime = "nodejs";

const patchPromptSchema = z.object({
  title: z.string().trim().min(4).max(100).optional(),
  promptText: z.string().trim().min(12).max(800).optional(),
  curriculumTheme: essayThemeScopeSchema.optional(),
  topicIds: z.array(z.string().trim().min(1)).min(1).optional(),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  essayType: essayTypeSchema.optional(),
  timeSpan: z.string().trim().max(80).optional(),
  studentHints: essayStudentHintsSchema.optional(),
  blueprint: essayBlueprintSchema.optional(),
  status: essayPromptStatusSchema.optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { promptId } = await context.params;
    const prompt = getEssayPromptInternal(requireParam(promptId, "promptId"));
    if (!prompt) throw new ApiRouteError("找不到指定的論述題", 404);
    return jsonOk({ prompt });
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { promptId } = await context.params;
    const id = requireParam(promptId, "promptId");
    const body = await parseJsonBody(request, patchPromptSchema);

    let similarityPatch: { similarityWarning?: boolean; maxSimilarityScore?: number } = {};
    if (body.promptText !== undefined) {
      const similarity = checkPromptSimilarityAgainstReferences(
        body.promptText,
        listEssayReferenceSamples(),
      );
      similarityPatch = {
        similarityWarning: similarity.warning,
        maxSimilarityScore: similarity.maxScore,
      };
    }

    const updated = updateEssayPrompt(id, { ...body, ...similarityPatch });
    if (!updated) throw new ApiRouteError("找不到指定的論述題", 404);
    return jsonOk({ prompt: updated });
  });
}
