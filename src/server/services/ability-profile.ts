/**
 * 學生歷史能力剖析服務（L1–L4 歷史思維能力、信心度、重複錯誤及個人化溫習建議）。
 *
 * 設計原則：
 *   - 嚴格忽略缺少 `skill` 標籤的題目，絕不憑空推斷能力。
 *   - 小樣本（n < 5）一律標示低信心或樣本不足，不作武斷評級。
 *   - 所有教學建議只屬診斷參考，不為學生貼上固定能力標籤。
 */
import { getDb } from "../db/connection";

export type HistoricalThinkingLevel = "L1" | "L2" | "L3" | "L4";

export type AbilityConfidence = "insufficient" | "low" | "moderate" | "high";

export interface AbilityLevelMetric {
  level: HistoricalThinkingLevel;
  label: string;
  scorePercent: number | null;
  sampleSize: number;
  confidence: AbilityConfidence;
  dataSources: ("objective" | "dbq" | "essay")[];
  note: string;
}

export interface DiagnosticActionSuggestion {
  pattern: string;
  likelyProblem: string;
  suggestedAction: string;
  evidenceSummary: string;
  priority: "high" | "medium";
}

export interface PersonalizedRecommendation {
  kind: "timeline" | "concept-distinction" | "causal-chain" | "dbq-clue" | "comparison" | "remedial-revision";
  title: string;
  reason: string;
  targetHref: string;
  linkedSampleSize: number;
}

export interface HistoricalAbilityProfile {
  levels: AbilityLevelMetric[];
  excludedBlankSkillAttempts: number;
  objectiveAttemptsEvaluated: number;
  dbqSubmissionsEvaluated: number;
  essaySubmissionsEvaluated: number;
  strengths: string[];
  weaknesses: string[];
  teacherActionSuggestions: DiagnosticActionSuggestion[];
  recommendedPractice: PersonalizedRecommendation[];
  disclaimer: string;
}

const LEVEL_LABELS: Record<HistoricalThinkingLevel, string> = {
  L1: "L1 記憶與辨識歷史史實",
  L2: "L2 理解歷史概念與脈絡",
  L3: "L3 解釋因果、變遷與延續",
  L4: "L4 比較、分析與評價史料及詮釋",
};

function computeConfidence(sampleSize: number): AbilityConfidence {
  if (sampleSize < 3) return "insufficient";
  if (sampleSize < 8) return "low";
  if (sampleSize < 20) return "moderate";
  return "high";
}

function mapObjectiveSkillToLevel(skill: string): HistoricalThinkingLevel | null {
  const s = skill.trim().toLowerCase();
  if (!s) return null;
  if (/recall|fact|chronolog|time|date|sequence|識別|記憶|時序|史實|年代/.test(s)) return "L1";
  if (/concept|context|understand|comprehend|概念|理解|脈絡|定義/.test(s)) return "L2";
  if (/caus|change|continuit|effect|impact|因果|轉變|變遷|延續|影響/.test(s)) return "L3";
  if (/evaluat|compar|analy|source|eviden|interpret|比較|分析|評價|史料|詮釋|推論/.test(s)) return "L4";
  return null;
}

function tableExists(name: string): boolean {
  const row = getDb()
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { name: string } | undefined;
  return Boolean(row);
}

