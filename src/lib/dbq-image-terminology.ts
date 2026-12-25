/**
 * 香港中學歷史科 DBQ 圖像外文標籤繁體中文（香港用法）標準譯名庫與驗證工具。
 *
 * 原則：
 *   - 翻譯狀態與史料真實性（sourceAuthenticity）嚴格分開：翻譯通過不代表圖像為真實史料。
 *   - 遇低置信度 OCR，絕不將猜測結果標示為 `verified-translation`，一律維持 `uncertain`。
 *   - 學生端序列化必須經 `stripInternalCalloutFields()` 移除 `reviewerNote`。
 */
import type {
  DbqImageTextCallout,
  DbqImageTextStatus,
  DbqSource,
} from "./dbq-types";

export interface HkTerminologyEntry {
  english: string;
  traditionalChinese: string;
  category: "organization" | "country" | "person" | "treaty" | "event" | "concept" | "place";
}

export const HK_HISTORY_IMAGE_TERMINOLOGY: readonly HkTerminologyEntry[] = [
  // 國際組織與聯盟
  { english: "League of Nations", traditionalChinese: "國際聯盟", category: "organization" },
  { english: "United Nations", traditionalChinese: "聯合國", category: "organization" },
  { english: "NATO", traditionalChinese: "北大西洋公約組織", category: "organization" },
  { english: "North Atlantic Treaty Organization", traditionalChinese: "北大西洋公約組織", category: "organization" },
  { english: "Warsaw Pact", traditionalChinese: "華沙公約組織", category: "organization" },
  { english: "Triple Alliance", traditionalChinese: "三國同盟", category: "organization" },
  { english: "Triple Entente", traditionalChinese: "三國協約", category: "organization" },
  { english: "Axis Powers", traditionalChinese: "軸心國", category: "organization" },
  { english: "Central Powers", traditionalChinese: "同盟國（一戰）", category: "organization" },
  { english: "Allied Powers", traditionalChinese: "協約國", category: "organization" },
  { english: "Comintern", traditionalChinese: "共產國際", category: "organization" },
  // 國家與地區
  { english: "CHINA", traditionalChinese: "中國", category: "country" },
  { english: "JAPAN", traditionalChinese: "日本", category: "country" },
  { english: "GERMANY", traditionalChinese: "德國", category: "country" },
  { english: "FRANCE", traditionalChinese: "法國", category: "country" },
  { english: "BRITAIN", traditionalChinese: "英國", category: "country" },
  { english: "GREAT BRITAIN", traditionalChinese: "英國", category: "country" },
  { english: "UNITED KINGDOM", traditionalChinese: "英國", category: "country" },
  { english: "ENGLAND", traditionalChinese: "英國", category: "country" },
  { english: "RUSSIA", traditionalChinese: "俄國", category: "country" },
  { english: "USSR", traditionalChinese: "蘇聯", category: "country" },
  { english: "SOVIET UNION", traditionalChinese: "蘇聯", category: "country" },
  { english: "USA", traditionalChinese: "美國", category: "country" },
  { english: "UNITED STATES", traditionalChinese: "美國", category: "country" },
  { english: "AMERICA", traditionalChinese: "美國", category: "country" },
  { english: "ITALY", traditionalChinese: "意大利", category: "country" },
  { english: "AUSTRIA-HUNGARY", traditionalChinese: "奧匈帝國", category: "country" },
  { english: "OTTOMAN EMPIRE", traditionalChinese: "鄂圖曼帝國", category: "country" },
  { english: "POLAND", traditionalChinese: "波蘭", category: "country" },
  { english: "CZECHOSLOVAKIA", traditionalChinese: "捷克斯洛伐克", category: "country" },
  { english: "MANCHURIA", traditionalChinese: "滿洲", category: "place" },
  { english: "MANCHUKUO", traditionalChinese: "滿洲國", category: "place" },
  { english: "ABYSSINIA", traditionalChinese: "阿比西尼亞", category: "place" },
  { english: "ETHIOPIA", traditionalChinese: "埃塞俄比亞", category: "place" },
  { english: "SARAJEVO", traditionalChinese: "薩拉熱窩", category: "place" },
  { english: "PEARL HARBOR", traditionalChinese: "珍珠港", category: "place" },
  { english: "BERLIN WALL", traditionalChinese: "柏林圍牆", category: "place" },
  { english: "HONG KONG", traditionalChinese: "香港", category: "place" },
  { english: "NEW TERRITORIES", traditionalChinese: "新界", category: "place" },
  { english: "KOWLOON", traditionalChinese: "九龍", category: "place" },
  // 歷史人物（香港慣用譯名）
  { english: "Hitler", traditionalChinese: "希特拉", category: "person" },
  { english: "Adolf Hitler", traditionalChinese: "阿道夫・希特拉", category: "person" },
  { english: "Stalin", traditionalChinese: "史太林", category: "person" },
  { english: "Joseph Stalin", traditionalChinese: "約瑟夫・史太林", category: "person" },
  { english: "Churchill", traditionalChinese: "邱吉爾", category: "person" },
  { english: "Winston Churchill", traditionalChinese: "溫斯頓・邱吉爾", category: "person" },
  { english: "Mussolini", traditionalChinese: "墨索里尼", category: "person" },
  { english: "Roosevelt", traditionalChinese: "羅斯福", category: "person" },
  { english: "Wilson", traditionalChinese: "威爾遜", category: "person" },
  { english: "Chamberlain", traditionalChinese: "張伯倫", category: "person" },
  { english: "Bismarck", traditionalChinese: "俾斯麥", category: "person" },
  { english: "Napoleon", traditionalChinese: "拿破崙", category: "person" },
  // 條約、法案與文件
  { english: "Treaty of Versailles", traditionalChinese: "《凡爾賽條約》", category: "treaty" },
  { english: "Treaty of Nanking", traditionalChinese: "《南京條約》", category: "treaty" },
  { english: "Treaty of Tientsin", traditionalChinese: "《天津條約》", category: "treaty" },
  { english: "Treaty of Peking", traditionalChinese: "《北京條約》", category: "treaty" },
  { english: "Treaty of Shimonoseki", traditionalChinese: "《馬關條約》", category: "treaty" },
  { english: "Treaty of Locarno", traditionalChinese: "《羅加諾公約》", category: "treaty" },
  { english: "Locarno Pact", traditionalChinese: "《羅加諾公約》", category: "treaty" },
  { english: "Munich Agreement", traditionalChinese: "《慕尼黑協定》", category: "treaty" },
  { english: "Nazi-Soviet Pact", traditionalChinese: "《德蘇互不侵犯條約》", category: "treaty" },
  { english: "Marshall Plan", traditionalChinese: "馬歇爾計劃", category: "treaty" },
  { english: "Truman Doctrine", traditionalChinese: "杜魯門主義", category: "treaty" },
  { english: "Fourteen Points", traditionalChinese: "《十四點原則》", category: "treaty" },
  // 歷史事件與概念
  { english: "Appeasement", traditionalChinese: "綏靖政策", category: "concept" },
  { english: "Collective Security", traditionalChinese: "集體安全", category: "concept" },
  { english: "Cold War", traditionalChinese: "冷戰", category: "event" },
  { english: "Iron Curtain", traditionalChinese: "鐵幕", category: "concept" },
  { english: "Korean War", traditionalChinese: "韓戰", category: "event" },
  { english: "Vietnam War", traditionalChinese: "越戰", category: "event" },
  { english: "Cuban Missile Crisis", traditionalChinese: "古巴導彈危機", category: "event" },
  { english: "Anschluss", traditionalChinese: "德奧合併", category: "event" },
  { english: "Lebensraum", traditionalChinese: "生存空間", category: "concept" },
  { english: "Imperialism", traditionalChinese: "帝國主義", category: "concept" },
  { english: "Nationalism", traditionalChinese: "民族主義", category: "concept" },
  { english: "Militarism", traditionalChinese: "軍國主義", category: "concept" },
  { english: "Opium War", traditionalChinese: "鴉片戰爭", category: "event" },
  { english: "Boxer Rebellion", traditionalChinese: "義和團運動", category: "event" },
  { english: "May Fourth Movement", traditionalChinese: "五四運動", category: "event" },
];

