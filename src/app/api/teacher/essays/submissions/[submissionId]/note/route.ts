import { z } from "zod";

import { requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, parseJsonBody, requireParam } from "@/server/http";
import { addTeacherNoteToEssaySubmission } from "@/server/repositories/essays";

export const runtime = "nodejs";

const noteSchema = z.object({
  teacherNote: z.string().trim().min(1, "請輸入教師批註").max(1500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ submissionId: string }> },
) {
  return handleRoute(async () => {
    const teacher = await requireTeacher(request);
    const { submissionId } = await context.params;
    const body = await parseJsonBody(request, noteSchema);

    const updated = addTeacherNoteToEssaySubmission({
      submissionId: requireParam(submissionId, "submissionId"),
      teacherNote: body.teacherNote,
      teacherEmail: teacher?.email ?? "teacher:demo",
    });

    if (!updated) throw new ApiRouteError("找不到指定的論述提交紀錄", 404);
    return jsonOk({ submission: updated });
  });
}
