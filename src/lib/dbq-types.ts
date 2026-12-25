import { z } from "zod";

/**
 * 香港中學歷史科 DBQ（資料回應題）工作坊共用的型別、技藝標籤與評改規格。
 *
 * 設計原則：
 *   - 嚴格隔離教師參考評改要點（`markingPoints`、`rubricNotes`），學生端 API 永不暴露。
 *   - 同時支援「高中 DSE 卷一 4 大專項技能」及「初中資料線索精簡版」。
 */

export const DBQ_STAGES = ["junior", "senior"] as const;
export type DbqStage = (typeof DBQ_STAGES)[number];
export const dbqStageSchema = z.enum(DBQ_STAGES);

export const DBQ_STAGE_LABELS: Record<DbqStage, string> = {
  junior: "初中資料題銜接（S1–S3）",
  senior: "高中 DSE 卷一專項（S4–S6）",
};

export const DBQ_SKILLS = [
  "clue-inference",
  "compare-sources",
  "source-evaluation",
  "source-and-knowledge",
] as const;
export type DbqSkill = (typeof DBQ_SKILLS)[number];
export const dbqSkillSchema = z.enum(DBQ_SKILLS);

export const DBQ_SKILL_META: Record<
  DbqSkill,
  {
    label: string;
    shortLabel: string;
    dseFocus: string;
    scaffoldTip: string;
  }
> = {
  "clue-inference": {
    label: "線索提取與態度推論",
    shortLabel: "線索與推論",
    dseFocus: "指出資料立場／態度／漫畫訊息，必須「先引線索、再作推論」。",
    scaffoldTip: "建議結構：立場判斷（正面／反對／憂慮）→ 引錄資料原文／關鍵字眼 → 說明如何推論。",
  },
  "compare-sources": {
    label: "比較雙資料異同",
    shortLabel: "比較異同",
    dseFocus: "找出兩則資料在觀點、焦點或時期變化上的相同與相異處。",
    scaffoldTip: "建議結構：點明比較角度（例如：立場／原因／影響）→ 分別引用資料 A 與資料 B 對照。",
  },
  "source-evaluation": {
    label: "史料有用性與局限性評估",
    shortLabel: "史料評估",
    dseFocus: "從作者身分、成文年份、受眾目的及史實盲點評價史料價值與局限。",
    scaffoldTip: "建議結構：有用性（一手證據／反映特定立場）＋ 局限性（單一視角／時代所限／未提關鍵事實）。",
  },
  "source-and-knowledge": {
    label: "參考資料並就你所知",
    shortLabel: "資料＋史實",
    dseFocus: "平衡「資料線索」與「個人史實」，切忌只抄資料或只背史實。",
    scaffoldTip: "建議結構：分段結合（資料 A 線索 ＋ 自學史實延伸 ＋ 歷史意義小結），確保兩者均有明確分數。",
  },
};

export const DBQ_SUB_SKILLS = [
  "cartoon-reading",
  "data-trend",
  "multi-perspective",
  "empathy-scenario",
  "usefulness-limitation",
  "change-continuity",
  "language-argument",
  "author-purpose",
] as const;
export type DbqSubSkill = (typeof DBQ_SUB_SKILLS)[number];
export const dbqSubSkillSchema = z.enum(DBQ_SUB_SKILLS);

export const DBQ_SUB_SKILL_LABELS: Record<DbqSubSkill, string> = {
  "cartoon-reading": "漫畫／圖像解讀",
  "data-trend": "數據與趨勢分析",
  "multi-perspective": "多元歷史詮釋",
  "empathy-scenario": "情境代入與抉擇",
  "usefulness-limitation": "史料用處與局限",
  "change-continuity": "變遷與延續",
  "language-argument": "用語與論據",
  "author-purpose": "作者目的與意圖",
};

export const DBQ_EXAM_FORMATS = [
  "junior-quick",
  "junior-exam",
  "senior-dse",
  "inquiry-multi",
] as const;
export type DbqExamFormat = (typeof DBQ_EXAM_FORMATS)[number];
export const dbqExamFormatSchema = z.enum(DBQ_EXAM_FORMATS);

export const DBQ_EXAM_FORMAT_LABELS: Record<DbqExamFormat, string> = {
  "junior-quick": "初中快練（6 分：2+4）",
  "junior-exam": "初中標準三階（12 分：2+4+6）",
  "senior-dse": "高中 DSE 卷一（15 分：3+4+8）",
  "inquiry-multi": "多史料探究（4 史料、15 分：2+3+4+6）",
};

