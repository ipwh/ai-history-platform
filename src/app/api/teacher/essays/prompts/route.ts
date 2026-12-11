import { z } from "zod";

import {
  essayBlueprintSchema,
  essayPromptStageSchema,
  essayPromptStatusSchema,
  essayStudentHintsSchema,
  essayThemeScopeSchema,
  essayTypeSchema,
} from "@/lib/essay-types";
import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  createEssayPrompt,
  listEssayPromptsForTeacher,
  listEssayReferenceSamples,
} from "@/server/repositories/essays";
import { checkPromptSimilarityAgainstReferences } from "@/server/services/essay-similarity";

export const runtime = "nodejs";

const createPromptSchema = z.object({
  title: z.string().trim().min(4, "標題至少 4 字").max(100),
  promptText: z.string().trim().min(12, "題幹至少 12 字").max(800),
  stage: essayPromptStageSchema.default("senior"),
  curriculumTheme: essayThemeScopeSchema,
  topicIds: z.array(z.string().trim().min(1)).min(1),
  sectionIds: z.array(z.string().trim().min(1)).default([]),
  essayType: essayTypeSchema,
  timeSpan: z.string().trim().max(80).default(""),
  studentHints: essayStudentHintsSchema.default({
    timeSpanHint: "",
    keyConcepts: [],
    thinkingAngles: [],
    comparisonTip: "",
  }),
  blueprint: essayBlueprintSchema.default({
    timeBounds: { startYear: null, endYear: null },
    requiredPeriods: [],
    requiredDimensions: [],
    factorCategories: {
      targetLabel: "",
      targetExamples: [],
      otherLabel: "",
      otherExamples: [],
      boundaryWarnings: [],
    },
    requiresOtherFactorsComparison: true,
    requiresContinuityCounter: false,
    requiresSingleSuperlative: false,
    requiresMultiCountryRegionalScope: false,
    comparisonCriteriaHints: [],
    keyFactsChecklist: [],
    commonPitfalls: [],
    anchorBlockIds: [],
  }),
  status: essayPromptStatusSchema.default("draft"),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    const parsedStatus =
      rawStatus && rawStatus !== "all" ? essayPromptStatusSchema.safeParse(rawStatus) : null;
    const rawStage = url.searchParams.get("stage");
    const parsedStage =
      rawStage && rawStage !== "all" ? essayPromptStageSchema.safeParse(rawStage) : null;
    const prompts = listEssayPromptsForTeacher(
      parsedStatus?.success ? parsedStatus.data : "all",
      false,
      parsedStage?.success ? parsedStage.data : "all",
    );
    return jsonOk({ prompts });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const body = await parseJsonBody(request, createPromptSchema);
    const references = listEssayReferenceSamples();
    const similarity = checkPromptSimilarityAgainstReferences(body.promptText, references);

    const created = createEssayPrompt({
      ...body,
      origin: "teacher-authored",
      similarityWarning: similarity.warning,
      maxSimilarityScore: similarity.maxScore,
      createdBy: teacher?.email ?? "teacher:demo",
    });

    return jsonOk({ prompt: created, similarity }, 201);
  });
}
