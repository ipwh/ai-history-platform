/**
 * 教師端班級／年級歷史教學分析服務。
 *
 * 聚合客觀題練習、DBQ 資料回應題、論述題及 AI 學伴使用情況，
 * 協助教師識別常見誤解課題、薄弱技能及低樣本警示；不對未授權者暴露單一學生私隱記錄。
 */
import { getDb } from "../db/connection";

export interface TopicWeaknessAggregate {
  topicId: string;
  topicTitle: string;
  attempts: number;
  accuracyPercent: number | null;
  lowSample: boolean;
}

export interface ClassAnalyticsBucket {
  className: string;
  learners: number;
  objectiveAttempts: number;
  objectiveAccuracyPercent: number | null;
  dbqSubmissions: number;
  essaySubmissions: number;
  tutorMessages: number;
  lowSample: boolean;
}

export interface TeacherTeachingAnalytics {
  generatedAt: string;
  scope: {
    formLevel: string | null;
    className: string | null;
  };
  totals: {
    learners: number;
    objectiveAttempts: number;
    dbqSubmissions: number;
    essaySubmissions: number;
    tutorUserMessages: number;
  };
  misunderstoodTopics: TopicWeaknessAggregate[];
  byClass: ClassAnalyticsBucket[];
  commonChronologyErrors: number;
  commonCausationErrors: number;
  repeatedFactualErrorConcepts: Array<{ knowledgePoint: string; errorCount: number }>;
  oneSidedEssayCount: number;
  disclaimer: string;
}

function tableExists(name: string): boolean {
  const row = getDb()
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { name: string } | undefined;
  return Boolean(row);
}

const MIN_RELIABLE_SAMPLE = 5;

