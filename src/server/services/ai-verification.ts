import crypto from "node:crypto";

import { getDb } from "@/server/db/connection";

/**
 * AI-first automated verification governance service.
 *
 * Distinguishes archival/published/adapted sources from AI reconstructions and
 * requires independent deterministic/source evidence before marking content as
 * eligible. AI-generated items never become `verified-*` through self-approval.
 */

export const CONTENT_VERIFICATION_STATUSES = [
  "verified-archival-source",
  "verified-published-source",
  "verified-textbook-adaptation",
  "ai-reconstruction",
  "unverified",
  "rejected",
  "pending-automated-verification",
] as const;

export type ContentVerificationStatus = (typeof CONTENT_VERIFICATION_STATUSES)[number];

export type VerificationDisposition = "allow" | "withhold" | "reject" | "label-reconstruction";

export interface VerificationCheckResult {
  check: string;
  outcome: "pass" | "fail" | "uncertain";
  detail: string;
}

export interface AiVerificationLogInput {
  contentType: "question" | "explanation" | "dbq-source" | "dbq-prompt" | "essay-prompt";
  contentId: string;
  contentRevision?: number | null;
  status: ContentVerificationStatus;
  sourceIds?: string[];
  sourceUrls?: string[];
  checksPerformed: VerificationCheckResult[];
  provider: string;
  model?: string | null;
  promptVersion?: string | null;
  confidence?: number | null;
  uncertainty?: string | null;
  contradictions?: string[];
  disposition: VerificationDisposition;
  reason: string;
}

export interface AiVerificationLogRecord extends AiVerificationLogInput {
  id: string;
  sourceIds: string[];
  sourceUrls: string[];
  contradictions: string[];
  createdAt: string;
}

export function recordAiVerificationLog(input: AiVerificationLogInput): AiVerificationLogRecord {
  const id = `aiv_${crypto.randomBytes(8).toString("hex")}`;
  const createdAt = new Date().toISOString();
  const sourceIds = input.sourceIds ?? [];
  const sourceUrls = input.sourceUrls ?? [];
  const contradictions = input.contradictions ?? [];

  getDb()
    .prepare(
      `INSERT INTO ai_verification_logs (
         id, content_type, content_id, content_revision, status,
         source_ids_json, source_urls_json, checks_performed_json,
         provider, model, prompt_version, confidence, uncertainty,
         contradictions_json, disposition, reason, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.contentType,
      input.contentId,
      input.contentRevision ?? null,
      input.status,
      JSON.stringify(sourceIds),
      JSON.stringify(sourceUrls),
      JSON.stringify(input.checksPerformed),
      input.provider,
      input.model ?? null,
      input.promptVersion ?? null,
      input.confidence ?? null,
      input.uncertainty ?? null,
      JSON.stringify(contradictions),
      input.disposition,
      input.reason,
      createdAt,
    );

  return {
    ...input,
    id,
    sourceIds,
    sourceUrls,
    contradictions,
    createdAt,
  };
}

export function listAiVerificationLogs(
  contentType: AiVerificationLogInput["contentType"],
  contentId: string,
): AiVerificationLogRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT id, content_type AS contentType, content_id AS contentId,
              content_revision AS contentRevision, status,
              source_ids_json AS sourceIdsJson, source_urls_json AS sourceUrlsJson,
              checks_performed_json AS checksPerformedJson,
              provider, model, prompt_version AS promptVersion,
              confidence, uncertainty, contradictions_json AS contradictionsJson,
              disposition, reason, created_at AS createdAt
       FROM ai_verification_logs
       WHERE content_type = ? AND content_id = ?
       ORDER BY created_at DESC, rowid DESC`,
    )
    .all(contentType, contentId) as unknown as Array<{
    id: string;
    contentType: AiVerificationLogInput["contentType"];
    contentId: string;
    contentRevision: number | null;
    status: ContentVerificationStatus;
    sourceIdsJson: string;
    sourceUrlsJson: string;
    checksPerformedJson: string;
    provider: string;
    model: string | null;
    promptVersion: string | null;
    confidence: number | null;
    uncertainty: string | null;
    contradictionsJson: string;
    disposition: VerificationDisposition;
    reason: string;
    createdAt: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    contentType: row.contentType,
    contentId: row.contentId,
    contentRevision: row.contentRevision,
    status: row.status,
    sourceIds: JSON.parse(row.sourceIdsJson) as string[],
    sourceUrls: JSON.parse(row.sourceUrlsJson) as string[],
    checksPerformed: JSON.parse(row.checksPerformedJson) as VerificationCheckResult[],
    provider: row.provider,
    model: row.model,
    promptVersion: row.promptVersion,
    confidence: row.confidence,
    uncertainty: row.uncertainty,
    contradictions: JSON.parse(row.contradictionsJson) as string[],
    disposition: row.disposition,
    reason: row.reason,
    createdAt: row.createdAt,
  }));
}

