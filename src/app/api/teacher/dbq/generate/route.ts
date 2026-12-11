import { z } from "zod";

import { dbqSkillSchema, dbqStageSchema } from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { generateDbqPromptDraft } from "@/server/services/dbq-generator";

export const runtime = "nodejs";

const generateRequestSchema = z.object({
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1, "請選擇課題"),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  skillType: dbqSkillSchema,
  customFocus: z.string().trim().max(300).optional(),
  autoPublish: z.boolean().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, generateRequestSchema);
    try {
      const outcome = await generateDbqPromptDraft({
        stage: body.stage,
        topicId: body.topicId,
        sectionIds: body.sectionIds,
        skillType: body.skillType,
        customFocus: body.customFocus,
        actorEmail: teacher?.email ?? "teacher:demo",
        status: body.autoPublish ? "published" : "draft",
      });
      return jsonOk(outcome, 201);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "未能生成 DBQ 題組草稿",
        400,
      );
    }
  });
}
