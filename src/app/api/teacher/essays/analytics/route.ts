import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk } from "@/server/http";
import { getTeacherEssayAnalytics } from "@/server/repositories/essays";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    return jsonOk({ analytics: getTeacherEssayAnalytics() });
  });
}
