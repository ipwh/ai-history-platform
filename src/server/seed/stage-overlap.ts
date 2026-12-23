import type { DbqStage } from "@/lib/dbq-types";

/**
 * 初中課題與 HKDSE 高中課題的內容重疊對照。
 *
 * 只列出初中與高中課程內容實質重疊的課題，讓兩階段共用已核實歷史統計、
 * 已核實圖像史料及推薦視覺索引：
 *   - topic-12（中三 20 世紀香港）↔ hs-topic-1（香港的現代化與蛻變）
 *   - topic-9（中三兩次世界大戰）↔ hs-topic-4（僅 1900–1945 兩次大戰子集）
 *   - topic-10（中三冷戰及後冷戰）↔ hs-topic-4（僅 1945–1991 冷戰子集）
 *   - topic-11（中三國際合作）↔ hs-topic-5（僅全球／聯合國協作，排除 5.1 歐洲經濟統合）
 *   - topic-8（中二 19 世紀末前香港）已移除對 hs-topic-1 的全面共用，避免抽中 20 世紀戰後／日治史料。
 */
export const JUNIOR_TO_HKDSE_TOPIC_IDS: Readonly<Record<string, readonly string[]>> = {
  "topic-9": ["hs-topic-4"],
  "topic-10": ["hs-topic-4"],
  "topic-11": ["hs-topic-5"],
  "topic-12": ["hs-topic-1"],
};

export const HKDSE_TO_JUNIOR_TOPIC_IDS: Readonly<Record<string, readonly string[]>> = (() => {
  const map: Record<string, string[]> = {};
  for (const [juniorTopicId, hkdseTopicIds] of Object.entries(JUNIOR_TO_HKDSE_TOPIC_IDS)) {
    for (const hkdseTopicId of hkdseTopicIds) {
      (map[hkdseTopicId] ??= []).push(juniorTopicId);
    }
  }
  return map;
})();

export interface CrossStageMaterialProbe {
  topicId: string;
  title?: string;
  sectionHint?: string;
  yearLabel?: string;
  yearRange?: string;
  summary?: string;
  provenance?: string;
  keywords?: readonly string[];
}

const COLD_WAR_PATTERN =
  /冷戰|美蘇|超級大國|鐵幕|杜魯門|馬歇爾|莫洛托夫|柏林封鎖|柏林圍牆|北約|北大西洋公約|華約|華沙公約|韓戰|越戰|古巴導彈|古巴飛彈|核彈頭|核試|核武|軍備控制|緩和|星戰計劃|戈爾巴喬夫|戈巴卓夫|蘇聯解體|東歐劇變|阿富汗|4\.3\.1|cold\s*war|\bnato\b|warsaw\s*pact|cuban\s*missile|marshall\s*plan|berlin\s*(wall|blockade|airlift)|korean\s*war|vietnam\s*war|detente|\bsalt\b/i;

const WORLD_WARS_PATTERN =
  /一戰|第一次世界大戰|二戰|第二次世界大戰|兩次世界大戰|兩次大戰|巴黎和會|凡爾賽|國際聯盟|國聯|集體安全|經濟大衰退|大蕭條|納粹|希特拉|法西斯|綏靖|慕尼黑|珍珠港|軸心國|大屠殺|租借法案|原子彈|塞拉耶佛|薩拉熱窩|巴爾幹|4\.1|4\.2|world\s*war|\bww1\b|\bww2\b|\bwwi\b|\bwwii\b|versailles|league\s*of\s*nations|appeasement|great\s*depression|holocaust|\baxis\b/i;

const EU_INTEGRATION_PATTERN =
  /歐洲經濟統合|歐洲統合|歐洲煤鋼|歐洲經濟共同體|歐洲共同體|歐洲共同市場|共同市場|歐洲自由貿易聯盟|歐洲聯盟|歐盟|歐洲議會|經濟互助委員會|經互會|馬歇爾計劃|經濟合作組織|\b5\.1\b|european\s*(union|community|coal|economic|integration|parliament)|common\s*market|\befta\b|marshall\s*plan|comecon|\boecd\b|\beec\b|\becsc\b/i;

