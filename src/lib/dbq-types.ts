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

export const DBQ_PROMPT_STATUSES = ["draft", "published", "disabled"] as const;
export type DbqPromptStatus = (typeof DBQ_PROMPT_STATUSES)[number];
export const dbqPromptStatusSchema = z.enum(DBQ_PROMPT_STATUSES);

export const dbqSourceSchema = z.object({
  label: z.string().min(1),
  title: z.string().min(1),
  provenance: z.string().min(1),
  content: z.string().min(1),
  sourceType: z.enum(["text", "cartoon", "table", "speech"]).default("text"),
  imageCaption: z.string().optional(),
});
export type DbqSource = z.infer<typeof dbqSourceSchema>;

export const dbqSubQuestionPublicSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  question: z.string().min(1),
  marks: z.number().int().min(1).max(15),
  skillHint: z.string().default(""),
});
export type DbqSubQuestionPublic = z.infer<typeof dbqSubQuestionPublicSchema>;

export const dbqSubQuestionTeacherSchema = dbqSubQuestionPublicSchema.extend({
  markingPoints: z.array(z.string().min(1)).min(1),
});
export type DbqSubQuestionTeacher = z.infer<typeof dbqSubQuestionTeacherSchema>;

export interface DbqPromptPublic {
  id: string;
  title: string;
  stage: DbqStage;
  topicId: string;
  sectionIds: string[];
  skillType: DbqSkill;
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
});
export type DbqSubFeedback = z.infer<typeof dbqSubFeedbackSchema>;

export const dbqFeedbackSchema = z.object({
  summary: z.string().min(1),
  totalScore: z.number().min(0),
  maxScore: z.number().min(1),
  subFeedbacks: z.array(dbqSubFeedbackSchema),
  overallStrengths: z.array(z.string()).default([]),
  revisionTasks: z.array(z.string()).default([]),
  gradingMode: z.enum(["ai", "fallback", "mock"]).optional(),
  disclaimer: z.string().default(
    "此評分與回饋由 AI 輔助生成，僅供校本自學參考，並非香港考評局正式評分。",
  ),
});
export type DbqFeedback = z.infer<typeof dbqFeedbackSchema>;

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
