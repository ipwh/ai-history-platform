/**
 * 真實執行期 Evidence Provenance 採集器。
 *
 * 設計原則：
 * - 自動從 Git、檔案系統時間戳與實際子行程結果採集證據，避免人工任意填寫。
 * - 若無法可靠取得某項欄位（例如無 `.next/BUILD_ID` 或非 Git 目錄），一律留作 `null`，
 *   交由 `validateEvidenceProvenance()` 判定 `INSUFFICIENT_EVIDENCE`，**絕不虛構數值**。
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import {
  validateEvidenceProvenance,
  type EvidenceDbSourceType,
  type EvidenceProvenanceRecord,
} from "./evidence-provenance";
import type { GateResult } from "./release-gates";

export interface GitProvenance {
  commitSha: string | null;
  workingTreeClean: boolean | null;
}

export interface BuildAndCodeTimestamps {
  buildCompletedAt: string | null;
  lastCodeModifiedAt: string | null;
}

export function collectGitProvenance(repoRoot: string): GitProvenance {
  try {
    const commitSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const status = execFileSync("git", ["status", "--porcelain"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return {
      commitSha: /^[0-9a-f]{40}$/i.test(commitSha) ? commitSha : null,
      workingTreeClean: status.trim().length === 0,
    };
  } catch {
    return { commitSha: null, workingTreeClean: null };
  }
}

function newestMtimeInDir(dirPath: string): number | null {
  if (!fs.existsSync(dirPath)) return null;
  let newest: number | null = null;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
        continue;
      }
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        try {
          const mtime = fs.statSync(fullPath).mtimeMs;
          if (newest === null || mtime > newest) newest = mtime;
        } catch {
          // 忽略單檔讀取失敗
        }
      }
    }
  }
  return newest;
}

export function collectBuildAndCodeTimestamps(
  repoRoot: string,
  watchedDirs: string[] = ["src"],
): BuildAndCodeTimestamps {
  let buildCompletedAt: string | null = null;
  const buildIdPath = path.join(repoRoot, ".next", "BUILD_ID");
  if (fs.existsSync(buildIdPath)) {
    try {
      buildCompletedAt = new Date(fs.statSync(buildIdPath).mtimeMs).toISOString();
    } catch {
      buildCompletedAt = null;
    }
  }

  let newestCodeMs: number | null = null;
  for (const rel of watchedDirs) {
    const mtime = newestMtimeInDir(path.join(repoRoot, rel));
    if (mtime !== null && (newestCodeMs === null || mtime > newestCodeMs)) {
      newestCodeMs = mtime;
    }
  }
  return {
    buildCompletedAt,
    lastCodeModifiedAt: newestCodeMs !== null ? new Date(newestCodeMs).toISOString() : null,
  };
}

export interface CollectCommandEvidenceOptions {
  repoRoot: string;
  command: string;
  args?: string[];
  displayCommand?: string;
  datasetVersion: string;
  fixtureCount: number;
  environment: string;
  dbSourceType: EvidenceDbSourceType;
  watchedDirs?: string[];
  env?: NodeJS.ProcessEnv;
  expectedCommitSha?: string | null;
  expectedFixtureCount?: number | null;
  expectedTestCommand?: string | null;
  expectedDatasetVersion?: string | null;
  expectedDbSourceType?: EvidenceDbSourceType | null;
  skippedDetails?: string[];
  parseCounts?: (output: string, exitCode: number) => {
    passed: number | null;
    failed: number | null;
    skipped: number | null;
  };
  timeoutMs?: number;
}

function defaultParseCounts(output: string): {
  passed: number | null;
  failed: number | null;
  skipped: number | null;
} {
  // 解析 Vitest 輸出行：例如 "Tests  3195 passed | 4 skipped (3199)"
  const line = /Tests\s+([^\r\n]+)/.exec(output)?.[1];
  if (!line) return { passed: null, failed: null, skipped: null };
  const passed = Number(/(\d+)\s+passed/.exec(line)?.[1] ?? "0");
  const failed = Number(/(\d+)\s+failed/.exec(line)?.[1] ?? "0");
  const skipped = Number(/(\d+)\s+skipped/.exec(line)?.[1] ?? "0");
  return { passed, failed, skipped };
}

export function collectCommandEvidence(options: CollectCommandEvidenceOptions): {
  record: EvidenceProvenanceRecord;
  validation: GateResult;
  output: string;
} {
  const args = options.args ?? [];
  const displayCommand = options.displayCommand ?? [options.command, ...args].join(" ");
  const startedAt = new Date().toISOString();

  const res = spawnSync(options.command, args, {
    cwd: options.repoRoot,
    env: options.env ?? process.env,
    encoding: "utf8",
    timeout: options.timeoutMs ?? 60_000,
  });

  const output = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  const exitCode = typeof res.status === "number" ? res.status : 1;
  const counts = (options.parseCounts ?? defaultParseCounts)(output, exitCode);
  const git = collectGitProvenance(options.repoRoot);
  const timestamps = collectBuildAndCodeTimestamps(options.repoRoot, options.watchedDirs);

  const record: EvidenceProvenanceRecord = {
    commitSha: git.commitSha,
    workingTreeClean: git.workingTreeClean,
    evaluatedAt: startedAt,
    testCommand: displayCommand,
    datasetVersion: options.datasetVersion,
    fixtureCount: options.fixtureCount,
    passed: counts.passed,
    failed: counts.failed,
    skipped: counts.skipped,
    skippedDetails: options.skippedDetails ?? ((counts.skipped ?? 0) > 0 ? [] : undefined),
    exitCode,
    executionStatus: "EXECUTED",
    environment: options.environment,
    dbSourceType: options.dbSourceType,
    buildCompletedAt: timestamps.buildCompletedAt,
    lastCodeModifiedAt: timestamps.lastCodeModifiedAt,
  };

  const validation = validateEvidenceProvenance(record, {
    expectedCommitSha: options.expectedCommitSha ?? git.commitSha,
    expectedFixtureCount: options.expectedFixtureCount ?? options.fixtureCount,
    expectedTestCommand: options.expectedTestCommand ?? displayCommand,
    expectedDatasetVersion: options.expectedDatasetVersion ?? options.datasetVersion,
    expectedDbSourceType: options.expectedDbSourceType ?? options.dbSourceType,
  });

  return { record, validation, output };
}
