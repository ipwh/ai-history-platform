import type { DbqStage } from "@/lib/dbq-types";

/**
 * 初中課題與 HKDSE 高中課題的內容重疊對照。
 *
 * 只列出初中與高中課程內容實質重疊的課題，讓兩階段共用已核實歷史統計、
 * 已核實圖像史料及推薦視覺索引（例如中三「兩次世界大戰」可用課題 4 的史料）。
 */
export const JUNIOR_TO_HKDSE_TOPIC_IDS: Readonly<Record<string, readonly string[]>> = {
  "topic-8": ["hs-topic-1"],
  "topic-9": ["hs-topic-4"],
  "topic-10": ["hs-topic-4"],
  "topic-11": ["hs-topic-5"],
  "topic-12": ["hs-topic-1"],
};

const HKDSE_TO_JUNIOR_TOPIC_IDS: Readonly<Record<string, readonly string[]>> = (() => {
  const map: Record<string, string[]> = {};
  for (const [juniorTopicId, hkdseTopicIds] of Object.entries(JUNIOR_TO_HKDSE_TOPIC_IDS)) {
    for (const hkdseTopicId of hkdseTopicIds) {
      (map[hkdseTopicId] ??= []).push(juniorTopicId);
    }
  }
  return map;
})();

/** 該課題可共用的高中課題 ID（高中課題回傳空陣列）。 */
export function overlappingHkdseTopicIds(topicId: string): string[] {
  return [...(JUNIOR_TO_HKDSE_TOPIC_IDS[topicId] ?? [])];
}

/** 該高中課題可共用的初中課題 ID（初中課題回傳空陣列）。 */
export function overlappingJuniorTopicIds(hkdseTopicId: string): string[] {
  return [...(HKDSE_TO_JUNIOR_TOPIC_IDS[hkdseTopicId] ?? [])];
}

/** 回傳自身及內容重疊的課題 ID（去重，自身永遠排第一）。 */
export function relatedTopicIds(topicId: string): string[] {
  const clean = topicId.trim();
  if (!clean) return [];
  const related = [
    ...(JUNIOR_TO_HKDSE_TOPIC_IDS[clean] ?? []),
    ...(HKDSE_TO_JUNIOR_TOPIC_IDS[clean] ?? []),
  ];
  return Array.from(new Set([clean, ...related]));
}

/** 回傳需要一併檢索史料的（階段、課題）組合，自身永遠排第一。 */
export function relatedStageTopicPairs(
  stage: DbqStage,
  topicId: string,
): { stage: DbqStage; topicId: string }[] {
  const clean = topicId.trim();
  if (!clean) return [];
  const pairs: { stage: DbqStage; topicId: string }[] = [{ stage, topicId: clean }];
  const crossStage = stage === "junior" ? "senior" : "junior";
  for (const relatedId of relatedTopicIds(clean)) {
    if (relatedId === clean) continue;
    pairs.push({ stage: crossStage, topicId: relatedId });
  }
  return pairs;
}
