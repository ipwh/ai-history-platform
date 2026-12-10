import { z } from "zod";

import {
  dbqPromptStatusSchema,
  dbqSkillSchema,
  dbqSourceSchema,
  dbqStageSchema,
  dbqSubQuestionTeacherSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import { updateDbqPrompt } from "@/server/repositories/dbq";

export const runtime = "nodejs";

const patchTeacherDbqSchema = z.object({
  title: z.string().trim().min(2).optional(),
  stage: dbqStageSchema.optional(),
  topicId: z.string().trim().min(1).optional(),
  sectionIds: z.array(z.string()).optional(),
  skillType: dbqSkillSchema.optional(),
  sources: z.array(dbqSourceSchema).min(1).optional(),
  subQuestions: z.array(dbqSubQuestionTeacherSchema).min(1).optional(),
  rubricNotes: z.string().optional(),
  status: dbqPromptStatusSchema.optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { promptId } = await context.params;
    const id = requireParam(promptId, "promptId");
    const body = await parseJsonBody(request, patchTeacherDbqSchema);
    const updated = updateDbqPrompt(id, body);
    if (!updated) {
      throw new ApiRouteError("找不到指定的資料回應題", 404);
    }
    return jsonOk({ prompt: updated });
  });
}
