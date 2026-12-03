/**
 * 香港 DSE 歷史科論述題（卷二）自學功能的共用資料契約。
 *
 * 設計原則：
 *   1. 與既有客觀題（mc / fill）完全隔離，不改動 QUESTION_TYPES、practice_sessions
 *      或中四每日練習匯出報表口徑。
 *   2. 評量標準對齊 2026-DSE 歷史科試卷二（25 分制、A–U 表現層級）及 14 份跨層級樣卷
 *      校準結果；學生端完整論述（>= 350 字）才顯示「高中參考估算等級區間」，其餘階段只顯示
 *      三維質性表現與具體修訂任務。
 *   3. 公開試參考語料（EssayReferenceSample）與評量藍圖（EssayBlueprint）僅供教師後台及
 *      伺服器端批改使用，永不經學生 API 回傳。
 */
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* 列舉與標籤                                                          */
/* ------------------------------------------------------------------ */

export const ESSAY_TYPES = [
  "factor-weighing",
  "extent-evaluation",
  "watershed",
  "role-weighing",
  "event-significance",
  "comparison",
] as const;
export const essayTypeSchema = z.enum(ESSAY_TYPES);
export type EssayType = z.infer<typeof essayTypeSchema>;

export const ESSAY_TYPE_LABELS: Record<EssayType, string> = {
  "factor-weighing": "主因與相對重要性評價題",
  "extent-evaluation": "程度評價題（有多重要／多大程度）",
  watershed: "分水嶺／轉捩點題（轉變與延續）",
  "role-weighing": "最重要角色／雙議題權衡題",
  "event-significance": "重大歷史事件對地區重要性題",
  comparison: "跨課題／跨國異同比較題",
};

export const ESSAY_STAGES = ["unpack", "outline", "paragraph", "full"] as const;
export const essayStageSchema = z.enum(ESSAY_STAGES);
export type EssayStage = z.infer<typeof essayStageSchema>;

export const ESSAY_STAGE_LABELS: Record<EssayStage, string> = {
  unpack: "階段一：審題拆解",
  outline: "階段二：論綱與史實配對",
  paragraph: "階段三：單段精練（PEEL／駁論）",
  full: "階段四：限時完整論述",
};

export const ESSAY_STAGE_SHORT_LABELS: Record<EssayStage, string> = {
  unpack: "審題",
  outline: "論綱",
  paragraph: "單段",
  full: "全文",
};

export const ESSAY_PARAGRAPH_KINDS = ["intro", "peel", "rebuttal-comparison"] as const;
export const essayParagraphKindSchema = z.enum(ESSAY_PARAGRAPH_KINDS);
export type EssayParagraphKind = z.infer<typeof essayParagraphKindSchema>;

export const ESSAY_PARAGRAPH_KIND_LABELS: Record<EssayParagraphKind, string> = {
  intro: "引言立論段（界定範圍＋立場＋量尺預告）",
  peel: "正方 PEEL 論證段（主題句＋史實＋扣題推論）",
  "rebuttal-comparison": "反方駁論＋相對重要性比較段（直攻 Level 5 得分點）",
};

export const ESSAY_THEME_SCOPES = ["A", "B", "AB"] as const;
export const essayThemeScopeSchema = z.enum(ESSAY_THEME_SCOPES);
export type EssayThemeScope = z.infer<typeof essayThemeScopeSchema>;

export const ESSAY_THEME_SCOPE_LABELS: Record<EssayThemeScope, string> = {
  A: "主題甲：二十世紀亞洲的現代化與蛻變",
  B: "主題乙：二十世紀世界的衝突與合作",
  AB: "跨主題（主題甲 × 主題乙）",
};

export const ESSAY_PROMPT_STATUSES = ["draft", "published", "disabled"] as const;
export const essayPromptStatusSchema = z.enum(ESSAY_PROMPT_STATUSES);
export type EssayPromptStatus = z.infer<typeof essayPromptStatusSchema>;

export const ESSAY_PROMPT_STATUS_LABELS: Record<EssayPromptStatus, string> = {
  draft: "草稿（待教師審批）",
  published: "已發布",
  disabled: "已停用",
};