export function buildHistoricalAbilityProfile(learnerId: string): HistoricalAbilityProfile {
  const db = getDb();

  const buckets: Record<
    HistoricalThinkingLevel,
    { earned: number; total: number; count: number; sources: Set<"objective" | "dbq" | "essay"> }
  > = {
    L1: { earned: 0, total: 0, count: 0, sources: new Set() },
    L2: { earned: 0, total: 0, count: 0, sources: new Set() },
    L3: { earned: 0, total: 0, count: 0, sources: new Set() },
    L4: { earned: 0, total: 0, count: 0, sources: new Set() },
  };

  let excludedBlankSkillAttempts = 0;
  let objectiveAttemptsEvaluated = 0;
  let chronologyErrors = 0;
  let chronologyTotal = 0;
  let causationErrors = 0;
  let causationTotal = 0;
  const conceptErrors = new Map<string, number>();

  const objRows = db
    .prepare(
      `SELECT q.skill AS skill, q.knowledge_point AS kp, q.topic_id AS topicId,
              a.is_correct AS isCorrect, a.uncertain AS uncertain
       FROM attempts a
       JOIN practice_sessions s ON s.id = a.session_id
       JOIN questions q ON q.id = a.question_id
       WHERE s.learner_id = ?
         AND q.status = 'published'
         AND q.teacher_confirmation_required = 0
         AND (a.question_revision IS NULL OR a.question_revision = q.revision)
         AND a.is_correct IS NOT NULL
         AND COALESCE(a.uncertain, 0) = 0`,
    )
    .all(learnerId) as unknown as Array<{
    skill: string | null;
    kp: string | null;
    topicId: string;
    isCorrect: number;
    uncertain: number;
  }>;

  for (const row of objRows) {
    const isCorrect = row.isCorrect === 1;
    if (!isCorrect && row.kp) {
      conceptErrors.set(row.kp, (conceptErrors.get(row.kp) ?? 0) + 1);
    }
    const skill = (row.skill ?? "").trim();
    if (!skill) {
      excludedBlankSkillAttempts += 1;
      continue;
    }
    const level = mapObjectiveSkillToLevel(skill);
    if (!level) {
      excludedBlankSkillAttempts += 1;
      continue;
    }
    objectiveAttemptsEvaluated += 1;
    buckets[level].earned += isCorrect ? 1 : 0;
    buckets[level].total += 1;
    buckets[level].count += 1;
    buckets[level].sources.add("objective");

    if (/chronolog|time|date|sequence|時序|年代/.test(skill.toLowerCase())) {
      chronologyTotal += 1;
      if (!isCorrect) chronologyErrors += 1;
    }
    if (/caus|因果/.test(skill.toLowerCase())) {
      causationTotal += 1;
      if (!isCorrect) causationErrors += 1;
    }
  }

  let dbqSubmissionsEvaluated = 0;
  let dbqEarned = 0;
  let dbqMax = 0;
  if (tableExists("dbq_submissions")) {
    const dbqRows = db
      .prepare(
        `SELECT total_score AS totalScore, max_score AS maxScore
         FROM dbq_submissions
         WHERE learner_id = ? AND max_score > 0 AND total_score >= 0`,
      )
      .all(learnerId) as unknown as Array<{ totalScore: number; maxScore: number }>;

    for (const row of dbqRows) {
      dbqSubmissionsEvaluated += 1;
      dbqEarned += row.totalScore;
      dbqMax += row.maxScore;
      buckets.L4.earned += row.totalScore;
      buckets.L4.total += row.maxScore;
      buckets.L4.count += 1;
      buckets.L4.sources.add("dbq");
    }
  }

  let essaySubmissionsEvaluated = 0;
  let essayOneSidedCount = 0;
  if (tableExists("essay_submissions") && tableExists("essay_attempts")) {
    const essayRows = db
      .prepare(
        `SELECT es.estimated_band AS band, es.band_cap_reasons_json AS caps
         FROM essay_submissions es
         JOIN essay_attempts ea ON ea.id = es.attempt_id
         WHERE ea.learner_id = ?`,
      )
      .all(learnerId) as unknown as Array<{ band: string | null; caps: string }>;

    const bandMap: Record<string, number> = {
      "below-basic": 0.25,
      "needs-improvement": 0.45,
      "solid-basic": 0.65,
      good: 0.8,
      excellent: 0.92,
    };

    for (const row of essayRows) {
      essaySubmissionsEvaluated += 1;
      if (row.caps && /無比較|延續|單方|欠缺其他因素/.test(row.caps)) {
        essayOneSidedCount += 1;
      }
      const mapped = row.band ? bandMap[row.band] : undefined;
      if (mapped !== undefined) {
        buckets.L4.earned += mapped;
        buckets.L4.total += 1;
        buckets.L4.count += 1;
        buckets.L4.sources.add("essay");
      }
    }
  }

  const levels: AbilityLevelMetric[] = (["L1", "L2", "L3", "L4"] as const).map((level) => {
    const b = buckets[level];
    const confidence = computeConfidence(b.count);
    const scorePercent =
      b.total > 0 && confidence !== "insufficient"
        ? Math.round((b.earned / b.total) * 100)
        : null;
    const note =
      confidence === "insufficient"
        ? `樣本不足（${b.count} 次），暫不計算能力分數`
        : confidence === "low"
          ? `樣本較少（${b.count} 次），僅供初步參考`
          : `根據 ${b.count} 次有效記錄計算`;

    return {
      level,
      label: LEVEL_LABELS[level],
      scorePercent,
      sampleSize: b.count,
      confidence,
      dataSources: [...b.sources],
      note,
    };
  });

  const strengths = levels
    .filter((l) => l.scorePercent !== null && l.scorePercent >= 75 && l.confidence !== "insufficient")
    .map((l) => `${l.label}（${l.scorePercent}%，樣本 ${l.sampleSize}）`);

  const weaknesses = levels
    .filter((l) => l.scorePercent !== null && l.scorePercent < 60 && l.confidence !== "insufficient")
    .map((l) => `${l.label}（${l.scorePercent}%，樣本 ${l.sampleSize}）`);

  const teacherActionSuggestions: DiagnosticActionSuggestion[] = [];
  const recommendedPractice: PersonalizedRecommendation[] = [];

  if (chronologyTotal >= 3 && chronologyErrors / chronologyTotal >= 0.4) {
    teacherActionSuggestions.push({
      pattern: "時序／年份錯誤率偏高",
      likelyProblem: "歷史時間脈絡掌握較弱",
      suggestedAction: "建議複習課題時間線，加強事件先後與年份定位練習。",
      evidenceSummary: `時序題錯誤 ${chronologyErrors}/${chronologyTotal} 次`,
      priority: "high",
    });
    recommendedPractice.push({
      kind: "timeline",
      title: "時間線與先後次序鞏固練習",
      reason: `你最近在 ${chronologyTotal} 題時序／年份題中答錯了 ${chronologyErrors} 題。`,
      targetHref: "/study",
      linkedSampleSize: chronologyTotal,
    });
  }

  if (causationTotal >= 3 && causationErrors / causationTotal >= 0.4) {
    teacherActionSuggestions.push({
      pattern: "因果題表現偏弱",
      likelyProblem: "可能混淆時間先後與因果關係",
      suggestedAction: "進行背景、導火線與結果的因果鏈拆解練習。",
      evidenceSummary: `因果題錯誤 ${causationErrors}/${causationTotal} 次`,
      priority: "high",
    });
    recommendedPractice.push({
      kind: "causal-chain",
      title: "歷史因果鏈練習（先後 vs 因果）",
      reason: `你最近在 ${causationTotal} 題因果題中答錯了 ${causationErrors} 題。`,
      targetHref: "/tutor",
      linkedSampleSize: causationTotal,
    });
  }

  if (dbqMax > 0 && dbqSubmissionsEvaluated >= 2 && dbqEarned / dbqMax < 0.6) {
    teacherActionSuggestions.push({
      pattern: "資料回應題（DBQ）得分偏低",
      likelyProblem: "可能未能有效提取或引用史料線索",
      suggestedAction: "先集中練習線索提取與「先引資料、再結合史實」的短題。",
      evidenceSummary: `DBQ 累計平均 ${Math.round((dbqEarned / dbqMax) * 100)}%（${dbqSubmissionsEvaluated} 次提交）`,
      priority: "high",
    });
    recommendedPractice.push({
      kind: "dbq-clue",
      title: "DBQ 史料線索提取專項練習",
      reason: `你的 DBQ 累計平均得分為 ${Math.round((dbqEarned / dbqMax) * 100)}%（${dbqSubmissionsEvaluated} 次）。`,
      targetHref: "/advanced",
      linkedSampleSize: dbqSubmissionsEvaluated,
    });
  }

  if (essayOneSidedCount >= 1) {
    teacherActionSuggestions.push({
      pattern: "論述題出現單方論證／欠缺比較",
      likelyProblem: "比較準則與多角度評價未穩固",
      suggestedAction: "使用比較架構練習正反觀點及延續／轉變對照。",
      evidenceSummary: `偵測到 ${essayOneSidedCount} 次欠缺比較或延續反駁`,
      priority: "medium",
    });
    recommendedPractice.push({
      kind: "comparison",
      title: "多角度比較與駁論框架練習",
      reason: `過去 ${essaySubmissionsEvaluated} 篇論述中有 ${essayOneSidedCount} 次出現單方論證提示。`,
      targetHref: "/advanced",
      linkedSampleSize: essaySubmissionsEvaluated,
    });
  }

  const repeatedConcept = [...conceptErrors.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])[0];
  if (repeatedConcept) {
    teacherActionSuggestions.push({
      pattern: "同一概念重複出錯",
      likelyProblem: `概念「${repeatedConcept[0]}」尚未掌握`,
      suggestedAction: "針對該知識點進行重溫錯題及概念辨析。",
      evidenceSummary: `重複錯誤 ${repeatedConcept[1]} 次`,
      priority: "medium",
    });
    recommendedPractice.push({
      kind: "remedial-revision",
      title: `重溫弱點概念：${repeatedConcept[0]}`,
      reason: `你在「${repeatedConcept[0]}」相關題目重複出錯 ${repeatedConcept[1]} 次。`,
      targetHref: "/",
      linkedSampleSize: repeatedConcept[1],
    });
  }

  return {
    levels,
    excludedBlankSkillAttempts,
    objectiveAttemptsEvaluated,
    dbqSubmissionsEvaluated,
    essaySubmissionsEvaluated,
    strengths,
    weaknesses,
    teacherActionSuggestions,
    recommendedPractice,
    disclaimer:
      "能力剖析僅反映已標記技能標籤且樣本充足的練習記錄（DBQ／論述題屬未經人工全面校準之形成性回饋），僅供教學診斷參考，並非學生固定能力標籤。",
  };
}