export interface DbqExamFormatSpec {
  stage: DbqStage;
  sourceCountMin: number;
  sourceCountMax: number;
  subQuestionCount: number;
  marks: readonly number[];
  totalMarks: number;
  description: string;
}

/**
 * 各擬卷規格的結構契約，供生成提示詞、正規化、驗證與題庫升級共用，
 * 避免標籤、prompt 指示與程式驗證互相矛盾。
 */
export const DBQ_EXAM_FORMAT_SPECS: Record<DbqExamFormat, DbqExamFormatSpec> = {
  "junior-quick": {
    stage: "junior",
    sourceCountMin: 1,
    sourceCountMax: 2,
    subQuestionCount: 2,
    marks: [2, 4],
    totalMarks: 6,
    description:
      "提供 1–2 則簡明易懂的歷史資料，設計 2 道分題：(a) 2 分（提取資料線索）、(b) 4 分（結合資料與所學說明／比較），合共 6 分。",
  },
  "junior-exam": {
    stage: "junior",
    sourceCountMin: 1,
    sourceCountMax: 2,
    subQuestionCount: 3,
    marks: [2, 4, 6],
    totalMarks: 12,
    description:
      "提供 1–2 則簡明易懂的歷史資料（比較題須提供資料 A 與資料 B），設計 3 道階梯分題：(a) 2 分（提取資料線索）、(b) 4 分（推論／比較／史料局限解釋）、(c) 6 分（基於資料的開放式雙向延伸討論題，須兼顧資料引證、個人所知史實與正反平衡小結），合共 12 分。",
  },
  "senior-dse": {
    stage: "senior",
    sourceCountMin: 2,
    sourceCountMax: 3,
    subQuestionCount: 3,
    marks: [3, 4, 8],
    totalMarks: 15,
    description:
      "提供 2 至 3 則互相呼應或對照的歷史資料（資料 A、資料 B，可增資料 C），設計 3 道階梯分題：(a) 3 分、(b) 4 分、(c) 8 分＝15 分，要求兼顧資料引證與個人史實及平衡結論。",
  },
  "inquiry-multi": {
    stage: "senior",
    sourceCountMin: 4,
    sourceCountMax: 4,
    subQuestionCount: 4,
    marks: [2, 3, 4, 6],
    totalMarks: 15,
    description:
      "提供 4 則不同類型的歷史資料（資料 A 至資料 D，須包含至少一則數據或圖像史料及不同類型組合），設計 4 道分題：(a) 2 分（資料整理）、(b) 3 分（資料線索推論）、(c) 4 分（比較或史料評估）、(d) 6 分（綜合評論：結合資料與個人所知作多面向權衡），合共 15 分；另須提供 4 步 `inquirySteps` 逐步探究指引。",
  },
};

export const DBQ_MAX_SOURCES = 4;

export function dbqExamFormatSpec(format: DbqExamFormat): DbqExamFormatSpec {
  return DBQ_EXAM_FORMAT_SPECS[format];
}

export function defaultDbqExamFormat(stage: DbqStage): DbqExamFormat {
  return stage === "senior" ? "senior-dse" : "junior-exam";
}

export function normalizeDbqExamFormat(
  stage: DbqStage,
  requested?: DbqExamFormat | null,
): DbqExamFormat {
  if (!requested) return defaultDbqExamFormat(stage);
  const spec = DBQ_EXAM_FORMAT_SPECS[requested];
  return spec && spec.stage === stage ? requested : defaultDbqExamFormat(stage);
}

/** 各資料類型建議的 `content` 長度範圍（字元數）；用於生成提示與長度品質警示。 */
export const DBQ_SOURCE_LENGTH_RULES: Partial<
  Record<DbqSourceType, { min: number; max: number }>
> = {
  text: { min: 70, max: 320 },
  speech: { min: 70, max: 320 },
  dialogue: { min: 60, max: 300 },
  cartoon: { min: 40, max: 240 },
  poster: { min: 40, max: 240 },
  photo: { min: 40, max: 240 },
  map: { min: 40, max: 240 },
  table: { min: 30, max: 1200 },
  chart: { min: 30, max: 1200 },
};

export function listDbqSourceLengthWarnings(sources: DbqSource[]): string[] {
  const warnings: string[] = [];
  for (const src of sources) {
    const rule = DBQ_SOURCE_LENGTH_RULES[src.sourceType];
    if (!rule) continue;
    const len = (src.content ?? "").trim().length;
    if (len < rule.min) {
      warnings.push(
        `${src.label}（${DBQ_SOURCE_TYPE_LABELS[src.sourceType]}）內容僅 ${len} 字，低於建議下限 ${rule.min} 字，宜補充資料內容。`,
      );
    } else if (len > rule.max) {
      warnings.push(
        `${src.label}（${DBQ_SOURCE_TYPE_LABELS[src.sourceType]}）內容達 ${len} 字，超過建議上限 ${rule.max} 字，宜精簡。`,
      );
    }
  }
  return warnings;
}

