import { z } from "zod";

import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { batchSetDbqMediaVerified } from "@/server/repositories/dbq";

export const runtime = "nodejs";

const batchVerifySchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, "請至少選取一項史料").max(300),
  verifiedForStudents: z.boolean(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const body = await parseJsonBody(request, batchVerifySchema);
    const updatedCount = batchSetDbqMediaVerified(body.ids, body.verifiedForStudents);
    return jsonOk({ updatedCount, verifiedForStudents: body.verifiedForStudents });
  });
}
