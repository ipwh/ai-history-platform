/**
 * 學生練習流程：組題、作答、看答案、看成績、重做錯題。
 *
 * 每次練習都會凍結當下的題目快照，之後重看結果內容一致。
 * 學生的答案不會傳送給 LLM。
 */
import {
  practiceSetupSchema,
  QUESTION_TYPE_LABELS,
  type AdaptiveStarEntry,
  type AiGrading,
  type AssembledPractice,
  type Difficulty,
  type PracticeResult,
  type PracticeSession,
  type PracticeSetupInput,
  type Question,
  type QuestionFeedback,
  type QuestionType,
  type StudentQuestion,
  type StudyPrescription,
} from "../../lib/types";
import { ensureBootstrap } from "../seed";
import { ensureLearner, getLearnerProgress } from "../repositories/learners";
import { ApiRouteError } from "../http";
import { getServerConfig } from "../config";
import { reserveAiOperation } from "./ai-limits";
import { getBlocksByIds } from "../repositories/materials";
import { createDuplicateTracker } from "../llm/question-dedupe";
import {
  createSession,
  getAttempt,
  getSession,
  getSessionAdaptivePool,
  getSessionNotice,
  getSessionQuestions,
  listAttempts,
  listWrongAttempts,
  markSessionCompleted,
  saveAttempt,
  updateAdaptiveSessionState,
  type WrongAttemptRef,
} from "../repositories/practice";
import { getQuestion, listQuestions } from "../repositories/questions";
import { expandSectionIds, getTopic, sectionTitleMap } from "../repositories/topics";
import { getReviewQueue } from "./learning-loop";
import { toStudentQuestions } from "../../lib/student-question";
import {
  calculateAccuracy,
  gradeSubmittedAnswer,
  truncatesStandardAnswer,
  type GradeOutcome,
} from "./grading";
import { gradeWithAi } from "./ai-grading";
import { generateQuestions } from "./question-service";
import { checkQuestionDeliverable } from "./question-servability";
import { studentExcerptIsVisible } from "./source-visibility";
import {
  classifyExplanation,
  isHeldByExplanationPolicy,
  type ExplanationHoldPolicy,
} from "../quality/explanation-quality";

/**
 * 依「解釋未達標」政策過濾可派發的題目。
 *
 * 只在政策不是 `off` 時才計算分類（分類雖然便宜，但每次組題都要對全部候選題跑一次）。
 * 這是**產品政策**而不是品質判斷：分類只說明解釋的形態（佔位／只列答案），
 * 是否因此不派給學生由 `EXPLANATION_HOLD_POLICY` 決定，預設維持現行行為。
 *
 * 範圍限制（刻意）：只套用於**新練習的題庫組題**。重做錯題（`mode = "wrong-only"`）
 * 不會套用，因為那些題目學生已經作答並看過同一段解釋，中途抽起只會令流程中斷，
 * 對「避免學生看到無法學習的解釋」沒有幫助。
 */
export function filterByExplanationPolicy<T extends Question>(
  questions: T[],
  policy: ExplanationHoldPolicy,
): T[] {
  if (policy === "off") return questions;
  return questions.filter((question) => {
    const explanationClass = classifyExplanation({
      explanation: question.explanation,
      correctAnswer: question.correctAnswer,
      acceptedAnswers: question.acceptedAnswers,
      options: question.options,
      hasHumanReview: false,
    }).class;
    return !isHeldByExplanationPolicy(explanationClass, policy);
  });
}

export class PracticeServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "PracticeServiceError";
    this.status = status;
  }
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/**
 * 位置標籤會隨選項次序改變而失效；舊題目可能仍使用這種寫法。
 * 新題目則由出題提示禁止使用位置標籤。
 */
function explanationUsesOptionLabels(explanation: string): boolean {
  return /(?:選項\s*[A-DＡ-Ｄ]|[A-DＡ-Ｄ]\s*選項)/i.test(explanation);
}

/**
 * 打亂選擇題的選項次序。
 * 題庫及 AI 生成都習慣把正確答案放在第一個選項，若沿用原本次序，
 * 學生每次選 A 就會答對大部分題目。標準答案以文字儲存，打亂選項不影響評分。
 */
function shuffleQuestionOptions(question: Question): Question {
  if (
    question.questionType !== "mc" ||
    question.options.length < 2 ||
    explanationUsesOptionLabels(question.explanation)
  ) {
    return question;
  }
  return { ...question, options: shuffle(question.options) };
}

function getCompleteSessionQuestions(session: PracticeSession): Question[] {
  const questions = getSessionQuestions(session.id);
  if (questions.length === 0 || (!session.adaptive && questions.length !== session.questionCount)) {
    throw new PracticeServiceError(
      "這次練習的題目資料不完整，暫時無法顯示。請返回課題頁重新開始練習。",
      409,
    );
  }
  return questions;
}

function difficultyForStar(star: number): Difficulty {
  if (star <= 2) return "basic";
  if (star === 3) return "advanced";
  return "challenge";
}

function pickAdaptiveCandidate(
  pool: Question[],
  targetDifficulty: Difficulty,
  usedIds: Set<string>,
): { picked: Question | null; remaining: Question[] } {
  const available = pool.filter((q) => !usedIds.has(q.id));
  if (available.length === 0) return { picked: null, remaining: [] };
  const exact = available.find((q) => q.difficulty === targetDifficulty);
  const picked = exact ?? available[0];
  return {
    picked,
    remaining: available.filter((q) => q.id !== picked.id),
  };
}

