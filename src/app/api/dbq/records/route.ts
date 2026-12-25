import { resolveLearnerId } from "@/server/auth/guards";
import { getDb } from "@/server/db/connection";
import { handleRoute, jsonOk } from "@/server/http";

export const runtime = "nodejs";

/** 學生個人 DBQ 資料回應題作答紀錄（只回傳當前學習者本人資料）。 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const params = new URL(request.url).searchParams;
    const learnerId = await resolveLearnerId(request, params.get("learnerId"));

    const rows = getDb()
      .prepare(
        `SELECT da.id AS attemptId, da.prompt_id AS promptId, da.status,
                da.updated_at AS updatedAt,
                dp.title AS promptTitle, dp.stage, dp.topic_id AS topicId,
                (SELECT COUNT(*) FROM dbq_submissions ds WHERE ds.attempt_id = da.id) AS versionCount,
                (SELECT ds.total_score FROM dbq_submissions ds WHERE ds.attempt_id = da.id ORDER BY ds.version_no DESC LIMIT 1) AS latestScore,
                (SELECT ds.max_score FROM dbq_submissions ds WHERE ds.attempt_id = da.id ORDER BY ds.version_no DESC LIMIT 1) AS latestMaxScore
         FROM dbq_attempts da
         JOIN dbq_prompts dp ON dp.id = da.prompt_id
         WHERE da.learner_id = ?
         ORDER BY da.updated_at DESC
         LIMIT 100`,
      )
      .all(learnerId) as unknown as Array<{
      attemptId: string;
      promptId: string;
      status: string;
      updatedAt: string;
      promptTitle: string;
      stage: string;
      topicId: string;
      versionCount: number;
      latestScore: number | null;
      latestMaxScore: number | null;
    }>;

    return jsonOk({ records: rows });
  });
}
