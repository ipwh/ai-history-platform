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
] as const;
export type DbqSubSkill = (typeof DBQ_SUB_SKILLS)[number];
export const dbqSubSkillSchema = z.enum(DBQ_SUB_SKILLS);

export const DBQ_SUB_SKILL_LABELS: Record<DbqSubSkill, string> = {
  "cartoon-reading": "漫畫／圖像解讀",
  "data-trend": "數據與趨勢分析",
  "multi-perspective": "多元歷史詮釋",
  "empathy-scenario": "情境代入與抉擇",
  "usefulness-limitation": "史料用處與局限",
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
  "inquiry-multi": "多史料探究（4 史料＋綜合評論）",
};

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

export const dbqSourceSchema = z.object({
  label: z.string().min(1),
  title: z.string().min(1),
  provenance: z.string().min(1),
  content: z.string().min(1),
  sourceType: z.enum(DBQ_SOURCE_TYPES).default("text"),
  imageCaption: z.string().optional(),
  imageUrl: z.string().optional(),
  imageAlt: z.string().optional(),
  imageTextTranslation: z.string().optional(),
  assetId: z.string().optional(),
  sourceUrl: z.string().optional(),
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
    .replace(/（(?:Library of Congress|No known restrictions|請教師核對)[^）]*）/gi, "")
    .trim();

  if (/^Library of Congress$/i.test(text)) {
    text = "取材自美國國會圖書館";
  }

  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}
