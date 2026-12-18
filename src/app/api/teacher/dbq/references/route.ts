import { z } from "zod";

import {
  dbqSkillSchema,
  dbqStageSchema,
  dbqSubSkillSchema,
} from "@/lib/dbq-types";
import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import {
  computePromptFingerprint,
  parsePipeDbqDocx,
} from "@/server/materials/dbq-docx-import";
import {
  listDbqReferenceSamples,
  upsertDbqReferenceSample,
} from "@/server/repositories/dbq";
import { extractTextFromReferenceUpload } from "@/server/services/essay-reference-import";

export const runtime = "nodejs";

const createSingleDbqRefSchema = z.object({
  stage: dbqStageSchema.default("junior"),
  topicId: z.string().trim().min(1, "請選擇歷史課題"),
  sectionIds: z.array(z.string().trim().min(1)).default([]),
  skillType: dbqSkillSchema.default("clue-inference"),
  subSkills: z.array(dbqSubSkillSchema).default([]),
  sourceTypes: z.array(z.string().trim().min(1)).default(["text"]),
  markPattern: z.string().trim().max(40).default("8"),
  title: z.string().trim().min(2, "請輸入參考標題").max(160),
  sampleSummary: z.string().trim().min(10, "請輸入結構或命題摘要").max(1500),
  structureNotes: z.string().trim().max(1500).default(""),
  originType: z.enum(["publisher", "past-paper", "school-authored"]).default("publisher"),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const { searchParams } = new URL(request.url);
    const stageParam = searchParams.get("stage");
    const topicId = searchParams.get("topicId") ?? undefined;
    const stage =
      stageParam === "junior" || stageParam === "senior" ? stageParam : undefined;
    return jsonOk({
      references: listDbqReferenceSamples({ stage, topicId, limit: 200 }),
    });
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
      const relativePath = String(form.get("relativePath") ?? "").trim();
      const originRaw = String(form.get("originType") ?? "publisher").trim();
      const originType: "publisher" | "past-paper" =
        originRaw === "past-paper" ? "past-paper" : "publisher";

      if (!(file instanceof File)) {
        throw new ApiRouteError("請選擇要上載的參考 DOCX 或 TXT 檔案", 400);
      }
      if (file.size > 12 * 1024 * 1024) {
        throw new ApiRouteError("參考檔案大小不可超過 12MB", 400);
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const extracted = await extractTextFromReferenceUpload(file.name, buffer);
      if (extracted.scannedPdfDetected) {
        throw new ApiRouteError(
          "此 PDF 似乎為掃描影像檔，無法直接擷取文字。請改為上載 DOCX／TXT 檔，或手動輸入結構摘要。",
          400,
        );
      }

      const parsed = parsePipeDbqDocx(extracted.text, {
        filePath: relativePath || file.name,
        originType,
      });
      if (parsed.length === 0) {
        throw new ApiRouteError(
          "未能由檔案擷取有效 DBQ 題目結構（可能內容過短或屬於學校不設單元）。",
          400,
        );
      }

      let insertedCount = 0;
      let skippedDuplicatesCount = 0;
      const imported = parsed.map((item) => {
        const res = upsertDbqReferenceSample({
          ...item,
          createdBy,
        });
        if (res.inserted) insertedCount += 1;
        else skippedDuplicatesCount += 1;
        return res.sample;
      });
      return jsonOk(
        {
          imported,
          count: imported.length,
          insertedCount,
          skippedDuplicatesCount,
          sourceFile: file.name,
        },
        201,
      );
    }

    const body = await parseJsonBody(request, createSingleDbqRefSchema);
    const result = upsertDbqReferenceSample({
      ...body,
      promptFingerprint: computePromptFingerprint(`${body.title}|${body.sampleSummary}`),
      sourceFile: "manual-teacher-entry",
      createdBy,
    });
    return jsonOk({ imported: [result.sample], count: 1 }, 201);
  });
}
