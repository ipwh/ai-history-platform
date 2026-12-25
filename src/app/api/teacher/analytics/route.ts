import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk } from "@/server/http";
import { buildTeacherTeachingAnalytics } from "@/server/services/teacher-analytics";

export const runtime = "nodejs";

/** 教師端班級／年級教學分析（含客觀題、DBQ、論述題與 AI 學伴匯總；嚴格限制教師／管理員）。 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const params = new URL(request.url).searchParams;
    const formLevel = params.get("formLevel");
    const className = params.get("className");

    const analytics = buildTeacherTeachingAnalytics({
      formLevel,
      className,
    });
    return jsonOk(analytics);
  });
}
