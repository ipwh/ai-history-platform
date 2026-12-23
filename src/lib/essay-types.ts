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

export const ESSAY_PARAGRAPH_KINDS = [
  "intro",
  "peel",
  "rebuttal-comparison",
  "junior-short-4-7",
  "junior-structured-8-10",
  "empathy-writing",
] as const;
export const essayParagraphKindSchema = z.enum(ESSAY_PARAGRAPH_KINDS);
export type EssayParagraphKind = z.infer<typeof essayParagraphKindSchema>;

export const ESSAY_PARAGRAPH_KIND_LABELS: Record<EssayParagraphKind, string> = {
  intro: "引言立論段（界定範圍＋立場＋量尺預告）",
  peel: "正方 PEEL 論證段（主題句＋史實＋扣題推論）",
  "rebuttal-comparison": "反方駁論＋相對重要性比較段（直攻 Level 5 得分點）",
  "junior-short-4-7": "初中短論述快練（4–7 分：雙面向／因果要點闡述）",
  "junior-structured-8-10": "初中結構化論述（8–10 分：引入＋兩大論點＋小結）",
  "empathy-writing": "歷史代入與想像寫作（書信／演講辭：角色口吻＋時代史實）",
};

export const ESSAY_QUESTION_FORMATS = [
  "standard",
  "direct-discussion",
  "two-part",
  "junior-short",
  "junior-structured",
  "empathy-writing",
] as const;
export const essayQuestionFormatSchema = z.enum(ESSAY_QUESTION_FORMATS);
export type EssayQuestionFormat = z.infer<typeof essayQuestionFormatSchema>;

export const ESSAY_QUESTION_FORMAT_LABELS: Record<EssayQuestionFormat, string> = {
  standard: "標準立場／比較／分水嶺論述",
  "direct-discussion": "直述與追溯解釋題（多維度闡述＋史論結合）",
  "two-part": "雙問題／互動因果題（兩部份必須均衡兼顧）",
  "junior-short": "初中短論述（4–7 分）",
  "junior-structured": "初中結構化完整論述（8–10 分）",
  "empathy-writing": "初中歷史代入與想像寫作",
};

export interface EssayQuestionFormatSpec {
  stage: EssayPromptStage;
  defaultMarks: number;
  guide: string;
}

export const ESSAY_QUESTION_FORMAT_SPECS: Record<EssayQuestionFormat, EssayQuestionFormatSpec> = {
  standard: {
    stage: "senior",
    defaultMarks: 25,
    guide:
      "標準 DSE 卷二 25 分論述題：須有清晰立場、比較準則、史實依據及駁論，結語回應題旨。",
  },
  "direct-discussion": {
    stage: "senior",
    defaultMarks: 25,
    guide:
      "直述與追溯解釋題（例如「解釋為何／透過何種方式」）：須按不同面向或階段分類闡述，史論結合，不強制設反方，但須交代主次。",
  },
  "two-part": {
    stage: "senior",
    defaultMarks: 25,
    guide:
      "雙問題／互動因果題：題目包含兩部分，兩部分均須均衡作答並互相扣連，切忌只答其中一部分。",
  },
  "junior-short": {
    stage: "junior",
    defaultMarks: 6,
    guide:
      "初中短論述（4–7 分）：圍繞雙面向或因果要點作 1–2 段清晰說明，史實簡明準確，不需長篇駁論。",
  },
  "junior-structured": {
    stage: "junior",
    defaultMarks: 8,
    guide:
      "初中結構化論述（8–10 分）：包含引入、兩大論點（各配史實）及小結，段落分明。",
  },
  "empathy-writing": {
    stage: "junior",
    defaultMarks: 8,
    guide:
      "初中歷史代入與想像寫作（書信／演講辭／日記等）：須符合角色身分與時代口吻，並引用準確史實、時人關注與局限。",
  },
};

export function defaultEssayQuestionFormat(stage: EssayPromptStage): EssayQuestionFormat {
  return stage === "junior" ? "junior-structured" : "standard";
}

export function normalizeEssayQuestionFormat(
  stage: EssayPromptStage,
  requested?: EssayQuestionFormat | null,
): EssayQuestionFormat {
  if (!requested) return defaultEssayQuestionFormat(stage);
  return ESSAY_QUESTION_FORMAT_SPECS[requested]?.stage === stage
    ? requested
    : defaultEssayQuestionFormat(stage);
}

export function essayQuestionFormatDefaultMarks(format: EssayQuestionFormat): number {
  return ESSAY_QUESTION_FORMAT_SPECS[format]?.defaultMarks ?? 25;
}