export function buildStudyPrescription(input: {
  session: PracticeSession;
  feedback: QuestionFeedback[];
  questions: Question[];
}): StudyPrescription {
  const { session, feedback, questions } = input;
  const graded = feedback.filter((f) => f.autoGraded);
  const correct = graded.filter((f) => f.isCorrect === true).length;
  const wrongFeedbacks = feedback.filter((f) => f.isCorrect === false);
  const weakKnowledgePoints = Array.from(
    new Set(wrongFeedbacks.map((f) => f.knowledgePoint).filter(Boolean)),
  ).slice(0, 4);

  const accuracy = graded.length > 0 ? Math.round((correct / graded.length) * 100) : null;
  const strategies: string[] = [];

  const qById = new Map(questions.map((q) => [q.id, q]));
  const wrongSkills = wrongFeedbacks
    .map((f) => qById.get(f.questionId)?.skill)
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  if (wrongSkills.some((s) => s.includes("次序"))) {
    strategies.push("以「時間軸筆記」重新標記本課題關鍵年份與事件先後次序，避免倒果為因。");
  }
  if (wrongSkills.some((s) => s.includes("資料") || s.includes("歸納"))) {
    strategies.push("重溫「課題事件脈絡卡」的直接與深層原因拆解，練習先找證據再下結論。");
  }
  if (weakKnowledgePoints.length >= 2) {
    strategies.push(
      `建議使用「雙欄對照表」整理「${weakKnowledgePoints[0]}」與「${weakKnowledgePoints[1]}」的背景、人物與結果差異。`,
    );
  } else if (weakKnowledgePoints.length === 1) {
    strategies.push(
      `先到「課題知識梳理中心」或向「AI 歷史學伴」追問「${weakKnowledgePoints[0]}」的核心脈絡，再重做錯題。`,
    );
  }

  if (session.adaptive && (session.starHistory?.length ?? 0) > 0) {
    const maxStar = Math.max(...session.starHistory!.map((h) => h.star));
    const endStar = session.currentStar ?? 3;
    strategies.push(
      `自適應難度軌跡：最高達 ${maxStar}★，結束於 ${endStar}★。建議先穩固答錯的星級知識點，再挑戰高星難題。`,
    );
  }

  if (strategies.length === 0) {
    strategies.push("表現紮實！可前往「資料回應題（DBQ）工作坊」或「論述自學」進階訓練文字組織與史料運用。");
  }

  const headline =
    accuracy === null
      ? "練習溫習建議"
      : accuracy >= 80
        ? "表現出色・可向高階思維進發"
        : accuracy >= 50
          ? "基礎尚穩・建議針對錯題補漏"
          : "先梳理脈絡・再進行重溫練習";

  const summary =
    weakKnowledgePoints.length > 0
      ? `今次主要失分集中於「${weakKnowledgePoints.join("」、「")}」。建議依下方溫習處方先釐清概念，再重溫錯題。`
      : "今次練習未見明顯弱項知識點，建議保持間隔重溫節奏並嘗試 DBQ／論述應用。";

  return {
    headline,
    summary,
    weakKnowledgePoints,
    strategies,
    suggestedStudyTopicId: session.topicId,
  };
}

export function buildFeedback(
  question: Question,
  answer: string,
  attempt: {
    autoGraded: boolean;
    isCorrect: boolean | null;
    aiGrading?: AiGrading | null;
  } | null,
  sourceFromOcr = false,
  reviewFlag: "uncertain-answer" | null = null,
  aiLimitReached = false,
): QuestionFeedback {
  // 教材節錄只在來源文件已確認可向學生發布時才顯示（見 sourceExcerptIsStudentVisible）
  const excerptVisible = sourceExcerptIsStudentVisible(question);

  return {
    questionId: question.id,
    answer,
    autoGraded: attempt?.autoGraded ?? true,
    isCorrect: attempt?.isCorrect ?? null,
    correctAnswer: question.correctAnswer,
    acceptedAnswers: question.acceptedAnswers,
    explanation: question.explanation,
    knowledgePoint: question.knowledgePoint,
    gradingPoints: question.gradingPoints,
    sourceExcerpt: excerptVisible ? question.sourceExcerpt : null,
    sourceLocation: excerptVisible ? question.sourceLocation : null,
    sourceBlockIds: excerptVisible ? question.sourceBlockIds : [],
    sourceWithheld: !excerptVisible,
    sourceFromOcr,
    aiGrading: attempt?.aiGrading ?? null,
    reviewFlag,
    aiLimitReached,
  };
}

/** 檢查題目的教材依據是否包含 OCR 辨識文字（介面會提示教師核對） */
function questionUsesOcr(question: Question): boolean {
  if (question.sourceBlockIds.length === 0) return false;
  try {
    return getBlocksByIds(question.sourceBlockIds).some(
      (block) => block.extractionMethod === "ocr",
    );
  } catch {
    return false;
  }
}

/**
 * 這條題目的教材節錄是否「可向學生顯示」。
 *
 * 實作已移至 `source-visibility.ts`（學生端回饋與教師端覆核清單共用同一個判定，
 * 避免兩邊政策不一致）。保留此名稱以免既有呼叫端及測試失效。
 */
export function sourceExcerptIsStudentVisible(question: Question): boolean {
  return studentExcerptIsVisible(question);
}

/**
 * 這個答案是否需要交給 AI 批改（與 gradeWithAiIfNeeded 的判斷一致）。
 * 用來決定是否要保留 AI 用量額度：已答對的填充題不會呼叫模型，毋須消耗額度；
 * 未接上真正的 provider（示範模式）時亦不會呼叫模型，同樣不應消耗額度。
 */
function needsAiGrading(question: Question, outcome: GradeOutcome): boolean {
  if (!getServerConfig().llm.gradingEnabled) return false;
  if (question.questionType === "mc") return false;
  if (question.questionType === "fill" && outcome.isCorrect === true) return false;
  return true;
}

/**
 * 需要時以 AI 按語意批改答案：
 *   - 填充題只在逐字比對不合格時嘗試（已答對就毋須再花時間及費用）
 *   - 選擇題不適用
 */
async function gradeWithAiIfNeeded(
  question: Question,
  topicId: string,
  answer: string,
  outcome: GradeOutcome,
  sessionId: string,
): Promise<AiGrading | null> {
  if (question.questionType === "mc") return null;
  if (question.questionType === "fill" && outcome.isCorrect === true) return null;

  const topic = getTopic(topicId);
  return gradeWithAi({
    question,
    topicTitle: topic?.title ?? "",
    topicId,
    sessionId,
    studentAnswer: answer,
  });
}

/**
 * 由練習快照收集需要重做的錯題。
 * 即時生成的題目只存在於練習快照內，因此不可依賴題庫查詢。
 *
 * 題庫題目仍以快照內容重做（凍結試卷是學生當時看到的試卷，撤回不會追溯改寫），
 * 但**現行**的「待教師確認」標記必須尊重：題目在派發後才被隔離時，即使快照仍留有
 * 當初的版本，也不會再次派給學生。
 */
function collectQuestionsFromWrongAttempts(
  wrongAttempts: WrongAttemptRef[],
  sectionIds: string[],
  questionTypes: QuestionType[],
): { questions: Question[]; withheldForReview: number } {
  const snapshotCache = new Map<string, Question[]>();
  const bankCache = new Map<string, Question | null>();
  const selectedSectionIds = new Set(sectionIds);
  const collected = new Map<string, Question>();
  let withheldForReview = 0;

  for (const attempt of wrongAttempts) {
    if (collected.has(attempt.questionId)) continue;
    let snapshot = snapshotCache.get(attempt.sessionId);
    if (snapshot === undefined) {
      snapshot = getSessionQuestions(attempt.sessionId);
      snapshotCache.set(attempt.sessionId, snapshot);
    }
    const question = snapshot.find((item) => item.id === attempt.questionId);
    if (!question) continue;
    if (!selectedSectionIds.has(question.sectionId)) continue;
    if (!questionTypes.includes(question.questionType)) continue;

    let bank = bankCache.get(question.id);
    if (bank === undefined) {
      bank = getQuestion(question.id) ?? null;
      bankCache.set(question.id, bank);
    }
    if (bank?.teacherConfirmationRequired) {
      withheldForReview += 1;
      continue;
    }
    // 題庫題目若已更新並發布新版本，重做錯題時優先採用最新已發布版本，避免重派舊錯答案。
    const effective = bank && bank.status === "published" ? bank : question;
    // 不可派給學生的題目（多個空格只有一個答案、選項失效、正確選項明顯最長等）不再派
    if (!checkQuestionDeliverable(effective).ok) continue;
    collected.set(effective.id, effective);
  }

  return { questions: [...collected.values()], withheldForReview };
}

