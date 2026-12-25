/**
 * AI 評核校準分析服務（DBQ 與論述題）。
 *
 * 原則：
 *   - 絕不虛構教師評分，亦不把模型自評當作獨立校準依據。
 *   - 若缺少真實教師批改樣本，一律誠實回報 `NOT_CALIBRATED`，並明確標示不代表官方評分。
 */

export interface CalibrationSamplePair {
  sampleId: string;
  taskType: "dbq" | "essay";
  stage: "junior" | "senior";
  questionType: string;
  /** 真實教師給分（標準化 0..maxScore） */
  teacherScore: number;
  /** AI 評核給分（標準化 0..maxScore） */
  aiScore: number;
  maxScore: number;
  teacherBand?: string | null;
  aiBand?: string | null;
  /** 教師標記是否有明確史實錯誤 */
  teacherFlaggedFactualError?: boolean;
  /** AI 是否有偵測出史實錯誤 */
  aiFlaggedFactualError?: boolean;
  /** 教師評定學生能力組別 */
  abilityLevel?: "low" | "mid" | "high" | null;
}

export interface CalibrationReport {
  calibrationStatus: "NOT_CALIBRATED" | "LIMITED_SAMPLE" | "CALIBRATED";
  isTeacherEquivalent: false;
  disclaimer: string;
  sampleCount: number;
  minRequiredForCalibration: number;
  maeNormalized: number | null;
  bandAgreementRate: number | null;
  quadraticWeightedKappa: number | null;
  factualErrorPrecision: number | null;
  factualErrorRecall: number | null;
  falsePositiveFeedbackRate: number | null;
  falseNegativeFeedbackRate: number | null;
  byQuestionType: Record<string, { sampleCount: number; maeNormalized: number | null }>;
  byStage: Record<"junior" | "senior", { sampleCount: number; maeNormalized: number | null }>;
  byAbilityLevel: Record<"low" | "mid" | "high", { sampleCount: number; maeNormalized: number | null }>;
}

const MIN_REQUIRED_CALIBRATION_SAMPLES = 30;
const LIMITED_SAMPLE_THRESHOLD = 10;

function computeMae(pairs: CalibrationSamplePair[]): number | null {
  if (pairs.length === 0) return null;
  const total = pairs.reduce((sum, pair) => {
    const scale = pair.maxScore > 0 ? pair.maxScore : 1;
    return sum + Math.abs(pair.aiScore - pair.teacherScore) / scale;
  }, 0);
  return Number((total / pairs.length).toFixed(4));
}

function computeQuadraticWeightedKappa(pairs: CalibrationSamplePair[]): number | null {
  const withBands = pairs.filter((p) => p.teacherBand && p.aiBand);
  if (withBands.length < 2) return null;

  const labels = [...new Set(withBands.flatMap((p) => [p.teacherBand!, p.aiBand!]))].sort();
  if (labels.length < 2) return 1;

  const indexOf = new Map(labels.map((label, idx) => [label, idx]));
  const n = labels.length;
  const observed: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const teacherCounts = Array<number>(n).fill(0);
  const aiCounts = Array<number>(n).fill(0);

  for (const pair of withBands) {
    const i = indexOf.get(pair.teacherBand!)!;
    const j = indexOf.get(pair.aiBand!)!;
    observed[i]![j]! += 1;
    teacherCounts[i]! += 1;
    aiCounts[j]! += 1;
  }

  const total = withBands.length;
  const denom = (n - 1) * (n - 1);
  let observedWeighted = 0;
  let expectedWeighted = 0;

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const weight = ((i - j) * (i - j)) / denom;
      observedWeighted += weight * observed[i]![j]!;
      expectedWeighted += weight * ((teacherCounts[i]! * aiCounts[j]!) / total);
    }
  }

  if (expectedWeighted === 0) return null;
  return Number((1 - observedWeighted / expectedWeighted).toFixed(4));
}

