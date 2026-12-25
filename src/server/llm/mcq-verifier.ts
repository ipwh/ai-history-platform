/**
 * 獨立的選擇題（MCQ）題幹與品質確定性驗證器（Fail-Closed）。
 *
 * 設計原則：
 *   - 不依賴生成模型自評，所有規則皆為可重現的確定性檢查（不呼叫付費 AI）。
 *   - 對應 12 項結構化 MCQ 品質契約（historical-accuracy 至 source-traceability）。
 *   - 遇確鑿結構／史實／洩題缺陷 → `rejected`（blocking）。
 *   - 遇語義歧義、證據不足或因果錯位風險 → `pending-verification`（uncertain，Fail-Closed 暫緩發布）。
 */
import { historyAnswersMatch } from "../../lib/history-lexicon";
import { detectExcludedSeniorScope } from "../services/essay-similarity";
import { normalizeForMatch } from "../materials/text-utils";
import { chronologyGivenAwayReason, chronologyOptionsLeakReason } from "./chronology-stem";
import type { MaterialUnit, QuestionStage } from "./provider";

export const MCQ_QUALITY_DIMENSIONS = [
  "historical-accuracy",
  "curriculum-alignment",
  "stage-alignment",
  "stem-clarity",
  "historical-context",
  "assessment-objective",
  "answer-uniqueness",
  "distractor-plausibility",
  "no-option-overlap",
  "no-answer-leakage",
  "explanation-consistency",
  "source-traceability",
] as const;

export type McqQualityDimension = (typeof MCQ_QUALITY_DIMENSIONS)[number];

export type McqVerificationStatus = "pass" | "pending-verification" | "rejected";

export type McqVerifierFindingCode =
  | "ambiguous-stem-reference"
  | "double-negative-stem"
  | "cause-consequence-mismatch"
  | "multiple-defensible-options"
  | "no-correct-answer"
  | "chronology-options-leak"
  | "explanation-contradicts-answer"
  | "stage-curriculum-mismatch"
  | "answer-leak-in-stem"
  | "option-overlap"
  | "unsupported-year"
  | "missing-source-excerpt";

export interface McqVerificationFinding {
  code: McqVerifierFindingCode;
  dimension: McqQualityDimension;
  severity: "blocking" | "uncertain";
  message: string;
}

export interface McqVerificationCandidate {
  question: string;
  options: string[];
  correctAnswer: string;
  correctAnswerIndex?: number;
  explanation: string;
  sourceExcerpt?: string;
  sourceBlockIds?: string[];
}

export interface McqVerificationContext {
  units?: MaterialUnit[];
  stage?: QuestionStage;
  topicTitle?: string;
}

export interface McqVerificationResult {
  status: McqVerificationStatus;
  findings: McqVerificationFinding[];
  dimensions: Record<McqQualityDimension, "pass" | "pending-verification" | "fail">;
  checkedAt: string;
}

const VAGUE_REFERENT_RE = /(當時|該時期|這時期|此時期|那時候|那時|此政策|該政策|上述事件|上述政策|這件事|該事件|這個條約|此條約)/;

/** 明確的歷史時期、年份或專名錨點（出現時代表題幹已有足夠時空定位） */
const CONTEXT_ANCHOR_RE =
  /(?:公元前\s*\d+\s*年|公元\s*\d+\s*年|\d{3,4}\s*年|[一二三四五六七八九十\d]+\s*世紀|\d{3,4}\s*年代|《[^》]+》|冷戰|文藝復興|工業革命|法國大革命|美國獨立|第一次世界大戰|第二次世界大戰|一戰|二戰|鴉片戰爭|五四運動|辛亥革命|明治維新|洋務運動|百日維新|戊戌變法|維新運動|啟蒙運動|宗教改革|地理大發現|大蕭條|經濟大蕭條|納粹|法西斯|香港開埠|港英|戰後初期|清朝|清末|明朝|唐朝|宋朝|漢朝|秦朝|周朝|羅馬|希臘|中古|近代|中世紀|條約|危機|會議|和會|改革|宣言|革命|戰爭|運動|聯盟|聯合國|國聯|北約|華約|蘇聯|英軍|日軍)/;

const DOUBLE_NEGATIVE_RE =
  /(並非不|不是沒有|不能不|非無|未嘗不|並非毫無|不會沒有|並非完全不|不是不包含|不是不屬於|無非不是)/;