/** 把題目數量平均分配到各分節，確保每個揀選的主題都有題目 */
export function distributeQuestionCount(total: number, sectionIds: string[]): Map<string, number> {
  const allocation = new Map<string, number>();
  if (sectionIds.length === 0) return allocation;

  const base = Math.floor(total / sectionIds.length);
  let remainder = total % sectionIds.length;
  sectionIds.forEach((sectionId) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    const count = base + extra;
    if (count > 0) allocation.set(sectionId, count);
  });
  return allocation;
}

/**
 * 找出「有分配到題目、但最終沒有可用題目」的分節。
 *
 * 題目數量少於所選分節時，部分分節本來就不會分配到題目（例如選了 18 個分節、
 * 只要求 10 題），它們並非教材不足，不應計入「未能出題」的提示。
 */
export function countUnproductiveSections(
  allocation: Map<string, number>,
  sectionsWithQuestions: Iterable<string>,
): string[] {
  const produced = new Set(sectionsWithQuestions);
  return [...allocation.keys()].filter((sectionId) => !produced.has(sectionId));
}

interface SectionGenerationOutcome {
  sectionId: string;
  generated: Awaited<ReturnType<typeof generateQuestions>> | null;
  error: unknown;
}

/** 依分節平行生成題目，個別分節失敗不會影響其他分節 */
async function generateForSections(options: {
  topicId: string;
  allocation: Map<string, number>;
  questionTypes: QuestionType[];
  difficulty: Difficulty;
  /** 已用過的答案：補題時提示生成器改出其他史實，避免同一題被改寫後再次出現 */
  avoidAnswers?: string[];
}): Promise<SectionGenerationOutcome[]> {
  return Promise.all(
    [...options.allocation.entries()].map(async ([sectionId, count]) => {
      try {
        const generated = await generateQuestions({
          topicId: options.topicId,
          sectionIds: [sectionId],
          questionTypes: options.questionTypes,
          difficulty: options.difficulty,
          questionCount: count,
          // 多要求 1–2 題作備用：真實模型偶爾寫出違規題幹，多出的題目可補上，
          // 避免「一題不合格」令整節沒有題目（見 GenerateOptions.overGenerate）。
          // 只要求 1 題時多要 1 題（已是兩倍機會）；要求 2 題以上則多要 2 題。
          overGenerate: count <= 1 ? 1 : 2,
          // 補題由呼叫端（generatePracticeQuestions）跨分節處理：它可以在其他分節
          // 重新分配題數，比在單一分節內重試更有機會補足，因此這裡停用內層補題，
          // 避免內外兩層補題相乘而令學生等得太久。
          topUpRounds: 0,
          persist: false,
          allowBankDuplicates: true,
          requestType: "question-instant",
          // 學生自行觸發：教材來源只可取用已確認可向學生發布的內容（fail-closed）
          audience: "student",
          avoidAnswers: options.avoidAnswers,
        });
        return { sectionId, generated, error: null };
      } catch (error) {
        console.warn("[practice] 即時生成題目失敗", sectionId, error);
        return { sectionId, generated: null, error };
      }
    }),
  );
}

/**
 * 依所選分節即時生成題目（每題都必須有教材依據）。
 *
 * 先把題數平均分配到各分節，確保每個揀選的主題都有題目；
 * 若個別分節因教材內容不足而未能出題，會再由其他分節補足題數，
 * 盡量做到「選 N 題就拿到 N 題」。
 */
