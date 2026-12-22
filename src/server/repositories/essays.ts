/**
 * 高中 DSE 歷史科論述題（卷二）自學功能的資料存取層。
 *
 * 隔離保證：
 *   - 絕不讀寫 `questions`、`practice_sessions` 或 `practice_answers`；
 *   - `essay_reference_samples` 與 `essay_prompts.blueprint_json` 只供教師端與伺服器端批改讀取，
 *     `listPublishedEssayPromptsForStudent` 與 `getPublishedEssayPromptForStudent` 永遠不回傳這兩類敏感欄位。
 */
import {
  essayAttemptSchema,
  essayBlueprintSchema,
  essayDraftSchema,
  essayFeedbackSchema,
  essayGradeBandSchema,
  essayPromptPublicSchema,
  essayPromptReviewSchema,
  essayPromptTeacherSchema,
  essayQuestionFormatSchema,
  essayReferenceSampleSchema,
  essaySampleDiagnosisSchema,
  essayStageMcqPackSchema,
  essayStudentHintsSchema,
  essaySubmissionSchema,
  gradingCalibrationSampleSchema,
  type EssayAttempt,
  type EssayAttemptStatus,
  type EssayBlueprint,
  type EssayDraft,
  type EssayFeedback,
  type EssayGradeBand,
  type EssayPromptOrigin,
  type EssayPromptPublic,
  type EssayPromptReview,
  type EssayPromptStage,
  type EssayPromptStatus,
  type EssayPromptTeacher,
  type EssayQuestionFormat,
  type EssayReferenceSample,
  type EssaySampleDiagnosis,
  type EssayStage,
  type EssayStageMcqPack,
  type EssayStudentHints,
  type EssaySubmission,
  type EssayThemeScope,
  type EssayType,
  type GradingCalibrationSample,
  type StudentEssayRecordItem,
  type TeacherEssayAnalytics,
} from "@/lib/essay-types";
import { fromSqlBool, getDb, newId, nowIso, toSqlBool } from "../db/connection";
import { STARTER_ESSAY_PROMPTS } from "../seed/essay-starter-prompts";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/* ------------------------------------------------------------------ */
/* 初始校本示範題庫補齊（冪等，依 ID 補入尚未存在的新題目）           */
/* ------------------------------------------------------------------ */

export function ensureStarterEssayPrompts(): number {
  const db = getDb();
  const now = nowIso();
  const insertPrompt = db.prepare(
    `INSERT OR IGNORE INTO essay_prompts
      (id, title, prompt_text, language, stage, curriculum_theme, topic_ids_json, section_ids_json,
       essay_type, time_span, student_hints_json, blueprint_json, reference_sample_ids_json,
       similarity_warning, max_similarity_score, origin, status, revision, created_by, metadata_json,
       created_at, updated_at)
     VALUES (?, ?, ?, 'zh', ?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 0, ?, 'published', 1, ?, ?, ?, ?)`,
  );

  const buildSeedMetadata = (seed: (typeof STARTER_ESSAY_PROMPTS)[number]) =>
    JSON.stringify({
      ...(seed.questionFormat ? { questionFormat: seed.questionFormat } : {}),
      ...(typeof seed.maxMarks === "number" ? { maxMarks: seed.maxMarks } : {}),
    });

  let inserted = 0;
  for (const seed of STARTER_ESSAY_PROMPTS) {
    const result = insertPrompt.run(
      seed.id,
      seed.title,
      seed.promptText,
      seed.stage ?? "senior",
      seed.curriculumTheme,
      JSON.stringify(seed.topicIds),
      JSON.stringify(seed.sectionIds),
      seed.essayType,
      seed.timeSpan,
      JSON.stringify(seed.studentHints),
      JSON.stringify(seed.blueprint),
      seed.origin,
      "system:school-starter",
      buildSeedMetadata(seed),
      now,
      now,
    );
    if (Number(result.changes ?? 0) > 0) inserted += 1;
  }

  // 冪等補填既有系統示範題的 questionFormat／maxMarks metadata
  const backfillStmt = db.prepare(
    `UPDATE essay_prompts SET metadata_json = ?, updated_at = ?
     WHERE id = ? AND created_by = 'system:school-starter'
       AND (metadata_json IS NULL OR metadata_json = '' OR metadata_json = '{}')`,
  );
  for (const seed of STARTER_ESSAY_PROMPTS) {
    backfillStmt.run(buildSeedMetadata(seed), now, seed.id);
  }
  return inserted;
}

/* ------------------------------------------------------------------ */
/* 公開試參考樣本（教師專用，永不暴露給學生）                           */
/* ------------------------------------------------------------------ */

interface ReferenceRow {
  id: string;
  stage?: string;
  exam_year: string;
  paper_label: string;
  curriculum_theme: string;
  topic_ids_json: string;
  essay_type: string;
  prompt_text: string;
  notes: string;
  origin_type?: string;
  rubric_summary?: string;
  created_by: string | null;
  created_at: string;
}

function mapReferenceRow(row: ReferenceRow): EssayReferenceSample {
  return essayReferenceSampleSchema.parse({
    id: row.id,
    stage: row.stage === "junior" ? "junior" : "senior",
    examYear: row.exam_year,
    paperLabel: row.paper_label,
    curriculumTheme: row.curriculum_theme,
    topicIds: parseJson<string[]>(row.topic_ids_json, []),
    essayType: row.essay_type,
    promptText: row.prompt_text,
    notes: row.notes,
    originType:
      row.origin_type === "publisher" || row.origin_type === "school-authored"
        ? row.origin_type
        : "past-paper",
    rubricSummary: row.rubric_summary ?? "",
    createdBy: row.created_by,
    createdAt: row.created_at,
  });
}