export function buildTeacherTeachingAnalytics(filters: {
  formLevel?: string | null;
  className?: string | null;
} = {}): TeacherTeachingAnalytics {
  const db = getDb();
  const className = filters.className?.trim() || null;
  const formLevel = filters.formLevel?.trim() || null;

  const hasRoster = tableExists("roster_students");
  const learnerWhere: string[] = [];
  const learnerParams: string[] = [];
  if (hasRoster && className) {
    learnerWhere.push("r.class_name = ?");
    learnerParams.push(className);
  } else if (hasRoster && formLevel) {
    learnerWhere.push("r.class_name LIKE ?");
    learnerParams.push(`${formLevel}%`);
  }
  const whereClause = learnerWhere.length > 0 ? ` AND ${learnerWhere.join(" AND ")}` : "";
  const rosterJoin = (learnerCol: string) =>
    hasRoster
      ? `LEFT JOIN roster_students r ON lower(r.email) = CASE WHEN lower(${learnerCol}) LIKE 'school:%' THEN substr(lower(${learnerCol}), 8) ELSE '' END`
      : "";
  const classExpr = hasRoster ? "COALESCE(r.class_name, '未分班')" : "'未分班'";

  const learnerRow = db
    .prepare(
      `SELECT COUNT(DISTINCT s.learner_id) AS learners
       FROM practice_sessions s
       ${rosterJoin("s.learner_id")}
       WHERE 1=1${whereClause}`,
    )
    .get(...learnerParams) as { learners: number };

  const objRows = db
    .prepare(
      `SELECT q.topic_id AS topicId, t.title AS topicTitle,
              COALESCE(q.skill, '') AS skill,
              COALESCE(q.knowledge_point, '') AS kp,
              ${classExpr} AS className,
              s.learner_id AS learnerId,
              a.is_correct AS isCorrect
       FROM attempts a
       JOIN practice_sessions s ON s.id = a.session_id
       JOIN questions q ON q.id = a.question_id
       JOIN topics t ON t.id = q.topic_id
       ${rosterJoin("s.learner_id")}
       WHERE q.status = 'published'
         AND a.is_correct IS NOT NULL
         AND COALESCE(a.uncertain, 0) = 0${whereClause}`,
    )
    .all(...learnerParams) as unknown as Array<{
    topicId: string;
    topicTitle: string;
    skill: string;
    kp: string;
    className: string;
    learnerId: string;
    isCorrect: number;
  }>;

  const topicMap = new Map<string, { title: string; correct: number; total: number }>();
  const classMap = new Map<
    string,
    { learners: Set<string>; correct: number; total: number; dbq: number; essay: number; tutor: number }
  >();
  const conceptErrors = new Map<string, number>();
  let commonChronologyErrors = 0;
  let commonCausationErrors = 0;

  for (const row of objRows) {
    const t = topicMap.get(row.topicId) ?? { title: row.topicTitle, correct: 0, total: 0 };
    t.total += 1;
    if (row.isCorrect === 1) t.correct += 1;
    topicMap.set(row.topicId, t);

    const c = classMap.get(row.className) ?? {
      learners: new Set<string>(),
      correct: 0,
      total: 0,
      dbq: 0,
      essay: 0,
      tutor: 0,
    };
    c.learners.add(row.learnerId);
    c.total += 1;
    if (row.isCorrect === 1) c.correct += 1;
    classMap.set(row.className, c);

    if (row.isCorrect !== 1) {
      if (row.kp) conceptErrors.set(row.kp, (conceptErrors.get(row.kp) ?? 0) + 1);
      const lowerSkill = row.skill.toLowerCase();
      if (/chronolog|time|date|時序|年代/.test(lowerSkill)) commonChronologyErrors += 1;
      if (/caus|因果/.test(lowerSkill)) commonCausationErrors += 1;
    }
  }

  let dbqSubmissions = 0;
  if (tableExists("dbq_submissions")) {
    const rows = db
      .prepare(
        `SELECT ${classExpr} AS className, ds.learner_id AS learnerId
         FROM dbq_submissions ds
         ${rosterJoin("ds.learner_id")}
         WHERE 1=1${whereClause}`,
      )
      .all(...learnerParams) as unknown as Array<{ className: string; learnerId: string }>;
    dbqSubmissions = rows.length;
    for (const r of rows) {
      const c = classMap.get(r.className) ?? {
        learners: new Set<string>(),
        correct: 0,
        total: 0,
        dbq: 0,
        essay: 0,
        tutor: 0,
      };
      c.learners.add(r.learnerId);
      c.dbq += 1;
      classMap.set(r.className, c);
    }
  }

  let essaySubmissions = 0;
  let oneSidedEssayCount = 0;
  if (tableExists("essay_submissions") && tableExists("essay_attempts")) {
    const rows = db
      .prepare(
        `SELECT ${classExpr} AS className, ea.learner_id AS learnerId,
                es.band_cap_reasons_json AS caps
         FROM essay_submissions es
         JOIN essay_attempts ea ON ea.id = es.attempt_id
         ${rosterJoin("ea.learner_id")}
         WHERE 1=1${whereClause}`,
      )
      .all(...learnerParams) as unknown as Array<{ className: string; learnerId: string; caps: string }>;
    essaySubmissions = rows.length;
    for (const r of rows) {
      if (r.caps && /無比較|延續|單方|欠缺其他因素/.test(r.caps)) oneSidedEssayCount += 1;
      const c = classMap.get(r.className) ?? {
        learners: new Set<string>(),
        correct: 0,
        total: 0,
        dbq: 0,
        essay: 0,
        tutor: 0,
      };
      c.learners.add(r.learnerId);
      c.essay += 1;
      classMap.set(r.className, c);
    }
  }

  let tutorUserMessages = 0;
  if (tableExists("tutor_messages") && tableExists("tutor_sessions")) {
    const rows = db
      .prepare(
        `SELECT ${classExpr} AS className, ts.learnerId AS learnerId
         FROM tutor_messages tm
         JOIN tutor_sessions ts ON ts.id = tm.sessionId
         ${rosterJoin("ts.learnerId")}
         WHERE tm.role = 'user'${whereClause}`,
      )
      .all(...learnerParams) as unknown as Array<{ className: string; learnerId: string }>;
    tutorUserMessages = rows.length;
    for (const r of rows) {
      const c = classMap.get(r.className) ?? {
        learners: new Set<string>(),
        correct: 0,
        total: 0,
        dbq: 0,
        essay: 0,
        tutor: 0,
      };
      c.learners.add(r.learnerId);
      c.tutor += 1;
      classMap.set(r.className, c);
    }
  }

  const misunderstoodTopics: TopicWeaknessAggregate[] = [...topicMap.entries()]
    .map(([topicId, stats]) => ({
      topicId,
      topicTitle: stats.title,
      attempts: stats.total,
      accuracyPercent: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : null,
      lowSample: stats.total < MIN_RELIABLE_SAMPLE,
    }))
    .sort((a, b) => (a.accuracyPercent ?? 999) - (b.accuracyPercent ?? 999))
    .slice(0, 10);

  const byClass: ClassAnalyticsBucket[] = [...classMap.entries()]
    .map(([cls, stats]) => ({
      className: cls,
      learners: stats.learners.size,
      objectiveAttempts: stats.total,
      objectiveAccuracyPercent:
        stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : null,
      dbqSubmissions: stats.dbq,
      essaySubmissions: stats.essay,
      tutorMessages: stats.tutor,
      lowSample: stats.learners.size < MIN_RELIABLE_SAMPLE || stats.total < MIN_RELIABLE_SAMPLE,
    }))
    .sort((a, b) => a.className.localeCompare(b.className));

  const repeatedFactualErrorConcepts = [...conceptErrors.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([knowledgePoint, errorCount]) => ({ knowledgePoint, errorCount }));

  return {
    generatedAt: new Date().toISOString(),
    scope: { formLevel, className },
    totals: {
      learners: learnerRow.learners,
      objectiveAttempts: objRows.length,
      dbqSubmissions,
      essaySubmissions,
      tutorUserMessages,
    },
    misunderstoodTopics,
    byClass,
    commonChronologyErrors,
    commonCausationErrors,
    repeatedFactualErrorConcepts,
    oneSidedEssayCount,
    disclaimer:
      "班級與年級統計僅作教學規劃參考；樣本少於 5 份的數據會標記為 lowSample，不宜作班際比較或學生能力定論。",
  };
}