const GLOBAL_UN_PATTERN =
  /聯合國|國際聯盟|世衛|世界衛生組織|\bwho\b|\bunicef\b|\bunesco\b|環境|氣候|臭氧|天花|疫苗|醫療|人口|糧食|貧窮|識字|預期壽命|嬰兒|兒童|里約|地球高峰會/i;

const HS4_WORLD_WAR_SECTIONS = new Set([
  "hs-topic-4-international-relations",
  "hs-topic-4-paris",
  "hs-topic-4-world-war-two",
]);

const HS5_GLOBAL_SECTIONS = new Set([
  "hs-topic-5-population",
  "hs-topic-5-health-tech",
]);

function extractYears(text: string): number[] {
  const years: number[] = [];
  const regex = /\b(18\d{2}|19\d{2}|20[0-2]\d)\b/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    years.push(Number(match[1]));
  }
  return years;
}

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

/**
 * 判斷一項史料（統計、視覺索引或 dbq_media_library 記錄）是否符合跨階段共用規則。
 * 所有現有及往後新增的 DBQ 史料均須經過此單一守門員判定，確保不出現跨時期或超綱錯配。
 */
export function isMaterialEligibleForCrossStageTopic(
  targetTopicId: string,
  item: CrossStageMaterialProbe,
): boolean {
  const target = targetTopicId.trim();
  const source = item.topicId.trim();
  if (!target || !source) return false;
  if (target === source) return true;
  if (!relatedTopicIds(target).includes(source)) return false;

  const probe = [
    item.title ?? "",
    item.sectionHint ?? "",
    item.yearLabel ?? "",
    item.yearRange ?? "",
    item.summary ?? "",
    item.provenance ?? "",
    ...(item.keywords ?? []),
  ]
    .filter(Boolean)
    .join(" ");

  const years = extractYears([item.yearLabel ?? "", item.yearRange ?? "", item.title ?? ""].join(" "));

  if (target === "topic-9" && source === "hs-topic-4") {
    const isColdWar = COLD_WAR_PATTERN.test(probe);
    const isWorldWar = WORLD_WARS_PATTERN.test(probe);
    if (isColdWar && !isWorldWar) return false;
    if (years.length > 0 && years.every((y) => y >= 1946) && !isWorldWar) return false;
    return true;
  }

  if (target === "topic-10" && source === "hs-topic-4") {
    const isColdWar = COLD_WAR_PATTERN.test(probe);
    if (isColdWar) return true;
    const isWorldWar = WORLD_WARS_PATTERN.test(probe);
    if (isWorldWar) return false;
    if (years.length > 0 && years.every((y) => y <= 1945)) return false;
    if (years.some((y) => y >= 1946)) return true;
    return false;
  }

  if (target === "topic-11" && source === "hs-topic-5") {
    const isEu = EU_INTEGRATION_PATTERN.test(probe);
    const isGlobalUn = GLOBAL_UN_PATTERN.test(probe);
    if (isEu && !isGlobalUn) return false;
    return true;
  }

  return true;
}

/** 回傳需要一併檢索史料的（階段、課題）組合，自身永遠排第一；可依高中分節收窄對應初中課題。 */
export function relatedStageTopicPairs(
  stage: DbqStage,
  topicId: string,
  sectionIds?: readonly string[],
): { stage: DbqStage; topicId: string }[] {
  const clean = topicId.trim();
  if (!clean) return [];
  const pairs: { stage: DbqStage; topicId: string }[] = [{ stage, topicId: clean }];
  const crossStage = stage === "junior" ? "senior" : "junior";
  const hasSections = Array.isArray(sectionIds) && sectionIds.length > 0;

  for (const relatedId of relatedTopicIds(clean)) {
    if (relatedId === clean) continue;
    if (hasSections) {
      if (clean === "hs-topic-4") {
        if (relatedId === "topic-9" && !sectionIds.some((id) => HS4_WORLD_WAR_SECTIONS.has(id))) {
          continue;
        }
        if (relatedId === "topic-10" && !sectionIds.includes("hs-topic-4-cold-war")) {
          continue;
        }
      }
      if (clean === "hs-topic-5") {
        if (relatedId === "topic-11" && !sectionIds.some((id) => HS5_GLOBAL_SECTIONS.has(id))) {
          continue;
        }
      }
    }
    pairs.push({ stage: crossStage, topicId: relatedId });
  }
  return pairs;
}