const TERMINOLOGY_INDEX: ReadonlyMap<string, string> = new Map(
  HK_HISTORY_IMAGE_TERMINOLOGY.map((entry) => [entry.english.toLowerCase(), entry.traditionalChinese]),
);

/**
 * 常見簡體字或非香港慣用譯名 → 香港中學歷史科繁體中文標準寫法。
 */
const MAINLAND_TO_HK_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/希特勒/g, "希特拉"],
  [/斯大林/g, "史太林"],
  [/丘吉尔|邱吉尔/g, "邱吉爾"],
  [/義大利/g, "意大利"],
  [/朝鲜战争|朝鮮戰爭/g, "韓戰"],
  [/越南战争/g, "越戰"],
  [/马歇尔计划|馬歇爾計畫/g, "馬歇爾計劃"],
  [/凡尔赛条约/g, "凡爾賽條約"],
  [/国际联盟/g, "國際聯盟"],
  [/联合国/g, "聯合國"],
  [/纳粹/g, "納粹"],
  [/绥靖/g, "綏靖"],
  [/冷战/g, "冷戰"],
  [/中国/g, "中國"],
  [/苏联/g, "蘇聯"],
  [/德国/g, "德國"],
  [/英国/g, "英國"],
  [/法国/g, "法國"],
  [/美国/g, "美國"],
  [/条约/g, "條約"],
  [/协议|協定/g, "協定"],
  [/公约/g, "公約"],
  [/帝国主义/g, "帝國主義"],
  [/民族主义/g, "民族主義"],
  [/军国主义/g, "軍國主義"],
  [/满洲/g, "滿洲"],
];