export const ESSAY_PROMPT_ORIGINS = [
  "school-starter",
  "teacher-authored",
  "ai-reference-draft",
] as const;
export const essayPromptOriginSchema = z.enum(ESSAY_PROMPT_ORIGINS);
export type EssayPromptOrigin = z.infer<typeof essayPromptOriginSchema>;

export const ESSAY_PROMPT_ORIGIN_LABELS: Record<EssayPromptOrigin, string> = {
  "school-starter": "校本課程示範題",
  "teacher-authored": "教師自擬題",
  "ai-reference-draft": "AI 參照公開試風格及校本筆記生成",
};

export const ESSAY_ATTEMPT_STATUSES = ["draft", "submitted", "revised"] as const;
export const essayAttemptStatusSchema = z.enum(ESSAY_ATTEMPT_STATUSES);
export type EssayAttemptStatus = z.infer<typeof essayAttemptStatusSchema>;

export const ESSAY_ATTEMPT_STATUS_LABELS: Record<EssayAttemptStatus, string> = {
  draft: "草稿中",
  submitted: "已提交（初稿）",
  revised: "已修訂重寫",
};

export const ESSAY_DIMENSION_LEVELS = ["developing", "emerging", "solid", "persuasive"] as const;
export const essayDimensionLevelSchema = z.enum(ESSAY_DIMENSION_LEVELS);
export type EssayDimensionLevel = z.infer<typeof essayDimensionLevelSchema>;

export const ESSAY_DIMENSION_LEVEL_LABELS: Record<EssayDimensionLevel, string> = {
  developing: "待建立",
  emerging: "初具雛形",
  solid: "穩健",
  persuasive: "具說服力",
};

/**
 * 高中完整論述「參考估算等級區間」（對應 2026-DSE 25 分制 A–U 表現層級）。
 * 只在階段四（完整論述）且達最低有效篇幅門檻（>= 350 字）時顯示，絕非考評局官方評分。
 */
export const ESSAY_GRADE_BANDS = [
  "below-basic",
  "needs-improvement",
  "solid-basic",
  "good",
  "excellent",
] as const;
export const essayGradeBandSchema = z.enum(ESSAY_GRADE_BANDS);
export type EssayGradeBand = z.infer<typeof essayGradeBandSchema>;

export const ESSAY_GRADE_BAND_META: Record<
  EssayGradeBand,
  { label: string; dseRange: string; rubricTier: string; summary: string }
> = {
  "below-basic": {
    label: "待建立",
    dseRange: "約 Level 1 或以下",
    rubricTier: "對應評卷層級 U–F（0–8／25）",
    summary: "尚未正面回應題旨核心、純敘事或絕少有效史實。",
  },
  "needs-improvement": {
    label: "有待改善",
    dseRange: "約 Level 2",
    rubricTier: "對應評卷層級 E/F–E（9–13／25）",
    summary: "略有切題但明顯側重單方／無比較、漏答雙焦點、或有重大概念歸類與年代錯置。",
  },
  "solid-basic": {
    label: "基礎穩健",
    dseRange: "約 Level 3",
    rubricTier: "對應評卷層級 D（14–16／25）",
    summary: "已處理雙方與基本史實，但相對重要性比較仍偏單薄或未成熟。",
  },
  good: {
    label: "表現良好",
    dseRange: "約 Level 4–5",
    rubricTier: "對應評卷層級 C（17–19／25）",
    summary: "立場明確、具量尺或比較準則、覆蓋主要時段與核心史實，惟仍有輕微側重或後段較簡略。",
  },
  excellent: {
    label: "表現優良",
    dseRange: "約 Level 5*–5**",
    rubricTier: "對應評卷層級 B–A（20–25／25）",
    summary: "結構連貫深入，運用多維比較準則與豐富準確史實貫穿整個指定時期，雙向均衡。",
  },
};

/** 完整論述觸發「參考估算等級區間」的最低有效字數門檻 */
export const ESSAY_FULL_ESTIMATE_MIN_CHARS = 350;

