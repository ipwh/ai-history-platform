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
import { chronologyOptionsLeakReason } from "./chronology-stem";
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