export function normalizeToHkTraditionalChinese(text: string): string {
  let out = text.trim();
  for (const [pattern, replacement] of MAINLAND_TO_HK_MAP) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export interface DbqTerminologyContext {
  year?: number;
  provenance?: string;
  title?: string;
}

/**
 * 具時期／政體依賴性的專有名詞，禁止在欠缺歷史年份脈絡時全域替換為單一時期譯名。
 */
const ERA_DEPENDENT_TERMINOLOGY: Readonly<
  Record<string, (year: number | undefined) => string | null>
> = {
  "legislative council": (year) => {
    if (year === undefined) return null;
    return year < 1997 ? "立法局" : "立法會";
  },
  "executive council": (year) => {
    if (year === undefined) return null;
    return year < 1997 ? "行政局" : "行政會議";
  },
  allies: (year) => {
    if (year === undefined) return null;
    if (year >= 1914 && year <= 1919) return "協約國";
    if (year >= 1939 && year <= 1945) return "同盟國";
    return null;
  },
};

export function inferHistoricalYearFromContext(
  context?: DbqTerminologyContext,
): number | undefined {
  if (!context) return undefined;
  if (typeof context.year === "number" && Number.isFinite(context.year)) {
    return context.year;
  }
  const haystack = `${context.provenance ?? ""} ${context.title ?? ""}`;
  const m = haystack.match(/\b(1[5-9]\d{2}|20[0-2]\d)\b/);
  return m ? Number(m[1]) : undefined;
}

function isEraDependentKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(ERA_DEPENDENT_TERMINOLOGY, key);
}