async function generatePracticeQuestions(options: {
  topicId: string;
  sectionIds: string[];
  questionTypes: QuestionType[];
  difficulty: Difficulty;
  questionCount: number;
}): Promise<{ questions: Question[]; notices: string[]; diagnostics: string[] }> {
  const allocation = distributeQuestionCount(options.questionCount, options.sectionIds);
  const outcomes = await generateForSections({
    topicId: options.topicId,
    allocation,
    questionTypes: options.questionTypes,
    difficulty: options.difficulty,
  });

  const notices: string[] = [];
  /**
   * 生成過程的說明（重寫次數、丟棄題數、補題輪數、provider 回退、教師確認）：
   * 只寫入伺服器日誌供教師排查，不會交給學生。學生只看得到練習的組成
   * （題數、題型、難度），作答頁因此不會出現「系統正在怎樣出題」的文字。
   */
  const diagnostics: string[] = [];
  const questions: Question[] = [];
  const used = createDuplicateTracker();
  const sectionsWithQuestions = new Set<string>();
  let usedDemoFallback = false;
  let firstError: unknown = null;
  // 已暫緩自動發布（待教師確認）而被抽起的題數。
  // 必須在 `collect` 第一次被呼叫**之前**宣告，否則 `collect` 內的 `withheld += 1`
  // 會擲出 TDZ ReferenceError，令整次練習以 500 失敗（而不是抽起該題）。
  let withheld = 0;

  const collect = (results: SectionGenerationOutcome[]): number => {
    let added = 0;
    for (const outcome of results) {
      if (outcome.generated === null) {
        firstError = firstError ?? outcome.error;
        continue;
      }
      usedDemoFallback = usedDemoFallback || outcome.generated.usedDemoFallback;
      if (outcome.generated.notice !== null) diagnostics.push(outcome.generated.notice);
      for (const question of outcome.generated.questions) {
        // 跨分節、跨呼叫的去重（見 question-dedupe.ts）：舊版只比對題幹完全相同的字串，
        // 令「同一教材依據、同一答案、題幹略作改寫」的題目同時出現在一份練習之中；
        // 填充題更進一步按答案去重（同一份練習不出兩條答案相同的填充題）。
        if (used.isDuplicate(question)) continue;
        // 已見過的題目（包括下面抽起的未確定題目）一律記錄，補題時才不會重複計算，
        // 亦會透過 avoidAnswers 提示模型改出其他答案。
        used.add(question);
        // Sprint 7.9：品質閘門判定「未確定」（仍待教師確認）的題目不提供給學生；
        // 其他題目照常進行，未確定的題目只影響它自己（見 withheld 計數）。
        if (question.teacherConfirmationRequired) {
          withheld += 1;
          continue;
        }
        questions.push(question);
        sectionsWithQuestions.add(outcome.sectionId);
        added += 1;
      }
    }
    return added;
  };

  collect(outcomes);

  // 由已成功出題的分節補足不足的題數，最多三輪；**同一輪沒有進展不會立即停止**，
  // 連續兩輪都沒有新題目才放棄——真實模型每一輪的選材有隨機性，2026-10-20 正式環境
  // 就出現「第一次補題剛好重複同一批史實」而令學生選 10 題只拿到 5 題
  // （單獨重跑同一請求即可補回 4 題）。
  //
  // 補題的第二輪起會把「完全出不到題目」的分節也納入（機會均等），因為單次生成
  // 失敗往往只是模型寫壞了一題，再試一次多數可以交出題目。
  let missing = options.questionCount - questions.length;
  const emptySectionIds = countUnproductiveSections(allocation, sectionsWithQuestions);
  let noGainRounds = 0;
  for (let round = 0; round < 3 && missing > 0; round += 1) {
    const fallbackSections =
      round === 0 ? [...sectionsWithQuestions] : [...sectionsWithQuestions, ...emptySectionIds];
    if (fallbackSections.length === 0) break;
    const before = questions.length;
    const topUp = await generateForSections({
      topicId: options.topicId,
      allocation: distributeQuestionCount(missing, fallbackSections),
      questionTypes: options.questionTypes,
      difficulty: options.difficulty,
      avoidAnswers: used.usedAnswers(),
    });
    collect(topUp);
    missing = options.questionCount - questions.length;
    noGainRounds = questions.length === before ? noGainRounds + 1 : 0;
    if (noGainRounds >= 2) break;
  }

  if (questions.length === 0) {
    // 詳細原因（例如教材不足以出題）只記錄在伺服器日誌，學生端只顯示可行動的建議
    const reason = firstError instanceof Error ? firstError.message : "";
    if (reason.length > 0) console.warn("[practice] 即時生成題目失敗原因", reason);
    // 教材授權閘門造成的失敗值得如實告知學生原因（不是「題目不足」，而是教材尚未開放），
    // 否則學生只會不斷重試同一分節而不知道要聯絡教師。
    if (reason.includes("尚未開放學生使用")) {
      throw new PracticeServiceError(reason, 409);
    }
    throw new PracticeServiceError(
      "未能為所選主題生成題目。請試試其他主題、減少題目數量，或改用「使用題庫題目」。",
      502,
    );
  }

  console.info(
    `[practice] 已準備 ${questions.length} 題（${usedDemoFallback ? "本地示範生成" : "AI 生成"}）。`,
  );

  // 只列出「有分配到題目、但最終沒有可用題目」的分節；題目數量少於所選分節時，
  // 沒有分配到題目的分節並非教材不足，不應計入這個提示（否則 18 個分節、10 題時
  // 會誤報「15 個主題未能出題」）。
  const emptySections = countUnproductiveSections(allocation, sectionsWithQuestions);
  if (emptySections.length > 0) {
    notices.push(`有 ${emptySections.length} 個所選主題暫時沒有題目。`);
  }
  if (missing > 0) {
    notices.push(`這次練習共 ${questions.length} 題（原定 ${options.questionCount} 題）。`);
  }
  if (withheld > 0) {
    diagnostics.push(`有 ${withheld} 條題目的品質檢查有未確定項目，已抽起並交教師確認。`);
  }

  return { questions, notices: [...new Set(notices)], diagnostics };
}

/**
 * 組題並建立練習記錄。
 * 出題方式：
 *   bank（預設）：先使用題庫（示範題／教師已發布題目），不足時才即時生成。
 *   ai：依所選分節即時生成有教材依據的題目，讓學生揀選主題後由 AI 出題。
 */
/**
 * 練習組題去重：避免在同一場練習中同時選中兩條重複或幾乎重複考同一答案的題目
 * （例如課題6 基礎場「亞洲及非洲」與「在亞洲及非洲廣設殖民地」）。
 * 選擇題只有在「答案包含重疊」且「題幹高度相似（二字片段重疊 ≥ 0.4）」時才判定為重複，
 * 避免誤殺同一知識點但提問角度不同的題目。
 */
function mcStemBigramOverlap(left: string, right: string): number {
  const grams = (text: string): Set<string> => {
    const clean = text.normalize("NFKC").replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, "").toLowerCase();
    const out = new Set<string>();
    for (let i = 0; i + 2 <= clean.length; i += 1) {
      out.add(clean.slice(i, i + 2));
    }
    return out;
  };
  const a = grams(left);
  const b = grams(right);
  if (a.size === 0 || b.size === 0) return 0;
  const smaller = a.size <= b.size ? a : b;
  const larger = smaller === a ? b : a;
  let shared = 0;
  for (const gram of smaller) {
    if (larger.has(gram)) shared += 1;
  }
  return shared / smaller.size;
}

export function dedupePracticeQuestions<
  T extends Pick<
    Question,
    "id" | "questionType" | "question" | "correctAnswer" | "sourceBlockIds" | "sourceExcerpt"
  >,
>(candidates: readonly T[], existing: readonly T[] = []): T[] {
  const tracker = createDuplicateTracker();
  const seenIds = new Set<string>();
  const mcEntries: { answerNorm: string; stem: string }[] = [];

  const register = (q: T) => {
    seenIds.add(q.id);
    tracker.add(q);
    if (q.questionType === "mc") {
      const norm = q.correctAnswer.normalize("NFKC").replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, "").toLowerCase();
      if (norm.length >= 4) mcEntries.push({ answerNorm: norm, stem: q.question });
    }
  };

  for (const item of existing) register(item);

  const accepted: T[] = [];
  for (const candidate of candidates) {
    if (seenIds.has(candidate.id)) continue;
    if (tracker.isDuplicate(candidate)) continue;
    if (candidate.questionType === "mc") {
      const norm = candidate.correctAnswer.normalize("NFKC").replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, "").toLowerCase();
      if (
        norm.length >= 4 &&
        mcEntries.some(
          (prev) =>
            (prev.answerNorm.includes(norm) || norm.includes(prev.answerNorm)) &&
            mcStemBigramOverlap(prev.stem, candidate.question) >= 0.25,
        )
      ) {
        continue;
      }
    }
    register(candidate);
    accepted.push(candidate);
  }
  return accepted;
}