/** 依分題文字及所屬資料類型推斷適用的 DBQ 微技能標籤。 */
export function inferDbqSubSkills(input: {
  question: string;
  sourceTypes?: DbqSourceType[];
  hasData?: boolean;
  hasVisual?: boolean;
  skillType?: DbqSkill;
}): DbqSubSkill[] {
  const out = new Set<DbqSubSkill>();
  const q = input.question ?? "";
  const types = input.sourceTypes ?? [];
  if (
    input.hasVisual ||
    types.some((t) => t === "cartoon" || t === "poster" || t === "photo" || t === "map") ||
    /漫畫|海報|圖片|照片|地圖|圖像|視覺|畫面/.test(q)
  ) {
    out.add("cartoon-reading");
  }
  if (
    input.hasData ||
    types.some((t) => t === "table" || t === "chart") ||
    /數據|統計|趨勢|圖表|表格|數字/.test(q)
  ) {
    out.add("data-trend");
  }
  if (
    input.skillType === "compare-sources" ||
    /比較|異同|相同|相異|分別|不同|觀點|角度|立場|評析|評論|評估|分析/.test(q)
  ) {
    out.add("multi-perspective");
  }
  if (/代入|想像|如果你是|你會|抉擇|書信|日記|角色扮演|感受|演講辭/.test(q)) {
    out.add("empathy-scenario");
  }
  if (
    input.skillType === "source-evaluation" ||
    /用處|用途|局限|價值|可信|可靠|多大程度|是否同意|偏見|評析|評論|評估|史料/.test(q)
  ) {
    out.add("usefulness-limitation");
  }
  if (/轉變|變遷|延續|演變|變化/.test(q)) {
    out.add("change-continuity");
  }
  if (/用語|措辭|字眼|論據|理據/.test(q)) {
    out.add("language-argument");
  }
  if (/目的|意圖|用意|動機|宣傳/.test(q)) {
    out.add("author-purpose");
  }
  if (out.size === 0) {
    if (input.skillType === "source-evaluation") {
      out.add("usefulness-limitation");
    } else if (input.skillType) {
      out.add("multi-perspective");
    }
  }
  return [...out];
}

export const DBQ_PROMPT_STATUSES = ["draft", "published", "disabled"] as const;
export type DbqPromptStatus = (typeof DBQ_PROMPT_STATUSES)[number];
export const dbqPromptStatusSchema = z.enum(DBQ_PROMPT_STATUSES);

export const DBQ_SOURCE_TYPES = [
  "text",
  "cartoon",
  "poster",
  "table",
  "speech",
  "map",
  "photo",
  "chart",
  "dialogue",
] as const;
export type DbqSourceType = (typeof DBQ_SOURCE_TYPES)[number];

export const DBQ_SOURCE_TYPE_LABELS: Record<DbqSourceType, string> = {
  text: "文字節錄",
  cartoon: "政治漫畫",
  poster: "歷史海報／宣傳畫",
  table: "統計數據表",
  speech: "演說／文告",
  map: "歷史地圖",
  photo: "歷史照片",
  chart: "統計圖表",
  dialogue: "人物對話／書信",
};

export const dbqSourceTableSchema = z.object({
  headers: z.array(z.string()).min(1),
  rows: z.array(z.array(z.string())).min(1),
});
export type DbqSourceTable = z.infer<typeof dbqSourceTableSchema>;

export const dbqChartSeriesSchema = z.object({
  name: z.string().min(1),
  values: z.array(z.number().finite()).min(1),
});
export type DbqChartSeries = z.infer<typeof dbqChartSeriesSchema>;

export const DBQ_CHART_TYPES = [
  "bar",
  "horizontal-bar",
  "stacked-bar",
  "line",
  "pie",
] as const;
export type DbqChartType = (typeof DBQ_CHART_TYPES)[number];
export const dbqChartTypeSchema = z.enum(DBQ_CHART_TYPES);

export const DBQ_CHART_TYPE_LABELS: Record<DbqChartType, string> = {
  bar: "棒形圖",
  "horizontal-bar": "橫向棒形圖",
  "stacked-bar": "堆疊棒形圖",
  line: "折線圖",
  pie: "圓餅圖",
};