function normalizeLookupKey(originalText: string): string {
  return originalText
    .replace(/\s+/g, " ")
    .replace(/^[「『“"'《]+|[」』”"'》]+$/g, "")
    .trim()
    .toLowerCase();
}

export function lookupHkHistoryTranslation(
  originalText: string,
  context?: DbqTerminologyContext,
): string | null {
  const key = normalizeLookupKey(originalText);
  if (!key) return null;
  if (isEraDependentKey(key)) {
    const year = inferHistoricalYearFromContext(context);
    return ERA_DEPENDENT_TERMINOLOGY[key]!(year);
  }
  return TERMINOLOGY_INDEX.get(key) ?? null;
}

/**
 * 規範化與核對圖像文字標註：
 *   - 相同 `(originalText, objectLocation)` 去重，保留同一文字出現於不同位置的重複標籤。
 *   - 具時期依賴性之詞條（如 `Legislative Council`、`Executive Council`、`Allies`）會依 `context` 年份選取正確譯名；若欠缺年份脈絡且無明確外來譯文，則保留原文並標記 `pending-verification`。
 *   - 凡 `ocrConfidence === "low"` 或 `confidence === "low"`，強制標示為 `uncertain`，絕不冒充已核實。
 */
export function verifyAndNormalizeImageTextCallouts(
  callouts: DbqImageTextCallout[],
  context?: DbqTerminologyContext,
): DbqImageTextCallout[] {
  const seen = new Set<string>();
  const result: DbqImageTextCallout[] = [];

  for (const raw of callouts) {
    const originalText = raw.originalText.trim();
    const objectLocation = raw.objectLocation.trim() || "漫畫畫面中的文字標籤";
    if (!originalText) continue;

    const dedupeKey = `${originalText.toLowerCase()}@@${objectLocation.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const lookupKey = normalizeLookupKey(originalText);
    const eraDependent = isEraDependentKey(lookupKey);
    const ocrConf = raw.ocrConfidence ?? raw.confidence ?? "high";
    const curated = lookupHkHistoryTranslation(originalText, context);
    const rawTranslation = raw.translation.trim();
    const hasExplicitTranslation =
      rawTranslation.length > 0 && rawTranslation.toLowerCase() !== originalText.toLowerCase();
    const eraAmbiguous = eraDependent && curated === null && !hasExplicitTranslation;

    const normalizedTranslation = normalizeToHkTraditionalChinese(
      hasExplicitTranslation ? rawTranslation : curated ?? originalText,
    );

    const isUncertain =
      ocrConf === "low" ||
      raw.confidence === "low" ||
      raw.translationConfidence === "low" ||
      raw.verificationStatus === "uncertain" ||
      /待確認|未能辨認|模糊|待覆核|\?{2,}/.test(normalizedTranslation);

    const translationConf: "high" | "medium" | "low" =
      isUncertain || eraAmbiguous
        ? "low"
        : (raw.translationConfidence ?? (curated ? "high" : raw.confidence ?? "medium"));

    const effectiveTranslationSource: NonNullable<DbqImageTextCallout["translationSource"]> =
      raw.translationSource ?? (!hasExplicitTranslation && curated ? "curated" : "vision-model");

    const verificationStatus: NonNullable<DbqImageTextCallout["verificationStatus"]> =
      eraAmbiguous
        ? "pending-verification"
        : !normalizedTranslation || normalizedTranslation.toLowerCase() === originalText.toLowerCase()
          ? "untranslated"
          : isUncertain
            ? "uncertain"
            : raw.verificationStatus === "verified-translation" || effectiveTranslationSource === "curated"
              ? "verified-translation"
              : raw.verificationStatus ?? "pending-verification";

    result.push({
      ...raw,
      originalText,
      translation: normalizedTranslation || originalText,
      objectLocation,
      confidence: isUncertain || eraAmbiguous ? "low" : raw.confidence ?? ocrConf,
      ocrConfidence: ocrConf,
      translationConfidence: translationConf,
      translationSource: effectiveTranslationSource,
      verificationStatus,
    });
  }

  return result;
}

/** 移除僅限教師／內部審核使用之欄位（`reviewerNote`），避免洩露至學生端 API。 */
export function stripInternalCalloutFields(
  callouts: DbqImageTextCallout[] | undefined,
): DbqImageTextCallout[] | undefined {
  if (!callouts) return undefined;
  return callouts.map((callout) => {
    const rest = { ...callout };
    delete rest.reviewerNote;
    return rest;
  });
}

const VISUAL_SOURCE_TYPES = new Set<DbqSource["sourceType"]>([
  "cartoon",
  "poster",
  "photo",
  "map",
]);

/** 依圖像史料現有譯註與標註狀態推斷整體 `imageTextStatus`。 */
export function computeImageTextStatus(
  source: Pick<DbqSource, "sourceType" | "imageUrl" | "imageTextTranslation" | "imageTextCallouts" | "imageTextStatus">,
): DbqImageTextStatus | undefined {
  const isVisual = VISUAL_SOURCE_TYPES.has(source.sourceType) || Boolean(source.imageUrl?.trim());
  if (!isVisual) return undefined;
  if (source.imageTextStatus === "no-foreign-text") return "no-foreign-text";

  const callouts = source.imageTextCallouts ?? [];
  const hasTranslationText = Boolean(source.imageTextTranslation?.trim());

  if (callouts.length === 0) {
    if (hasTranslationText) return "complete";
    return source.imageTextStatus ?? "missing-translation";
  }

  const hasUncertainOrMissing = callouts.some(
    (c) =>
      c.confidence === "low" ||
      c.ocrConfidence === "low" ||
      c.translationConfidence === "low" ||
      c.verificationStatus === "uncertain" ||
      c.verificationStatus === "pending-verification" ||
      c.verificationStatus === "untranslated",
  );
  if (hasUncertainOrMissing) return "partial-uncertain";
  return "complete";
}