export interface IndependentContentVerificationInput {
  contentType: AiVerificationLogInput["contentType"];
  contentId: string;
  contentRevision?: number | null;
  generatedByAi: boolean;
  /** Independent source evidence (must come from archive/library/textbook, not model output). */
  sourceIds?: string[];
  sourceUrls?: string[];
  sourceKind?: "archival" | "published" | "textbook-adaptation" | "none";
  provenanceVerified?: boolean;
  contradictions?: string[];
  schemaValid: boolean;
  deterministicChecks: VerificationCheckResult[];
  provider?: string;
  model?: string | null;
  promptVersion?: string | null;
  persist?: boolean;
}

export interface IndependentContentVerificationResult {
  status: ContentVerificationStatus;
  disposition: VerificationDisposition;
  confidence: number;
  uncertainty: string | null;
  reason: string;
  checksPerformed: VerificationCheckResult[];
  contradictions: string[];
  logId?: string;
}

/**
 * Independent automated verification gate.
 *
 * Rules:
 *   1. Schema failure or any failed deterministic check → `rejected` (withhold).
 *   2. Any detected contradiction → `unverified` (fail closed, withhold).
 *   3. AI-generated content without verified independent provenance → `ai-reconstruction`
 *      for DBQ sources (with explicit disclosure) or `unverified` for factual Q&A items.
 *   4. Only content backed by verified independent source evidence can receive a
 *      `verified-*` status.
 */