/** 初中階段較貼近課堂與校本評核的論述題型（保留全部 enum 相容性，供介面優先分組顯示） */
export const ESSAY_JUNIOR_RECOMMENDED_TYPES: readonly EssayType[] = [
  "factor-weighing",
  "extent-evaluation",
  "event-significance",
  "comparison",
];

/**
 * 回傳與指定學段及題型相容的題式規格，避免如「主因比較＋直述解釋」等自相矛盾的組合。
 */
export function compatibleEssayQuestionFormats(
  stage: EssayPromptStage,
  essayType: EssayType,
): EssayQuestionFormat[] {
  if (stage === "junior") {
    return ["junior-short", "junior-structured", "empathy-writing"];
  }
  if (
    essayType === "factor-weighing" ||
    essayType === "extent-evaluation" ||
    essayType === "watershed" ||
    essayType === "role-weighing"
  ) {
    return ["standard", "two-part"];
  }
  return ["standard", "direct-discussion", "two-part"];
}

export const ESSAY_PROMPT_STAGES = ["junior", "senior"] as const;
export const essayPromptStageSchema = z.enum(ESSAY_PROMPT_STAGES);
export type EssayPromptStage = z.infer<typeof essayPromptStageSchema>;

export const ESSAY_PROMPT_STAGE_LABELS: Record<EssayPromptStage, string> = {
  junior: "初中論述自學（中一至中三）",
  senior: "高中 DSE 論述（S4–S6）",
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

/** 初中論述自學模式（中一至中三）專用免責聲明 */
export const ESSAY_JUNIOR_FEEDBACK_DISCLAIMER =
  "本回饋由 AI 依據校本評量藍圖與初中歷史筆記推算，僅供中一至中三初中論述自學參考。";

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

/**
 * 香港 DSE 歷史科卷二（25 分制）批改準則參考表，供學生及教師於論述工作坊對照。
 */
export const HKDSE_ESSAY_RUBRIC_CRITERIA = [
  {
    band: "excellent" as const,
    tier: "層級 B–A（20–25 分｜約 Level 5*–5**）",
    argument: "立場鮮明且貫穿全文，能以高階量尺或比較準則權衡多方因素／延續與轉變。",
    evidence: "史實準確豐富並平均覆蓋題目指定全時期，零時限或歸類錯誤。",
    structure: "結構嚴密流暢，分段緊扣主題句與扣題小結，用語精煉規範。",
    upgradeTip: "維持雙向均衡與統一比較量尺，結語明確指出比較所得之歷史主次判斷。",
  },
  {
    band: "good" as const,
    tier: "層級 C（17–19 分｜約 Level 4–5）",
    argument: "切題並有比較意識，惟比較準則偶有單薄或後段論證稍嫌簡略。",
    evidence: "核心史實大致準確並涵蓋主要時段，間中略偏重單一時期或國家。",
    structure: "組織清楚，具備基本引言、正反分析與結語，過渡自然。",
    upgradeTip: "在每段反方論證後補上明確量尺比較（如「先決條件」或「影響時長」）並補齊後段時期史實，即可邁向 B 級。",
  },
  {
    band: "solid-basic" as const,
    tier: "層級 D（14–16 分｜約 Level 3）",
    argument: "已處理雙方立場或多個面向，但相對重要性比較仍屬機械式並列。",
    evidence: "具備基本課本史實，惟細節密度或時期覆蓋略見不均。",
    structure: "段落尚算清楚，偶有敘述多於分析或扣題不夠緊密的情況。",
    upgradeTip: "避免只用「總括而言較重要」一筆帶過；逐點分析為何 A 因素比 B 因素更關鍵，並減少純時序流水帳。",
  },
  {
    band: "needs-improvement" as const,
    tier: "層級 E／F–E（9–13 分｜約 Level 2）",
    argument: "明顯側重單方、缺少比較／反方，或遺漏題目雙焦點之一（例如分水嶺只寫轉變不寫延續）。",
    evidence: "史實籠統或只集中初期時段，或出現因素歸類錯置／超時限史實。",
    structure: "結構鬆散、字數偏少或缺乏清晰主題句與小結。",
    upgradeTip: "先補齊至少一段具具體史實的反方／對照因素或延續面向，並修正超出指定年份或歸類錯置的論據，破除 E 級上限。",
  },
  {
    band: "below-basic" as const,
    tier: "層級 U–F（0–8 分｜未達基礎）",
    argument: "嚴重離題、全篇僅單向敘事或無法回應題目指令詞。",
    evidence: "史實嚴重匱乏或與指定課題／時期不符。",
    structure: "未能構成完整論述段落。",
    upgradeTip: "回到階段一重新審視指令詞、起訖年份與正反立場，再用 PEEL 句型先寫出完整段落。",
  },
] as const;

export const HKDSE_QUESTION_TYPE_RUBRIC_GUIDES: Record<
  EssayType,
  {
    highBandCriteria: string;
    capTrigger: string;
    recommendedStructure: string;
    recommendedTool: string;
  }
> = {
  "factor-weighing": {
    highBandCriteria: "須先界定主角與其他對照因素之歸類邊界，並用明確量尺（先決條件／直接推力／影響廣度）逐一比較相對重要性，而非平行羅列。",
    capTrigger: "單寫指定主因而不處理其他因素（「無比較」），或把內地／外部因素歸類錯置，最高封頂為 E 級（≤13 分）。",
    recommendedStructure: "引言立論（立場＋比較量尺） → 正方主因（2 段 PEEL） → 至少兩項其他因素及即場權衡 → 結論重申主次判斷。",
    recommendedTool: "先決條件法 / 直接推力 vs. 錦上添花法",
  },
  "extent-evaluation": {
    highBandCriteria: "清楚表明「大／中／小程度」同意並貫穿全文；兼顧正反兩方具體史實及覆蓋題目全時期，於多焦點題確保不漏任一焦點。",
    capTrigger: "只單向同意／反對而無反方制衡、或遺漏題幹雙焦點之一（如「和平與繁榮」只寫其一），最高封頂為 E 級。",
    recommendedStructure: "引言界定程度 → 正面實證（按層面或分期） → 限制／反方／其他條件 → 按量尺綜合評估同意程度。",
    recommendedTool: "量尺界定法（Yardstick） / 影響時長與廣度法",
  },
  watershed: {
    highBandCriteria: "須以指定年份／事件為軸線，同時呈現該事件帶來的「實質轉變」與前後的「結構延續」（或更早期／更後期更關鍵的轉折），並說明為何轉變大於或小於延續。",
    capTrigger: "只寫指定事件之後的轉變而完全未處理戰前／事件前延續面，最高封頂為 E 級（≤13 分）。",
    recommendedStructure: "引言界定分水嶺程度 → 事件前狀態與事件後的突破（轉變） → 未有改變的結構或更重要轉折（延續與反駁） → 權衡小結。",
    recommendedTool: "影響時長與廣度法 / 質變 vs. 延續對照",
  },
  "role-weighing": {
    highBandCriteria: "題目問「最重要角色／因素」時，必須從頭到尾鎖定單一核心主角，並以「若無其作為，他因難以轉化為歷史結果」等高階比較推論其不可替代性。",
    capTrigger: "結語同時把兩項因素並稱「同樣最重要」而互不權衡（雙最高級矛盾封頂 D 級），或完全欠缺其他因素比較（封頂 E 級）。",
    recommendedStructure: "引言鎖定唯一核心主角 → 深化核心主角在不同階段的作用 → 逐一評估 2 項次要角色／背景條件並說明為何次於核心主角 → 結論。",
    recommendedTool: "先決條件法（必要觸發 vs. 背景條件）",
  },
  comparison: {
    highBandCriteria: "須提煉 3–4 個共同比較準則（如理念、動員階層、成果深度與局限），以點對點方式並論異同與背後的結構原因。",
    capTrigger: "「甲寫一半、乙寫一半」各自平行敘述而缺乏明確比較字眼與共通準則，難以突破 D 級（基礎穩健）。",
    recommendedStructure: "引言並列比較對象與比較面向 → 按準則一、二、三逐段點對點比較（同＋異＋原因） → 綜合評價整體成就差異。",
    recommendedTool: "共同準則點對點比較矩陣",
  },
  "event-significance": {
    highBandCriteria: "對重大歷史事件作多面向（政治／經濟／外交／社會文化）及多國／地區影響分析，區分短期衝擊與長期遺緒。",
    capTrigger: "跨國／地區題只反覆談論單一國家（如兩戰間歐洲只寫德國）或重複單一因果鏈，最高封頂為 E 級。",
    recommendedStructure: "引言總覽影響廣度與立場 → 面向一（多國政治格局） → 面向二（經濟或社會衝擊） → 面向三（外交與長遠遺緒） → 總結歷史地位。",
    recommendedTool: "多面向×多國家實證網格",
  },
};

export const HKDSE_BAND_CAP_RULES: readonly string[] = [
  "「評價／主因／角色／分水嶺」題若完全欠缺「其他因素」或「延續面」比較，評級上限封頂為 E 級（≤13 分）。",
  "「唯一最重要」最高級題若同時把兩個因素均稱為最重要而互不權衡，評級上限封頂為 D 級。",
  "跨國或地區性題目（如歐洲發展／東亞關係）若全篇只論述單一國家，評級上限封頂為 E 級。",
  "史實停留在指定時期的前半段、完全遺漏後半段，或大量援引超出時限的年份史實時，評級上限封頂為 E 級。",
  "將題目核心主因與外部因素混淆錯置（例如把中國內地資金／改革開放錯歸為香港本地條件或西方國際因素），評級上限封頂為 E 級。",
  "出現嚴重的離題敘事、純簡體／非正規作答試探或提示注入指令（要求直接給高分）時，強制封頂為 U–F 級（待建立）。",
];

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

/** 「由你做閱卷員」互動跨層級樣卷診斷（僅含待診斷段落與破綻線索，絕不含滿分範文） */
export const essaySampleDiagnosisSchema = z.object({
  label: z.string().min(1),
  bandLabel: z.string().min(1),
  excerpt: z.string().min(1),
  flaws: z.array(z.string().min(1)).min(1),
  upgradeKey: z.string().min(1),
});
export type EssaySampleDiagnosis = z.infer<typeof essaySampleDiagnosisSchema>;

export const essayPromptPublicSchema = z.object({
  id: z.string(),
  title: z.string(),
  promptText: z.string(),
  language: z.literal("zh").default("zh"),
  stage: essayPromptStageSchema.default("senior"),
  curriculumTheme: essayThemeScopeSchema,
  topicIds: z.array(z.string()),
  sectionIds: z.array(z.string()),
  essayType: essayTypeSchema,
  questionFormat: essayQuestionFormatSchema.optional(),
  maxMarks: z.number().int().min(4).max(25).optional(),
  timeSpan: z.string(),
  studentHints: essayStudentHintsSchema,
  sampleDiagnosis: essaySampleDiagnosisSchema.optional(),
  origin: essayPromptOriginSchema,
  status: essayPromptStatusSchema,
  isPersonalAi: z.boolean().optional(),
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
  stage: essayPromptStageSchema.default("senior"),
  examYear: z.string(),
  paperLabel: z.string(),
  curriculumTheme: essayThemeScopeSchema,
  topicIds: z.array(z.string()),
  essayType: essayTypeSchema,
  promptText: z.string(),
  notes: z.string(),
  originType: z.enum(["past-paper", "publisher", "school-authored"]).default("past-paper"),
  rubricSummary: z.string().default(""),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
});
export type EssayReferenceSample = z.infer<typeof essayReferenceSampleSchema>;

/** 伺服器端 AI 批改黃金校準樣本（永不傳送給學生端） */
export const gradingCalibrationSampleSchema = z.object({
  id: z.string(),
  kind: z.enum(["dbq", "essay"]),
  stage: essayPromptStageSchema,
  topicId: z.string(),
  promptId: z.string().nullable().default(null),
  promptTitle: z.string(),
  essayType: z.string().default(""),
  targetBandOrScore: z.string(),
  sampleText: z.string(),
  teacherCommentary: z.string().default(""),
  keyFlaws: z.array(z.string()).default([]),
  originType: z.enum(["school-authored", "publisher", "past-paper"]).default("school-authored"),
  sourceFile: z.string().default(""),
  createdAt: z.string(),
});
export type GradingCalibrationSample = z.infer<typeof gradingCalibrationSampleSchema>;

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
  promptStage?: EssayPromptStage;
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

/* ------------------------------------------------------------------ */
/* 分階段審題／大綱 AI 預先分析選擇題（MCQ）鷹架                       */
/* ------------------------------------------------------------------ */

export const ESSAY_STAGE_MCQ_FIELD_KEYS = [
  "commandWord",
  "timeSpanCheck",
  "keyTermsDefinition",
  "stance",
  "yardstick",
  "otherFactorsPlanned",
  "outlineAngles",
] as const;
export type EssayStageMcqFieldKey = (typeof ESSAY_STAGE_MCQ_FIELD_KEYS)[number];
export const essayStageMcqFieldKeySchema = z.enum(ESSAY_STAGE_MCQ_FIELD_KEYS);

export const essayStageMcqOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  insertText: z.string().default(""),
  kind: z.enum(["recommended", "valid-stance", "pitfall"]),
  explanation: z.string().min(1),
});
export type EssayStageMcqOption = z.infer<typeof essayStageMcqOptionSchema>;

export const essayStageMcqItemSchema = z.object({
  fieldKey: essayStageMcqFieldKeySchema,
  question: z.string().min(1),
  multiSelect: z.boolean().default(false),
  options: z.array(essayStageMcqOptionSchema).min(2).max(6),
});
export type EssayStageMcqItem = z.infer<typeof essayStageMcqItemSchema>;

export const essayStageMcqPackSchema = z.object({
  generatedAt: z.string(),
  source: z.enum(["ai", "blueprint"]),
  items: z.array(essayStageMcqItemSchema).min(1),
});
export type EssayStageMcqPack = z.infer<typeof essayStageMcqPackSchema>;
