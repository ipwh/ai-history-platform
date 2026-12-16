import { z } from "zod";

import {
  essayPromptStageSchema,
  essayThemeScopeSchema,
  essayTypeSchema,
} from "@/lib/essay-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { parsePipeEssayDocx } from "@/server/materials/dbq-docx-import";
import {
  createEssayReferenceSample,
  listEssayReferenceSamples,
  upsertEssayReferenceSampleByPrompt,
} from "@/server/repositories/essays";
import {
  extractTextFromReferenceUpload,
  parseReferenceQuestionsFromText,
} from "@/server/services/essay-reference-import";

export const runtime = "nodejs";

const originTypeSchema = z.enum(["past-paper", "publisher", "school-authored"]);

const createSingleReferenceSchema = z.object({
  mode: z.literal("single").optional(),
  stage: essayPromptStageSchema.default("senior"),
  examYear: z.string().trim().max(20).default(""),
  paperLabel: z.string().trim().max(40).default(""),
  curriculumTheme: essayThemeScopeSchema.default("A"),
  topicIds: z.array(z.string().trim().min(1)).min(1),
  essayType: essayTypeSchema.default("factor-weighing"),
  promptText: z.string().trim().min(10, "請輸入至少 10 字的參考論述題幹").max(1500),
  notes: z.string().trim().max(1500).default(""),
  originType: originTypeSchema.default("past-paper"),
  rubricSummary: z.string().trim().max(1500).default(""),
});

const batchReferenceSchema = z.object({
  mode: z.literal("batch"),
  stage: essayPromptStageSchema.default("senior"),
  examYear: z.string().trim().max(20).default(""),
  paperLabel: z.string().trim().max(40).default(""),
  rawText: z.string().trim().min(12, "請貼上要拆解的參考論述題文字").max(30000),
  notes: z.string().trim().max(1500).default(""),
  originType: originTypeSchema.default("past-paper"),
  rubricSummary: z.string().trim().max(1500).default(""),
});

const postReferenceSchema = z.union([batchReferenceSchema, createSingleReferenceSchema]);

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { searchParams } = new URL(request.url);
    const stageParam = searchParams.get("stage");
    const stage =
      stageParam === "junior" || stageParam === "senior" ? stageParam : undefined;
    return jsonOk({ references: listEssayReferenceSamples(stage) });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const createdBy = teacher?.email ?? "teacher:demo";
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const examYear = String(form.get("examYear") ?? "").trim();
      const paperLabel = String(form.get("paperLabel") ?? "").trim();
      const notes = String(form.get("notes") ?? "").trim();
      const stageRaw = String(form.get("stage") ?? "").trim();
      const originRaw = String(form.get("originType") ?? "publisher").trim();
      const originType: "past-paper" | "publisher" | "school-authored" =
        originRaw === "past-paper" || originRaw === "school-authored"
          ? originRaw
          : "publisher";

      if (!(file instanceof File)) {
        throw new ApiRouteError("請選擇要上載的參考試卷 PDF／DOCX／TXT 檔案", 400);
      }
      if (file.size > 15 * 1024 * 1024) {
        throw new ApiRouteError("參考檔案大小不可超過 15MB", 400);
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const extracted = await extractTextFromReferenceUpload(file.name, buffer);
      if (extracted.scannedPdfDetected) {
        throw new ApiRouteError(
          "這個 PDF 檔案屬於掃描影像檔（未能直接擷取可編輯文字），請改用文字版 DOCX／PDF 或直接貼上題目文字。",
          400,
        );
      }

      const isPipeOrJunior =
        extracted.text.includes("|") ||
        stageRaw === "junior" ||
        /njcln|1741244675273/i.test(file.name);

      if (isPipeOrJunior) {
        const pipeParsed = parsePipeEssayDocx(extracted.text, {
          filePath: file.name,
          originType: originType === "school-authored" ? "publisher" : originType,
          examYear: examYear || undefined,
        });
        if (pipeParsed.length > 0) {
          const imported = pipeParsed.map(
            (item) =>
              upsertEssayReferenceSampleByPrompt({
                ...item,
                stage:
                  stageRaw === "junior" || stageRaw === "senior"
                    ? stageRaw
                    : item.stage,
                notes: notes || item.notes,
                paperLabel: paperLabel || item.paperLabel,
                createdBy,
              }).sample,
          );
          return jsonOk(
            {
              imported,
              count: imported.length,
              skippedExcluded: 0,
              sourceFile: file.name,
            },
            201,
          );
        }
      }

      const parsed = parseReferenceQuestionsFromText(extracted.text);
      if (parsed.length === 0) {
        throw new ApiRouteError("檔案內未偵測到有效的論述題題幹（或不屬校本教授範圍）。", 400);
      }

      const targetStage = stageRaw === "junior" ? "junior" : "senior";
      const imported = parsed.map((item) =>
        createEssayReferenceSample({
          stage: targetStage,
          examYear,
          paperLabel: paperLabel || file.name.replace(/\.[^.]+$/, ""),
          curriculumTheme: item.curriculumTheme,
          topicIds: item.topicIds,
          essayType: item.essayType,
          promptText: item.promptText,
          notes,
          originType,
          createdBy,
        }),
      );
      return jsonOk(
        {
          imported,
          count: imported.length,
          skippedExcluded: 0,
          sourceFile: file.name,
        },
        201,
      );
    }

    const body = await parseJsonBody(request, postReferenceSchema);
    if (body.mode === "batch") {
      if (body.rawText.includes("|") || body.stage === "junior") {
        const pipeParsed = parsePipeEssayDocx(body.rawText, {
          filePath: body.paperLabel || "batch.txt",
          originType: body.originType === "school-authored" ? "publisher" : body.originType,
          examYear: body.examYear,
        });
        if (pipeParsed.length > 0) {
          const imported = pipeParsed.map(
            (item) =>
              upsertEssayReferenceSampleByPrompt({
                ...item,
                stage: body.stage,
                paperLabel: body.paperLabel || item.paperLabel,
                notes: body.notes || item.notes,
                rubricSummary: body.rubricSummary || item.rubricSummary,
                createdBy,
              }).sample,
          );
          return jsonOk({ imported, count: imported.length }, 201);
        }
      }

      const parsed = parseReferenceQuestionsFromText(body.rawText);
      if (parsed.length === 0) {
        throw new ApiRouteError("未偵測到符合校本課程範圍的論述題題幹。", 400);
      }
      const imported = parsed.map((item) =>
        createEssayReferenceSample({
          stage: body.stage,
          examYear: body.examYear,
          paperLabel: body.paperLabel,
          curriculumTheme: item.curriculumTheme,
          topicIds: item.topicIds,
          essayType: item.essayType,
          promptText: item.promptText,
          notes: body.notes,
          originType: body.originType,
          rubricSummary: body.rubricSummary,
          createdBy,
        }),
      );
      return jsonOk({ imported, count: imported.length }, 201);
    }

    const created = createEssayReferenceSample({
      stage: body.stage,
      examYear: body.examYear,
      paperLabel: body.paperLabel,
      curriculumTheme: body.curriculumTheme,
      topicIds: body.topicIds,
      essayType: body.essayType,
      promptText: body.promptText,
      notes: body.notes,
      originType: body.originType,
      rubricSummary: body.rubricSummary,
      createdBy,
    });
    return jsonOk({ imported: [created], count: 1 }, 201);
  });
}
