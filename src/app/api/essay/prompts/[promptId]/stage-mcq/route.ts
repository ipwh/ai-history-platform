import { isAuthEnabled } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, jsonOk, requireParam } from "@/server/http";
import {
  getEssayPromptInternal,
  getPublishedEssayPromptForStudent,
} from "@/server/repositories/essays";
import { getCachedEssayStageMcq } from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";
import { buildDeterministicStageMcqPack } from "@/server/services/essay-stage-mcq";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ promptId: string }> },
) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const { promptId } = await context.params;
    const id = requireParam(promptId, "promptId");

    const publicPrompt = getPublishedEssayPromptForStudent(id, actor.learnerId);
    const prompt = publicPrompt ? getEssayPromptInternal(id) : null;
    if (!publicPrompt || !prompt) {
      throw new ApiRouteError("找不到此已發布的論述題", 404);
    }

    if (actor.essayMode === "s3-bridge" && prompt.stage !== "junior") {
      throw new ApiRouteError("初中論述自學模式（中一至中三）只開放初中課題論述題。", 403);
    }
    if (
      actor.essayMode === "full" &&
      !actor.staffPreview &&
      isAuthEnabled() &&
      prompt.stage !== "senior"
    ) {
      throw new ApiRouteError("高中 DSE 論述工作坊請選擇高中課題題目。", 403);
    }

    // 避免在學生 GET 請求內觸發未計入配額的付費 LLM 呼叫（P1-2）：
    // 優先讀取已快取結果，否則以確定性結構模板回傳（不含藍圖例證外洩）。
    const cached = getCachedEssayStageMcq(prompt.id);
    const mcqPack = cached ?? buildDeterministicStageMcqPack(prompt);
    return jsonOk({ mcqPack });
  });
}