/** 固定免責聲明（所有論述回饋必附） */
export const ESSAY_FEEDBACK_DISCLAIMER =
  "本回饋及參考估算等級區間由 AI 依據校本評量藍圖與高中筆記推算，僅供中四至中六中文組自學參考，並非香港考試及評核局（HKEAA）正式評分或成績預測。";

/** 高分比較準則錦囊（取自 2026-DSE 19–21 分樣卷實戰技巧） */
export const ESSAY_COMPARISON_TOOLKIT = [
  {
    id: "yardstick",
    title: "量尺界定法（Yardstick）",
    description: "先界定何謂「現代化／和平／繁榮」，再用同一把尺比較「僅奠定基礎」與「實質突破」。",
  },
  {
    id: "precondition",
    title: "先決條件法（Precondition）",
    description: "指出若缺乏因素 A 鋪路或觸發，因素 B 根本無法發揮作用（必要條件 vs. 輔助條件）。",
  },
  {
    id: "duration-scope",
    title: "影響時長與廣度法（Duration & Extent）",
    description: "比較各因素影響的時期長短（例如貫穿 40 年 vs. 僅佔末段數年）及涵蓋的國家／階層廣度。",
  },
  {
    id: "direct-vs-auxiliary",
    title: "直接推力 vs. 錦上添花法",
    description: "區分「直接迫使轉型／引爆危機的決定性因素」與「只在既有趨勢上增添有利條件的次要因素」。",
  },
] as const;

/* ------------------------------------------------------------------ */
/* 題目公開提示 vs. 伺服器端評量藍圖                                   */
/* ------------------------------------------------------------------ */

/** 學生可見審題提示（只提供思考方向，絕不含標準答案或得分要點） */
export const essayStudentHintsSchema = z.object({
  timeSpanHint: z.string().default(""),
  keyConcepts: z.array(z.string()).default([]),
  thinkingAngles: z.array(z.string()).default([]),
  comparisonTip: z.string().default(""),
});
export type EssayStudentHints = z.infer<typeof essayStudentHintsSchema>;

/** 因素歸類邊界（防止把「中國內地因素」誤歸為「國際環境」等致命錯誤） */
export const essayFactorCategoriesSchema = z.object({
  targetLabel: z.string().default(""),
  targetExamples: z.array(z.string()).default([]),
  otherLabel: z.string().default(""),
  otherExamples: z.array(z.string()).default([]),
  boundaryWarnings: z.array(z.string()).default([]),
});
export type EssayFactorCategories = z.infer<typeof essayFactorCategoriesSchema>;

/** 伺服器端評量藍圖（永不傳送給學生端） */
export const essayBlueprintSchema = z.object({
  timeBounds: z
    .object({
      startYear: z.number().int().nullable().default(null),
      endYear: z.number().int().nullable().default(null),
    })
    .default({ startYear: null, endYear: null }),
  requiredPeriods: z.array(z.string()).default([]),
  /** 必答面向／雙焦點（如 ["和平","繁榮"]、["環境","醫療"]、["政治","經濟","軍事","外交"]） */
  requiredDimensions: z.array(z.string()).default([]),
  factorCategories: essayFactorCategoriesSchema.default({
    targetLabel: "",
    targetExamples: [],
    otherLabel: "",
    otherExamples: [],
    boundaryWarnings: [],
  }),
  /** Q1–Q6 評價／主因／角色題為 true；Q7 開放式事件重要性題為 false */
  requiresOtherFactorsComparison: z.boolean().default(true),
  /** 分水嶺題為 true：須兼論轉變與延續並反駁 */
  requiresContinuityCounter: z.boolean().default(false),
  /** 最高級題（最重要角色／因素）為 true：須鎖定唯一核心主角 */
  requiresSingleSuperlative: z.boolean().default(false),
  /** 地區事件影響題（如 Q7）為 true：須涵蓋地區內多國與多面向 */
  requiresMultiCountryRegionalScope: z.boolean().default(false),
  comparisonCriteriaHints: z.array(z.string()).default([]),
  keyFactsChecklist: z.array(z.string()).default([]),
  commonPitfalls: z.array(z.string()).default([]),
  anchorBlockIds: z.array(z.string()).default([]),
});
export type EssayBlueprint = z.infer<typeof essayBlueprintSchema>;