export function evaluateMarkingCalibration(
  pairs: readonly CalibrationSamplePair[],
): CalibrationReport {
  const valid = pairs.filter(
    (p) =>
      Number.isFinite(p.teacherScore) &&
      Number.isFinite(p.aiScore) &&
      Number.isFinite(p.maxScore) &&
      p.maxScore > 0,
  );

  if (valid.length === 0) {
    return {
      calibrationStatus: "NOT_CALIBRATED",
      isTeacherEquivalent: false,
      disclaimer:
        "目前沒有任何經真實歷史科教師批改的校準樣本，AI 評分狀態為 NOT_CALIBRATED。所有 AI 分數與等級僅供形成性自學參考，不可視作香港考評局正式評分或等同教師批改。",
      sampleCount: 0,
      minRequiredForCalibration: MIN_REQUIRED_CALIBRATION_SAMPLES,
      maeNormalized: null,
      bandAgreementRate: null,
      quadraticWeightedKappa: null,
      factualErrorPrecision: null,
      factualErrorRecall: null,
      falsePositiveFeedbackRate: null,
      falseNegativeFeedbackRate: null,
      byQuestionType: {},
      byStage: {
        junior: { sampleCount: 0, maeNormalized: null },
        senior: { sampleCount: 0, maeNormalized: null },
      },
      byAbilityLevel: {
        low: { sampleCount: 0, maeNormalized: null },
        mid: { sampleCount: 0, maeNormalized: null },
        high: { sampleCount: 0, maeNormalized: null },
      },
    };
  }

  const withBands = valid.filter((p) => p.teacherBand && p.aiBand);
  const bandAgreementRate =
    withBands.length > 0
      ? Number(
          (
            withBands.filter((p) => p.teacherBand === p.aiBand).length / withBands.length
          ).toFixed(4),
        )
      : null;

  const factualPairs = valid.filter(
    (p) =>
      typeof p.teacherFlaggedFactualError === "boolean" &&
      typeof p.aiFlaggedFactualError === "boolean",
  );
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (const p of factualPairs) {
    if (p.teacherFlaggedFactualError && p.aiFlaggedFactualError) tp += 1;
    else if (!p.teacherFlaggedFactualError && p.aiFlaggedFactualError) fp += 1;
    else if (p.teacherFlaggedFactualError && !p.aiFlaggedFactualError) fn += 1;
    else tn += 1;
  }

  const byQuestionType: Record<string, { sampleCount: number; maeNormalized: number | null }> = {};
  for (const p of valid) {
    const group = valid.filter((x) => x.questionType === p.questionType);
    if (!byQuestionType[p.questionType]) {
      byQuestionType[p.questionType] = {
        sampleCount: group.length,
        maeNormalized: computeMae(group),
      };
    }
  }

  const junior = valid.filter((p) => p.stage === "junior");
  const senior = valid.filter((p) => p.stage === "senior");
  const low = valid.filter((p) => p.abilityLevel === "low");
  const mid = valid.filter((p) => p.abilityLevel === "mid");
  const high = valid.filter((p) => p.abilityLevel === "high");

  const status: CalibrationReport["calibrationStatus"] =
    valid.length >= MIN_REQUIRED_CALIBRATION_SAMPLES
      ? "CALIBRATED"
      : valid.length >= LIMITED_SAMPLE_THRESHOLD
        ? "LIMITED_SAMPLE"
        : "NOT_CALIBRATED";

  return {
    calibrationStatus: status,
    isTeacherEquivalent: false,
    disclaimer:
      status === "CALIBRATED"
        ? "已完成教師樣本統計校準，惟 AI 評分仍只供形成性自學與教師參考，並非香港考評局正式評分。"
        : "教師批改校準樣本不足，AI 評分仍未達穩定校準門檻；所有分數僅供形成性自學參考，並非香港考評局正式評分。",
    sampleCount: valid.length,
    minRequiredForCalibration: MIN_REQUIRED_CALIBRATION_SAMPLES,
    maeNormalized: computeMae(valid),
    bandAgreementRate,
    quadraticWeightedKappa: computeQuadraticWeightedKappa(valid),
    factualErrorPrecision: tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : null,
    factualErrorRecall: tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : null,
    falsePositiveFeedbackRate: fp + tn > 0 ? Number((fp / (fp + tn)).toFixed(4)) : null,
    falseNegativeFeedbackRate: fn + tp > 0 ? Number((fn / (fn + tp)).toFixed(4)) : null,
    byQuestionType,
    byStage: {
      junior: { sampleCount: junior.length, maeNormalized: computeMae(junior) },
      senior: { sampleCount: senior.length, maeNormalized: computeMae(senior) },
    },
    byAbilityLevel: {
      low: { sampleCount: low.length, maeNormalized: computeMae(low) },
      mid: { sampleCount: mid.length, maeNormalized: computeMae(mid) },
      high: { sampleCount: high.length, maeNormalized: computeMae(high) },
    },
  };
}
