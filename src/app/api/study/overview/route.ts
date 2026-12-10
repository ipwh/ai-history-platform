import { microFactsForTopic } from "@/lib/micro-facts";
import { requireStudentOrTeacher } from "@/server/auth/guards";
import { handleRoute, jsonOk } from "@/server/http";
import { BILINGUAL_GLOSSARY, STUDY_EVENT_CARDS } from "@/server/seed/study-guides";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireStudentOrTeacher(request);
    const url = new URL(request.url);
    const topicId = url.searchParams.get("topicId")?.trim() ?? "";
    const stage = url.searchParams.get("stage")?.trim() ?? "";
    const query = url.searchParams.get("q")?.trim().toLowerCase() ?? "";

    const events = STUDY_EVENT_CARDS.filter((item) => {
      if (topicId && item.topicId !== topicId) return false;
      if ((stage === "junior" || stage === "senior") && item.stage !== stage) return false;
      if (query) {
        const hay = `${item.title} ${item.topicTitle} ${item.period}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const glossary = BILINGUAL_GLOSSARY.filter((item) => {
      if (topicId && item.topicId !== topicId) return false;
      if ((stage === "junior" || stage === "senior") && item.stage !== stage) return false;
      if (query) {
        const hay =
          `${item.zhTerm} ${item.enTerm} ${item.zhDefinition} ${item.enDefinition} ${item.topicTitle}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const microFacts = microFactsForTopic(topicId || null);

    return jsonOk({
      events,
      glossary,
      microFacts,
    });
  });
}
