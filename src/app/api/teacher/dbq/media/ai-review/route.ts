import { z } from "zod";

import { requireTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk, parseJsonBody } from "@/server/http";
import { getDbqMediaItemById } from "@/server/repositories/dbq";
import {
  reviewAndApplyDbqMediaItem,
  type DbqMediaAiReviewOutcome,
} from "@/server/services/dbq-media-ai-review";

export const runtime = "nodejs";

const aiReviewSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, "請至少選取一項史料").max(10),
  autoApprove: z.boolean().default(true),
  autoDeleteRejected: z.boolean().default(false),
  fixGenericMetadata: z.boolean().default(true),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const body = await parseJsonBody(request, aiReviewSchema);

    const results: DbqMediaAiReviewOutcome[] = [];
    let approved = 0;
    let needsReview = 0;
    let rejected = 0;
    let deleted = 0;
    let failed = 0;

    for (const id of body.ids) {
      const item = getDbqMediaItemById(id);
      if (!item) {
        failed += 1;
        results.push({
          id,
          decision: "needs-review",
          confidence: "low",
          reason: "找不到對應史料項目",
          flags: {
            isExcludedScope: false,
            isAnswerKeyOrTeacherOnly: false,
            isDecorativeOrIrrelevant: false,
            hasStudentPii: false,
          },
          provider: "none",
          model: null,
          updated: false,
          deleted: false,
          item: null,
        });
        continue;
      }

      const outcome = await reviewAndApplyDbqMediaItem(item, {
        autoApprove: body.autoApprove,
        autoDeleteRejected: body.autoDeleteRejected,
        fixGenericMetadata: body.fixGenericMetadata,
      });
      results.push(outcome);
      if (outcome.decision === "approve") approved += 1;
      else if (outcome.decision === "reject") rejected += 1;
      else needsReview += 1;
      if (outcome.deleted) deleted += 1;
    }

    return jsonOk({
      results,
      summary: {
        approved,
        needsReview,
        rejected,
        deleted,
        failed,
      },
    });
  });
}