export function runIndependentContentVerification(
  input: IndependentContentVerificationInput,
): IndependentContentVerificationResult {
  const sourceIds = (input.sourceIds ?? []).filter((id) => id.trim().length > 0);
  const sourceUrls = (input.sourceUrls ?? []).filter((url) => url.trim().length > 0);
  const contradictions = (input.contradictions ?? []).filter((item) => item.trim().length > 0);

  const checksPerformed: VerificationCheckResult[] = [
    {
      check: "schema-validation",
      outcome: input.schemaValid ? "pass" : "fail",
      detail: input.schemaValid ? "符合結構化欄位驗證" : "未通過結構化欄位驗證",
    },
    {
      check: "independent-source-evidence",
      outcome: sourceIds.length > 0 || sourceUrls.length > 0 ? "pass" : "uncertain",
      detail:
        sourceIds.length > 0 || sourceUrls.length > 0
          ? `具可追溯獨立來源（ID ${sourceIds.length}、URL ${sourceUrls.length}）`
          : "缺乏可追溯獨立來源證據",
    },
    {
      check: "contradiction-check",
      outcome: contradictions.length === 0 ? "pass" : "fail",
      detail:
        contradictions.length === 0
          ? "未偵測到明顯史實或中繼資料矛盾"
          : `偵測到 ${contradictions.length} 項矛盾`,
    },
    ...input.deterministicChecks,
  ];

  const hasHardFailure =
    !input.schemaValid ||
    input.deterministicChecks.some((check) => check.outcome === "fail");
  const hasUncertainCheck = input.deterministicChecks.some((check) => check.outcome === "uncertain");
  const hasIndependentEvidence = sourceIds.length > 0 || sourceUrls.length > 0;

  let status: ContentVerificationStatus;
  let disposition: VerificationDisposition;
  let confidence: number;
  let uncertainty: string | null = null;
  let reason: string;

  if (hasHardFailure) {
    status = "rejected";
    disposition = "reject";
    confidence = 0.2;
    uncertainty = "結構或確定性核查未通過";
    reason = "未通過結構或獨立確定性核查，已 fail-closed 拒收或暫緩發布。";
  } else if (contradictions.length > 0) {
    status = "unverified";
    disposition = "withhold";
    confidence = 0.25;
    uncertainty = `存在 ${contradictions.length} 項矛盾：${contradictions.slice(0, 2).join("；")}`;
    reason = "偵測到史實或來源矛盾，需修正後再驗證。";
  } else if (input.generatedByAi && !input.provenanceVerified) {
    if (input.contentType === "dbq-source") {
      status = "ai-reconstruction";
      disposition = "label-reconstruction";
      confidence = 0.5;
      uncertainty = "AI 生成情境或視覺輔助素材，不具備一手歷史檔案真實性";
      reason = "AI 生成內容不可自行標為 verified；僅可明確標示為「AI 創作歷史情境（非真實史料）」。";
    } else {
      status = "unverified";
      disposition = "withhold";
      confidence = hasIndependentEvidence ? 0.55 : 0.3;
      uncertainty = "缺乏獨立來源真實性核實";
      reason = "AI 生成內容不可只靠自我確認取得 verified 狀態，暫緩自動發布。";
    }
  } else if (!hasIndependentEvidence || hasUncertainCheck) {
    status = "unverified";
    disposition = "withhold";
    confidence = 0.4;
    uncertainty = hasIndependentEvidence ? "部分確定性核查結果未確定" : "沒有可追溯獨立來源";
    reason = "證據不足或存在未確定核查項，依 fail-closed 原則暫緩發布。";
  } else if (input.sourceKind === "archival" && input.provenanceVerified) {
    status = "verified-archival-source";
    disposition = "allow";
    confidence = 0.9;
    reason = "具備已核實檔案來源及出處，並通過獨立確定性核查。";
  } else if (input.sourceKind === "published" && input.provenanceVerified) {
    status = "verified-published-source";
    disposition = "allow";
    confidence = 0.85;
    reason = "具備已核實公開出版來源，並通過獨立確定性核查。";
  } else if (input.sourceKind === "textbook-adaptation" && input.provenanceVerified) {
    status = "verified-textbook-adaptation";
    disposition = "allow";
    confidence = 0.8;
    reason = "具備可追溯校本教材段落，明確標示為教材改編。";
  } else {
    status = "pending-automated-verification";
    disposition = "withhold";
    confidence = 0.45;
    uncertainty = "尚未指定已核實來源類別";
    reason = "來源類別未明確確認，暫留待自動驗證。";
  }

  let logId: string | undefined;
  if (input.persist !== false) {
    const saved = recordAiVerificationLog({
      contentType: input.contentType,
      contentId: input.contentId,
      contentRevision: input.contentRevision ?? null,
      status,
      sourceIds,
      sourceUrls,
      checksPerformed,
      provider: input.provider ?? "deterministic-verifier",
      model: input.model ?? null,
      promptVersion: input.promptVersion ?? "ai-verifier-v1",
      confidence,
      uncertainty,
      contradictions,
      disposition,
      reason,
    });
    logId = saved.id;
  }

  return {
    status,
    disposition,
    confidence,
    uncertainty,
    reason,
    checksPerformed,
    contradictions,
    ...(logId ? { logId } : {}),
  };
}