export async function createPractice(setup: PracticeSetupInput): Promise<AssembledPractice> {
  ensureBootstrap();
  const parsed = practiceSetupSchema.parse(setup);
  ensureLearner(parsed.learnerId);

  // 一鍵跨課題／單課題「到期錯題重溫」快捷路徑
  if (parsed.mode === "review-due") {
    const scopedTopicId = parsed.topicId === "mixed" ? undefined : parsed.topicId;
    const queue = getReviewQueue(parsed.learnerId, { topicId: scopedTopicId });
    const dueQuestions: Question[] = [];
    for (const item of queue.dueItems) {
      if (dueQuestions.length >= parsed.questionCount) break;
      const q = getQuestion(item.questionId);
      if (
        q &&
        q.status === "published" &&
        !q.teacherConfirmationRequired &&
        checkQuestionDeliverable(q).ok
      ) {
        dueQuestions.push(shuffleQuestionOptions(q));
      }
    }
    if (dueQuestions.length === 0) {
      throw new PracticeServiceError(
        "目前沒有到期需要重溫的題目。可前往課題首頁展開新練習。",
        409,
      );
    }
    const effectiveTopicId = scopedTopicId ?? dueQuestions[0].topicId;
    const effectiveSections = Array.from(new Set(dueQuestions.map((q) => q.sectionId)));
    const effectiveTypes = Array.from(new Set(dueQuestions.map((q) => q.questionType)));
    const notice = `這次練習彙整了 ${dueQuestions.length} 條到期需要鞏固的重溫題目。`;
    const session = createSession({
      learnerId: parsed.learnerId,
      topicId: effectiveTopicId,
      sectionIds: effectiveSections,
      questionTypes: effectiveTypes,
      difficulty: parsed.difficulty,
      mode: "review-due",
      sourceSessionId: null,
      origin: "bank",
      questions: dueQuestions,
      notice,
    });
    return {
      session,
      questions: toStudentQuestions(dueQuestions),
      notice,
    };
  }

  const topic = getTopic(parsed.topicId);
  if (!topic) throw new PracticeServiceError("找不到指定的課題", 404);
  // 未發布的課題不得建立新練習：若練習仍可建立，學生便可直接以 topicId 繞過
  // 課程發布狀態取得題目及 AI 額度。
  if (!topic.published) throw new PracticeServiceError("找不到指定的課題", 404);

  const sectionIds = expandSectionIds(topic.id, parsed.sectionIds);
  if (sectionIds.length === 0) throw new PracticeServiceError("找不到指定的分節", 404);

  const notices: string[] = [];
  let selected: Question[] = [];
  let origin: AssembledPractice["session"]["origin"] = "bank";

  // 5 題自適應快測（答對升星、答錯降星，固定為選擇題）
  if (parsed.adaptive) {
    const startStar = parsed.startingStar ?? 3;
    const startDifficulty = difficultyForStar(startStar);
    const holdPolicy = getServerConfig().explanationHoldPolicy;
    const bankPool = shuffle(
      filterByExplanationPolicy(
        listQuestions({
          topicId: topic.id,
          sectionIds,
          questionTypes: ["mc"],
          statuses: ["published"],
        }).filter((item) => !item.teacherConfirmationRequired && checkQuestionDeliverable(item).ok),
        holdPolicy,
      ),
    );

    let pool: Question[] = [...bankPool];
    if (parsed.questionSource === "ai" || pool.length < 5) {
      try {
        reserveAiOperation(parsed.learnerId, "generation");
        const generated = await generateQuestions({
          topicId: topic.id,
          sectionIds,
          questionTypes: ["mc"],
          difficulty: startDifficulty,
          questionCount: Math.max(5, 8 - pool.length),
          overGenerate: 2,
          topUpRounds: 0,
          requestType: "question-instant",
          audience: "student",
          persist: false,
        });
        const deliverable = generated.questions.filter(
          (q) => !q.teacherConfirmationRequired && checkQuestionDeliverable(q).ok,
        );
        if (deliverable.length > 0) {
          pool = parsed.questionSource === "ai" ? [...deliverable, ...pool] : [...pool, ...deliverable];
          origin = "generated";
        }
      } catch (err) {
        if (pool.length === 0) {
          if (err instanceof ApiRouteError && err.status === 429) {
            throw err;
          }
          throw new PracticeServiceError(
            "此分節暫時沒有足夠選擇題進行自適應快測，請改用標準練習或選擇其他主題。",
            409,
          );
        }
      }
    }

    if (pool.length === 0) {
      throw new PracticeServiceError(
        "此分節暫時沒有可用選擇題進行自適應快測，請先選擇其他分節或改用標準練習。",
        409,
      );
    }

    const preparedPool = pool.slice(0, 15).map(shuffleQuestionOptions);
    const { picked: firstQuestion, remaining } = pickAdaptiveCandidate(
      preparedPool,
      startDifficulty,
      new Set(),
    );
    if (!firstQuestion) {
      throw new PracticeServiceError("未能準備自適應快測題目。", 409);
    }
    const targetCount = Math.min(5, 1 + remaining.length);
    const notice = `⚡ 5 題自適應快測：從 ${startStar}★ 起步，答對自動提升難度、答錯調低穩固基礎。`;
    const session = createSession({
      learnerId: parsed.learnerId,
      topicId: topic.id,
      sectionIds,
      questionTypes: ["mc"],
      difficulty: startDifficulty,
      mode: "standard",
      sourceSessionId: null,
      origin,
      questions: [firstQuestion],
      questionCount: targetCount,
      adaptive: true,
      currentStar: startStar,
      adaptivePool: remaining,
      notice,
    });
    return {
      session,
      questions: toStudentQuestions([firstQuestion]),
      notice,
    };
  }

  if (parsed.mode === "wrong-only") {
    const wrongAttempts = listWrongAttempts({
      learnerId: parsed.learnerId,
      topicId: topic.id,
      sourceSessionId: parsed.sourceSessionId,
    });
    if (wrongAttempts.length === 0) {
      throw new PracticeServiceError(
        "目前沒有找到需要重做的錯題。請先完成一次練習，或選擇「完整練習」。",
        409,
      );
    }
    const wrongSelection = collectQuestionsFromWrongAttempts(
      wrongAttempts,
      sectionIds,
      parsed.questionTypes,
    );
    selected = shuffle(wrongSelection.questions).slice(0, parsed.questionCount);
    if (selected.length === 0) {
      throw new PracticeServiceError(
        wrongSelection.withheldForReview > 0
          ? "之前的錯題中，有題目正等待教師確認，暫時不能重做。請選擇「完整練習」或稍後再試。"
          : "之前的錯題不在這次選擇的主題內，請改選其他主題後再試。",
        409,
      );
    }
    if (wrongSelection.withheldForReview > 0) {
      notices.push(
        `有 ${wrongSelection.withheldForReview} 條錯題正等待教師確認，這次暫時不會提供重做。`,
      );
    }
    notices.push("這次練習只包含你之前答錯或標記需要重溫的題目。");
  } else if (parsed.questionSource === "ai") {
    // AI 用量上限：在呼叫模型之前先保留額度，超過上限即回 429（不會先花費再拒絕）
    reserveAiOperation(parsed.learnerId, "generation");
    const generated = await generatePracticeQuestions({
      topicId: topic.id,
      sectionIds,
      questionTypes: parsed.questionTypes,
      difficulty: parsed.difficulty,
      questionCount: parsed.questionCount,
    });
    // 即時生成的題目同樣要通過最後的結構安全網（與題庫路徑一致）：生成流程雖然
    // 已驗證，但排版類缺陷（例如選項以 i／ii 指涉題幹卻沒有標示）仍可能漏網。
    const servableGenerated = generated.questions.filter(
      (question) => checkQuestionDeliverable(question).ok,
    );
    selected = shuffle(servableGenerated).slice(0, parsed.questionCount);
    if (servableGenerated.length < generated.questions.length) {
      console.info(
        `[practice] 有 ${generated.questions.length - servableGenerated.length} 條即時生成的題目未達派題要求，已略過。`,
      );
    }
    origin = "generated";
    // 學生只看到這份練習的組成（題數、題型、難度）；生成過程只留在伺服器日誌。
    notices.push(...generated.notices);
    for (const diagnostic of generated.diagnostics) {
      console.info("[practice] 生成說明（不顯示給學生）", diagnostic);
    }
  } else {
    const holdPolicy = getServerConfig().explanationHoldPolicy;
    const bankAll = filterByExplanationPolicy(
      listQuestions({
        topicId: topic.id,
        sectionIds,
        questionTypes: parsed.questionTypes,
        statuses: ["published"],
        // Sprint 7.9：閘門判定未確定、仍待教師確認的題目不會進入學生練習，
        // 即使資料庫中因舊資料或人為操作而仍是 published。
      }).filter(
        (item) => !item.teacherConfirmationRequired && checkQuestionDeliverable(item).ok,
      ),
      // 解釋未達標是否暫緩派發由 EXPLANATION_HOLD_POLICY 決定（預設 off = 不影響）
      holdPolicy,
    );

    const sameDifficulty = shuffle(bankAll.filter((item) => item.difficulty === parsed.difficulty));
    selected = sameDifficulty.slice(0, parsed.questionCount);

    /**
     * 以即時生成補足題目（只用於題庫不足時）。
     *
     * 會先保留 AI 用量：這條路徑以往不受用量上限約束，令學生在題庫練習中可無限觸發
     * 模型呼叫；現在與「AI 即時生成」模式一致，達到上限時如實告知並沿用題庫結果。
     */
    const topUpWithGeneration = async (missing: number): Promise<void> => {
      try {
        reserveAiOperation(parsed.learnerId, "generation");
      } catch (error) {
        if (error instanceof ApiRouteError && error.status === 429) {
          console.info("[practice] AI 出題次數已達上限，這次未有即時生成額外題目。");
          return;
        }
        throw error;
      }

      try {
        const generated = await generateQuestions({
          topicId: topic.id,
          sectionIds,
          questionTypes: parsed.questionTypes,
          difficulty: parsed.difficulty,
          questionCount: missing,
          overGenerate: 2,
          // 見 generateForSections：題庫練習的補題由呼叫端逐次再要，不在單次生成內重試
          topUpRounds: 0,
          requestType: "question-instant",
          // 學生自行觸發：教材來源只可取用已確認可向學生發布的內容（fail-closed）
          audience: "student",
          // 不把未經獨立驗證的學生即時補題默默寫入共用題庫
          persist: false,
        });
        // 品質閘門判定「未確定」（仍待教師確認）的題目不得交付學生：這條路徑以往
        // 直接採用生成結果，會把「自動發布已暫緩」的題目寫進練習快照，令它繞過
        // 三條發布路徑的關卡（見 question-service 及 0020 migration）。
        const deliverable = dedupePracticeQuestions(
          generated.questions.filter(
            (question) =>
              !question.teacherConfirmationRequired && checkQuestionDeliverable(question).ok,
          ),
          selected,
        );
        const heldCount = generated.questions.length - deliverable.length;
        if (deliverable.length > 0) {
          // 生成時會超額產生（overGenerate），因此必須截回學生要求的題數，
          // 否則會出現「要求 5 題卻交付 7 題」（2026-10-20 模擬學生使用時發現）。
          selected = [...selected, ...deliverable].slice(0, parsed.questionCount);
          origin = "generated";
        }
        // 生成過程的說明只留給伺服器日誌（學生只看到練習的組成）。
        console.info(
          "[practice] 題庫補題：即時生成",
          deliverable.length,
          "題；待教師確認",
          heldCount,
          "題。",
        );
        if (generated.notice) {
          console.info("[practice] 生成說明（不顯示給學生）", generated.notice);
        }
      } catch (error) {
        // 詳細原因（例如教材不足以生成題目）留給教師後台，學生只看到題數上的差異
        console.warn("[practice] 生成額外題目失敗", error);
      }
    };

    /**
     * 選擇題的難度必須跟隨學生選擇（介面一次只提供一種題型）：題庫該難度不足時，
     * 先以**所選難度**即時生成，生成不足才用其他難度補足，並如實說明。
     * 填充題不設難度（介面不提供），沿用「先用題庫其他難度、最後才生成」的次序。
     */
    const strictDifficulty = parsed.questionTypes.length === 1 && parsed.questionTypes[0] === "mc";

    if (selected.length < parsed.questionCount && strictDifficulty) {
      await topUpWithGeneration(parsed.questionCount - selected.length);
    }

    if (selected.length < parsed.questionCount) {
      const others = dedupePracticeQuestions(
        shuffle(
          bankAll.filter(
            (item) =>
              item.difficulty !== parsed.difficulty &&
              !selected.some((chosen) => chosen.id === item.id),
          ),
        ),
        selected,
      );
      const supplement = others.slice(0, parsed.questionCount - selected.length);
      if (supplement.length > 0) {
        selected = [...selected, ...supplement];
        notices.push(
          strictDifficulty
            ? "所選難度的題目仍然不足，已加入其他難度的題目補足；可稍後再試以取得所選難度的新題目。"
            : "所選難度的題目不足，已加入其他難度的題目補足。",
        );
      }
    }

    if (selected.length < parsed.questionCount && !strictDifficulty) {
      await topUpWithGeneration(parsed.questionCount - selected.length);
    }

    if (selected.length === 0) {
      const hasMaterial = sectionIds.some((sectionId) =>
        listQuestions({ topicId: topic.id, sectionIds: [sectionId] }).length > 0,
      );
      throw new PracticeServiceError(
        hasMaterial
          ? "此分節在目前題型及難度下沒有可用題目，請嘗試其他題型或難度。"
          : "此分節暫時沒有可用題目。請教師先匯入教材並發布題目，或改用內建示範題庫的分節。",
        409,
      );
    }

    if (parsed.questionCount > selected.length) {
      notices.push(`可用的題目只有 ${selected.length} 題，因此本次練習為 ${selected.length} 題。`);
    }
  }

  const demonstrate = selected.some((question) => question.origin === "demo");
  if (demonstrate && origin === "bank") {
    origin = "demo";
    notices.push("部分題目來自內建示範題庫，並附有教材節錄供你核對。");
  }

  // 凍結題目快照前先打亂選擇題選項，令正確答案平均分佈於各選項位置
  const prepared = selected.map(shuffleQuestionOptions);

  // 選了多於一種題型時，如實列出這次練習包含的題型及題數：
  // 題型是可多選的（選擇題預設已選），學生若只打算練一種題型，會在練習頁即時看到實際組合。
  if (parsed.questionTypes.length > 1) {
    const counts = new Map<QuestionType, number>();
    for (const question of prepared) {
      counts.set(question.questionType, (counts.get(question.questionType) ?? 0) + 1);
    }
    if (counts.size > 1) {
      notices.push(
        `這次練習包含 ${[...counts.entries()]
          .map(([type, count]) => `${QUESTION_TYPE_LABELS[type]} ${count} 題`)
          .join("、")}。`,
      );
    }
  }

  const session = createSession({
    learnerId: parsed.learnerId,
    topicId: topic.id,
    sectionIds,
    questionTypes: parsed.questionTypes,
    difficulty: parsed.difficulty,
    mode: parsed.mode,
    sourceSessionId: parsed.sourceSessionId,
    origin,
    questions: prepared,
    notice: notices.length > 0 ? notices.join(" ") : null,
  });

  return {
    session,
    questions: toStudentQuestions(prepared),
    notice: session ? (notices.length > 0 ? notices.join(" ") : null) : null,
  };
}