/* ------------------------------------------------------------------ */
/* 題目、公開試參考樣本與教師審批                                      */
/* ------------------------------------------------------------------ */

export const essayPromptPublicSchema = z.object({
  id: z.string(),
  title: z.string(),
  promptText: z.string(),
  language: z.literal("zh").default("zh"),
  curriculumTheme: essayThemeScopeSchema,
  topicIds: z.array(z.string()),
  sectionIds: z.array(z.string()),
  essayType: essayTypeSchema,
  timeSpan: z.string(),
  studentHints: essayStudentHintsSchema,
  origin: essayPromptOriginSchema,
  status: essayPromptStatusSchema,
  revision: z.number().int(),
  updatedAt: z.string(),
});
export type EssayPromptPublic = z.infer<typeof essayPromptPublicSchema>;

export const essayPromptTeacherSchema = essayPromptPublicSchema.extend({
  blueprint: essayBlueprintSchema,
  referenceSampleIds: z.array(z.string()),
  similarityWarning: z.boolean(),
  maxSimilarityScore: z.number().min(0).max(1).default(0),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  lastReviewDecision: z.enum(["approved", "returned", "disabled"]).nullable().default(null),
  lastReviewActor: z.string().nullable().default(null),
  lastReviewedAt: z.string().nullable().default(null),
});
export type EssayPromptTeacher = z.infer<typeof essayPromptTeacherSchema>;

