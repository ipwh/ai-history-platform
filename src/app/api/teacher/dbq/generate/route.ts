import { z } from "zod";

import {
  DBQ_SOURCE_TYPES,
  dbqChartTypeSchema,
  dbqDataFormatSchema,
  dbqExamFormatSchema,
  dbqSkillSchema,
  dbqSourceTableSchema,
  dbqStageSchema,
  dbqSubSkillSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { generateDbqPromptDraft } from "@/server/services/dbq-generator";

export const runtime = "nodejs";

const inlineAssetSchema = z.object({
  assetId: z.string().trim().min(1),
  sourceType: z.enum(DBQ_SOURCE_TYPES).default("cartoon"),
  title: z.string().trim().max(160).optional(),
  provenance: z.string().trim().max(200).optional(),
  caption: z.string().trim().max(600).optional(),
});

const pastedTableSchema = z.object({
  title: z.string().trim().max(160).optional(),
  provenance: z.string().trim().max(200).optional(),
  tableData: dbqSourceTableSchema,
  chartType: dbqChartTypeSchema.optional(),
  unit: z.string().trim().max(40).optional(),
});

const generateRequestSchema = z.object({
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1, "請選擇課題"),
  sectionIds: z.array(z.string().trim().min(1)).optional(),
  skillType: dbqSkillSchema,
  examFormat: dbqExamFormatSchema.optional(),
  subSkills: z.array(dbqSubSkillSchema).optional(),
  preferredDataFormat: dbqDataFormatSchema.optional(),
  customFocus: z.string().trim().max(300).optional(),
  attachedMediaIds: z.array(z.string().trim().min(1)).max(2).optional(),
  inlineAssets: z.array(inlineAssetSchema).max(2).optional(),
  pastedTableData: pastedTableSchema.optional(),
  useWebSources: z.boolean().optional(),
  preferNonTextFromLibrary: z.boolean().optional(),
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
        examFormat: body.examFormat,
        subSkills: body.subSkills,
        preferredDataFormat: body.preferredDataFormat,
        customFocus: body.customFocus,
        attachedMediaIds: body.attachedMediaIds,
        inlineAssets: body.inlineAssets,
        pastedTableData: body.pastedTableData,
        useWebSources: body.useWebSources,
        preferNonTextFromLibrary: body.preferNonTextFromLibrary,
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
