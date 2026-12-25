import type {
  DbqAttemptRecord,
  DbqExamFormat,
  DbqFeedback,
  DbqImageTextCallout,
  DbqImageTextStatus,
  DbqInquiryStep,
  DbqMediaItem,
  DbqMediaOrigin,
  DbqPromptListItem,
  DbqPromptPublic,
  DbqPromptStatus,
  DbqPromptTeacher,
  DbqReferenceSample,
  DbqSkill,
  DbqSource,
  DbqSourceChart,
  DbqSourceTable,
  DbqSourceType,
  DbqStage,
  DbqSubQuestionPublic,
  DbqSubQuestionTeacher,
  DbqSubSkill,
  DbqSubmissionRecord,
} from "../../lib/dbq-types";
import {
  dbqFeedbackSchema,
  dbqImageTextCalloutSchema,
  dbqImageTextStatusSchema,
  dbqMediaItemSchema,
  dbqReferenceSampleSchema,
  dbqSourceChartSchema,
  dbqSourceSchema,
  dbqSourceTableSchema,
  dbqSubQuestionTeacherSchema,
} from "../../lib/dbq-types";
import { getDb, newId, nowIso } from "../db/connection";
import { STARTER_DBQ_PROMPTS } from "../seed/dbq-starter-prompts";
import { ensureLearner } from "./learners";

interface DbqPromptMetadata {
  subSkills?: DbqSubSkill[];
  examFormat?: DbqExamFormat;
  difficulty?: 1 | 2 | 3;
  inquirySteps?: DbqInquiryStep[];
}

interface DbqPromptRow {
  id: string;
  title: string;
  stage: string;
  topic_id: string;
  section_ids_json: string;
  skill_type: string;
  sources_json: string;
  sub_questions_json: string;
  rubric_notes: string;
  status: string;
  created_by: string;
  metadata_json?: string;
  created_at: string;
  updated_at: string;
}

interface DbqAttemptRow {
  id: string;
  learner_id: string;
  prompt_id: string;
  status: string;
  answers_json: string;
  inquiry_notes_json?: string | null;
  created_at: string;
  updated_at: string;
}