const CAUSE_STEM_RE = /(?:主要原因|根本原因|直接原因|為何|為什麼|為甚麼|促成.{0,12}原因|導致.{0,12}原因|哪一項解釋.{0,10}原因|哪項是.{0,12}背景)/;
const EFFECT_STEM_RE = /(?:主要影響|帶來.{0,10}影響|有何影響|主要結果|直接結果|主要後果|直接後果|造成.{0,10}結果|帶來.{0,10}後果)/;

const PURE_EFFECT_ANSWER_RE = /^(?:導致|造成|令到|使到|最終令|帶來|產生.{0,6}後果|引起.{0,6}戰爭|促使.{0,6}爆發)/;
const CAUSE_MARKER_IN_ANSWER_RE = /(?:因為|由於|為了|旨在|不滿|危機|矛盾|需要|受.{0,6}影響|要求|壓迫|剝削|貧窮|爭奪|企圖)/;

const PURE_CAUSE_ANSWER_RE = /^(?:因為|由於|為了|旨在|出於)/;
const EFFECT_MARKER_IN_ANSWER_RE = /(?:導致|造成|使|令|增加|減少|衰落|崛起|擴張|改變|建立|瓦解|崩潰|成立|喪失|獲得)/;

const SENIOR_ONLY_JARGON_RE = /(?:HKDSE|DSE\s*卷|中學文憑試|校本必修單元|乙部選修|核威懾理論)/i;

const SEQUENCE_OPTION_RE = /(?:^[iIvVxX①②③④甲乙丙丁1234]\s*[、,，→\-—>])|(?:[→>]\s*.+[→>])/;

const YEAR_TOKEN_RE = /(?:1\d{3}|20\d{2})\s*年/g;