export const essayReferenceSampleSchema = z.object({
  id: z.string(),
  examYear: z.string(),
  paperLabel: z.string(),
  curriculumTheme: essayThemeScopeSchema,
  topicIds: z.array(z.string()),
  essayType: essayTypeSchema,
  promptText: z.string(),
  notes: z.string(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
});
export type EssayReferenceSample = z.infer<typeof essayReferenceSampleSchema>;

export const essayPromptReviewSchema = z.object({
  id: z.string(),
  promptId: z.string(),
  revision: z.number().int(),
  decision: z.enum(["approved", "returned", "disabled"]),
  reason: z.string(),
  actorEmail: z.string(),
  actorRole: z.string(),
  createdAt: z.string(),
});
export type EssayPromptReview = z.infer<typeof essayPromptReviewSchema>;

/* ------------------------------------------------------------------ */
/* 四階作答草稿與結構化 AI 回饋                                        */
/* ------------------------------------------------------------------ */

export const essayOutlinePointSchema = z.object({
  side: z.enum(["pro", "con", "dimension"]),
  claim: z.string().max(400),
  evidence: z.string().max(800),
  comparisonNote: z.string().max(500).default(""),
});
export type EssayOutlinePoint = z.infer<typeof essayOutlinePointSchema>;

export const essayDraftSchema = z.object({
  // 階段一：審題拆解
  commandWord: z.string().max(200).optional(),
  timeSpanCheck: z.string().max(200).optional(),
  keyTermsDefinition: z.string().max(800).optional(),
  stance: z.string().max(400).optional(),
  yardstick: z.string().max(400).optional(),
  otherFactorsPlanned: z.string().max(600).optional(),
  // 階段二：論綱與史實配對
  thesis: z.string().max(600).optional(),
  outlinePoints: z.array(essayOutlinePointSchema).max(10).optional(),
  periodCoverageNote: z.string().max(400).optional(),
  // 階段三：單段精練
  paragraphKind: essayParagraphKindSchema.optional(),
  paragraphText: z.string().max(3000).optional(),
  // 階段四：完整論述
  fullEssayText: z.string().max(12000).optional(),
  // 前端輕量紀錄：大段貼上提示旗標（僅作教學提醒，不作懲處）
  largePasteDetected: z.boolean().optional(),
});
export type EssayDraft = z.infer<typeof essayDraftSchema>;

export const essayDimensionFeedbackSchema = z.object({
  level: essayDimensionLevelSchema,
  comment: z.string(),
});
export type EssayDimensionFeedback = z.infer<typeof essayDimensionFeedbackSchema>;

export const essayGroundingSourceSchema = z.object({
  topicId: z.string(),
  topicTitle: z.string(),
  sectionId: z.string().nullable(),
  sectionTitle: z.string(),
  documentTitle: z.string(),
  excerpt: z.string(),
});
export type EssayGroundingSource = z.infer<typeof essayGroundingSourceSchema>;

export const essayFeedbackSchema = z.object({
  stage: essayStageSchema,
  summary: z.string(),
  dimensions: z.object({
    argument: essayDimensionFeedbackSchema,
    evidence: essayDimensionFeedbackSchema,
    structure: essayDimensionFeedbackSchema,
  }),
  strengths: z.array(z.string()),
  criticalRisks: z.array(z.string()),
  revisionTasks: z.array(z.string()),
  factualChecks: z.array(z.string()).default([]),
  missingPeriods: z.array(z.string()).default([]),
  missingDimensions: z.array(z.string()).default([]),
  /** 僅於階段四且字數 >= 350 字時非 null */
  estimatedBand: essayGradeBandSchema.nullable(),
  bandRationale: z.string().nullable(),
  bandCapReasons: z.array(z.string()).default([]),
  sources: z.array(essayGroundingSourceSchema).default([]),
  simplifiedChineseNotice: z.string().nullable().default(null),
  revisionComparisonNote: z.string().nullable().default(null),
  disclaimer: z.string(),
});
export type EssayFeedback = z.infer<typeof essayFeedbackSchema>;

export const essaySubmissionSchema = z.object({
  id: z.string(),
  attemptId: z.string(),
  versionNo: z.number().int(),
  content: essayDraftSchema,
  wordCount: z.number().int(),
  feedback: essayFeedbackSchema,
  estimatedBand: essayGradeBandSchema.nullable(),
  bandCapReasons: z.array(z.string()),
  teacherNote: z.string().nullable(),
  teacherEmail: z.string().nullable(),
  teacherNotedAt: z.string().nullable(),
  promptVersion: z.string(),
  provider: z.string(),
  model: z.string().nullable(),
  tokensUsed: z.number().int(),
  createdAt: z.string(),
});
export type EssaySubmission = z.infer<typeof essaySubmissionSchema>;

export const essayAttemptSchema = z.object({
  id: z.string(),
  learnerId: z.string(),
  promptId: z.string(),
  stage: essayStageSchema,
  status: essayAttemptStatusSchema,
  timedMode: z.boolean(),
  elapsedSeconds: z.number().int(),
  draft: essayDraftSchema,
  wordCount: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
  submissions: z.array(essaySubmissionSchema).optional(),
});
export type EssayAttempt = z.infer<typeof essayAttemptSchema>;

/** 學生端論述記錄項目（供 /records 獨立分頁及 PDF 匯出使用） */
export interface StudentEssayRecordItem {
  attemptId: string;
  promptId: string;
  promptTitle: string;
  promptText: string;
  essayType: EssayType;
  curriculumTheme: EssayThemeScope;
  timeSpan: string;
  stage: EssayStage;
  status: EssayAttemptStatus;
  wordCount: number;
  submissionCount: number;
  latestEstimatedBand: EssayGradeBand | null;
  latestTeacherNote: string | null;
  updatedAt: string;
  latestSubmission: EssaySubmission | null;
}

/** 教師端高中論述統計摘要 */
export interface TeacherEssayAnalytics {
  totalPrompts: number;
  publishedPrompts: number;
  draftPrompts: number;
  referenceSampleCount: number;
  totalAttempts: number;
  totalSubmissions: number;
  activeSeniorLearners: number;
  stageCounts: Record<EssayStage, number>;
  bandCounts: Record<EssayGradeBand, number>;
  weakDimensionCounts: {
    argument: number;
    evidence: number;
    structure: number;
  };
  byClass: {
    className: string;
    learners: number;
    attempts: number;
    submissions: number;
    fullEssays: number;
    revisedCount: number;
  }[];
  recentSubmissions: {
    submissionId: string;
    attemptId: string;
    promptId: string;
    promptTitle: string;
    stage: EssayStage;
    versionNo: number;
    wordCount: number;
    estimatedBand: EssayGradeBand | null;
    studentName: string;
    className: string;
    studentNumber: string;
    teacherNote: string | null;
    createdAt: string;
  }[];
}