export interface PracticeView {
  session: NonNullable<ReturnType<typeof getSession>>;
  questions: StudentQuestion[];
  notice: string | null;
  /** 已作答題目的回饋（讓學生重新載入頁面後仍可查看答案） */
  feedback: QuestionFeedback[];
}

export function getPracticeView(sessionId: string, learnerId: string): PracticeView {
  const session = getSession(sessionId);
  if (!session) throw new PracticeServiceError("找不到這次練習記錄", 404);
  if (session.learnerId !== learnerId) {
    throw new PracticeServiceError("不能讀取其他學習者的練習記錄", 403);
  }

  const questions = getCompleteSessionQuestions(session);
  const attempts = listAttempts(sessionId);
  const attemptByQuestion = new Map(attempts.map((attempt) => [attempt.questionId, attempt]));

  return {
    session,
    questions: toStudentQuestions(questions),
    notice: getSessionNotice(sessionId),
    feedback: questions
      .filter((question) => attemptByQuestion.has(question.id))
      .map((question) => {
        const attempt = attemptByQuestion.get(question.id)!;
        const storedNearMiss = attempt.uncertain ? "uncertain-answer" : null;
        return buildFeedback(question, attempt.answer, attempt, questionUsesOcr(question), storedNearMiss);
      }),
  };
}

