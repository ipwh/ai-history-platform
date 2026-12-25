/**
 * 評測／測試證據來源追溯（provenance）與時效性驗證（P2）。
 *
 * 設計原則：
 * - 舊 commit 的證據不得因重新改寫檔案 mtime 或 `evaluatedAt` 而被視為新證據。
 * - `fixtureCount` 與預期不符時一律 `FAIL`（不得 `PASS`）。
 * - 任何必要欄位缺失時一律回報 `INSUFFICIENT_EVIDENCE`。
 * - 與 `release-gates.ts` 之 8 狀態語意一致（`NOT_RUN`、`BLOCKED`、`INSUFFICIENT_EVIDENCE` 皆阻塞；
 *   `NOT_APPLICABLE` 永不計入 `PASS`）。
 */
import type { GateResult } from "./release-gates";

export type EvidenceDbSourceType =
  | "temporary-fixture"
  | "local-test"
  | "production-read-only";

const VALID_DB_SOURCE_TYPES = new Set<EvidenceDbSourceType>([
  "temporary-fixture",
  "local-test",
  "production-read-only",
]);

export interface EvidenceProvenanceRecord {
  commitSha?: string | null;
  evaluatedAt?: string | null;
  testCommand?: string | null;
  datasetVersion?: string | null;
  fixtureCount?: number | null;
  passed?: number | null;
  failed?: number | null;
  skipped?: number | null;
  environment?: string | null;
  dbSourceType?: EvidenceDbSourceType | string | null;
  /** 可選：工作樹是否乾淨（false 時不得視為純淨 commit 證據） */
  workingTreeClean?: boolean | null;
  /** 可選：當 skipped > 0 時必須列明跳過項目清單 */
  skippedDetails?: string[] | null;
  /** 可選：測試命令實際退出碼（非 0 時即使 failed=0 亦判 FAIL） */
  exitCode?: number | null;
  /** 可選：執行狀態（NOT_RUN / BLOCKED 絕不得判 PASS） */
  executionStatus?: "EXECUTED" | "NOT_RUN" | "BLOCKED" | null;
  /** 可選：最近一次 build 完成時間（ISO） */
  buildCompletedAt?: string | null;
  /** 可選：最後一次程式碼修改時間（ISO）；若晚於 buildCompletedAt 則證據過時 */
  lastCodeModifiedAt?: string | null;
}

export interface ValidateEvidenceProvenanceOptions {
  gateId?: string;
  title?: string;
  expectedCommitSha: string | null;
  expectedFixtureCount?: number | null;
  expectedTestCommand?: string | null;
  expectedDatasetVersion?: string | null;
  expectedDbSourceType?: EvidenceDbSourceType | null;
  maxAgeDays?: number;
  nowMs?: number;
}

const DEFAULT_MAX_AGE_DAYS = 14;

function isShaHex(value: string): boolean {
  return /^[0-9a-f]{7,40}$/i.test(value.trim());
}

function shaMatches(actual: string, expected: string): boolean {
  const a = actual.trim().toLowerCase();
  const b = expected.trim().toLowerCase();
  return a === b || a.startsWith(b) || b.startsWith(a);
}