export const DBQ_DATA_FORMATS = [
  "auto",
  "line",
  "bar",
  "horizontal-bar",
  "stacked-bar",
  "pie",
  "table",
] as const;
export type DbqDataFormat = (typeof DBQ_DATA_FORMATS)[number];
export const dbqDataFormatSchema = z.enum(DBQ_DATA_FORMATS);

export const DBQ_DATA_FORMAT_LABELS: Record<DbqDataFormat, string> = {
  auto: "自動配搭（由 AI 依史料性質選取）",
  line: "折線圖（時間趨勢）",
  bar: "直向棒形圖（分組對比）",
  "horizontal-bar": "橫向棒形圖（長標籤／排名比較）",
  "stacked-bar": "堆疊棒形圖（總量與結構組成）",
  pie: "圓餅圖（單期佔比份額）",
  table: "統計數據表（多維度／混合單位）",
};

export const dbqSourceChartSchema = z.object({
  chartType: dbqChartTypeSchema,
  title: z.string().optional(),
  unit: z.string().optional(),
  categories: z.array(z.string().min(1)).min(1),
  series: z.array(dbqChartSeriesSchema).min(1),
});
export type DbqSourceChart = z.infer<typeof dbqSourceChartSchema>;

export const dbqProvenanceMetaSchema = z.object({
  author: z.string().trim().max(160).optional(),
  year: z.string().trim().max(60).optional(),
  publisher: z.string().trim().max(160).optional(),
  audience: z.string().trim().max(160).optional(),
  purpose: z.string().trim().max(200).optional(),
});
export type DbqProvenanceMeta = z.infer<typeof dbqProvenanceMetaSchema>;

/** 從標題／出處／內容擷取可辨識的年份，供結構化出處欄位使用。 */
export function inferProvenanceYear(text: string): string | undefined {
  const match = text.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);
  return match ? match[1] : undefined;
}

export function inferProvenanceMeta(input: {
  title?: string;
  provenance?: string;
  content?: string;
  provenanceMeta?: DbqProvenanceMeta | null;
}): DbqProvenanceMeta | undefined {
  const base = input.provenanceMeta ?? {};
  const meta: DbqProvenanceMeta = {
    ...(base.author?.trim() ? { author: base.author.trim() } : {}),
    ...(base.year?.trim() ? { year: base.year.trim() } : {}),
    ...(base.publisher?.trim() ? { publisher: base.publisher.trim() } : {}),
    ...(base.audience?.trim() ? { audience: base.audience.trim() } : {}),
    ...(base.purpose?.trim() ? { purpose: base.purpose.trim() } : {}),
  };
  if (!meta.year) {
    const haystack = `${input.provenance ?? ""} ${input.title ?? ""}`;
    const inferredYear = inferProvenanceYear(haystack);
    if (inferredYear) meta.year = inferredYear;
  }
  return Object.keys(meta).length > 0 ? meta : undefined;
}

export const DBQ_SOURCE_AUTHENTICITY_STATUSES = [
  "verified-archival-source",
  "verified-published-source",
  "verified-textbook-adaptation",
  "ai-reconstruction",
  "unverified",
  "rejected",
  "pending-automated-verification",
] as const;
export type DbqSourceAuthenticity = (typeof DBQ_SOURCE_AUTHENTICITY_STATUSES)[number];
export const dbqSourceAuthenticitySchema = z.enum(DBQ_SOURCE_AUTHENTICITY_STATUSES);

export const DBQ_IMAGE_TEXT_ROLES = [
  "title",
  "heading",
  "caption",
  "object-label",
  "speech-bubble",
  "entity-name",
  "date",
  "map-label",
  "chart-label",
  "number-unit",
  "footnote",
  "slogan",
] as const;
export type DbqImageTextRole = (typeof DBQ_IMAGE_TEXT_ROLES)[number];

export const DBQ_IMAGE_TEXT_ROLE_LABELS: Record<DbqImageTextRole, string> = {
  title: "主標題",
  heading: "副標題／欄標",
  caption: "圖說／註釋",
  "object-label": "物件標籤",
  "speech-bubble": "對話氣泡",
  "entity-name": "人物／國家／機構",
  date: "年份／日期",
  "map-label": "地圖標註",
  "chart-label": "圖表標題／軸標",
  "number-unit": "數值／單位",
  footnote: "註腳",
  slogan: "口號／諷刺標語",
};

export const dbqImageTextBoundingBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
});
export type DbqImageTextBoundingBox = z.infer<typeof dbqImageTextBoundingBoxSchema>;