function compact(text: string): string {
  return text.replace(/\s+/g, "").replace(/[「」『』“”"'《》〈〉、，,。.；;：:！？!?（）()]/g, "").toLowerCase();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasExplicitAnchor(stem: string): boolean {
  if (CONTEXT_ANCHOR_RE.test(stem)) return true;
  // 若題幹包含較具體的人物／事件引號詞（≥3字）亦視為有定位
  const quoted = stem.match(/[「『]([^」』]{3,})[」』]/);
  return Boolean(quoted && !VAGUE_REFERENT_RE.test(quoted[1]));
}

/**
 * 檢查 MCQ 題幹與選項的 12 項品質契約，採 Fail-Closed 策略：
 * - blocking → rejected
 * - uncertain → pending-verification
 * - 無問題 → pass
 */
export function verifyMcqQuality(
  candidate: McqVerificationCandidate,
  context: McqVerificationContext = {},
): McqVerificationResult {
  const findings: McqVerificationFinding[] = [];
  const dimensions: Record<McqQualityDimension, "pass" | "pending-verification" | "fail"> = {
    "historical-accuracy": "pass",
    "curriculum-alignment": "pass",
    "stage-alignment": "pass",
    "stem-clarity": "pass",
    "historical-context": "pass",
    "assessment-objective": "pass",
    "answer-uniqueness": "pass",
    "distractor-plausibility": "pass",
    "no-option-overlap": "pass",
    "no-answer-leakage": "pass",
    "explanation-consistency": "pass",
    "source-traceability": "pass",
  };

  const addFinding = (finding: McqVerificationFinding): void => {
    findings.push(finding);
    if (finding.severity === "blocking") {
      dimensions[finding.dimension] = "fail";
    } else if (dimensions[finding.dimension] === "pass") {
      dimensions[finding.dimension] = "pending-verification";
    }
  };

  const stem = candidate.question.trim();
  const options = candidate.options.map((opt) => opt.trim()).filter((opt) => opt.length > 0);
  const answer = candidate.correctAnswer.trim();
  const explanation = candidate.explanation.trim();

  // 1. 無正確答案／多個可辯護答案
  if (options.length < 2) {
    addFinding({
      code: "no-correct-answer",
      dimension: "answer-uniqueness",
      severity: "blocking",
      message: "選擇題少於 2 個有效選項，無法進行可靠作答。",
    });
  } else {
    const exactMatches = options
      .map((opt, idx) => ({ opt, idx }))
      .filter(({ opt }) => opt === answer || compact(opt) === compact(answer));

    const matchIndexes =
      exactMatches.length > 0
        ? exactMatches.map((m) => m.idx)
        : options
            .map((opt, idx) => ({ opt, idx }))
            .filter(({ opt }) => historyAnswersMatch(answer, opt))
            .map((m) => m.idx);

    if (matchIndexes.length === 0) {
      addFinding({
        code: "no-correct-answer",
        dimension: "answer-uniqueness",
        severity: "blocking",
        message: `標準答案「${answer}」與任何選項均不吻合，出現「無正確答案」風險。`,
      });
    } else {
      const targetIdx =
        candidate.correctAnswerIndex !== undefined &&
        candidate.correctAnswerIndex >= 0 &&
        candidate.correctAnswerIndex < options.length &&
        matchIndexes.includes(candidate.correctAnswerIndex)
          ? candidate.correctAnswerIndex
          : matchIndexes[0];

      const duplicateOrEquivalent: string[] = [];
      for (let i = 0; i < options.length; i += 1) {
        if (i === targetIdx) continue;
        const opt = options[i];
        if (
          compact(opt) === compact(options[targetIdx]) ||
          historyAnswersMatch(answer, opt)
        ) {
          duplicateOrEquivalent.push(opt);
        }
      }

      if (duplicateOrEquivalent.length > 0) {
        addFinding({
          code: "multiple-defensible-options",
          dimension: "answer-uniqueness",
          severity: "blocking",
          message: `多個選項與標準答案「${answer}」重複或等價（${duplicateOrEquivalent.join("、")}），可能同時成立。`,
        });
      }
    }
  }

  // 2. 選項高度重疊（排除時序羅馬數字序列）
  for (let i = 0; i < options.length; i += 1) {
    if (SEQUENCE_OPTION_RE.test(options[i])) continue;
    const ci = compact(options[i]);
    if (ci.length < 6) continue;
    for (let j = i + 1; j < options.length; j += 1) {
      if (SEQUENCE_OPTION_RE.test(options[j])) continue;
      const cj = compact(options[j]);
      if (cj.length < 6 || ci === cj) continue;
      const shorter = ci.length <= cj.length ? ci : cj;
      const longer = ci.length <= cj.length ? cj : ci;
      if (longer.includes(shorter) && shorter.length / longer.length >= 0.5) {
        addFinding({
          code: "option-overlap",
          dimension: "no-option-overlap",
          severity: "uncertain",
          message: `選項「${options[i]}」與「${options[j]}」字面高度重疊，可能導致邊界不清，需進一步核實。`,
        });
        break;
      }
    }
  }

  // 3. 模糊指代／缺乏時空脈絡
  if (VAGUE_REFERENT_RE.test(stem) && !hasExplicitAnchor(stem)) {
    addFinding({
      code: "ambiguous-stem-reference",
      dimension: "historical-context",
      severity: "uncertain",
      message: `題幹出現模糊指代（${stem.match(VAGUE_REFERENT_RE)?.[0] ?? "當時"}），但缺少明確年份、時期或歷史事件名稱作定位，學生脫離教材無法判斷。`,
    });
  }

  // 4. 雙重否定
  const doubleNeg = stem.match(DOUBLE_NEGATIVE_RE);
  if (doubleNeg) {
    addFinding({
      code: "double-negative-stem",
      dimension: "stem-clarity",
      severity: "blocking",
      message: `題幹使用雙重否定「${doubleNeg[0]}」，容易誤導學生理解，請改寫為清晰直接的肯定或單一否定句式。`,
    });
  }

  // 5. 因果錯位（問原因卻答純結果，或問結果卻答純原因）
  const asksCause = CAUSE_STEM_RE.test(stem) && !EFFECT_STEM_RE.test(stem);
  const asksEffect = EFFECT_STEM_RE.test(stem) && !CAUSE_STEM_RE.test(stem);
  if (asksCause && PURE_EFFECT_ANSWER_RE.test(answer) && !CAUSE_MARKER_IN_ANSWER_RE.test(answer)) {
    addFinding({
      code: "cause-consequence-mismatch",
      dimension: "assessment-objective",
      severity: "uncertain",
      message: `題幹提問聚焦「原因／為何」，但標準答案「${answer}」屬結果陳述，疑似因果考核目標錯位。`,
    });
  } else if (asksEffect && PURE_CAUSE_ANSWER_RE.test(answer) && !EFFECT_MARKER_IN_ANSWER_RE.test(answer)) {
    addFinding({
      code: "cause-consequence-mismatch",
      dimension: "assessment-objective",
      severity: "uncertain",
      message: `題幹提問聚焦「影響／結果」，但標準答案「${answer}」屬原因陳述，疑似因果考核目標錯位。`,
    });
  }

  // 6. 時序選項洩漏年份
  const chronOptLeak = chronologyOptionsLeakReason(stem, options);
  if (chronOptLeak) {
    addFinding({
      code: "chronology-options-leak",
      dimension: "no-answer-leakage",
      severity: "blocking",
      message: chronOptLeak,
    });
  }

  // 7. 題幹直接洩漏標準答案
  const normalizedAnswer = compact(answer);
  if (
    normalizedAnswer.length >= 3 &&
    !/^(?:公元前)?\d+年$/.test(normalizedAnswer) &&
    /(是指|指的是|稱為|被稱為|是甚麼|是什麼|哪一項|何者)/.test(stem)
  ) {
    const escaped = escapeRegExp(answer);
    const definitionLeak = new RegExp(`(?:指的是|稱為|被稱為|即是|即指|就是)[「『]?${escaped}[」』]?`);
    if (definitionLeak.test(stem)) {
      addFinding({
        code: "answer-leak-in-stem",
        dimension: "no-answer-leakage",
        severity: "blocking",
        message: `題幹直接包含標準答案「${answer}」的關鍵定義洩漏，學生無須作答推理。`,
      });
    }
  }

  // 8. 解釋與標準答案矛盾
  if (explanation.length > 0 && answer.length >= 2) {
    const escapedAns = escapeRegExp(answer);
    const negatesAnswer = new RegExp(`(?:^|[。；，,])[^若如果否則]{0,8}(?:並非|不是|不屬於|不正確的是|錯誤答案是|與)[「『]?${escapedAns}[」』]?(?:無關|。|，|；|$)`);
    if (negatesAnswer.test(explanation)) {
      addFinding({
        code: "explanation-contradicts-answer",
        dimension: "explanation-consistency",
        severity: "blocking",
        message: `解釋語句疑似否定標準答案「${answer}」，存在解釋與答案矛盾的風險。`,
      });
    }
    for (const opt of options) {
      if (opt === answer || compact(opt) === compact(answer) || opt.length < 2) continue;
      const escapedOpt = escapeRegExp(opt);
      const claimsOtherOption = new RegExp(`(?:正確答案(?:應)?(?:為|是)|應選|答案(?:應)?為)[「『]${escapedOpt}[」』]`);
      if (claimsOtherOption.test(explanation)) {
        addFinding({
          code: "explanation-contradicts-answer",
          dimension: "explanation-consistency",
          severity: "blocking",
          message: `解釋指稱「${opt}」才是正確答案，與設定之標準答案「${answer}」衝突。`,
        });
        break;
      }
    }
  }

  // 9. 學段與課程範圍錯配
  if (context.stage === "senior") {
    const excluded = detectExcludedSeniorScope(`${stem} ${options.join(" ")} ${answer}`);
    if (excluded.length > 0) {
      addFinding({
        code: "stage-curriculum-mismatch",
        dimension: "stage-alignment",
        severity: "blocking",
        message: `高中選擇題涉及校本高中不設之單元範圍（${excluded.join("、")}），請剔除或改寫。`,
      });
    }
  } else if (context.stage === "junior") {
    if (SENIOR_ONLY_JARGON_RE.test(`${stem} ${answer}`)) {
      addFinding({
        code: "stage-curriculum-mismatch",
        dimension: "stage-alignment",
        severity: "blocking",
        message: "初中選擇題不應出現高中公開試（HKDSE／必修單元）或高階理論術語，請調回中一至中三程度。",
      });
    }
  }

  // 10. 教材年份支持核對（若提供教材段落）
  if (context.units && context.units.length > 0) {
    const materialCompact = normalizeForMatch(context.units.map((u) => u.text).join("\n"));
    const candidateYears = new Set<string>();
    for (const field of [stem, answer, explanation]) {
      for (const m of field.matchAll(YEAR_TOKEN_RE)) {
        candidateYears.add(m[0].replace(/\s+/g, ""));
      }
    }
    const unsupportedYears = [...candidateYears].filter((year) => {
      const digits = year.replace(/年$/, "");
      return !materialCompact.includes(normalizeForMatch(digits));
    });
    if (unsupportedYears.length > 0) {
      addFinding({
        code: "unsupported-year",
        dimension: "historical-accuracy",
        severity: "blocking",
        message: `題目或解釋出現教材未提及的年份（${unsupportedYears.slice(0, 4).join("、")}），未獲教材證據支持。`,
      });
    }

    if (candidate.sourceExcerpt !== undefined && candidate.sourceExcerpt.trim().length < 10) {
      addFinding({
        code: "missing-source-excerpt",
        dimension: "source-traceability",
        severity: "uncertain",
        message: "缺少足夠長度的逐字教材節錄（少於 10 字），未能完整追溯依據。",
      });
    }
  }

  const hasBlocking = findings.some((f) => f.severity === "blocking");
  const hasUncertain = findings.some((f) => f.severity === "uncertain");
  const status: McqVerificationStatus = hasBlocking
    ? "rejected"
    : hasUncertain
      ? "pending-verification"
      : "pass";

  return {
    status,
    findings,
    dimensions,
    checkedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* B1 / B2 / B3：確定性預檢、獨立語意提示詞、分歧處理決策矩陣         */
/* ------------------------------------------------------------------ */

const CHRONOLOGY_ORDERING_INTENT_RE =
  /(先後次序|先後順序|時間順序|按時序|時序排列|時序正確|按時間先後|按年代順序|排列|排序|正確的次序|正確順序|次序完全正確|次序正確)/;

export interface DeterministicMcqPrecheckSummary {
  stemCharCount: number;
  sourceExcerptCharCount: number;
  excerptMeetsMinLength: boolean;
  isChronologyOrderingQuestion: boolean;
  containsHistoricalYears: boolean;
  chronologyStemLeak: boolean;
  deterministicStatus: McqVerificationStatus;
  blockingCodes: McqVerifierFindingCode[];
  uncertainCodes: McqVerifierFindingCode[];
  verification: McqVerificationResult;
}

/**
 * 計算由確定性程式全權負責之精確檢查結果（字數、年份規則、別名等價、欄位齊全）。
 * 獨立第二語意模型不可重新計算字數或推翻確定性 blocking 結果。
 */
export function buildDeterministicMcqPrecheck(
  candidate: McqVerificationCandidate,
  context: McqVerificationContext = {},
): DeterministicMcqPrecheckSummary {
  const verification = verifyMcqQuality(candidate, context);
  const stem = candidate.question.trim();
  const excerpt = (candidate.sourceExcerpt ?? "").trim();
  const stemCharCount = [...stem].length;
  const sourceExcerptCharCount = [...excerpt].length;
  const isChronologyOrderingQuestion = CHRONOLOGY_ORDERING_INTENT_RE.test(stem);
  const containsHistoricalYears = YEAR_TOKEN_RE.test(stem);
  YEAR_TOKEN_RE.lastIndex = 0;

  return {
    stemCharCount,
    sourceExcerptCharCount,
    excerptMeetsMinLength: sourceExcerptCharCount >= 10,
    isChronologyOrderingQuestion,
    containsHistoricalYears,
    chronologyStemLeak: chronologyGivenAwayReason(stem) !== null,
    deterministicStatus: verification.status,
    blockingCodes: verification.findings
      .filter((f) => f.severity === "blocking")
      .map((f) => f.code),
    uncertainCodes: verification.findings
      .filter((f) => f.severity === "uncertain")
      .map((f) => f.code),
    verification,
  };
}

export interface SemanticVerifierPromptPayload {
  systemPrompt: string;
  userPrompt: string;
}

/**
 * 建立供獨立第二語意模型（如 Grok）使用之審核提示詞。
 * 傳入確定性預檢之權威字數與題型旗標，明確禁止模型自行重算中文字數或誤套時序年份規則。
 */
export function buildSemanticVerifierPrompt(
  candidate: McqVerificationCandidate,
  precheck: DeterministicMcqPrecheckSummary,
  context: { stage?: QuestionStage; topic?: string; materialText?: string } = {},
): SemanticVerifierPromptPayload {
  const systemPrompt = `你是獨立的香港中學歷史科試題「語意與史學品質」審核員。
重要分工原則：
1. 字數、節錄長度（至少 10 字）、欄位齊全、是否為時序排序題、選項重複及已知別名等價，已由確定性系統權威核對並於下方 deterministicPrecheck 提供。
2. **嚴禁自行重新計算中文字數**，亦不可宣稱節錄不足 10 字（除非 deterministicPrecheck.excerptMeetsMinLength 為 false）。
3. **只有當 deterministicPrecheck.isChronologyOrderingQuestion 為 true 時**，才檢查題幹或選項是否洩漏排序年份；一般歷史題目（例如「1997年以前香港殖民地時期……」或「1789年法國大革命期間……」）出現歷史年份屬正常時空脈絡，絕不可判錯。
4. 請專注審核以下確定性程式無法完全涵蓋的語意層面：
   - 語意洩題（題幹是否在提問前已說出因果答案或關鍵推論）
   - 多個歷史上皆可辯護的正確答案
   - 缺乏史料支持的歷史前提或解釋推論
   - 干擾項合理性與教學價值
   - 題幹／選項／解釋三者邏輯一致性
   - 題目是否真正考核預期學習目標（而非單純抄錄閱讀理解）

請只輸出 JSON：
{"status": "pass | pending-verification | rejected", "defects": ["簡短缺陷說明"], "reason": "一至兩句繁體中文審核理由"}`;

  const userPrompt = JSON.stringify(
    {
      stage: context.stage === "senior" ? "S4-S6 高中" : "S1-S3 初中",
      topic: context.topic ?? "",
      deterministicPrecheck: {
        stemCharCount: precheck.stemCharCount,
        sourceExcerptCharCount: precheck.sourceExcerptCharCount,
        excerptMeetsMinLength: precheck.excerptMeetsMinLength,
        isChronologyOrderingQuestion: precheck.isChronologyOrderingQuestion,
        containsHistoricalYears: precheck.containsHistoricalYears,
        deterministicStatus: precheck.deterministicStatus,
        blockingCodes: precheck.blockingCodes,
        uncertainCodes: precheck.uncertainCodes,
      },
      materialText: context.materialText ?? "",
      sourceExcerpt: candidate.sourceExcerpt ?? "",
      stem: candidate.question,
      options: candidate.options,
      correctAnswer: candidate.correctAnswer,
      explanation: candidate.explanation,
    },
    null,
    2,
  );

  return { systemPrompt, userPrompt };
}

export type ReconciledMcqDisposition =
  | "eligible-for-review"
  | "pending-verification"
  | "rejected";

export interface ReconciledMcqDecision {
  finalStatus: ReconciledMcqDisposition;
  autoPublishPermitted: false;
  disagreement: boolean;
  deterministicStatus: McqVerificationStatus;
  semanticStatus: McqVerificationStatus;
  reason: string;
}

/**
 * 確定性驗證 × 獨立語意模型 分歧處理決策矩陣（Fail-Closed）：
 *   - 確定性 blocking 失敗 → rejected（語意模型永不得推翻確定性阻擋）
 *   - 獨立語意拒絕 → rejected
 *   - 任一方為 pending-verification → pending-verification
 *   - 雙方皆 pass → eligible-for-review（不因雙方皆 pass 而自行自動發布）
 */
export function reconcileMcqVerification(
  deterministic: McqVerificationStatus,
  semantic: McqVerificationStatus,
): ReconciledMcqDecision {
  const disagreement = deterministic !== semantic;

  if (deterministic === "rejected") {
    return {
      finalStatus: "rejected",
      autoPublishPermitted: false,
      disagreement: semantic === "pass",
      deterministicStatus: deterministic,
      semanticStatus: semantic,
      reason:
        semantic === "pass"
          ? "確定性規則偵測到阻擋性缺陷；即使語意模型放行，亦維持 rejected（不可推翻確定性阻擋）。"
          : "確定性規則偵測到阻擋性缺陷，維持 rejected。",
    };
  }

  if (semantic === "rejected") {
    return {
      finalStatus: "rejected",
      autoPublishPermitted: false,
      disagreement: deterministic === "pass",
      deterministicStatus: deterministic,
      semanticStatus: semantic,
      reason:
        deterministic === "pass"
          ? "確定性規則通過，但獨立語意模型偵測到語意缺陷／洩題，依 Fail-Closed 原則維持 rejected。"
          : "獨立語意模型拒絕，維持 rejected。",
    };
  }

  if (deterministic === "pending-verification" || semantic === "pending-verification") {
    return {
      finalStatus: "pending-verification",
      autoPublishPermitted: false,
      disagreement,
      deterministicStatus: deterministic,
      semanticStatus: semantic,
      reason: disagreement
        ? "確定性規則與獨立語意模型結論存在分歧，依保守原則轉為 pending-verification。"
        : "雙方均標記資訊不足或具潛在歧義，維持 pending-verification。",
    };
  }

  return {
    finalStatus: "eligible-for-review",
    autoPublishPermitted: false,
    disagreement: false,
    deterministicStatus: deterministic,
    semanticStatus: semantic,
    reason: "確定性規則與獨立語意模型均通過，可進入既有審核流程（不因此自動發布）。",
  };
}
