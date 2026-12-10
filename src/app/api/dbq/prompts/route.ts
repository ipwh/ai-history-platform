import { dbqStageSchema } from "@/lib/dbq-types";
import { levelFromClassName } from "@/lib/student-level";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { getRequestUser, resolveLearnerId } from "@/server/auth/guards";
import { handleRoute, jsonOk } from "@/server/http";
import { listPublishedDbqPromptsForStudent } from "@/server/repositories/dbq";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const user = await getRequestUser(request);
    const learnerId = await resolveLearnerId(request, url.searchParams.get("learnerId"));
    const stageParam = url.searchParams.get("stage");
    const parsedStage = stageParam ? dbqStageSchema.safeParse(stageParam) : null;
    const prompts = listPublishedDbqPromptsForStudent(
      learnerId,
      parsedStage && parsedStage.success ? parsedStage.data : undefined,
    );

    const detectedLevel = user?.className ? levelFromClassName(user.className) : null;
    const defaultStage =
      detectedLevel === SENIOR_SECONDARY_LEVEL || (user && user.role !== "student")
        ? "senior"
        : detectedLevel !== null
          ? "junior"
          : "senior";

    return jsonOk({
      defaultStage,
      prompts,
    });
  });
}