export function validateEvidenceProvenance(
  record: EvidenceProvenanceRecord | null | undefined,
  options: ValidateEvidenceProvenanceOptions,
): GateResult {
  const id = options.gateId ?? "evidence-provenance";
  const title = options.title ?? "證據來源與時效性驗證";
  const maxAgeDays = options.maxAgeDays ?? DEFAULT_MAX_AGE_DAYS;
  const nowMs = options.nowMs ?? Date.now();

  if (!record) {
    return {
      id,
      title,
      status: "INSUFFICIENT_EVIDENCE",
      summary: "缺乏證據來源追溯紀錄（provenance record 為空）。",
      numerator: null,
      denominator: null,
      evidence: [],
      recommendations: ["重新執行對應評測並寫入完整 provenance 欄位，不得沿用舊檔。"],
    };
  }

  // 0. 明確標示未執行或受阻之紀錄絕不得判 PASS
  if (record.executionStatus === "NOT_RUN") {
    return {
      id,
      title,
      status: "NOT_RUN",
      summary: "測試尚未執行（executionStatus=NOT_RUN），不得視為 PASS。",
      numerator: null,
      denominator: null,
      evidence: [],
      recommendations: ["執行對應驗證並保存完整 provenance 證據檔。"],
    };
  }
  if (record.executionStatus === "BLOCKED") {
    return {
      id,
      title,
      status: "BLOCKED",
      summary: "測試受外部環境或授權阻礙（executionStatus=BLOCKED），不得視為 PASS。",
      numerator: null,
      denominator: null,
      evidence: [],
      recommendations: ["待外部條件解除後重新執行並保存證據檔。"],
    };
  }

  const missing: string[] = [];
  if (!record.commitSha || !isShaHex(record.commitSha)) missing.push("commitSha");
  const evaluatedMs = record.evaluatedAt ? Date.parse(record.evaluatedAt) : Number.NaN;
  if (!record.evaluatedAt || !Number.isFinite(evaluatedMs)) missing.push("evaluatedAt");
  if (!record.testCommand || record.testCommand.trim().length === 0) missing.push("testCommand");
  if (!record.datasetVersion || record.datasetVersion.trim().length === 0) {
    missing.push("datasetVersion");
  }
  if (typeof record.fixtureCount !== "number" || !Number.isInteger(record.fixtureCount) || record.fixtureCount < 0) {
    missing.push("fixtureCount");
  }
  if (typeof record.passed !== "number" || !Number.isInteger(record.passed) || record.passed < 0) {
    missing.push("passed");
  }
  if (typeof record.failed !== "number" || !Number.isInteger(record.failed) || record.failed < 0) {
    missing.push("failed");
  }
  if (typeof record.skipped !== "number" || !Number.isInteger(record.skipped) || record.skipped < 0) {
    missing.push("skipped");
  }
  if (!record.environment || record.environment.trim().length === 0) missing.push("environment");
  if (
    !record.dbSourceType ||
    !VALID_DB_SOURCE_TYPES.has(record.dbSourceType as EvidenceDbSourceType)
  ) {
    missing.push("dbSourceType");
  }

  if (missing.length > 0) {
    return {
      id,
      title,
      status: "INSUFFICIENT_EVIDENCE",
      summary: `證據缺乏必要 provenance 欄位：${missing.join("、")}。`,
      numerator: null,
      denominator: null,
      evidence: missing,
      recommendations: [
        "補齊 commitSha、evaluatedAt、testCommand、datasetVersion、fixtureCount、passed/failed/skipped、environment 及 dbSourceType。",
      ],
    };
  }

  const evidenceSummary = [
    `commit=${record.commitSha}`,
    `evaluatedAt=${record.evaluatedAt}`,
    `command=${record.testCommand}`,
    `dataset=${record.datasetVersion}`,
    `fixtures=${record.fixtureCount}`,
    `pass=${record.passed}/fail=${record.failed}/skip=${record.skipped}`,
    `env=${record.environment}`,
    `db=${record.dbSourceType}`,
  ];

  // 1. 即使 timestamp 更新，只要 commit SHA 與預期不符就必須拒絕當成當前版本的 PASS
  if (options.expectedCommitSha && !shaMatches(record.commitSha!, options.expectedCommitSha)) {
    return {
      id,
      title,
      status: "INSUFFICIENT_EVIDENCE",
      summary: `證據來自舊／不同 commit（${record.commitSha} ≠ 預期 ${options.expectedCommitSha}），即使更新時間戳仍不得視為當前版本證據。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: [`針對目前 commit ${options.expectedCommitSha} 重新執行評測並保存新檔案（勿覆蓋歷史檔）。`],
    };
  }

  // 1a. 工作樹尚有未提交變更時，不得視為純淨 commit 的完整證據
  if (record.workingTreeClean === false) {
    return {
      id,
      title,
      status: "INSUFFICIENT_EVIDENCE",
      summary: `相同 commit SHA（${record.commitSha}）但工作樹仍有未提交修改（workingTreeClean=false），不得視為純淨版本證據。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["明確標記未提交差異或於乾淨工作樹重新產生對應證據。"],
    };
  }

  // 1b. build 完成時間早於最後一次程式修改時間 → 過時建置證據
  if (record.buildCompletedAt && record.lastCodeModifiedAt) {
    const buildMs = Date.parse(record.buildCompletedAt);
    const modMs = Date.parse(record.lastCodeModifiedAt);
    if (Number.isFinite(buildMs) && Number.isFinite(modMs) && buildMs < modMs) {
      return {
        id,
        title,
        status: "INSUFFICIENT_EVIDENCE",
        summary: `建置完成時間（${record.buildCompletedAt}）早於最後一次程式修改時間（${record.lastCodeModifiedAt}），必須重新建置與驗證。`,
        numerator: record.passed ?? null,
        denominator: record.fixtureCount ?? null,
        evidence: evidenceSummary,
        recommendations: ["在最後一次程式碼修改完成後重新執行 build、verify:build 與相關測試。"],
      };
    }
  }

  // 2. fixtureCount 與預期不符時一律 FAIL
  if (
    options.expectedFixtureCount !== null &&
    options.expectedFixtureCount !== undefined &&
    record.fixtureCount !== options.expectedFixtureCount
  ) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `夾具數量不符（實際 ${record.fixtureCount} ≠ 預期 ${options.expectedFixtureCount}），不得標記為 PASS。`,
      numerator: record.fixtureCount ?? null,
      denominator: options.expectedFixtureCount,
      evidence: evidenceSummary,
      recommendations: ["確認測試資料集版本與實際執行項目數一致後重新產生證據。"],
    };
  }

  // 2b. 測試命令、資料集版本與 DB 來源型別綁定核對
  if (
    options.expectedTestCommand &&
    record.testCommand!.trim() !== options.expectedTestCommand.trim()
  ) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `測試命令不符（實際「${record.testCommand}」≠ 預期「${options.expectedTestCommand}」）。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["以預期命令重新執行並記錄精確指令。"],
    };
  }
  if (
    options.expectedDatasetVersion &&
    record.datasetVersion!.trim() !== options.expectedDatasetVersion.trim()
  ) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `資料集版本不符（實際「${record.datasetVersion}」≠ 預期「${options.expectedDatasetVersion}」）。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["確認使用正確版本的測試資料集後重新評測。"],
    };
  }
  if (
    options.expectedDbSourceType &&
    record.dbSourceType !== options.expectedDbSourceType
  ) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `資料庫來源型別不符（實際「${record.dbSourceType}」≠ 預期「${options.expectedDbSourceType}」），不得混用來源環境。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["核實並誠實標註實際 DB 來源型別，勿將正式庫與暫存夾具混標。"],
    };
  }

  // 2c. 存在 skipped 卻未提供 skippedDetails 清單 → 證據不完整
  if (
    (record.skipped ?? 0) > 0 &&
    record.skippedDetails !== undefined &&
    (!Array.isArray(record.skippedDetails) || record.skippedDetails.length === 0)
  ) {
    return {
      id,
      title,
      status: "INSUFFICIENT_EVIDENCE",
      summary: `存在 ${record.skipped} 項跳過測試，但缺少 skippedDetails 說明清單。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["逐項列明 skipped 測試檔名、數量與原因。"],
    };
  }

  // 3. 任何失敗數 > 0 或非零退出碼一律 FAIL
  if (typeof record.exitCode === "number" && record.exitCode !== 0) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `測試命令退出碼非零（exitCode=${record.exitCode}），即使 failed=${record.failed} 亦不得標記為 PASS。`,
      numerator: record.failed ?? 0,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["檢視命令stderr並修正非零退出原因後重新執行。"],
    };
  }
  if ((record.failed ?? 0) > 0) {
    return {
      id,
      title,
      status: "FAIL",
      summary: `證據記錄存在 ${record.failed} 項失敗。`,
      numerator: record.failed ?? 0,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["修正失敗項目後重新產生新證據檔。"],
    };
  }

  // 4. 時效性檢查（超過 maxAgeDays → WARN）
  const ageDays = Math.floor((nowMs - evaluatedMs) / (24 * 60 * 60 * 1000));
  if (ageDays > maxAgeDays) {
    return {
      id,
      title,
      status: "WARN",
      summary: `證據距今已 ${ageDays} 天（超過 ${maxAgeDays} 天上限），建議重新執行確認。`,
      numerator: record.passed ?? null,
      denominator: record.fixtureCount ?? null,
      evidence: evidenceSummary,
      recommendations: ["重新執行對應驗證並建立帶新日期之證據檔（保留歷史檔）。"],
    };
  }

  return {
    id,
    title,
    status: "PASS",
    summary: `證據來源與時效性驗證通過（${record.passed} 通過、${record.skipped} 跳過、0 失敗；跳過項目不計作通過）。`,
    numerator: record.passed ?? null,
    denominator: record.fixtureCount ?? null,
    evidence: evidenceSummary,
    recommendations: [],
  };
}