export interface SubmitAnswerResult {
  feedback: QuestionFeedback;
  /** 這次提交是否已即時記錄（重複提交不會改變分數） */
  recorded: boolean;
  /** 已完成題數／總題數 */
  answeredCount: number;
  totalQuestions: number;
  /** 自適應快測：下一題（若有）與星級變化 */
  nextQuestion?: StudentQuestion | null;
  currentStar?: number;
  starHistory?: AdaptiveStarEntry[];
}

export async function submitAnswer(
  sessionId: string,
  learnerId: string,
  questionId: string,
  answer: string | string[],
): Promise<SubmitAnswerResult> {
  const session = getSession(sessionId);
  if (!session) throw new PracticeServiceError("找不到這次練習記錄", 404);
  if (session.learnerId !== learnerId) {
    throw new PracticeServiceError("不能修改其他學習者的練習記錄", 403);
  }

  const questions = getCompleteSessionQuestions(session);
  const question = questions.find((item) => item.id === questionId);
  if (!question) throw new PracticeServiceError("這條題目不屬於本次練習", 404);

  const existing = getAttempt(sessionId, questionId);
  if (existing) {    // 已提交過的題目不會再改變分數，避免看到答案後重覆作答影響成績。
    // 覆核標示沿用**當時寫入的判定**（attempts.uncertain）：題目答案之後被修正時，
    // 不應重新詮釋這筆歷史作答，畫面亦要與第一次提交時一致。
    const storedNearMiss = existing.uncertain ? "uncertain-answer" : null;
    return {
      feedback: buildFeedback(
        question,
        existing.answer,
        existing,
        questionUsesOcr(question),
        storedNearMiss,
      ),
      recorded: false,
      answeredCount: listAttempts(sessionId).length,
      totalQuestions: questions.length,
    };
  }

  // Sprint 12：練習快照可以保留「已作答」的歷史回饋（上面已處理），但**未作答**的
  // 題目若在題庫中已被隔離（待教師確認）或結構上不可作答，就不再接受新作答——
  // 否則舊練習快照會成為繞過當前發布規則的入口。學生的既有作答記錄不受影響。
  const bank = getQuestion(question.id);
  if (bank && (bank.teacherConfirmationRequired || !checkQuestionDeliverable(bank).ok)) {
    throw new PracticeServiceError(
      "這條題目正在教師覆核中，暫時不能作答。你之前的作答記錄不受影響，可以繼續其他題目。",
      409,
    );
  }

  const trimmed = (typeof answer === "string" ? answer : answer.join(" ／ ")).trim();
  if (trimmed.length === 0) {
    throw new PracticeServiceError("請先作答再提交。", 400);
  }

  const outcome = gradeSubmittedAnswer(question, answer);

  // 填充題在逐字比對不合格時，會以 AI 按語意再判斷一次，
  // 避免因為用字、詞序或補充說明等與答案無關的差異而被判錯。
  //
  // AI 用量上限：只有在真的會呼叫模型時才保留用量（已比對成功的填充題不會，
  // 否則會白白消耗額度）。達到上限時仍然記錄作答（沿用字詞比對結果），
  // 並在回饋中說明 AI 批改暫時不可用，學生不會因此無法提交答案。
  let aiLimitReached = false;
  let aiGrading: AiGrading | null = null;
  if (needsAiGrading(question, outcome)) {
    try {
      reserveAiOperation(learnerId, "grading");
      aiGrading = await gradeWithAiIfNeeded(question, session.topicId, trimmed, outcome, sessionId);
    } catch (error) {
      if (error instanceof ApiRouteError && error.status === 429) {
        aiLimitReached = true;
      } else {
        throw error;
      }
    }
  }

  const isCorrect =
    outcome.isCorrect === null
      ? null
      : outcome.isCorrect ||
        (aiGrading?.verdict === "correct" && !truncatesStandardAnswer(question, trimmed));

  // 逐字比對不合格但答案極為接近（可能是錯別字），或學生只寫出詞語前段（未完整），
  // 且 AI 亦未判定為正確時，標示為需要教師覆核，讓學生知道這個判斷未必準確。
  const nearMiss =
    (outcome.uncertain === true || truncatesStandardAnswer(question, trimmed)) &&
    isCorrect !== true
      ? "uncertain-answer"
      : null;

  const attempt = saveAttempt({
    sessionId,
    questionId,
    learnerId,
    answer: trimmed,
    autoGraded: outcome.autoGraded,
    isCorrect,
    aiGrading,
    // 把「近似答案」的判定寫入記錄：進度及重溫排程需要區分不確定與明確錯誤，
    // 而且之後題目答案若被修改，不應重新詮釋這筆歷史作答。
    uncertain: nearMiss !== null,
    // 批改依據的題目版本（練習快照中凍結的那一版）：題目之後被修正時，
    // 教師才能指出哪些舊作答受影響，而不會靜默改寫學生的分數。
    questionRevision: question.revision,
  });

  const answeredCount = listAttempts(sessionId).length;

  let nextQuestion: StudentQuestion | null = null;
  let updatedStar = session.currentStar ?? 3;
  let updatedHistory = session.starHistory ?? [];

  if (session.adaptive) {
    const usedStar = updatedStar;
    updatedStar = isCorrect ? Math.min(5, usedStar + 1) : Math.max(1, usedStar - 1);
    updatedHistory = [
      ...updatedHistory,
      {
        questionIndex: questions.length - 1,
        questionId,
        star: usedStar,
        knowledgePoint: question.knowledgePoint,
        isCorrect: isCorrect === true,
      },
    ];
    let updatedQuestions = [...questions];
    let remainingPool = getSessionAdaptivePool(sessionId);

    if (updatedQuestions.length < session.questionCount && remainingPool.length > 0) {
      const usedIds = new Set(updatedQuestions.map((q) => q.id));
      const { picked, remaining } = pickAdaptiveCandidate(
        remainingPool,
        difficultyForStar(updatedStar),
        usedIds,
      );
      if (picked) {
        updatedQuestions = [...updatedQuestions, picked];
        remainingPool = remaining;
        nextQuestion = toStudentQuestions([picked])[0];
      }
    }

    updateAdaptiveSessionState(sessionId, {
      questions: updatedQuestions,
      currentStar: updatedStar,
      starHistory: updatedHistory,
      adaptivePool: remainingPool,
    });

    if (answeredCount >= session.questionCount || (nextQuestion === null && answeredCount >= updatedQuestions.length)) {
      markSessionCompleted(sessionId);
    }

    return {
      feedback: buildFeedback(question, trimmed, attempt, questionUsesOcr(question), nearMiss, aiLimitReached),
      recorded: true,
      answeredCount,
      totalQuestions: session.questionCount,
      nextQuestion,
      currentStar: updatedStar,
      starHistory: updatedHistory,
    };
  }

  if (answeredCount >= questions.length) markSessionCompleted(sessionId);

  return {
    feedback: buildFeedback(question, trimmed, attempt, questionUsesOcr(question), nearMiss, aiLimitReached),
    recorded: true,
    answeredCount,
    totalQuestions: questions.length,
  };
}