export const dbqImageTextCalloutSchema = z.object({
  originalText: z.string().min(1).max(200),
  translation: z.string().min(1).max(200),
  objectLocation: z.string().min(1).max(200),
  confidence: z.enum(["high", "medium", "low"]).default("high"),
  boundingBox: dbqImageTextBoundingBoxSchema.optional(),
  textRole: z.enum(DBQ_IMAGE_TEXT_ROLES).optional(),
  ocrConfidence: z.enum(["high", "medium", "low"]).optional(),
  translationConfidence: z.enum(["high", "medium", "low"]).optional(),
  translationSource: z.enum(["curated", "vision-model", "manual"]).optional(),
  verificationStatus: z
    .enum(["verified-translation", "pending-verification", "uncertain", "untranslated"])
    .optional(),
  /** 僅限教師／內部審核用途，序列化給學生端前必須移除 */
  reviewerNote: z.string().max(400).optional(),
});
export type DbqImageTextCallout = z.infer<typeof dbqImageTextCalloutSchema>;

export const DBQ_IMAGE_TEXT_STATUSES = [
  "complete",
  "partial-uncertain",
  "no-foreign-text",
  "missing-translation",
] as const;
export type DbqImageTextStatus = (typeof DBQ_IMAGE_TEXT_STATUSES)[number];
export const dbqImageTextStatusSchema = z.enum(DBQ_IMAGE_TEXT_STATUSES);

export const dbqSourceSchema = z.object({
  label: z.string().min(1),
  title: z.string().min(1),
  provenance: z.string().min(1),
  provenanceMeta: dbqProvenanceMetaSchema.optional(),
  content: z.string().min(1),
  sourceType: z.enum(DBQ_SOURCE_TYPES).default("text"),
  sourceAuthenticity: dbqSourceAuthenticitySchema.optional(),
  imageCaption: z.string().optional(),
  imageUrl: z.string().optional(),
  imageAlt: z.string().optional(),
  imageTextTranslation: z.string().optional(),
  imageTextCallouts: z.array(dbqImageTextCalloutSchema).optional(),
  imageTextStatus: dbqImageTextStatusSchema.optional(),
  assetId: z.string().optional(),
  sourceUrl: z.string().optional(),
  originalExcerpt: z.string().optional(),
  sourceNote: z.string().optional(),
  tableData: dbqSourceTableSchema.optional(),
  chartData: dbqSourceChartSchema.optional(),
});
export type DbqSource = z.infer<typeof dbqSourceSchema>;

export const dbqMediaOriginSchema = z.enum([
  "school-upload",
  "loc-public-domain",
  "wikimedia-public-domain",
  "docx-import",
]);
export type DbqMediaOrigin = z.infer<typeof dbqMediaOriginSchema>;

export const dbqMediaItemSchema = z.object({
  id: z.string(),
  stage: dbqStageSchema,
  topicId: z.string(),
  sourceType: z.enum(DBQ_SOURCE_TYPES),
  title: z.string(),
  provenance: z.string(),
  yearLabel: z.string().default(""),
  visualSummary: z.string().default(""),
  assetId: z.string().nullable().default(null),
  imageUrl: z.string().nullable().default(null),
  tableData: dbqSourceTableSchema.nullable().default(null),
  chartData: dbqSourceChartSchema.nullable().default(null),
  sourceUrl: z.string().nullable().default(null),
  originType: dbqMediaOriginSchema.default("school-upload"),
  verifiedForStudents: z.boolean().default(false),
  imageTextTranslation: z.string().nullable().optional(),
  imageTextCallouts: z.array(dbqImageTextCalloutSchema).nullable().optional(),
  imageTextStatus: dbqImageTextStatusSchema.nullable().optional(),
  createdBy: z.string().default("teacher"),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DbqMediaItem = z.infer<typeof dbqMediaItemSchema>;

/** 學生可用之微鷹架引導（只含思考追問、二選一提示與句式骨架，絕不含答案） */
export const dbqScaffoldPromptSchema = z.object({
  stepQuestions: z.array(z.string()).default([]),
  binaryChoicePrompt: z.string().optional(),
  sentenceStarters: z.array(z.string()).default([]),
});
export type DbqScaffoldPrompt = z.infer<typeof dbqScaffoldPromptSchema>;

/** 伺服器端結構化評分點（對齊「資料線索 vs 個人所知」配分上限） */
export const dbqStructuredMarkingPointSchema = z.object({
  point: z.string().min(1),
  maxMarks: z.number().min(0.5).max(15),
  basis: z.enum(["source", "knowledge", "synthesis"]),
  requiredSourceLabels: z.array(z.string()).optional(),
});
export type DbqStructuredMarkingPoint = z.infer<typeof dbqStructuredMarkingPointSchema>;

/** HKDSE 卷一 L1 / L2 / L3 分層評分準則（僅伺服器端與教師端可見） */
export const dbqLevelRubricItemSchema = z.object({
  level: z.string().min(1),
  maxMarks: z.number().min(0.5).max(15),
  criteria: z.string().min(1),
});
export type DbqLevelRubricItem = z.infer<typeof dbqLevelRubricItemSchema>;

export const dbqSubQuestionPublicSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  question: z.string().min(1),
  marks: z.number().int().min(1).max(15),
  skillHint: z.string().default(""),
  scaffold: dbqScaffoldPromptSchema.optional(),
  subSkills: z.array(dbqSubSkillSchema).optional(),
});
export type DbqSubQuestionPublic = z.infer<typeof dbqSubQuestionPublicSchema>;