export function listEssayReferenceSamples(stage?: EssayPromptStage): EssayReferenceSample[] {
  const db = getDb();
  const rows = (
    stage
      ? db
          .prepare(
            "SELECT * FROM essay_reference_samples WHERE stage = ? ORDER BY exam_year DESC, created_at DESC",
          )
          .all(stage)
      : db
          .prepare("SELECT * FROM essay_reference_samples ORDER BY exam_year DESC, created_at DESC")
          .all()
  ) as unknown as ReferenceRow[];
  return rows.map(mapReferenceRow);
}

export function getEssayReferenceSamplesByIds(ids: readonly string[]): EssayReferenceSample[] {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(", ");
  const rows = getDb()
    .prepare(`SELECT * FROM essay_reference_samples WHERE id IN (${placeholders})`)
    .all(...ids) as unknown as ReferenceRow[];
  return rows.map(mapReferenceRow);
}

export interface CreateEssayReferenceInput {
  stage?: EssayPromptStage;
  examYear: string;
  paperLabel: string;
  curriculumTheme: EssayThemeScope;
  topicIds: string[];
  essayType: EssayType;
  promptText: string;
  notes?: string;
  originType?: "past-paper" | "publisher" | "school-authored";
  rubricSummary?: string;
  createdBy?: string | null;
}

export function createEssayReferenceSample(input: CreateEssayReferenceInput): EssayReferenceSample {
  const id = newId("eref");
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO essay_reference_samples
        (id, stage, exam_year, paper_label, curriculum_theme, topic_ids_json, essay_type,
         prompt_text, notes, origin_type, rubric_summary, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.stage ?? "senior",
      input.examYear.trim(),
      input.paperLabel.trim(),
      input.curriculumTheme,
      JSON.stringify(input.topicIds),
      input.essayType,
      input.promptText.trim(),
      (input.notes ?? "").trim(),
      input.originType ?? "past-paper",
      (input.rubricSummary ?? "").trim(),
      input.createdBy ?? null,
      now,
    );
  return mapReferenceRow(
    getDb()
      .prepare("SELECT * FROM essay_reference_samples WHERE id = ?")
      .get(id) as unknown as ReferenceRow,
  );
}

export function upsertEssayReferenceSampleByPrompt(
  input: CreateEssayReferenceInput,
): { sample: EssayReferenceSample; inserted: boolean } {
  const normalizedPrompt = input.promptText.trim();
  const stage = input.stage ?? "senior";
  const existing = getDb()
    .prepare("SELECT * FROM essay_reference_samples WHERE stage = ? AND prompt_text = ? LIMIT 1")
    .get(stage, normalizedPrompt) as unknown as ReferenceRow | undefined;
  if (existing) {
    return { sample: mapReferenceRow(existing), inserted: false };
  }
  return { sample: createEssayReferenceSample(input), inserted: true };
}

export function deleteEssayReferenceSample(id: string): boolean {
  const result = getDb().prepare("DELETE FROM essay_reference_samples WHERE id = ?").run(id);
  return Number(result.changes ?? 0) > 0;
}

/* ------------------------------------------------------------------ */
/* 論述題與評量藍圖                                                    */
/* ------------------------------------------------------------------ */

interface EssayPromptMetadata {
  questionFormat?: EssayQuestionFormat;
  maxMarks?: number;
  sampleDiagnosis?: EssaySampleDiagnosis;
  stageMcq?: EssayStageMcqPack;
}

