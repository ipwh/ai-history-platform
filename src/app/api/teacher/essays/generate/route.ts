import { z } from "zod";

import {
  essayPromptStageSchema,
  essayQuestionFormatSchema,
  essayTypeSchema,
} from "@/lib/essay-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { generateEssayPromptDraft } from "@/server/services/essay-generator";

export const runtime = "nodejs";

const generateRequestSchema = z.object({
  stage: essayPromptStageSchema.optional(),
  topicIds: z.array(z.string().trim().min(1)).min(1, "請至少選擇一個課題").max(3),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  essayType: essayTypeSchema,
  questionFormat: essayQuestionFormatSchema.optional(),
  referenceSampleIds: z.array(z.string().trim().min(1)).max(4).optional(),
  customFocus: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, generateRequestSchema);
    try {
      const outcome = await generateEssayPromptDraft({
        ...body,
        actorEmail: teacher?.email ?? "teacher:demo",
      });
      return jsonOk(outcome, 201);
    } catch (error) {
      throw new ApiRouteError(
        error instanceof Error ? error.message : "未能生成論述題草稿",
        400,
      );
    }
  });
}