export const dbqSubQuestionTeacherSchema = dbqSubQuestionPublicSchema.extend({
  markingPoints: z.array(z.string().min(1)).min(1),
  structuredMarkingPoints: z.array(dbqStructuredMarkingPointSchema).optional(),
  levelRubric: z.array(dbqLevelRubricItemSchema).optional(),
  commonPitfalls: z.array(z.string().min(1)).optional(),
});
export type DbqSubQuestionTeacher = z.infer<typeof dbqSubQuestionTeacherSchema>;

export interface DbqInquiryStep {
  sourceLabel: string;
  question: string;
}

export interface DbqPromptPublic {
  id: string;
  title: string;
  stage: DbqStage;
  topicId: string;
  sectionIds: string[];
  skillType: DbqSkill;
  subSkills?: DbqSubSkill[];
  examFormat?: DbqExamFormat;
  difficulty?: 1 | 2 | 3;
  inquirySteps?: DbqInquiryStep[];
  sources: DbqSource[];
  subQuestions: DbqSubQuestionPublic[];
  maxMarks: number;
  status: DbqPromptStatus;
  isPersonalAi?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DbqPromptTeacher extends Omit<DbqPromptPublic, "subQuestions"> {
  subQuestions: DbqSubQuestionTeacher[];
  rubricNotes: string;
  createdBy: string;
}

export const dbqSubFeedbackSchema = z.object({
  subQuestionId: z.string().min(1),
  label: z.string().min(1),
  score: z.number().min(0),
  maxMarks: z.number().int().min(1),
  clueScore: z.number().min(0).optional(),
  knowledgeScore: z.number().min(0).optional(),
  argumentScore: z.number().min(0).optional(),
  strengths: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  suggestion: z.string().default(""),
  referencePoints: z.array(z.string()).default([]),
  capReasons: z.array(z.string()).optional(),
  strategyTipKey: z.string().optional(),
  verbatimCopyWarning: z.boolean().optional(),
});
export type DbqSubFeedback = z.infer<typeof dbqSubFeedbackSchema>;

export const dbqGroundingSourceSchema = z.object({
  topicTitle: z.string(),
  sectionTitle: z.string(),
  documentTitle: z.string(),
  excerpt: z.string(),
});
export type DbqGroundingSource = z.infer<typeof dbqGroundingSourceSchema>;

export const dbqFeedbackSchema = z.object({
  summary: z.string().min(1),
  totalScore: z.number().min(0),
  maxScore: z.number().min(1),
  subFeedbacks: z.array(dbqSubFeedbackSchema),
  overallStrengths: z.array(z.string()).default([]),
  revisionTasks: z.array(z.string()).default([]),
  groundingSources: z.array(dbqGroundingSourceSchema).optional(),
  gradingMode: z.enum(["ai", "fallback", "mock"]).optional(),
  disclaimer: z.string().default(
    "此評分與回饋由 AI 輔助生成，僅供校本自學參考，並非香港考評局正式評分。",
  ),
});
export type DbqFeedback = z.infer<typeof dbqFeedbackSchema>;

/** 伺服器端與教師端專用之 DBQ 參考風格樣本（出版社題庫／模擬卷／歷屆試題，永不對學生公開） */
export const dbqReferenceSampleSchema = z.object({
  id: z.string(),
  stage: dbqStageSchema,
  topicId: z.string(),
  sectionIds: z.array(z.string()).default([]),
  skillType: dbqSkillSchema,
  subSkills: z.array(dbqSubSkillSchema).default([]),
  sourceTypes: z.array(z.string()).default([]),
  markPattern: z.string().default(""),
  title: z.string(),
  sampleSummary: z.string().default(""),
  structureNotes: z.string().default(""),
  promptFingerprint: z.string().default(""),
  originType: z.enum(["publisher", "past-paper", "school-authored"]).default("publisher"),
  sourceFile: z.string().default(""),
  createdBy: z.string().nullable().default(null),
  createdAt: z.string(),
});
export type DbqReferenceSample = z.infer<typeof dbqReferenceSampleSchema>;

export interface DbqAttemptRecord {
  id: string;
  learnerId: string;
  promptId: string;
  status: "draft" | "submitted" | "revised";
  answers: Record<string, string>;
  inquiryNotes?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface DbqSubmissionRecord {
  id: string;
  attemptId: string;
  learnerId: string;
  promptId: string;
  versionNo: number;
  answers: Record<string, string>;
  feedback: DbqFeedback;
  totalScore: number;
  maxScore: number;
  teacherNote: string | null;
  teacherEmail: string | null;
  teacherNotedAt: string | null;
  createdAt: string;
}

export interface DbqPromptListItem extends DbqPromptPublic {
  latestScore: number | null;
  versionCount: number;
  statusLabel: string;
}

/**
 * 判斷史料出處是否為無意義的校內檔名、通用標籤或佔位字串（例如「校本教材」「校本考試卷」「DOCX」「Screenshots」）。
 * 不會誤判具體來源（如「教師提供的原始出處」「1935年英國雜誌政治漫畫」「美國國會圖書館」「Wikimedia Commons」）。
 */
export function isGenericMediaProvenance(provenance: string): boolean {
  const text = provenance.replace(/\s+/g, " ").trim();
  if (!text) return true;
  return /校本教材|校本考試卷|校本試卷|校本教學圖|校本史料|校本筆記|校本工作紙|校本練習|校本整理|校本資源|教師上載|增潤課堂練習|評估指引|中[一二三四五六]歷史科|S[1-6]\s*History|測驗卷|考試卷|工作紙|Screenshots?|DOCX|未知出處|出處不詳|待補充|\.(?:docx|pdf|png|jpe?g|webp|pptx)\b/i.test(
    text,
  );
}

/**
 * 判斷史料年份標示是否空白、佔位或含異常格式（如 `date QS:`、現代 ISO 上載日期戳）。
 */
export function isGenericOrMalformedYearLabel(yearLabel: string): boolean {
  const text = yearLabel.replace(/\s+/g, " ").trim();
  if (!text) return true;
  return /date\s*QS:|original\s*upload\s*date|年份不詳|未知|待查|\bunknown\b|\b202\d-\d{2}-\d{2}\b/i.test(
    text,
  );
}

/**
 * 判斷史料年份標示是否疑似從學校測考卷檔名或截圖時間誤帶入的現代年份（2014–2029 或學年格式如 2022-2023）。
 */
export function isSuspiciousModernUploadYearLabel(yearLabel: string): boolean {
  const text = yearLabel.replace(/\s+/g, " ").trim();
  if (!text) return false;
  return /^(?:201[4-9]|202[0-9])(?:\s*[-–/]\s*(?:20)?(?:1[5-9]|2[0-9]))?$/.test(text);
}

/**
 * 判斷史料標題是否仍為未翻譯的純英文檔名（無任何中文字元且含 ≥ 4 個英文字母）。
 */
export function isUntranslatedEnglishTitle(title: string): boolean {
  const text = title.replace(/\s+/g, " ").trim();
  if (!text) return false;
  if (/[\u4e00-\u9fff]/.test(text)) return false;
  const latinMatches = text.match(/[A-Za-z]/g);
  return Boolean(latinMatches && latinMatches.length >= 4);
}

function extractYearIntervals(text: string): [number, number][] {
  const intervals: [number, number][] = [];
  const decadeRe = /(1[0-9]{2}0|20[0-2]0)\s*年代/g;
  for (const m of text.matchAll(decadeRe)) {
    const start = Number(m[1]);
    if (Number.isFinite(start)) intervals.push([start, start + 9]);
  }
  const rangeRe = /(1[0-9]{3}|20[0-2][0-9])\s*(?:年)?\s*(?:[-–—~]|至)\s*(1[0-9]{3}|20[0-2][0-9])/g;
  for (const m of text.matchAll(rangeRe)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) intervals.push([a, b]);
  }
  const singleRe = /(1[0-9]{3}|20[0-2][0-9])/g;
  for (const m of text.matchAll(singleRe)) {
    const y = Number(m[1]);
    if (Number.isFinite(y)) intervals.push([y, y]);
  }
  return intervals;
}

/**
 * 判斷兩段文字（例如標題與年份標籤，或 AI 建議年份與既有年份）的歷史年份是否明顯矛盾（無交集且最小差距 ≥ 10 年）。
 */
export function hasTitleYearConflict(title: string, yearLabel: string): boolean {
  const a = extractYearIntervals(title);
  const b = extractYearIntervals(yearLabel);
  if (a.length === 0 || b.length === 0) return false;
  let minGap = Number.POSITIVE_INFINITY;
  for (const [aStart, aEnd] of a) {
    for (const [bStart, bEnd] of b) {
      if (aEnd >= bStart && bEnd >= aStart) return false;
      const gap = aEnd < bStart ? bStart - aEnd : aStart - bEnd;
      if (gap < minGap) minGap = gap;
    }
  }
  return minGap >= 10;
}

/**
 * 判斷史料是否需要執行 AI 讀圖修正出處、標題或年份
 * （無意義校內出處、空白／異常年份、疑似測考／截圖年份、純英文未翻譯標題、標題與年份明顯矛盾）。
 */
export function needsMediaMetadataRepair(item: {
  provenance: string;
  yearLabel: string;
  title?: string;
}): boolean {
  return (
    isGenericMediaProvenance(item.provenance) ||
    isGenericOrMalformedYearLabel(item.yearLabel) ||
    isSuspiciousModernUploadYearLabel(item.yearLabel) ||
    Boolean(item.title && isUntranslatedEnglishTitle(item.title)) ||
    Boolean(item.title && hasTitleYearConflict(item.title, item.yearLabel))
  );
}

/**
 * 安全組合非文字史料的顯示出處：清理異常與疑似上載年份、避免年份重複，並阻擋「校本教材／校本考試卷」等無意義標籤直接暴露給學生。
 */
export function buildMediaSourceProvenance(item: {
  provenance: string;
  yearLabel?: string;
  sourceType: DbqSourceType;
}): string {
  const rawProv = item.provenance.replace(/\s+/g, " ").trim();
  const rawYear = (item.yearLabel ?? "").replace(/\s+/g, " ").trim();
  const cleanYear =
    isGenericOrMalformedYearLabel(rawYear) || isSuspiciousModernUploadYearLabel(rawYear)
      ? ""
      : rawYear;
  const label = DBQ_SOURCE_TYPE_LABELS[item.sourceType] ?? "歷史資料";

  if (isGenericMediaProvenance(rawProv)) {
    return cleanYear ? `${cleanYear} ${label}` : label;
  }
  if (!cleanYear) return rawProv;
  if (rawProv.includes(cleanYear)) return rawProv;
  return `${rawProv}（${cleanYear}）`;
}

/**
 * 將 DBQ 史料出處／背景簡介濃縮為精簡標示（例如「取材自……」「改寫自……」），
 * 去除冗長版權括號與重複前綴，保持版面清晰。
 */
export function formatConciseProvenance(raw: string, maxChars = 26): string {
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "取材自校本史料";

  text = text
    .replace(/^校本整理自\s*/i, "取材自")
    .replace(/^校本改編自\s*/i, "改寫自")
    .replace(/^整理自\s*/i, "取材自")
    .replace(/（(?:Library of Congress|No known restrictions|請教師核對|Screenshots?|DOCX)[^）]*）/gi, "")
    .replace(/\.(?:docx|pdf|png|jpe?g|webp|pptx)\b/gi, "")
    .trim();

  if (/^Library of Congress$/i.test(text)) {
    text = "取材自美國國會圖書館";
  }

  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

/**
 * 組合史料出處標示行，避免 `provenanceMeta` 中的作者或年份與 `provenance` 重複顯示。
 */
export function formatSourceProvenanceLine(
  provenance: string,
  meta?: DbqProvenanceMeta | null,
  maxChars = 26,
): string {
  const concise = formatConciseProvenance(provenance, maxChars);
  const metaParts: string[] = [];
  const author = meta?.author?.trim() ?? "";
  const year = meta?.year?.trim() ?? "";
  const conciseLower = concise.toLowerCase();
  const rawLower = provenance.toLowerCase();

  if (
    author &&
    !conciseLower.includes(author.toLowerCase()) &&
    !rawLower.includes(author.toLowerCase())
  ) {
    metaParts.push(author);
  }
  if (
    year &&
    !concise.includes(year) &&
    !provenance.includes(year)
  ) {
    metaParts.push(year);
  }

  return [metaParts.join("，"), concise].filter(Boolean).join("｜");
}