export function getPracticeResult(sessionId: string, learnerId: string): PracticeResult {
  const session = getSession(sessionId);
  if (!session) throw new PracticeServiceError("找不到這次練習記錄", 404);
  if (session.learnerId !== learnerId) {
    throw new PracticeServiceError("不能讀取其他學習者的練習記錄", 403);
  }

  const questions = getCompleteSessionQuestions(session);
  const attempts = listAttempts(sessionId);
  const attemptByQuestion = new Map(attempts.map((attempt) => [attempt.questionId, attempt]));
  const titles = sectionTitleMap(session.topicId);

  // 未作答的題目**不會**提供回饋：`buildFeedback` 包含標準答案及解釋，而
  // `/api/practice/{sessionId}/result` 在練習完成前亦可呼叫，若連未作答的題目一併回傳，
  // 學生只須在作答前讀取回應即可取得全部答案（防作弊缺口）。
  const feedback = questions
    .filter((question) => attemptByQuestion.has(question.id))
    .map((question) => {
      const attempt = attemptByQuestion.get(question.id)!;
      const storedNearMiss = attempt.uncertain ? "uncertain-answer" : null;
      return buildFeedback(question, attempt.answer, attempt, questionUsesOcr(question), storedNearMiss);
    });

  const graded = feedback.filter((item) => item.autoGraded);
  const correctCount = graded.filter((item) => item.isCorrect === true).length;

  const toReview = new Map<string, { knowledgePoint: string; sectionTitle: string; questionIds: string[] }>();
  questions.forEach((question) => {
    const attempt = attemptByQuestion.get(question.id);
    if (attempt?.isCorrect !== false) return;
    const key = question.knowledgePoint;
    const entry = toReview.get(key) ?? {
      knowledgePoint: key,
      sectionTitle: titles.get(question.sectionId) ?? "",
      questionIds: [],
    };
    entry.questionIds.push(question.id);
    toReview.set(key, entry);
  });

  return {
    session,
    totalQuestions: questions.length,
    answeredCount: attempts.length,
    gradedCount: graded.length,
    correctCount,
    accuracy: calculateAccuracy(correctCount, graded.length),
    knowledgePointsToReview: [...toReview.values()],
    feedback,
    studyPrescription: buildStudyPrescription({ session, feedback, questions }),
  };
}

export function completePractice(sessionId: string, learnerId: string): PracticeResult {
  const session = getSession(sessionId);
  if (!session) throw new PracticeServiceError("找不到這次練習記錄", 404);
  if (session.learnerId !== learnerId) {
    throw new PracticeServiceError("不能修改其他學習者的練習記錄", 403);
  }
  markSessionCompleted(sessionId);
  return getPracticeResult(sessionId, learnerId);
}

/** 需要重溫的知識點（跨練習記錄的累積統計） */
export function getTopicProgress(learnerId: string, topicId: string) {
  return getLearnerProgress(learnerId, topicId);
}