interface DbqSubmissionRow {
  id: string;
  attempt_id: string;
  learner_id: string;
  prompt_id: string;
  version_no: number;
  answers_json: string;
  feedback_json: string;
  total_score: number;
  max_score: number;
  teacher_note: string | null;
  teacher_email: string | null;
  teacher_noted_at: string | null;
  created_at: string;
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseSources(raw: string): DbqSource[] {
  const parsed = parseJson<unknown[]>(raw, []);
  if (!Array.isArray(parsed)) return [];
  const results: DbqSource[] = [];
  for (const item of parsed) {
    const res = dbqSourceSchema.safeParse(item);
    if (res.success) results.push(res.data);
  }
  return results;
}

function parseSubQuestionsTeacher(raw: string): DbqSubQuestionTeacher[] {
  const parsed = parseJson<unknown[]>(raw, []);
  if (!Array.isArray(parsed)) return [];
  const results: DbqSubQuestionTeacher[] = [];
  for (const item of parsed) {
    const res = dbqSubQuestionTeacherSchema.safeParse(item);
    if (res.success) results.push(res.data);
  }
  return results;
}

function toPublicSubQuestions(items: DbqSubQuestionTeacher[]): DbqSubQuestionPublic[] {
  return items.map((item) => ({
    id: item.id,
    label: item.label,
    question: item.question,
    marks: item.marks,
    skillHint: item.skillHint,
    ...(item.scaffold ? { scaffold: item.scaffold } : {}),
    ...(item.subSkills ? { subSkills: item.subSkills } : {}),
  }));
}

function mapPromptTeacher(row: DbqPromptRow): DbqPromptTeacher {
  const subQuestions = parseSubQuestionsTeacher(row.sub_questions_json);
  const meta = parseJson<DbqPromptMetadata>(row.metadata_json ?? "{}", {});
  return {
    id: row.id,
    title: row.title,
    stage: row.stage as DbqStage,
    topicId: row.topic_id,
    sectionIds: parseJson<string[]>(row.section_ids_json, []),
    skillType: row.skill_type as DbqSkill,
    ...(Array.isArray(meta.subSkills) && meta.subSkills.length > 0 ? { subSkills: meta.subSkills } : {}),
    ...(meta.examFormat ? { examFormat: meta.examFormat } : {}),
    ...(meta.difficulty ? { difficulty: meta.difficulty } : {}),
    ...(Array.isArray(meta.inquirySteps) && meta.inquirySteps.length > 0
      ? { inquirySteps: meta.inquirySteps }
      : {}),
    sources: parseSources(row.sources_json),
    subQuestions,
    maxMarks: subQuestions.reduce((sum, item) => sum + item.marks, 0),
    rubricNotes: row.rubric_notes,
    status: row.status as DbqPromptStatus,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPromptPublic(row: DbqPromptRow): DbqPromptPublic {
  const teacher = mapPromptTeacher(row);
  const isPersonalAi = (row.created_by ?? "").startsWith("student:");
  return {
    id: teacher.id,
    title: teacher.title,
    stage: teacher.stage,
    topicId: teacher.topicId,
    sectionIds: teacher.sectionIds,
    skillType: teacher.skillType,
    ...(teacher.subSkills ? { subSkills: teacher.subSkills } : {}),
    ...(teacher.examFormat ? { examFormat: teacher.examFormat } : {}),
    ...(teacher.difficulty ? { difficulty: teacher.difficulty } : {}),
    ...(teacher.inquirySteps ? { inquirySteps: teacher.inquirySteps } : {}),
    sources: teacher.sources,
    subQuestions: toPublicSubQuestions(teacher.subQuestions),
    maxMarks: teacher.maxMarks,
    status: teacher.status,
    ...(isPersonalAi ? { isPersonalAi: true } : {}),
    createdAt: teacher.createdAt,
    updatedAt: teacher.updatedAt,
  };
}

function mapAttempt(row: DbqAttemptRow): DbqAttemptRecord {
  return {
    id: row.id,
    learnerId: row.learner_id,
    promptId: row.prompt_id,
    status: row.status as DbqAttemptRecord["status"],
    answers: parseJson<Record<string, string>>(row.answers_json, {}),
    inquiryNotes: row.inquiry_notes_json
      ? parseJson<Record<string, string>>(row.inquiry_notes_json, {})
      : {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSubmission(row: DbqSubmissionRow): DbqSubmissionRecord {
  const parsedFeedback = dbqFeedbackSchema.safeParse(parseJson(row.feedback_json, {}));
  const fallbackFeedback: DbqFeedback = parsedFeedback.success
    ? parsedFeedback.data
    : {
        summary: "評改紀錄載入完成。",
        totalScore: row.total_score,
        maxScore: Math.max(1, row.max_score),
        subFeedbacks: [],
        overallStrengths: [],
        revisionTasks: [],
        disclaimer: "此評分與回饋由 AI 輔助生成，僅供校本自學參考，並非香港考評局正式評分。",
      };
  return {
    id: row.id,
    attemptId: row.attempt_id,
    learnerId: row.learner_id,
    promptId: row.prompt_id,
    versionNo: row.version_no,
    answers: parseJson<Record<string, string>>(row.answers_json, {}),
    feedback: fallbackFeedback,
    totalScore: row.total_score,
    maxScore: row.max_score,
    teacherNote: row.teacher_note,
    teacherEmail: row.teacher_email,
    teacherNotedAt: row.teacher_noted_at,
    createdAt: row.created_at,
  };
}

/**
 * 冪等寫入校本示範 DBQ 題組。
 */
export function ensureStarterDbqPrompts(): void {
  const db = getDb();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO dbq_prompts
     (id, title, stage, topic_id, section_ids_json, skill_type, sources_json, sub_questions_json,
      rubric_notes, status, created_by, metadata_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 'system', ?, ?, ?)`,
  );
  const now = nowIso();
  const buildStarterMetadata = (seed: (typeof STARTER_DBQ_PROMPTS)[number]) =>
    JSON.stringify({
      ...(seed.examFormat ? { examFormat: seed.examFormat } : {}),
      ...(seed.subSkills && seed.subSkills.length > 0 ? { subSkills: seed.subSkills } : {}),
      ...(seed.inquirySteps && seed.inquirySteps.length > 0
        ? { inquirySteps: seed.inquirySteps }
        : {}),
    });
  for (const seed of STARTER_DBQ_PROMPTS) {
    insert.run(
      seed.id,
      seed.title,
      seed.stage,
      seed.topicId,
      JSON.stringify(seed.sectionIds),
      seed.skillType,
      JSON.stringify(seed.sources),
      JSON.stringify(seed.subQuestions),
      seed.rubricNotes,
      buildStarterMetadata(seed),
      now,
      now,
    );
  }

  // 冪等補填既有系統種子題的 metadata（examFormat／subSkills／inquirySteps）
  const backfillMetaStmt = db.prepare(
    `UPDATE dbq_prompts SET metadata_json = ?, updated_at = ?
     WHERE id = ? AND created_by = 'system' AND (metadata_json IS NULL OR metadata_json = '' OR metadata_json = '{}')`,
  );
  for (const seed of STARTER_DBQ_PROMPTS) {
    backfillMetaStmt.run(buildStarterMetadata(seed), now, seed.id);
  }

  // 修正早期種子題的舊版 sectionIds 拼寫（僅更新仍為預設舊字串的系統種子）
  const repairSectionIds: readonly [string, string, string[]][] = [
    ["dbq-senior-wwi-origins", '["hs-topic-4-1"]', ["hs-topic-4-international-relations"]],
    ["dbq-senior-cold-war-iron-curtain", '["hs-topic-4-3-1"]', ["hs-topic-4-cold-war"]],
    ["dbq-senior-china-modernisation", '["hs-topic-2-post-mao"]', ["hs-topic-2-reform"]],
    ["dbq-junior-wwii-appeasement", '["topic-9-wwii"]', ["topic-9-interwar", "topic-9-ww2"]],
  ];
  const repairStmt = db.prepare(
    `UPDATE dbq_prompts SET section_ids_json = ? WHERE id = ? AND created_by = 'system' AND section_ids_json = ?`,
  );
  for (const [id, legacyJson, nextSections] of repairSectionIds) {
    repairStmt.run(JSON.stringify(nextSections), id, legacyJson);
  }

  // 冪等升級早期 6 條高中種子題至 HKDSE 卷一雙資料 15 分（3+4+8）規格
  const legacySeniorIds = new Set([
    "dbq-senior-hk-reform",
    "dbq-senior-china-modernisation",
    "dbq-senior-japan-militarism",
    "dbq-senior-wwi-origins",
    "dbq-senior-cold-war-iron-curtain",
    "dbq-senior-intl-coop-economy",
  ]);
  const upgradeStmt = db.prepare(
    `UPDATE dbq_prompts
     SET title = ?, sources_json = ?, sub_questions_json = ?, rubric_notes = ?, updated_at = ?
     WHERE id = ? AND created_by = 'system'`,
  );
  for (const seed of STARTER_DBQ_PROMPTS) {
    if (!legacySeniorIds.has(seed.id)) continue;
    const existing = db
      .prepare("SELECT sub_questions_json FROM dbq_prompts WHERE id = ? AND created_by = 'system'")
      .get(seed.id) as { sub_questions_json: string } | undefined;
    if (!existing) continue;
    const currentSubs = parseSubQuestionsTeacher(existing.sub_questions_json);
    const currentTotal = currentSubs.reduce((sum, item) => sum + item.marks, 0);
    if (currentTotal !== 15) {
      upgradeStmt.run(
        seed.title,
        JSON.stringify(seed.sources),
        JSON.stringify(seed.subQuestions),
        seed.rubricNotes,
        now,
        seed.id,
      );
    }
  }

  // 冪等升級初中種子題至對應 examFormat 規格（標準三階 12 分／快練 6 分）
  const upgradeJuniorStmt = db.prepare(
    `UPDATE dbq_prompts
     SET sub_questions_json = ?, rubric_notes = ?, updated_at = ?
     WHERE id = ? AND created_by = 'system'`,
  );
  for (const seed of STARTER_DBQ_PROMPTS) {
    if (seed.stage !== "junior") continue;
    const existing = db
      .prepare("SELECT sub_questions_json FROM dbq_prompts WHERE id = ? AND created_by = 'system'")
      .get(seed.id) as { sub_questions_json: string } | undefined;
    if (!existing) continue;
    const currentSubs = parseSubQuestionsTeacher(existing.sub_questions_json);
    const currentTotal = currentSubs.reduce((sum, item) => sum + item.marks, 0);
    const expectedMarks = seed.subQuestions.map((item) => item.marks);
    const expectedTotal = expectedMarks.reduce((sum, mark) => sum + mark, 0);
    const needsUpgrade =
      currentSubs.length !== seed.subQuestions.length ||
      currentTotal !== expectedTotal ||
      currentSubs.some((item, index) => item.marks !== expectedMarks[index]);
    if (needsUpgrade) {
      upgradeJuniorStmt.run(
        JSON.stringify(seed.subQuestions),
        seed.rubricNotes,
        now,
        seed.id,
      );
    }
  }

  // 冪等回填內建種子漫畫的靜態 SVG 圖檔路徑，以及數據表／圖表結構化資料（tableData／chartData）
  const backfillSourcesStmt = db.prepare(
    `UPDATE dbq_prompts SET sources_json = ?, updated_at = ? WHERE id = ? AND created_by = 'system'`,
  );
  for (const seed of STARTER_DBQ_PROMPTS) {
    if (!seed.sources.some((s) => Boolean(s.imageUrl || s.tableData || s.chartData))) continue;
    const row = db
      .prepare("SELECT sources_json FROM dbq_prompts WHERE id = ? AND created_by = 'system'")
      .get(seed.id) as { sources_json: string } | undefined;
    if (!row) continue;
    const currentSources = parseSources(row.sources_json);
    let changed = false;
    const patchedSources = currentSources.map((src, idx) => {
      const seedSrc = seed.sources[idx] ?? seed.sources.find((s) => s.label === src.label);
      if (!seedSrc) return src;
      const next = { ...src };
      if (seedSrc.imageUrl && !src.imageUrl?.trim()) {
        next.imageUrl = seedSrc.imageUrl;
        next.imageAlt = src.imageAlt || seedSrc.imageAlt;
        next.imageCaption = src.imageCaption || seedSrc.imageCaption;
        changed = true;
      }
      if (seedSrc.tableData && !src.tableData) {
        next.tableData = seedSrc.tableData;
        changed = true;
      }
      if (seedSrc.chartData && !src.chartData) {
        next.chartData = seedSrc.chartData;
        changed = true;
      }
      return next;
    });
    if (changed) {
      backfillSourcesStmt.run(JSON.stringify(patchedSources), now, seed.id);
    }
  }
}

function parseTopicOrder(topicId: string): number {
  const match = /(\d+)$/.exec(topicId);
  return match ? Number(match[1]) : 999;
}

export function listPublishedDbqPromptsForStudent(
  learnerId: string,
  stage?: DbqStage,
): DbqPromptListItem[] {
  ensureStarterDbqPrompts();
  const db = getDb();
  const personalCreator = `student:${learnerId}`;
  const rows = (
    stage
      ? db
          .prepare(
            `SELECT * FROM dbq_prompts
             WHERE status = 'published'
               AND stage = ?
               AND (COALESCE(created_by, '') NOT LIKE 'student:%' OR created_by = ?)
             ORDER BY stage DESC, updated_at DESC`,
          )
          .all(stage, personalCreator)
      : db
          .prepare(
            `SELECT * FROM dbq_prompts
             WHERE status = 'published'
               AND (COALESCE(created_by, '') NOT LIKE 'student:%' OR created_by = ?)
             ORDER BY stage DESC, updated_at DESC`,
          )
          .all(personalCreator)
  ) as unknown as DbqPromptRow[];

  const subRows = db
    .prepare(
      `SELECT prompt_id, COUNT(*) AS version_count,
              (SELECT s2.total_score FROM dbq_submissions s2
               WHERE s2.learner_id = s1.learner_id AND s2.prompt_id = s1.prompt_id
               ORDER BY s2.version_no DESC LIMIT 1) AS latest_score
       FROM dbq_submissions s1
       WHERE learner_id = ?
       GROUP BY prompt_id`,
    )
    .all(learnerId) as unknown as {
    prompt_id: string;
    version_count: number;
    latest_score: number | null;
  }[];

  const attemptRows = db
    .prepare("SELECT prompt_id, status FROM dbq_attempts WHERE learner_id = ?")
    .all(learnerId) as unknown as { prompt_id: string; status: string }[];

  const statsMap = new Map(subRows.map((item) => [item.prompt_id, item]));
  const attemptMap = new Map(attemptRows.map((item) => [item.prompt_id, item.status]));

  return rows
    .map((row) => {
      const base = mapPromptPublic(row);
      const stat = statsMap.get(base.id);
      const attemptStatus = attemptMap.get(base.id);
      const statusLabel =
        attemptStatus === "revised"
          ? "已修訂"
          : attemptStatus === "submitted"
            ? "已提交批改"
            : attemptStatus === "draft"
              ? "草稿中"
              : "尚未作答";
      return {
        ...base,
        latestScore: stat?.latest_score ?? null,
        versionCount: stat?.version_count ?? 0,
        statusLabel,
      };
    })
    .sort((a, b) => {
      if (a.stage !== b.stage) return a.stage === "senior" ? -1 : 1;
      const aPersonal = Boolean(a.isPersonalAi);
      const bPersonal = Boolean(b.isPersonalAi);
      if (aPersonal !== bPersonal) return aPersonal ? -1 : 1;
      if (aPersonal && bPersonal) {
        return b.createdAt.localeCompare(a.createdAt);
      }
      const diff = parseTopicOrder(a.topicId) - parseTopicOrder(b.topicId);
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
}

export function getPublishedDbqPromptForStudent(
  promptId: string,
  learnerId?: string,
): DbqPromptPublic | null {
  ensureStarterDbqPrompts();
  const row = (
    learnerId
      ? getDb()
          .prepare(
            `SELECT * FROM dbq_prompts
             WHERE id = ? AND status = 'published'
               AND (COALESCE(created_by, '') NOT LIKE 'student:%' OR created_by = ?)`,
          )
          .get(promptId, `student:${learnerId}`)
      : getDb()
          .prepare(
            `SELECT * FROM dbq_prompts
             WHERE id = ? AND status = 'published'
               AND COALESCE(created_by, '') NOT LIKE 'student:%'`,
          )
          .get(promptId)
  ) as unknown as DbqPromptRow | undefined;
  return row ? mapPromptPublic(row) : null;
}

export function getDbqPromptInternal(promptId: string): DbqPromptTeacher | null {
  ensureStarterDbqPrompts();
  const row = getDb()
    .prepare("SELECT * FROM dbq_prompts WHERE id = ?")
    .get(promptId) as unknown as DbqPromptRow | undefined;
  return row ? mapPromptTeacher(row) : null;
}

export function listDbqPromptsForTeacher(includeStudentPersonal = false): DbqPromptTeacher[] {
  ensureStarterDbqPrompts();
  const db = getDb();
  const rows = (
    includeStudentPersonal
      ? db.prepare("SELECT * FROM dbq_prompts ORDER BY updated_at DESC").all()
      : db
          .prepare(
            "SELECT * FROM dbq_prompts WHERE COALESCE(created_by, '') NOT LIKE 'student:%' ORDER BY updated_at DESC",
          )
          .all()
  ) as unknown as DbqPromptRow[];
  return rows.map(mapPromptTeacher);
}

export function createDbqPrompt(input: {
  id?: string;
  title: string;
  stage: DbqStage;
  topicId: string;
  sectionIds?: string[];
  skillType: DbqSkill;
  subSkills?: DbqSubSkill[];
  examFormat?: DbqExamFormat;
  difficulty?: 1 | 2 | 3;
  inquirySteps?: DbqInquiryStep[];
  sources: DbqSource[];
  subQuestions: DbqSubQuestionTeacher[];
  rubricNotes?: string;
  status?: DbqPromptStatus;
  createdBy: string;
}): DbqPromptTeacher {
  const id = input.id?.trim() || newId("dbq");
  const now = nowIso();
  const metadata: DbqPromptMetadata = {
    ...(input.subSkills && input.subSkills.length > 0 ? { subSkills: input.subSkills } : {}),
    ...(input.examFormat ? { examFormat: input.examFormat } : {}),
    ...(input.difficulty ? { difficulty: input.difficulty } : {}),
    ...(input.inquirySteps && input.inquirySteps.length > 0 ? { inquirySteps: input.inquirySteps } : {}),
  };
  getDb()
    .prepare(
      `INSERT INTO dbq_prompts
       (id, title, stage, topic_id, section_ids_json, skill_type, sources_json, sub_questions_json,
        rubric_notes, status, created_by, metadata_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.title.trim(),
      input.stage,
      input.topicId,
      JSON.stringify(input.sectionIds ?? []),
      input.skillType,
      JSON.stringify(input.sources),
      JSON.stringify(input.subQuestions),
      (input.rubricNotes ?? "").trim(),
      input.status ?? "published",
      input.createdBy,
      JSON.stringify(metadata),
      now,
      now,
    );
  const created = getDbqPromptInternal(id);
  if (!created) throw new Error("無法建立資料回應題");
  return created;
}

export function updateDbqPrompt(
  promptId: string,
  patch: Partial<{
    title: string;
    stage: DbqStage;
    topicId: string;
    sectionIds: string[];
    skillType: DbqSkill;
    sources: DbqSource[];
    subQuestions: DbqSubQuestionTeacher[];
    rubricNotes: string;
    status: DbqPromptStatus;
  }>,
): DbqPromptTeacher | null {
  const existing = getDbqPromptInternal(promptId);
  if (!existing) return null;
  const now = nowIso();
  getDb()
    .prepare(
      `UPDATE dbq_prompts
       SET title = ?, stage = ?, topic_id = ?, section_ids_json = ?, skill_type = ?,
           sources_json = ?, sub_questions_json = ?, rubric_notes = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      patch.title?.trim() ?? existing.title,
      patch.stage ?? existing.stage,
      patch.topicId ?? existing.topicId,
      JSON.stringify(patch.sectionIds ?? existing.sectionIds),
      patch.skillType ?? existing.skillType,
      JSON.stringify(patch.sources ?? existing.sources),
      JSON.stringify(patch.subQuestions ?? existing.subQuestions),
      patch.rubricNotes !== undefined ? patch.rubricNotes.trim() : existing.rubricNotes,
      patch.status ?? existing.status,
      now,
      promptId,
    );
  return getDbqPromptInternal(promptId);
}

export function findOrCreateDbqAttempt(learnerId: string, promptId: string): DbqAttemptRecord {
  ensureLearner(learnerId);
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM dbq_attempts WHERE learner_id = ? AND prompt_id = ?")
    .get(learnerId, promptId) as unknown as DbqAttemptRow | undefined;
  if (existing) return mapAttempt(existing);

  const id = newId("dbqa");
  const now = nowIso();
  db.prepare(
    `INSERT INTO dbq_attempts (id, learner_id, prompt_id, status, answers_json, created_at, updated_at)
     VALUES (?, ?, ?, 'draft', '{}', ?, ?)`,
  ).run(id, learnerId, promptId, now, now);

  const created = db
    .prepare("SELECT * FROM dbq_attempts WHERE id = ?")
    .get(id) as unknown as DbqAttemptRow;
  return mapAttempt(created);
}

export function getDbqAttemptById(attemptId: string): DbqAttemptRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM dbq_attempts WHERE id = ?")
    .get(attemptId) as unknown as DbqAttemptRow | undefined;
  return row ? mapAttempt(row) : null;
}

export function listDbqSubmissions(attemptId: string): DbqSubmissionRecord[] {
  const rows = getDb()
    .prepare("SELECT * FROM dbq_submissions WHERE attempt_id = ? ORDER BY version_no DESC")
    .all(attemptId) as unknown as DbqSubmissionRow[];
  return rows.map(mapSubmission);
}

export function saveDbqAttemptDraft(input: {
  attemptId: string;
  learnerId: string;
  answers: Record<string, string>;
  inquiryNotes?: Record<string, string>;
}): DbqAttemptRecord | null {
  const db = getDb();
  const existing = getDbqAttemptById(input.attemptId);
  if (!existing || existing.learnerId !== input.learnerId) return null;
  const now = nowIso();
  if (input.inquiryNotes !== undefined) {
    db.prepare(
      "UPDATE dbq_attempts SET answers_json = ?, inquiry_notes_json = ?, updated_at = ? WHERE id = ?",
    ).run(
      JSON.stringify(input.answers),
      JSON.stringify(input.inquiryNotes),
      now,
      input.attemptId,
    );
  } else {
    db.prepare("UPDATE dbq_attempts SET answers_json = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(input.answers),
      now,
      input.attemptId,
    );
  }
  return getDbqAttemptById(input.attemptId);
}

export function createDbqSubmission(input: {
  attemptId: string;
  learnerId: string;
  promptId: string;
  answers: Record<string, string>;
  feedback: DbqFeedback;
}): DbqSubmissionRecord {
  const db = getDb();
  const latest = db
    .prepare("SELECT MAX(version_no) AS max_ver FROM dbq_submissions WHERE attempt_id = ?")
    .get(input.attemptId) as unknown as { max_ver: number | null } | undefined;
  const versionNo = (latest?.max_ver ?? 0) + 1;
  const id = newId("dbqs");
  const now = nowIso();

  db.prepare(
    `INSERT INTO dbq_submissions
     (id, attempt_id, learner_id, prompt_id, version_no, answers_json, feedback_json,
      total_score, max_score, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.attemptId,
    input.learnerId,
    input.promptId,
    versionNo,
    JSON.stringify(input.answers),
    JSON.stringify(input.feedback),
    input.feedback.totalScore,
    input.feedback.maxScore,
    now,
  );

  const nextStatus = versionNo >= 2 ? "revised" : "submitted";
  db.prepare("UPDATE dbq_attempts SET status = ?, answers_json = ?, updated_at = ? WHERE id = ?").run(
    nextStatus,
    JSON.stringify(input.answers),
    now,
    input.attemptId,
  );

  const row = db
    .prepare("SELECT * FROM dbq_submissions WHERE id = ?")
    .get(id) as unknown as DbqSubmissionRow;
  return mapSubmission(row);
}

export function addTeacherNoteToDbqSubmission(input: {
  submissionId: string;
  teacherNote: string;
  teacherEmail: string;
}): DbqSubmissionRecord | null {
  const db = getDb();
  const now = nowIso();
  const info = db
    .prepare(
      `UPDATE dbq_submissions
       SET teacher_note = ?, teacher_email = ?, teacher_noted_at = ?
       WHERE id = ?`,
    )
    .run(input.teacherNote.trim(), input.teacherEmail, now, input.submissionId);
  if (info.changes === 0) return null;
  const row = db
    .prepare("SELECT * FROM dbq_submissions WHERE id = ?")
    .get(input.submissionId) as unknown as DbqSubmissionRow | undefined;
  return row ? mapSubmission(row) : null;
}

/* ------------------------------------------------------------------ */
/* 伺服器端 DBQ 參考風格庫（出版社／模擬卷／歷屆試題，永不公開給學生）  */
/* ------------------------------------------------------------------ */

interface DbqReferenceRow {
  id: string;
  stage: string;
  topic_id: string;
  section_ids_json: string;
  skill_type: string;
  sub_skills_json: string;
  source_types_json: string;
  mark_pattern: string;
  title: string;
  sample_summary: string;
  structure_notes: string;
  prompt_fingerprint: string;
  origin_type: string;
  source_file: string;
  created_by: string | null;
  created_at: string;
}

function mapDbqReferenceRow(row: DbqReferenceRow): DbqReferenceSample {
  return dbqReferenceSampleSchema.parse({
    id: row.id,
    stage: row.stage,
    topicId: row.topic_id,
    sectionIds: parseJson<string[]>(row.section_ids_json, []),
    skillType: row.skill_type,
    subSkills: parseJson<DbqSubSkill[]>(row.sub_skills_json, []),
    sourceTypes: parseJson<string[]>(row.source_types_json, []),
    markPattern: row.mark_pattern,
    title: row.title,
    sampleSummary: row.sample_summary,
    structureNotes: row.structure_notes,
    promptFingerprint: row.prompt_fingerprint,
    originType: row.origin_type,
    sourceFile: row.source_file,
    createdBy: row.created_by,
    createdAt: row.created_at,
  });
}

export interface UpsertDbqReferenceInput {
  stage: DbqStage;
  topicId: string;
  sectionIds?: string[];
  skillType: DbqSkill;
  subSkills?: DbqSubSkill[];
  sourceTypes?: string[];
  markPattern?: string;
  title: string;
  sampleSummary?: string;
  structureNotes?: string;
  promptFingerprint: string;
  originType?: "publisher" | "past-paper" | "school-authored";
  sourceFile?: string;
  createdBy?: string | null;
}

export function upsertDbqReferenceSample(input: UpsertDbqReferenceInput): {
  sample: DbqReferenceSample;
  inserted: boolean;
} {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM dbq_reference_samples WHERE prompt_fingerprint = ?")
    .get(input.promptFingerprint) as unknown as DbqReferenceRow | undefined;

  if (existing) {
    return { sample: mapDbqReferenceRow(existing), inserted: false };
  }

  const id = newId("dbqref");
  const now = nowIso();
  db.prepare(
    `INSERT INTO dbq_reference_samples
     (id, stage, topic_id, section_ids_json, skill_type, sub_skills_json, source_types_json,
      mark_pattern, title, sample_summary, structure_notes, prompt_fingerprint, origin_type,
      source_file, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.stage,
    input.topicId,
    JSON.stringify(input.sectionIds ?? []),
    input.skillType,
    JSON.stringify(input.subSkills ?? []),
    JSON.stringify(input.sourceTypes ?? []),
    (input.markPattern ?? "").trim(),
    input.title.trim(),
    (input.sampleSummary ?? "").trim(),
    (input.structureNotes ?? "").trim(),
    input.promptFingerprint,
    input.originType ?? "publisher",
    (input.sourceFile ?? "").trim(),
    input.createdBy ?? null,
    now,
  );
  const created = db
    .prepare("SELECT * FROM dbq_reference_samples WHERE id = ?")
    .get(id) as unknown as DbqReferenceRow;
  return { sample: mapDbqReferenceRow(created), inserted: true };
}

export function listDbqReferenceSamples(filter?: {
  stage?: DbqStage;
  topicId?: string;
  skillType?: DbqSkill;
  limit?: number;
  offset?: number;
}): DbqReferenceSample[] {
  const db = getDb();
  const conds: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.stage) {
    conds.push("stage = ?");
    params.push(filter.stage);
  }
  if (filter?.topicId) {
    conds.push("topic_id = ?");
    params.push(filter.topicId);
  }
  if (filter?.skillType) {
    conds.push("skill_type = ?");
    params.push(filter.skillType);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const limitClause = filter?.limit ? `LIMIT ${Math.max(1, Math.min(500, Math.round(filter.limit)))}` : "";
  const offsetVal = filter?.offset && filter.offset > 0 ? Math.round(filter.offset) : 0;
  const offsetClause = offsetVal > 0 ? (limitClause ? `OFFSET ${offsetVal}` : `LIMIT -1 OFFSET ${offsetVal}`) : "";
  const rows = db
    .prepare(`SELECT * FROM dbq_reference_samples ${where} ORDER BY created_at DESC ${limitClause} ${offsetClause}`)
    .all(...params) as unknown as DbqReferenceRow[];
  return rows.map(mapDbqReferenceRow);
}

export function countDbqReferenceSamples(filter?: {
  stage?: DbqStage;
  topicId?: string;
  skillType?: DbqSkill;
}): number {
  const conds: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.stage) {
    conds.push("stage = ?");
    params.push(filter.stage);
  }
  if (filter?.topicId) {
    conds.push("topic_id = ?");
    params.push(filter.topicId);
  }
  if (filter?.skillType) {
    conds.push("skill_type = ?");
    params.push(filter.skillType);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const row = getDb()
    .prepare(`SELECT COUNT(*) AS cnt FROM dbq_reference_samples ${where}`)
    .get(...params) as unknown as { cnt: number } | undefined;
  return Number(row?.cnt ?? 0);
}

export function deleteDbqReferenceSample(id: string): boolean {
  const info = getDb().prepare("DELETE FROM dbq_reference_samples WHERE id = ?").run(id);
  return Number(info.changes ?? 0) > 0;
}

/* ------------------------------------------------------------------ */
/* DBQ 校本圖片資產存取                                                */
/* ------------------------------------------------------------------ */

export interface DbqAssetRecord {
  id: string;
  promptId: string | null;
  storageLocator: string;
  mimeType: string;
  altText: string;
  width: number | null;
  height: number | null;
  contentSha256: string | null;
  createdAt: string;
}

interface DbqAssetRow {
  id: string;
  prompt_id: string | null;
  storage_locator: string;
  mime_type: string;
  alt_text: string;
  width: number | null;
  height: number | null;
  content_sha256?: string | null;
  created_at: string;
}

function mapDbqAssetRow(row: DbqAssetRow): DbqAssetRecord {
  return {
    id: row.id,
    promptId: row.prompt_id,
    storageLocator: row.storage_locator,
    mimeType: row.mime_type,
    altText: row.alt_text,
    width: row.width,
    height: row.height,
    contentSha256: row.content_sha256 ?? null,
    createdAt: row.created_at,
  };
}

export function createDbqAssetRecord(input: {
  id?: string;
  promptId?: string | null;
  storageLocator: string;
  mimeType: string;
  altText?: string;
  width?: number | null;
  height?: number | null;
  contentSha256?: string | null;
}): DbqAssetRecord {
  const id = input.id?.trim() || newId("dbqimg");
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO dbq_assets
       (id, prompt_id, storage_locator, mime_type, alt_text, width, height, content_sha256, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.promptId ?? null,
      input.storageLocator,
      input.mimeType,
      (input.altText ?? "").trim(),
      input.width ?? null,
      input.height ?? null,
      input.contentSha256 ?? null,
      now,
    );
  return getDbqAssetById(id)!;
}

export function getDbqAssetById(assetId: string): DbqAssetRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM dbq_assets WHERE id = ?")
    .get(assetId) as unknown as DbqAssetRow | undefined;
  return row ? mapDbqAssetRow(row) : null;
}

export function findDbqAssetBySha256(sha256: string): DbqAssetRecord | null {
  const clean = sha256.trim().toLowerCase();
  if (!clean) return null;
  const row = getDb()
    .prepare("SELECT * FROM dbq_assets WHERE content_sha256 = ? ORDER BY created_at ASC LIMIT 1")
    .get(clean) as unknown as DbqAssetRow | undefined;
  return row ? mapDbqAssetRow(row) : null;
}

export function isDbqAssetReferenced(assetId: string): boolean {
  const cleanId = assetId.trim();
  if (!cleanId) return false;
  const db = getDb();
  const inMedia = db
    .prepare("SELECT 1 FROM dbq_media_library WHERE asset_id = ? LIMIT 1")
    .get(cleanId);
  if (inMedia) return true;

  const boundPrompt = db
    .prepare(
      `SELECT 1 FROM dbq_assets a
       JOIN dbq_prompts p ON p.id = a.prompt_id
       WHERE a.id = ? LIMIT 1`,
    )
    .get(cleanId);
  if (boundPrompt) return true;

  const inPromptSources = db
    .prepare(
      `SELECT 1 FROM dbq_prompts
       WHERE sources_json LIKE ? OR sources_json LIKE ?
       LIMIT 1`,
    )
    .get(`%"${cleanId}"%`, `%/api/dbq/assets/${cleanId}%`);
  return Boolean(inPromptSources);
}

export function deleteDbqAssetRecord(assetId: string): boolean {
  const info = getDb().prepare("DELETE FROM dbq_assets WHERE id = ?").run(assetId);
  return Number(info.changes ?? 0) > 0;
}

export function listOrphanDbqAssets(olderThanIso: string, limit = 100): DbqAssetRecord[] {
  const safeLimit = Math.max(1, Math.min(500, Math.round(limit)));
  const rows = getDb()
    .prepare(
      `SELECT a.* FROM dbq_assets a
       WHERE a.created_at < ?
         AND NOT EXISTS (SELECT 1 FROM dbq_media_library m WHERE m.asset_id = a.id)
         AND NOT EXISTS (SELECT 1 FROM dbq_prompts p WHERE p.id = a.prompt_id)
       ORDER BY a.created_at ASC
       LIMIT ?`,
    )
    .all(olderThanIso, safeLimit * 2) as unknown as DbqAssetRow[];

  const orphans: DbqAssetRecord[] = [];
  for (const row of rows) {
    if (orphans.length >= safeLimit) break;
    if (!isDbqAssetReferenced(row.id)) {
      orphans.push(mapDbqAssetRow(row));
    }
  }
  return orphans;
}

export function bindDbqAssetToPrompt(assetId: string, promptId: string): void {
  getDb()
    .prepare("UPDATE dbq_assets SET prompt_id = ? WHERE id = ?")
    .run(promptId, assetId);
}

/* ------------------------------------------------------------------ */
/* 校本非文字史料庫（教師核實圖片／漫畫／海報／地圖／統計數據表）       */
/* ------------------------------------------------------------------ */

interface DbqMediaRow {
  id: string;
  stage: string;
  topic_id: string;
  source_type: string;
  title: string;
  provenance: string;
  year_label: string;
  visual_summary: string;
  asset_id: string | null;
  table_data_json: string | null;
  chart_data_json: string | null;
  source_url: string | null;
  origin_type: string;
  verified_for_students: number;
  image_text_translation?: string | null;
  image_text_callouts_json?: string | null;
  image_text_status?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

function mapDbqMediaRow(row: DbqMediaRow): DbqMediaItem {
  const parsedTable = row.table_data_json
    ? dbqSourceTableSchema.safeParse(parseJson<unknown>(row.table_data_json, null))
    : null;
  const parsedChart = row.chart_data_json
    ? dbqSourceChartSchema.safeParse(parseJson<unknown>(row.chart_data_json, null))
    : null;
  const parsedCalloutsRaw = row.image_text_callouts_json
    ? parseJson<unknown[]>(row.image_text_callouts_json, [])
    : null;
  const parsedCallouts = Array.isArray(parsedCalloutsRaw)
    ? parsedCalloutsRaw
        .map((c) => dbqImageTextCalloutSchema.safeParse(c))
        .filter((r) => r.success)
        .map((r) => r.data)
    : null;
  const parsedTextStatus = row.image_text_status
    ? dbqImageTextStatusSchema.safeParse(row.image_text_status)
    : null;

  return dbqMediaItemSchema.parse({
    id: row.id,
    stage: row.stage,
    topicId: row.topic_id,
    sourceType: row.source_type,
    title: row.title,
    provenance: row.provenance,
    yearLabel: row.year_label ?? "",
    visualSummary: row.visual_summary ?? "",
    assetId: row.asset_id ?? null,
    imageUrl: row.asset_id ? `/api/dbq/assets/${row.asset_id}` : null,
    tableData: parsedTable?.success ? parsedTable.data : null,
    chartData: parsedChart?.success ? parsedChart.data : null,
    sourceUrl: row.source_url ?? null,
    originType: row.origin_type,
    verifiedForStudents: Boolean(row.verified_for_students),
    imageTextTranslation: row.image_text_translation ?? null,
    imageTextCallouts: parsedCallouts && parsedCallouts.length > 0 ? parsedCallouts : null,
    imageTextStatus: parsedTextStatus?.success ? parsedTextStatus.data : null,
    createdBy: row.created_by ?? "teacher",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function createDbqMediaItem(input: {
  stage: DbqStage;
  topicId: string;
  sourceType: DbqSourceType;
  title: string;
  provenance: string;
  yearLabel?: string;
  visualSummary?: string;
  assetId?: string | null;
  tableData?: DbqSourceTable | null;
  chartData?: DbqSourceChart | null;
  sourceUrl?: string | null;
  originType?: DbqMediaOrigin;
  verifiedForStudents?: boolean;
  imageTextTranslation?: string | null;
  imageTextCallouts?: DbqImageTextCallout[] | null;
  imageTextStatus?: DbqImageTextStatus | null;
  createdBy?: string;
}): DbqMediaItem {
  const db = getDb();
  const id = newId("dbqmedia");
  const now = nowIso();
  db.prepare(
    `INSERT INTO dbq_media_library
     (id, stage, topic_id, source_type, title, provenance, year_label, visual_summary,
      asset_id, table_data_json, chart_data_json, source_url, origin_type,
      verified_for_students, image_text_translation, image_text_callouts_json,
      image_text_status, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.stage,
    input.topicId,
    input.sourceType,
    input.title.trim(),
    input.provenance.trim(),
    (input.yearLabel ?? "").trim(),
    (input.visualSummary ?? "").trim(),
    input.assetId ?? null,
    input.tableData ? JSON.stringify(input.tableData) : null,
    input.chartData ? JSON.stringify(input.chartData) : null,
    input.sourceUrl?.trim() || null,
    input.originType ?? "school-upload",
    input.verifiedForStudents ? 1 : 0,
    input.imageTextTranslation?.trim() || null,
    input.imageTextCallouts && input.imageTextCallouts.length > 0
      ? JSON.stringify(input.imageTextCallouts)
      : null,
    input.imageTextStatus ?? null,
    input.createdBy ?? "teacher",
    now,
    now,
  );
  return getDbqMediaItemById(id)!;
}

export function findExistingDbqMediaItem(input: {
  stage: DbqStage;
  topicId: string;
  sourceType: DbqSourceType;
  title: string;
}): DbqMediaItem | null {
  const row = getDb()
    .prepare(
      `SELECT * FROM dbq_media_library
       WHERE stage = ? AND topic_id = ? AND source_type = ? AND title = ?
       LIMIT 1`,
    )
    .get(input.stage, input.topicId, input.sourceType, input.title.trim()) as unknown as
    | DbqMediaRow
    | undefined;
  return row ? mapDbqMediaRow(row) : null;
}

export function upsertDbqMediaItem(input: {
  stage: DbqStage;
  topicId: string;
  sourceType: DbqSourceType;
  title: string;
  provenance: string;
  yearLabel?: string;
  visualSummary?: string;
  assetId?: string | null;
  tableData?: DbqSourceTable | null;
  chartData?: DbqSourceChart | null;
  sourceUrl?: string | null;
  originType?: DbqMediaOrigin;
  verifiedForStudents?: boolean;
  createdBy?: string;
}): { item: DbqMediaItem; inserted: boolean } {
  const existing = findExistingDbqMediaItem(input);
  if (existing) {
    return { item: existing, inserted: false };
  }
  return { item: createDbqMediaItem(input), inserted: true };
}

export function getDbqMediaItemById(id: string): DbqMediaItem | null {
  const row = getDb()
    .prepare("SELECT * FROM dbq_media_library WHERE id = ?")
    .get(id) as unknown as DbqMediaRow | undefined;
  return row ? mapDbqMediaRow(row) : null;
}

export function listDbqMediaItems(filter?: {
  stage?: DbqStage;
  topicId?: string;
  verifiedOnly?: boolean;
  limit?: number;
  offset?: number;
}): DbqMediaItem[] {
  const conds: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.stage) {
    conds.push("stage = ?");
    params.push(filter.stage);
  }
  if (filter?.topicId) {
    conds.push("topic_id = ?");
    params.push(filter.topicId);
  }
  if (filter?.verifiedOnly) {
    conds.push("verified_for_students = 1");
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const limitVal = filter?.limit
    ? Math.max(1, Math.min(500, Math.round(filter.limit)))
    : 200;
  const offsetVal = filter?.offset && filter.offset > 0 ? Math.round(filter.offset) : 0;
  const offsetClause = offsetVal > 0 ? `OFFSET ${offsetVal}` : "";
  const rows = getDb()
    .prepare(`SELECT * FROM dbq_media_library ${where} ORDER BY created_at DESC LIMIT ${limitVal} ${offsetClause}`)
    .all(...params) as unknown as DbqMediaRow[];
  return rows.map(mapDbqMediaRow);
}

export function countDbqMediaItems(filter?: {
  stage?: DbqStage;
  topicId?: string;
  verifiedOnly?: boolean;
}): number {
  const conds: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.stage) {
    conds.push("stage = ?");
    params.push(filter.stage);
  }
  if (filter?.topicId) {
    conds.push("topic_id = ?");
    params.push(filter.topicId);
  }
  if (filter?.verifiedOnly) {
    conds.push("verified_for_students = 1");
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const row = getDb()
    .prepare(`SELECT COUNT(*) AS cnt FROM dbq_media_library ${where}`)
    .get(...params) as unknown as { cnt: number } | undefined;
  return Number(row?.cnt ?? 0);
}

export function countVerifiedDbqMediaByTopic(): Record<string, number> {
  const rows = getDb()
    .prepare(
      `SELECT topic_id, COUNT(*) AS cnt
       FROM dbq_media_library
       WHERE verified_for_students = 1
       GROUP BY topic_id`,
    )
    .all() as unknown as { topic_id: string; cnt: number }[];
  const counts: Record<string, number> = {};
  for (const row of rows) {
    counts[row.topic_id] = Number(row.cnt ?? 0);
  }
  return counts;
}

export interface VerifiedDbqMediaMeta {
  topicId: string;
  title: string;
  provenance: string;
  yearLabel: string;
  visualSummary: string;
}

export function listVerifiedDbqMediaMetasForTopics(
  topicIds: readonly string[],
): VerifiedDbqMediaMeta[] {
  const cleanIds = Array.from(new Set(topicIds.map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0) return [];
  const placeholders = cleanIds.map(() => "?").join(", ");
  const rows = getDb()
    .prepare(
      `SELECT topic_id, title, provenance, year_label, visual_summary
       FROM dbq_media_library
       WHERE verified_for_students = 1
         AND topic_id IN (${placeholders})`,
    )
    .all(...cleanIds) as unknown as {
    topic_id: string;
    title: string;
    provenance: string;
    year_label: string;
    visual_summary: string;
  }[];
  return rows.map((row) => ({
    topicId: row.topic_id,
    title: row.title,
    provenance: row.provenance,
    yearLabel: row.year_label ?? "",
    visualSummary: row.visual_summary ?? "",
  }));
}

export interface RecentDbqHistoryForActor {
  recentPromptTitles: string[];
  recentSourceTitles: Set<string>;
  recentSourceUrls: Set<string>;
  recentAssetIds: Set<string>;
  recentSubQuestions: string[];
}

export function listRecentDbqHistoryForActor(
  actorEmail: string,
  topicId: string,
  limit = 12,
): RecentDbqHistoryForActor {
  const result: RecentDbqHistoryForActor = {
    recentPromptTitles: [],
    recentSourceTitles: new Set(),
    recentSourceUrls: new Set(),
    recentAssetIds: new Set(),
    recentSubQuestions: [],
  };
  const cleanActor = actorEmail.trim();
  if (!cleanActor || !topicId.trim()) return result;

  const rows = getDb()
    .prepare(
      `SELECT title, sources_json, sub_questions_json
       FROM dbq_prompts
       WHERE created_by = ? AND topic_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(cleanActor, topicId, Math.max(1, Math.min(30, limit))) as unknown as {
    title: string;
    sources_json: string;
    sub_questions_json: string;
  }[];

  for (const row of rows) {
    if (row.title?.trim()) result.recentPromptTitles.push(row.title.trim());
    const sources = parseJson<Array<Record<string, unknown>>>(row.sources_json, []);
    for (const src of sources) {
      if (typeof src.title === "string" && src.title.trim()) {
        result.recentSourceTitles.add(src.title.trim());
      }
      if (typeof src.sourceUrl === "string" && src.sourceUrl.trim()) {
        result.recentSourceUrls.add(src.sourceUrl.trim());
      }
      if (typeof src.assetId === "string" && src.assetId.trim()) {
        result.recentAssetIds.add(src.assetId.trim());
      }
    }
    const subQuestions = parseJson<Array<Record<string, unknown>>>(row.sub_questions_json, []);
    for (const sq of subQuestions) {
      if (typeof sq.question === "string" && sq.question.trim()) {
        result.recentSubQuestions.push(sq.question.trim().slice(0, 80));
      }
    }
  }
  return result;
}

export function listDbqMediaDedupKeys(stage: DbqStage, topicId?: string): {
  title: string;
  sourceUrl: string | null;
}[] {
  const rows = topicId
    ? getDb()
        .prepare("SELECT title, source_url FROM dbq_media_library WHERE stage = ? AND topic_id = ?")
        .all(stage, topicId)
    : getDb()
        .prepare("SELECT title, source_url FROM dbq_media_library WHERE stage = ?")
        .all(stage);
  return (rows as { title: string; source_url: string | null }[]).map((row) => ({
    title: row.title,
    sourceUrl: row.source_url,
  }));
}

export function updateDbqMediaItem(
  id: string,
  patch: Partial<{
    stage: DbqStage;
    topicId: string;
    sourceType: DbqSourceType;
    title: string;
    provenance: string;
    yearLabel: string;
    visualSummary: string;
    tableData: DbqSourceTable | null;
    chartData: DbqSourceChart | null;
    verifiedForStudents: boolean;
    imageTextTranslation: string | null;
    imageTextCallouts: DbqImageTextCallout[] | null;
    imageTextStatus: DbqImageTextStatus | null;
  }>,
): DbqMediaItem | null {
  const existing = getDbqMediaItemById(id);
  if (!existing) return null;
  const now = nowIso();
  getDb()
    .prepare(
      `UPDATE dbq_media_library
       SET stage = ?, topic_id = ?, source_type = ?, title = ?, provenance = ?,
           year_label = ?, visual_summary = ?, table_data_json = ?, chart_data_json = ?,
           verified_for_students = ?, image_text_translation = ?,
           image_text_callouts_json = ?, image_text_status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      patch.stage ?? existing.stage,
      patch.topicId ?? existing.topicId,
      patch.sourceType ?? existing.sourceType,
      patch.title !== undefined ? patch.title.trim() : existing.title,
      patch.provenance !== undefined ? patch.provenance.trim() : existing.provenance,
      patch.yearLabel !== undefined ? patch.yearLabel.trim() : existing.yearLabel,
      patch.visualSummary !== undefined ? patch.visualSummary.trim() : existing.visualSummary,
      patch.tableData !== undefined
        ? patch.tableData
          ? JSON.stringify(patch.tableData)
          : null
        : existing.tableData
          ? JSON.stringify(existing.tableData)
          : null,
      patch.chartData !== undefined
        ? patch.chartData
          ? JSON.stringify(patch.chartData)
          : null
        : existing.chartData
          ? JSON.stringify(existing.chartData)
          : null,
      patch.verifiedForStudents !== undefined
        ? patch.verifiedForStudents
          ? 1
          : 0
        : existing.verifiedForStudents
          ? 1
          : 0,
      patch.imageTextTranslation !== undefined
        ? patch.imageTextTranslation?.trim() || null
        : existing.imageTextTranslation ?? null,
      patch.imageTextCallouts !== undefined
        ? patch.imageTextCallouts && patch.imageTextCallouts.length > 0
          ? JSON.stringify(patch.imageTextCallouts)
          : null
        : existing.imageTextCallouts && existing.imageTextCallouts.length > 0
          ? JSON.stringify(existing.imageTextCallouts)
          : null,
      patch.imageTextStatus !== undefined
        ? patch.imageTextStatus ?? null
        : existing.imageTextStatus ?? null,
      now,
      id,
    );
  return getDbqMediaItemById(id);
}

export function batchSetDbqMediaVerified(ids: string[], verified: boolean): number {
  const cleanIds = ids.map((id) => id.trim()).filter(Boolean);
  if (cleanIds.length === 0) return 0;
  const now = nowIso();
  const placeholders = cleanIds.map(() => "?").join(", ");
  const info = getDb()
    .prepare(
      `UPDATE dbq_media_library
       SET verified_for_students = ?, updated_at = ?
       WHERE id IN (${placeholders})`,
    )
    .run(verified ? 1 : 0, now, ...cleanIds);
  return Number(info.changes ?? 0);
}

export function deleteDbqMediaItem(id: string): boolean {
  const info = getDb().prepare("DELETE FROM dbq_media_library WHERE id = ?").run(id);
  return Number(info.changes ?? 0) > 0;
}

export function isAssetInVerifiedMediaLibrary(assetId: string): boolean {
  const row = getDb()
    .prepare(
      "SELECT 1 FROM dbq_media_library WHERE asset_id = ? AND verified_for_students = 1 LIMIT 1",
    )
    .get(assetId);
  return Boolean(row);
}

function normalizeMediaSourceUrlForDedup(url: string | null): string {
  if (!url) return "";
  try {
    const decoded = decodeURIComponent(new URL(url).pathname).toLowerCase().replace(/_/g, " ");
    const fileMatch = /file:(.+)$/i.exec(decoded);
    return fileMatch ? fileMatch[1].trim() : url.trim().toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function mediaRowPriorityScore(row: {
  verified_for_students: number;
  source_type: string;
  asset_id: string | null;
  title: string;
}): number {
  let score = 0;
  if (row.verified_for_students === 1) score += 100;
  if (row.source_type === "cartoon") score += 30;
  else if (row.source_type === "poster") score += 25;
  else if (row.source_type === "map") score += 10;
  if (row.asset_id) score += 15;
  if (/[\u4e00-\u9fff]/.test(row.title)) score += 5;
  return score;
}

/**
 * 清理 `dbq_media_library` 中的重複圖像（依正規化 source_url、asset_id、content_sha256、
 * 或同課題相同標題合併），並移除已知錯配檔案（例如「橋上的缺口」誤連至亞利桑那州大橋照片）。
 */
export function deduplicateDbqMediaLibrary(): {
  removedCount: number;
  keptCount: number;
  removedMismatchedCount: number;
} {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.id, m.topic_id, m.source_type, m.title, m.source_url, m.asset_id,
              m.verified_for_students, m.created_at, a.content_sha256
       FROM dbq_media_library m
       LEFT JOIN dbq_assets a ON a.id = m.asset_id
       ORDER BY m.created_at ASC`,
    )
    .all() as unknown as {
    id: string;
    topic_id: string;
    source_type: string;
    title: string;
    source_url: string | null;
    asset_id: string | null;
    verified_for_students: number;
    created_at: string;
    content_sha256: string | null;
  }[];

  const toDelete = new Set<string>();
  let removedMismatchedCount = 0;

  // 1. 移除已知錯配圖片（標題為「橋上的缺口」但 URL 指向不相關的美國亞利桑那州公路橋）
  const surviving: typeof rows = [];
  for (const row of rows) {
    const isGapTitle = /橋上的缺口|the gap in the bridge/i.test(row.title);
    const isArizonaBridge = /black[_\s]+gap[_\s]+bridge|greenlee/i.test(row.source_url ?? "");
    if (isGapTitle && isArizonaBridge) {
      toDelete.add(row.id);
      removedMismatchedCount += 1;
      continue;
    }
    surviving.push(row);
  }

  // 2. 依優先級排序後去重（已核實 > 漫畫/海報 > 有實體 asset > 中文標題）
  const ranked = [...surviving].sort((a, b) => {
    const diff = mediaRowPriorityScore(b) - mediaRowPriorityScore(a);
    if (diff !== 0) return diff;
    return a.created_at.localeCompare(b.created_at);
  });

  const seenUrls = new Set<string>();
  const seenAssets = new Set<string>();
  const seenSha = new Set<string>();
  const seenTopicTitle = new Set<string>();

  for (const row of ranked) {
    const urlKey = normalizeMediaSourceUrlForDedup(row.source_url);
    const assetKey = row.asset_id?.trim() ?? "";
    const shaKey = row.content_sha256?.trim() ?? "";
    const titleKey = `${row.topic_id}|${row.title.trim().toLowerCase().replace(/\s+/g, " ")}`;

    const isDup =
      (urlKey && seenUrls.has(urlKey)) ||
      (assetKey && seenAssets.has(assetKey)) ||
      (shaKey && seenSha.has(shaKey)) ||
      seenTopicTitle.has(titleKey);

    if (isDup) {
      toDelete.add(row.id);
      continue;
    }
    if (urlKey) seenUrls.add(urlKey);
    if (assetKey) seenAssets.add(assetKey);
    if (shaKey) seenSha.add(shaKey);
    seenTopicTitle.add(titleKey);
  }

  if (toDelete.size > 0) {
    const deleteStmt = db.prepare("DELETE FROM dbq_media_library WHERE id = ?");
    for (const id of toDelete) {
      deleteStmt.run(id);
    }
  }

  return {
    removedCount: toDelete.size,
    keptCount: rows.length - toDelete.size,
    removedMismatchedCount,
  };
}
