import { z } from "zod";

import { essayThemeScopeSchema, essayTypeSchema } from "@/lib/essay-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  createEssayReferenceSample,
  listEssayReferenceSamples,
} from "@/server/repositories/essays";
import {
  extractTextFromReferenceUpload,
  parseReferenceQuestionsFromText,
} from "@/server/services/essay-reference-import";

export const runtime = "nodejs";

const createSingleReferenceSchema = z.object({
  mode: z.literal("single").optional(),
  examYear: z.string().trim().max(20).default(""),
  paperLabel: z.string().trim().max(40).default(""),
  curriculumTheme: essayThemeScopeSchema.default("A"),
  topicIds: z.array(z.string().trim().min(1)).min(1),
  essayType: essayTypeSchema.default("factor-weighing"),
  promptText: z.string().trim().min(10, "請輸入至少 10 字的參考論述題幹").max(1500),
  notes: z.string().trim().max(1500).default(""),
});

const batchReferenceSchema = z.object({
  mode: z.literal("batch"),
  examYear: z.string().trim().max(20).default(""),
  rawText: z.string().trim().min(12, "請貼上至少一題參考試題文字").max(20000),
  notes: z.string().trim().max(1500).default(""),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    return jsonOk({ references: listEssayReferenceSamples() });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const actorEmail = teacher?.email ?? "teacher:demo";
    const contentType = request.headers.get("content-type") ?? "";

    // 支援教師直接上載公開試 PDF／DOCX／TXT（掃描版 PDF 若無文字層會明確提示）
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const examYear = String(form.get("examYear") ?? "").trim();
      const notes = String(form.get("notes") ?? "").trim();
      if (!(file instanceof File)) {
        throw new ApiRouteError("請選擇要匯入的 PDF、DOCX 或 TXT 檔案", 400);
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      let extracted: { text: string; scannedPdfDetected: boolean };
      try {
        extracted = await extractTextFromReferenceUpload(file.name, buffer);
      } catch (error) {
        throw new ApiRouteError(
          error instanceof Error ? error.message : "未能讀取上載檔案",
          400,
        );
      }
      if (extracted.scannedPdfDetected) {
        return jsonOk(
          {
            imported: [],
            scannedPdfDetected: true,
            message:
              "偵測到此 PDF 為純掃描影像檔（不含內嵌文字層），無法直接自動拆題。請改用「批次貼上題幹」貼入文字，或先以文字層 PDF／DOCX 上載。",
          },
          200,
        );
      }
      const parsed = parseReferenceQuestionsFromText(extracted.text);
      if (parsed.length === 0) {
        throw new ApiRouteError("檔案中未偵測到有效的論述題文字，請改用文字貼上匯入。", 400);
      }
      const imported = parsed.map((item) =>
        createEssayReferenceSample({
          examYear,
          paperLabel: item.paperLabel,
          curriculumTheme: item.curriculumTheme,
          topicIds: item.topicIds,
          essayType: item.essayType,
          promptText: item.promptText,
          notes,
          createdBy: actorEmail,
        }),
      );
      return jsonOk({ imported, scannedPdfDetected: false }, 201);
    }

    const body = await parseJsonBody(
      request,
      z.union([batchReferenceSchema, createSingleReferenceSchema]),
    );

    if ("mode" in body && body.mode === "batch") {
      const parsed = parseReferenceQuestionsFromText(body.rawText);
      if (parsed.length === 0) {
        throw new ApiRouteError("未能由貼上內容辨識出論述題，請檢查格式後重試。", 400);
      }
      const imported = parsed.map((item) =>
        createEssayReferenceSample({
          examYear: body.examYear,
          paperLabel: item.paperLabel,
          curriculumTheme: item.curriculumTheme,
          topicIds: item.topicIds,
          essayType: item.essayType,
          promptText: item.promptText,
          notes: body.notes,
          createdBy: actorEmail,
        }),
      );
      return jsonOk({ imported, scannedPdfDetected: false }, 201);
    }

    const created = createEssayReferenceSample({
      examYear: body.examYear,
      paperLabel: body.paperLabel,
      curriculumTheme: body.curriculumTheme,
      topicIds: body.topicIds,
      essayType: body.essayType,
      promptText: body.promptText,
      notes: body.notes,
      createdBy: actorEmail,
    });
    return jsonOk({ reference: created, imported: [created] }, 201);
  });
}