interface PromptRow {
  id: string;
  title: string;
  prompt_text: string;
  language: string;
  stage?: string;
  curriculum_theme: string;
  topic_ids_json: string;
  section_ids_json: string;
  essay_type: string;
  time_span: string;
  student_hints_json: string;
  blueprint_json: string;
  reference_sample_ids_json: string;
  similarity_warning: number;
  max_similarity_score: number;
  origin: string;
  status: string;
  revision: number;
  metadata_json?: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface LatestReviewRow {
  prompt_id: string;
  decision: string;
  actor_email: string;
  created_at: string;
}

function mapPromptPublic(row: PromptRow): EssayPromptPublic {
  const isPersonalAi = (row.created_by ?? "").startsWith("student:");
  const meta = parseJson<EssayPromptMetadata>(row.metadata_json ?? "{}", {});
  const parsedFormat = meta.questionFormat ? essayQuestionFormatSchema.safeParse(meta.questionFormat) : null;
  const parsedSample = meta.sampleDiagnosis ? essaySampleDiagnosisSchema.safeParse(meta.sampleDiagnosis) : null;
  return essayPromptPublicSchema.parse({
    id: row.id,
    title: row.title,
    promptText: row.prompt_text,
    language: "zh",
    stage: row.stage === "junior" ? "junior" : "senior",
    curriculumTheme: row.curriculum_theme,
    topicIds: parseJson<string[]>(row.topic_ids_json, []),
    sectionIds: parseJson<string[]>(row.section_ids_json, []),
    essayType: row.essay_type,
    ...(parsedFormat?.success ? { questionFormat: parsedFormat.data } : {}),
    ...(typeof meta.maxMarks === "number" ? { maxMarks: meta.maxMarks } : {}),
    ...(parsedSample?.success ? { sampleDiagnosis: parsedSample.data } : {}),
    timeSpan: row.time_span,
    studentHints: essayStudentHintsSchema.parse(parseJson(row.student_hints_json, {})),
    origin: row.origin,
    status: row.status,
    ...(isPersonalAi ? { isPersonalAi: true } : {}),
    revision: row.revision,
    updatedAt: row.updated_at,
  });
}

function mapPromptTeacher(
  row: PromptRow,
  latestReview?: LatestReviewRow | null,
): EssayPromptTeacher {
  return essayPromptTeacherSchema.parse({
    ...mapPromptPublic(row),
    blueprint: essayBlueprintSchema.parse(parseJson(row.blueprint_json, {})),
    referenceSampleIds: parseJson<string[]>(row.reference_sample_ids_json, []),
    similarityWarning: fromSqlBool(row.similarity_warning),
    maxSimilarityScore: Number(row.max_similarity_score ?? 0),
    createdBy: row.created_by,
    createdAt: row.created_at,
    lastReviewDecision: latestReview?.decision ?? null,
    lastReviewActor: latestReview?.actor_email ?? null,
    lastReviewedAt: latestReview?.created_at ?? null,
  });
}

function parseTopicOrderNum(topicId: string | undefined): number {
  if (!topicId) return 999;
  const match = /(\d+)$/.exec(topicId);
  return match ? Number(match[1]) : 999;
}

export function listPublishedEssayPromptsForStudent(
  learnerId?: string,
  stage?: EssayPromptStage,
): EssayPromptPublic[] {
  ensureStarterEssayPrompts();
  const stageClause = stage ? " AND stage = ?" : "";
  const params: string[] = [];
  if (learnerId) params.push(`student:${learnerId}`);
  if (stage) params.push(stage);

  const rows = (
    learnerId
      ? getDb()
          .prepare(
            `SELECT * FROM essay_prompts
             WHERE status = 'published'
               AND (created_by IS NULL OR created_by NOT LIKE 'student:%' OR created_by = ?)${stageClause}
             ORDER BY curriculum_theme ASC, updated_at DESC`,
          )
          .all(...params)
      : getDb()
          .prepare(
            `SELECT * FROM essay_prompts
             WHERE status = 'published'
               AND (created_by IS NULL OR created_by NOT LIKE 'student:%')${stageClause}
             ORDER BY curriculum_theme ASC, updated_at DESC`,
          )
          .all(...params)
  ) as unknown as PromptRow[];

  return rows.map(mapPromptPublic).sort((a, b) => {
    const aPersonal = Boolean(a.isPersonalAi);
    const bPersonal = Boolean(b.isPersonalAi);
    if (aPersonal !== bPersonal) return aPersonal ? -1 : 1;
    if (aPersonal && bPersonal) {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    if (a.stage !== b.stage) return a.stage === "senior" ? -1 : 1;
    if (a.stage === "junior") {
      // 依初中課程自然順序排列（課題 1 → 課題 12），再以題目 ID 穩定排序
      const numDiff = parseTopicOrderNum(a.topicIds[0]) - parseTopicOrderNum(b.topicIds[0]);
      if (numDiff !== 0) return numDiff;
      return a.id.localeCompare(b.id);
    }
    return 0;
  });
}

export function getPublishedEssayPromptForStudent(
  promptId: string,
  learnerId?: string,
  stage?: EssayPromptStage,
): EssayPromptPublic | null {
  ensureStarterEssayPrompts();
  const stageClause = stage ? " AND stage = ?" : "";
  const params: string[] = [promptId];
  if (learnerId) params.push(`student:${learnerId}`);
  if (stage) params.push(stage);
  const row = (
    learnerId
      ? getDb()
          .prepare(
            `SELECT * FROM essay_prompts
             WHERE id = ? AND status = 'published'
               AND (created_by IS NULL OR created_by NOT LIKE 'student:%' OR created_by = ?)${stageClause}`,
          )
          .get(...params)
      : getDb()
          .prepare(
            `SELECT * FROM essay_prompts
             WHERE id = ? AND status = 'published'
               AND (created_by IS NULL OR created_by NOT LIKE 'student:%')${stageClause}`,
          )
          .get(...params)
  ) as unknown as PromptRow | undefined;
  return row ? mapPromptPublic(row) : null;
}

/** 伺服器端批改與教師檢視專用（含藍圖） */
export function getEssayPromptInternal(promptId: string): EssayPromptTeacher | null {
  ensureStarterEssayPrompts();
  const row = getDb()
    .prepare("SELECT * FROM essay_prompts WHERE id = ?")
    .get(promptId) as unknown as PromptRow | undefined;
  if (!row) return null;
  const review = getDb()
    .prepare(
      `SELECT prompt_id, decision, actor_email, created_at
       FROM essay_prompt_reviews
       WHERE prompt_id = ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get(promptId) as unknown as LatestReviewRow | undefined;
  return mapPromptTeacher(row, review ?? null);
}

export function listEssayPromptsForTeacher(
  status?: EssayPromptStatus | "all",
  includeStudentPersonal = false,
  stage?: EssayPromptStage | "all",
): EssayPromptTeacher[] {
  ensureStarterEssayPrompts();
  const db = getDb();
  const conditions: string[] = [];
  const params: string[] = [];
  if (!includeStudentPersonal) {
    conditions.push("COALESCE(created_by, '') NOT LIKE 'student:%'");
  }
  if (status && status !== "all") {
    conditions.push("status = ?");
    params.push(status);
  }
  if (stage && stage !== "all") {
    conditions.push("stage = ?");
    params.push(stage);
  }
  const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM essay_prompts${whereClause} ORDER BY updated_at DESC`)
    .all(...params) as unknown as PromptRow[];

  const reviewRows = db
    .prepare(
      `SELECT r.prompt_id, r.decision, r.actor_email, r.created_at
       FROM essay_prompt_reviews r
       INNER JOIN (
         SELECT prompt_id, MAX(created_at) AS max_created
         FROM essay_prompt_reviews
         GROUP BY prompt_id
       ) latest ON r.prompt_id = latest.prompt_id AND r.created_at = latest.max_created`,
    )
    .all() as unknown as LatestReviewRow[];

  const reviewMap = new Map(reviewRows.map((entry) => [entry.prompt_id, entry]));
  return rows.map((row) => mapPromptTeacher(row, reviewMap.get(row.id) ?? null));
}

export interface CreateEssayPromptInput {
  id?: string;
  title: string;
  promptText: string;
  stage?: EssayPromptStage;
  curriculumTheme: EssayThemeScope;
  topicIds: string[];
  sectionIds: string[];
  essayType: EssayType;
  questionFormat?: EssayQuestionFormat;
  maxMarks?: number;
  sampleDiagnosis?: EssaySampleDiagnosis;
  timeSpan: string;
  studentHints: EssayStudentHints;
  blueprint: EssayBlueprint;
  referenceSampleIds?: string[];
  similarityWarning?: boolean;
  maxSimilarityScore?: number;
  origin: EssayPromptOrigin;
  status?: EssayPromptStatus;
  createdBy?: string | null;
}

export function createEssayPrompt(input: CreateEssayPromptInput): EssayPromptTeacher {
  const id = input.id?.trim() || newId("essay");
  const now = nowIso();
  const stage: EssayPromptStage = input.stage ?? "senior";
  const metadata: EssayPromptMetadata = {
    ...(input.questionFormat ? { questionFormat: input.questionFormat } : {}),
    ...(typeof input.maxMarks === "number" ? { maxMarks: input.maxMarks } : {}),
    ...(input.sampleDiagnosis ? { sampleDiagnosis: input.sampleDiagnosis } : {}),
  };
  getDb()
    .prepare(
      `INSERT INTO essay_prompts
        (id, title, prompt_text, language, stage, curriculum_theme, topic_ids_json, section_ids_json,
         essay_type, time_span, student_hints_json, blueprint_json, reference_sample_ids_json,
         similarity_warning, max_similarity_score, origin, status, revision, metadata_json, created_by, created_at, updated_at)
       VALUES (?, ?, ?, 'zh', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.title.trim(),
      input.promptText.trim(),
      stage,
      input.curriculumTheme,
      JSON.stringify(input.topicIds),
      JSON.stringify(input.sectionIds),
      input.essayType,
      input.timeSpan.trim(),
      JSON.stringify(essayStudentHintsSchema.parse(input.studentHints)),
      JSON.stringify(essayBlueprintSchema.parse(input.blueprint)),
      JSON.stringify(input.referenceSampleIds ?? []),
      toSqlBool(input.similarityWarning ?? false),
      input.maxSimilarityScore ?? 0,
      input.origin,
      input.status ?? "draft",
      JSON.stringify(metadata),
      input.createdBy ?? null,
      now,
      now,
    );
  return getEssayPromptInternal(id)!;
}

export interface UpdateEssayPromptInput {
  title?: string;
  promptText?: string;
  stage?: EssayPromptStage;
  curriculumTheme?: EssayThemeScope;
  topicIds?: string[];
  sectionIds?: string[];
  essayType?: EssayType;
  timeSpan?: string;
  studentHints?: EssayStudentHints;
  blueprint?: EssayBlueprint;
  similarityWarning?: boolean;
  maxSimilarityScore?: number;
  status?: EssayPromptStatus;
}

export function updateEssayPrompt(
  promptId: string,
  patch: UpdateEssayPromptInput,
): EssayPromptTeacher | null {
  const current = getEssayPromptInternal(promptId);
  if (!current) return null;

  const nextTitle = patch.title?.trim() ?? current.title;
  const nextPromptText = patch.promptText?.trim() ?? current.promptText;
  const contentChanged =
    nextTitle !== current.title ||
    nextPromptText !== current.promptText ||
    patch.blueprint !== undefined ||
    patch.studentHints !== undefined;

  const nextRevision = contentChanged ? current.revision + 1 : current.revision;
  const now = nowIso();

  getDb()
    .prepare(
      `UPDATE essay_prompts
       SET title = ?, prompt_text = ?, stage = ?, curriculum_theme = ?, topic_ids_json = ?, section_ids_json = ?,
           essay_type = ?, time_span = ?, student_hints_json = ?, blueprint_json = ?,
           similarity_warning = ?, max_similarity_score = ?, status = ?, revision = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      nextTitle,
      nextPromptText,
      patch.stage ?? current.stage,
      patch.curriculumTheme ?? current.curriculumTheme,
      JSON.stringify(patch.topicIds ?? current.topicIds),
      JSON.stringify(patch.sectionIds ?? current.sectionIds),
      patch.essayType ?? current.essayType,
      patch.timeSpan?.trim() ?? current.timeSpan,
      JSON.stringify(essayStudentHintsSchema.parse(patch.studentHints ?? current.studentHints)),
      JSON.stringify(essayBlueprintSchema.parse(patch.blueprint ?? current.blueprint)),
      toSqlBool(patch.similarityWarning ?? current.similarityWarning),
      patch.maxSimilarityScore ?? current.maxSimilarityScore,
      patch.status ?? current.status,
      nextRevision,
      now,
      promptId,
    );

  return getEssayPromptInternal(promptId);
}

export function recordEssayPromptReview(input: {
  promptId: string;
  decision: "approved" | "returned" | "disabled";
  reason: string;
  actorEmail: string;
  actorRole: string;
}): { prompt: EssayPromptTeacher; review: EssayPromptReview } | null {
  const current = getEssayPromptInternal(input.promptId);
  if (!current) return null;

  const nextStatus: EssayPromptStatus =
    input.decision === "approved"
      ? "published"
      : input.decision === "disabled"
        ? "disabled"
        : "draft";

  const now = nowIso();
  const reviewId = newId("erev");
  const db = getDb();

  db.prepare(
    `INSERT INTO essay_prompt_reviews
      (id, prompt_id, revision, decision, reason, actor_email, actor_role, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    reviewId,
    input.promptId,
    current.revision,
    input.decision,
    input.reason.trim(),
    input.actorEmail,
    input.actorRole,
    now,
  );

  db.prepare("UPDATE essay_prompts SET status = ?, updated_at = ? WHERE id = ?").run(
    nextStatus,
    now,
    input.promptId,
  );

  const review = essayPromptReviewSchema.parse({
    id: reviewId,
    promptId: input.promptId,
    revision: current.revision,
    decision: input.decision,
    reason: input.reason.trim(),
    actorEmail: input.actorEmail,
    actorRole: input.actorRole,
    createdAt: now,
  });

  return { prompt: getEssayPromptInternal(input.promptId)!, review };
}

/* ------------------------------------------------------------------ */
/* 學生四階作答草稿與提交修訂快照                                      */
/* ------------------------------------------------------------------ */

interface AttemptRow {
  id: string;
  learner_id: string;
  prompt_id: string;
  stage: string;
  status: string;
  timed_mode: number;
  elapsed_seconds: number;
  draft_json: string;
  word_count: number;
  created_at: string;
  updated_at: string;
}

interface SubmissionRow {
  id: string;
  attempt_id: string;
  version_no: number;
  content_json: string;
  word_count: number;
  feedback_json: string;
  estimated_band: string | null;
  band_cap_reasons_json: string;
  teacher_note: string | null;
  teacher_email: string | null;
  teacher_noted_at: string | null;
  prompt_version: string;
  provider: string;
  model: string | null;
  tokens_used: number;
  created_at: string;
}

function mapSubmission(row: SubmissionRow): EssaySubmission {
  const rawBand = row.estimated_band;
  const parsedBand = rawBand ? essayGradeBandSchema.safeParse(rawBand) : null;
  return essaySubmissionSchema.parse({
    id: row.id,
    attemptId: row.attempt_id,
    versionNo: row.version_no,
    content: essayDraftSchema.parse(parseJson(row.content_json, {})),
    wordCount: row.word_count,
    feedback: essayFeedbackSchema.parse(parseJson(row.feedback_json, {})),
    estimatedBand: parsedBand?.success ? parsedBand.data : null,
    bandCapReasons: parseJson<string[]>(row.band_cap_reasons_json, []),
    teacherNote: row.teacher_note,
    teacherEmail: row.teacher_email,
    teacherNotedAt: row.teacher_noted_at,
    promptVersion: row.prompt_version,
    provider: row.provider,
    model: row.model,
    tokensUsed: row.tokens_used,
    createdAt: row.created_at,
  });
}

function mapAttempt(row: AttemptRow, submissions?: EssaySubmission[]): EssayAttempt {
  return essayAttemptSchema.parse({
    id: row.id,
    learnerId: row.learner_id,
    promptId: row.prompt_id,
    stage: row.stage,
    status: row.status,
    timedMode: fromSqlBool(row.timed_mode),
    elapsedSeconds: row.elapsed_seconds,
    draft: essayDraftSchema.parse(parseJson(row.draft_json, {})),
    wordCount: row.word_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    submissions,
  });
}

export function listEssaySubmissionsForAttempt(attemptId: string): EssaySubmission[] {
  const rows = getDb()
    .prepare("SELECT * FROM essay_submissions WHERE attempt_id = ? ORDER BY version_no DESC")
    .all(attemptId) as unknown as SubmissionRow[];
  return rows.map(mapSubmission);
}

export function getEssayAttemptById(
  attemptId: string,
  includeSubmissions = true,
): EssayAttempt | null {
  const row = getDb()
    .prepare("SELECT * FROM essay_attempts WHERE id = ?")
    .get(attemptId) as unknown as AttemptRow | undefined;
  if (!row) return null;
  return mapAttempt(row, includeSubmissions ? listEssaySubmissionsForAttempt(row.id) : undefined);
}

export function listEssayAttemptsForLearner(
  learnerId: string,
  promptId?: string,
): EssayAttempt[] {
  const db = getDb();
  const rows = (
    promptId
      ? db
          .prepare(
            `SELECT * FROM essay_attempts
             WHERE learner_id = ? AND prompt_id = ?
             ORDER BY updated_at DESC`,
          )
          .all(learnerId, promptId)
      : db
          .prepare(
            `SELECT * FROM essay_attempts
             WHERE learner_id = ?
             ORDER BY updated_at DESC`,
          )
          .all(learnerId)
  ) as unknown as AttemptRow[];
  return rows.map((row) => mapAttempt(row, listEssaySubmissionsForAttempt(row.id)));
}

export function findOrCreateEssayAttempt(input: {
  learnerId: string;
  promptId: string;
  stage: EssayStage;
  timedMode?: boolean;
}): EssayAttempt {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT * FROM essay_attempts
       WHERE learner_id = ? AND prompt_id = ? AND stage = ?
       ORDER BY updated_at DESC LIMIT 1`,
    )
    .get(input.learnerId, input.promptId, input.stage) as unknown as AttemptRow | undefined;

  if (existing) {
    return mapAttempt(existing, listEssaySubmissionsForAttempt(existing.id));
  }

  const id = newId("eatt");
  const now = nowIso();
  db.prepare(
    `INSERT INTO essay_attempts
      (id, learner_id, prompt_id, stage, status, timed_mode, elapsed_seconds, draft_json, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'draft', ?, 0, '{}', 0, ?, ?)`,
  ).run(id, input.learnerId, input.promptId, input.stage, toSqlBool(input.timedMode ?? false), now, now);

  return getEssayAttemptById(id, true)!;
}

export function saveEssayAttemptDraft(input: {
  attemptId: string;
  learnerId: string;
  draft: EssayDraft;
  wordCount: number;
  timedMode?: boolean;
  elapsedSeconds?: number;
}): EssayAttempt | null {
  const existing = getEssayAttemptById(input.attemptId, false);
  if (!existing || existing.learnerId !== input.learnerId) return null;

  const now = nowIso();
  getDb()
    .prepare(
      `UPDATE essay_attempts
       SET draft_json = ?, word_count = ?, timed_mode = ?, elapsed_seconds = ?, updated_at = ?
       WHERE id = ? AND learner_id = ?`,
    )
    .run(
      JSON.stringify(essayDraftSchema.parse(input.draft)),
      Math.max(0, Math.round(input.wordCount)),
      toSqlBool(input.timedMode ?? existing.timedMode),
      Math.max(0, Math.round(input.elapsedSeconds ?? existing.elapsedSeconds)),
      now,
      input.attemptId,
      input.learnerId,
    );

  return getEssayAttemptById(input.attemptId, true);
}

export function createEssaySubmission(input: {
  attemptId: string;
  content: EssayDraft;
  wordCount: number;
  feedback: EssayFeedback;
  promptVersion: string;
  provider: string;
  model: string | null;
  tokensUsed: number;
}): EssaySubmission {
  const db = getDb();
  const verRow = db
    .prepare("SELECT COALESCE(MAX(version_no), 0) AS max_ver FROM essay_submissions WHERE attempt_id = ?")
    .get(input.attemptId) as unknown as { max_ver: number } | undefined;
  const versionNo = (verRow?.max_ver ?? 0) + 1;
  const id = newId("esub");
  const now = nowIso();

  db.prepare(
    `INSERT INTO essay_submissions
      (id, attempt_id, version_no, content_json, word_count, feedback_json, estimated_band,
       band_cap_reasons_json, prompt_version, provider, model, tokens_used, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.attemptId,
    versionNo,
    JSON.stringify(essayDraftSchema.parse(input.content)),
    Math.max(0, Math.round(input.wordCount)),
    JSON.stringify(essayFeedbackSchema.parse(input.feedback)),
    input.feedback.estimatedBand,
    JSON.stringify(input.feedback.bandCapReasons),
    input.promptVersion,
    input.provider,
    input.model,
    Math.max(0, Math.round(input.tokensUsed)),
    now,
  );

  const nextStatus: EssayAttemptStatus = versionNo >= 2 ? "revised" : "submitted";
  db.prepare(
    `UPDATE essay_attempts
     SET status = ?, draft_json = ?, word_count = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    nextStatus,
    JSON.stringify(essayDraftSchema.parse(input.content)),
    Math.max(0, Math.round(input.wordCount)),
    now,
    input.attemptId,
  );

  return mapSubmission(
    db
      .prepare("SELECT * FROM essay_submissions WHERE id = ?")
      .get(id) as unknown as SubmissionRow,
  );
}

export function addTeacherNoteToEssaySubmission(input: {
  submissionId: string;
  teacherNote: string;
  teacherEmail: string;
}): EssaySubmission | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM essay_submissions WHERE id = ?")
    .get(input.submissionId) as unknown as SubmissionRow | undefined;
  if (!existing) return null;

  const now = nowIso();
  db.prepare(
    `UPDATE essay_submissions
     SET teacher_note = ?, teacher_email = ?, teacher_noted_at = ?
     WHERE id = ?`,
  ).run(input.teacherNote.trim(), input.teacherEmail, now, input.submissionId);

  return mapSubmission(
    db
      .prepare("SELECT * FROM essay_submissions WHERE id = ?")
      .get(input.submissionId) as unknown as SubmissionRow,
  );
}

/* ------------------------------------------------------------------ */
/* 學生端獨立記錄清單與教師端高中論述統計                              */
/* ------------------------------------------------------------------ */

export function listStudentEssayRecords(learnerId: string): StudentEssayRecordItem[] {
  ensureStarterEssayPrompts();
  const rows = getDb()
    .prepare(
      `SELECT a.*, p.title AS prompt_title, p.prompt_text, p.essay_type, p.stage AS prompt_stage, p.curriculum_theme, p.time_span
       FROM essay_attempts a
       INNER JOIN essay_prompts p ON p.id = a.prompt_id
       WHERE a.learner_id = ?
       ORDER BY a.updated_at DESC`,
    )
    .all(learnerId) as unknown as (AttemptRow & {
    prompt_title: string;
    prompt_text: string;
    essay_type: EssayType;
    prompt_stage?: string;
    curriculum_theme: EssayThemeScope;
    time_span: string;
  })[];

  return rows.map((row) => {
    const submissions = listEssaySubmissionsForAttempt(row.id);
    const latest = submissions[0] ?? null;
    return {
      attemptId: row.id,
      promptId: row.prompt_id,
      promptTitle: row.prompt_title,
      promptText: row.prompt_text,
      essayType: row.essay_type,
      promptStage: row.prompt_stage === "junior" ? "junior" : "senior",
      curriculumTheme: row.curriculum_theme,
      timeSpan: row.time_span,
      stage: row.stage as EssayStage,
      status: row.status as EssayAttemptStatus,
      wordCount: row.word_count,
      submissionCount: submissions.length,
      latestEstimatedBand: latest?.estimatedBand ?? null,
      latestTeacherNote: latest?.teacherNote ?? null,
      updatedAt: row.updated_at,
      latestSubmission: latest,
    };
  });
}

function emailFromLearnerId(learnerId: string): string | null {
  if (!learnerId.startsWith("school:")) return null;
  return learnerId.slice("school:".length).trim().toLowerCase();
}

export function getTeacherEssayAnalytics(): TeacherEssayAnalytics {
  ensureStarterEssayPrompts();
  const db = getDb();

  const promptRows = db
    .prepare("SELECT status FROM essay_prompts")
    .all() as unknown as { status: string }[];
  const refCountRow = db
    .prepare("SELECT COUNT(*) AS total FROM essay_reference_samples")
    .get() as unknown as { total: number } | undefined;

  const attemptRows = db
    .prepare(
      `SELECT a.id, a.learner_id, a.prompt_id, a.stage, a.status
       FROM essay_attempts a
       WHERE a.learner_id NOT LIKE 'teacher:%' AND a.learner_id NOT LIKE 'admin:%'`,
    )
    .all() as unknown as {
    id: string;
    learner_id: string;
    prompt_id: string;
    stage: EssayStage;
    status: EssayAttemptStatus;
  }[];

  const submissionRows = db
    .prepare(
      `SELECT s.id, s.attempt_id, s.version_no, s.word_count, s.feedback_json, s.estimated_band,
              s.teacher_note, s.created_at, a.learner_id, a.prompt_id, a.stage, p.title AS prompt_title
       FROM essay_submissions s
       INNER JOIN essay_attempts a ON a.id = s.attempt_id
       INNER JOIN essay_prompts p ON p.id = a.prompt_id
       WHERE a.learner_id NOT LIKE 'teacher:%' AND a.learner_id NOT LIKE 'admin:%'
       ORDER BY s.created_at DESC`,
    )
    .all() as unknown as {
    id: string;
    attempt_id: string;
    version_no: number;
    word_count: number;
    feedback_json: string;
    estimated_band: string | null;
    teacher_note: string | null;
    created_at: string;
    learner_id: string;
    prompt_id: string;
    stage: EssayStage;
    prompt_title: string;
  }[];

  const rosterRows = db
    .prepare("SELECT email, name, class_name, student_number FROM roster_students")
    .all() as unknown as {
    email: string;
    name: string;
    class_name: string;
    student_number: string;
  }[];
  const rosterByEmail = new Map(rosterRows.map((row) => [row.email.toLowerCase(), row]));

  const stageCounts: Record<EssayStage, number> = {
    unpack: 0,
    outline: 0,
    paragraph: 0,
    full: 0,
  };
  const activeLearners = new Set<string>();
  const classAgg = new Map<
    string,
    {
      learners: Set<string>;
      attempts: number;
      submissions: number;
      fullEssays: number;
      revisedCount: number;
    }
  >();

  for (const attempt of attemptRows) {
    activeLearners.add(attempt.learner_id);
    if (attempt.stage in stageCounts) stageCounts[attempt.stage] += 1;

    const email = emailFromLearnerId(attempt.learner_id);
    const roster = email ? rosterByEmail.get(email) : null;
    const className = roster?.class_name?.trim() || "未分班／示範";
    const entry = classAgg.get(className) ?? {
      learners: new Set<string>(),
      attempts: 0,
      submissions: 0,
      fullEssays: 0,
      revisedCount: 0,
    };
    entry.learners.add(attempt.learner_id);
    entry.attempts += 1;
    if (attempt.stage === "full") entry.fullEssays += 1;
    if (attempt.status === "revised") entry.revisedCount += 1;
    classAgg.set(className, entry);
  }

  const bandCounts: Record<EssayGradeBand, number> = {
    "below-basic": 0,
    "needs-improvement": 0,
    "solid-basic": 0,
    good: 0,
    excellent: 0,
  };
  const weakDimensionCounts = { argument: 0, evidence: 0, structure: 0 };

  for (const sub of submissionRows) {
    const email = emailFromLearnerId(sub.learner_id);
    const roster = email ? rosterByEmail.get(email) : null;
    const className = roster?.class_name?.trim() || "未分班／示範";
    const entry = classAgg.get(className);
    if (entry) entry.submissions += 1;

    if (sub.estimated_band && sub.estimated_band in bandCounts) {
      bandCounts[sub.estimated_band as EssayGradeBand] += 1;
    }

    const fb = parseJson<Partial<EssayFeedback>>(sub.feedback_json, {});
    if (fb.dimensions?.argument?.level === "developing" || fb.dimensions?.argument?.level === "emerging") {
      weakDimensionCounts.argument += 1;
    }
    if (fb.dimensions?.evidence?.level === "developing" || fb.dimensions?.evidence?.level === "emerging") {
      weakDimensionCounts.evidence += 1;
    }
    if (fb.dimensions?.structure?.level === "developing" || fb.dimensions?.structure?.level === "emerging") {
      weakDimensionCounts.structure += 1;
    }
  }

  const recentSubmissions = submissionRows.slice(0, 30).map((sub) => {
    const email = emailFromLearnerId(sub.learner_id);
    const roster = email ? rosterByEmail.get(email) : null;
    const parsedBand = sub.estimated_band ? essayGradeBandSchema.safeParse(sub.estimated_band) : null;
    return {
      submissionId: sub.id,
      attemptId: sub.attempt_id,
      promptId: sub.prompt_id,
      promptTitle: sub.prompt_title,
      stage: sub.stage,
      versionNo: sub.version_no,
      wordCount: sub.word_count,
      estimatedBand: parsedBand?.success ? parsedBand.data : null,
      studentName: roster?.name || email || sub.learner_id,
      className: roster?.class_name || "—",
      studentNumber: roster?.student_number || "—",
      teacherNote: sub.teacher_note,
      createdAt: sub.created_at,
    };
  });

  return {
    totalPrompts: promptRows.length,
    publishedPrompts: promptRows.filter((row) => row.status === "published").length,
    draftPrompts: promptRows.filter((row) => row.status === "draft").length,
    referenceSampleCount: refCountRow?.total ?? 0,
    totalAttempts: attemptRows.length,
    totalSubmissions: submissionRows.length,
    activeSeniorLearners: activeLearners.size,
    stageCounts,
    bandCounts,
    weakDimensionCounts,
    byClass: Array.from(classAgg.entries())
      .map(([className, value]) => ({
        className,
        learners: value.learners.size,
        attempts: value.attempts,
        submissions: value.submissions,
        fullEssays: value.fullEssays,
        revisedCount: value.revisedCount,
      }))
      .sort((a, b) => a.className.localeCompare(b.className)),
    recentSubmissions,
  };
}

/* ------------------------------------------------------------------ */
/* 伺服器端批改黃金校準樣本庫（永不對學生端 API 暴露）                 */
/* ------------------------------------------------------------------ */

interface CalibrationRow {
  id: string;
  kind: string;
  stage: string;
  topic_id: string;
  prompt_id: string | null;
  prompt_title: string;
  essay_type: string;
  target_band_or_score: string;
  sample_text: string;
  teacher_commentary: string;
  key_flaws_json: string;
  origin_type: string;
  source_file: string;
  created_at: string;
}

function mapCalibrationRow(row: CalibrationRow): GradingCalibrationSample {
  return gradingCalibrationSampleSchema.parse({
    id: row.id,
    kind: row.kind,
    stage: row.stage,
    topicId: row.topic_id,
    promptId: row.prompt_id,
    promptTitle: row.prompt_title,
    essayType: row.essay_type,
    targetBandOrScore: row.target_band_or_score,
    sampleText: row.sample_text,
    teacherCommentary: row.teacher_commentary,
    keyFlaws: parseJson<string[]>(row.key_flaws_json, []),
    originType: row.origin_type,
    sourceFile: row.source_file,
    createdAt: row.created_at,
  });
}

export interface UpsertCalibrationInput {
  kind: "dbq" | "essay";
  stage: EssayPromptStage;
  topicId: string;
  promptId?: string | null;
  promptTitle: string;
  essayType?: string;
  targetBandOrScore: string;
  sampleText: string;
  teacherCommentary?: string;
  keyFlaws?: string[];
  originType?: "school-authored" | "publisher" | "past-paper";
  sourceFile?: string;
}

export function upsertCalibrationSample(input: UpsertCalibrationInput): {
  sample: GradingCalibrationSample;
  inserted: boolean;
} {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT * FROM grading_calibration_samples
       WHERE kind = ? AND stage = ? AND topic_id = ? AND prompt_title = ? AND target_band_or_score = ?
       LIMIT 1`,
    )
    .get(
      input.kind,
      input.stage,
      input.topicId,
      input.promptTitle.trim(),
      input.targetBandOrScore.trim(),
    ) as unknown as CalibrationRow | undefined;

  if (existing) {
    return { sample: mapCalibrationRow(existing), inserted: false };
  }

  const id = newId("cal");
  const now = nowIso();
  db.prepare(
    `INSERT INTO grading_calibration_samples
      (id, kind, stage, topic_id, prompt_id, prompt_title, essay_type, target_band_or_score,
       sample_text, teacher_commentary, key_flaws_json, origin_type, source_file, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.kind,
    input.stage,
    input.topicId,
    input.promptId ?? null,
    input.promptTitle.trim(),
    (input.essayType ?? "").trim(),
    input.targetBandOrScore.trim(),
    input.sampleText.trim(),
    (input.teacherCommentary ?? "").trim(),
    JSON.stringify(input.keyFlaws ?? []),
    input.originType ?? "school-authored",
    (input.sourceFile ?? "").trim(),
    now,
  );
  const created = db
    .prepare("SELECT * FROM grading_calibration_samples WHERE id = ?")
    .get(id) as unknown as CalibrationRow;
  return { sample: mapCalibrationRow(created), inserted: true };
}

export function listCalibrationSamples(filter?: {
  kind?: "dbq" | "essay";
  stage?: EssayPromptStage;
  topicId?: string;
}): GradingCalibrationSample[] {
  const db = getDb();
  const conds: string[] = [];
  const params: string[] = [];
  if (filter?.kind) {
    conds.push("kind = ?");
    params.push(filter.kind);
  }
  if (filter?.stage) {
    conds.push("stage = ?");
    params.push(filter.stage);
  }
  if (filter?.topicId) {
    conds.push("topic_id = ?");
    params.push(filter.topicId);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM grading_calibration_samples ${where} ORDER BY created_at DESC`)
    .all(...params) as unknown as CalibrationRow[];
  return rows.map(mapCalibrationRow);
}

export function getCachedEssayStageMcq(promptId: string): EssayStageMcqPack | null {
  const row = getDb()
    .prepare("SELECT metadata_json FROM essay_prompts WHERE id = ?")
    .get(promptId) as unknown as { metadata_json?: string } | undefined;
  if (!row?.metadata_json) return null;
  const meta = parseJson<EssayPromptMetadata>(row.metadata_json, {});
  if (!meta.stageMcq) return null;
  const parsed = essayStageMcqPackSchema.safeParse(meta.stageMcq);
  return parsed.success ? parsed.data : null;
}

export function saveEssayStageMcqCache(promptId: string, pack: EssayStageMcqPack): void {
  const db = getDb();
  const row = db
    .prepare("SELECT metadata_json FROM essay_prompts WHERE id = ?")
    .get(promptId) as unknown as { metadata_json?: string } | undefined;
  if (!row) return;
  const meta = parseJson<EssayPromptMetadata>(row.metadata_json ?? "{}", {});
  const nextMeta: EssayPromptMetadata = {
    ...meta,
    stageMcq: pack,
  };
  db.prepare("UPDATE essay_prompts SET metadata_json = ? WHERE id = ?").run(
    JSON.stringify(nextMeta),
    promptId,
  );
}
