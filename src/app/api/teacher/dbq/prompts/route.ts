import { z } from "zod";

import {
  dbqPromptStatusSchema,
  dbqSkillSchema,
  dbqSourceSchema,
  dbqStageSchema,
  dbqSubQuestionTeacherSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  bindDbqAssetToPrompt,
  createDbqPrompt,
  listDbqPromptsForTeacher,
} from "@/server/repositories/dbq";
import { extractAssetIdFromSource } from "@/server/services/dbq-media-helper";

export const runtime = "nodejs";

const createTeacherDbqSchema = z.object({
  title: z.string().trim().min(2),
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1),
  sectionIds: z.array(z.string()).default([]),
  skillType: dbqSkillSchema,
  sources: z.array(dbqSourceSchema).min(1),
  subQuestions: z.array(dbqSubQuestionTeacherSchema).min(1),
  rubricNotes: z.string().default(""),
  status: dbqPromptStatusSchema.default("published"),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    return jsonOk({ prompts: listDbqPromptsForTeacher() });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const actor = await requireTeacher(request);
    const body = await parseJsonBody(request, createTeacherDbqSchema);
    const prompt = createDbqPrompt({
      ...body,
      createdBy: actor?.email ?? "teacher",
    });
    for (const src of body.sources) {
      const assetId = extractAssetIdFromSource(src);
      if (assetId) {
        bindDbqAssetToPrompt(assetId, prompt.id);
      }
    }
    return jsonOk({ prompt }, 201);
  });
}
