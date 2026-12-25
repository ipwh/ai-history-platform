import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  collectBuildAndCodeTimestamps,
  collectCommandEvidence,
  collectGitProvenance,
} from "../src/server/quality/evidence-collector";
import {
  validateEvidenceProvenance,
  type EvidenceProvenanceRecord,
} from "../src/server/quality/evidence-provenance";
import { summarizeReleaseGateStatuses, type GateResult } from "../src/server/quality/release-gates";

const COMMIT = "2af233732305b854323d37be4c03051658250d13";
const OLD_COMMIT = "553eff5afce1d9e0e7716fb0868ee75418f1748e";
const NOW = Date.parse("2026-12-25T12:00:00.000Z");

function validRecord(overrides: Partial<EvidenceProvenanceRecord> = {}): EvidenceProvenanceRecord {
  return {
    commitSha: COMMIT,
    evaluatedAt: "2026-12-25T11:30:00.000Z",
    testCommand: "npm test",
    datasetVersion: "v1-2026-12-25",
    fixtureCount: 100,
    passed: 96,
    failed: 0,
    skipped: 4,
    environment: "windows-isolated-temp",
    dbSourceType: "temporary-fixture",
    workingTreeClean: true,
    skippedDetails: ["tests/materials-parsers.test.ts (4 items: copyrighted DOCX BLOCKED)"],
    exitCode: 0,
    executionStatus: "EXECUTED",
    ...overrides,
  };
}

describe("Evidence provenance & freshness validation", () => {
  it("returns PASS for a fresh, complete, matching provenance record", () => {
    const res = validateEvidenceProvenance(validRecord(), {
      expectedCommitSha: COMMIT,
      expectedFixtureCount: 100,
      nowMs: NOW,
    });
    expect(res.status).toBe("PASS");
    expect(res.numerator).toBe(96);
    expect(res.denominator).toBe(100);
    expect(res.summary).toContain("4 跳過");
    expect(res.summary).toContain("跳過項目不計作通過");
  });

  it("rejects old commit evidence even when evaluatedAt timestamp is fresh", () => {
    const res = validateEvidenceProvenance(
      validRecord({
        commitSha: OLD_COMMIT,
        evaluatedAt: "2026-12-25T11:59:59.000Z",
      }),
      { expectedCommitSha: COMMIT, expectedFixtureCount: 100, nowMs: NOW },
    );
    expect(res.status).toBe("INSUFFICIENT_EVIDENCE");
    expect(res.summary).toContain(OLD_COMMIT);
  });

  it("returns FAIL when fixtureCount does not match expectedFixtureCount", () => {
    const res = validateEvidenceProvenance(validRecord({ fixtureCount: 80 }), {
      expectedCommitSha: COMMIT,
      expectedFixtureCount: 100,
      nowMs: NOW,
    });
    expect(res.status).toBe("FAIL");
    expect(res.summary).toContain("夾具數量不符");
  });

  it("returns FAIL when failed > 0", () => {
    const res = validateEvidenceProvenance(validRecord({ failed: 2 }), {
      expectedCommitSha: COMMIT,
      expectedFixtureCount: 100,
      nowMs: NOW,
    });
    expect(res.status).toBe("FAIL");
  });

  it("returns WARN when evidence is older than maxAgeDays", () => {
    const res = validateEvidenceProvenance(
      validRecord({ evaluatedAt: "2026-12-01T00:00:00.000Z" }),
      { expectedCommitSha: COMMIT, expectedFixtureCount: 100, maxAgeDays: 14, nowMs: NOW },
    );
    expect(res.status).toBe("WARN");
  });

  it("returns INSUFFICIENT_EVIDENCE when any required provenance metadata field is missing", () => {
    expect(
      validateEvidenceProvenance(null, { expectedCommitSha: COMMIT, nowMs: NOW }).status,
    ).toBe("INSUFFICIENT_EVIDENCE");

    const missingFields: Array<keyof EvidenceProvenanceRecord> = [
      "commitSha",
      "evaluatedAt",
      "testCommand",
      "datasetVersion",
      "fixtureCount",
      "passed",
      "failed",
      "skipped",
      "environment",
      "dbSourceType",
    ];
    for (const field of missingFields) {
      const rec = validRecord({ [field]: undefined });
      const res = validateEvidenceProvenance(rec, { expectedCommitSha: COMMIT, nowMs: NOW });
      expect(res.status, `缺少 ${field} 必須為 INSUFFICIENT_EVIDENCE`).toBe(
        "INSUFFICIENT_EVIDENCE",
      );
      expect(res.evidence).toContain(field);
    }

    const badDbType = validateEvidenceProvenance(validRecord({ dbSourceType: "unknown-db" }), {
      expectedCommitSha: COMMIT,
      nowMs: NOW,
    });
    expect(badDbType.status).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("never counts NOT_RUN, BLOCKED, or NOT_APPLICABLE as PASS in summary aggregation", () => {
    const gate = (id: string, status: GateResult["status"]): GateResult => ({
      id,
      title: id,
      status,
      summary: id,
      numerator: null,
      denominator: null,
      evidence: [],
      recommendations: [],
    });

    const summary = summarizeReleaseGateStatuses([
      gate("prov", "PASS"),
      gate("gcs", "BLOCKED"),
      gate("pending-run", "NOT_RUN"),
      gate("missing-ev", "INSUFFICIENT_EVIDENCE"),
      gate("teacher-cal", "NOT_APPLICABLE"),
    ]);
    expect(summary.counts.PASS).toBe(1);
    expect(summary.counts.BLOCKED).toBe(1);
    expect(summary.counts.NOT_RUN).toBe(1);
    expect(summary.counts.INSUFFICIENT_EVIDENCE).toBe(1);
    expect(summary.counts.NOT_APPLICABLE).toBe(1);
    expect(summary.blockingCount).toBe(3);
    expect(summary.verdict).toBe("NOT READY");
  });

  it("adversarial 1-8: catches dirty tree, command/dataset/db mismatches, missing skippedDetails, nonzero exit, NOT_RUN/BLOCKED, and stale build", () => {
    // 1. Same commit SHA but dirty working tree
    expect(
      validateEvidenceProvenance(validRecord({ workingTreeClean: false }), {
        expectedCommitSha: COMMIT,
        nowMs: NOW,
      }).status,
    ).toBe("INSUFFICIENT_EVIDENCE");

    // 2. Commit matches but test command differs
    expect(
      validateEvidenceProvenance(validRecord({ testCommand: "vitest run unit-only" }), {
        expectedCommitSha: COMMIT,
        expectedTestCommand: "npm test",
        nowMs: NOW,
      }).status,
    ).toBe("FAIL");

    // 3. fixtureCount matches but datasetVersion differs
    expect(
      validateEvidenceProvenance(validRecord({ datasetVersion: "v0-old" }), {
        expectedCommitSha: COMMIT,
        expectedFixtureCount: 100,
        expectedDatasetVersion: "v1-2026-12-25",
        nowMs: NOW,
      }).status,
    ).toBe("FAIL");

    // 4. skipped > 0 with empty skippedDetails list
    expect(
      validateEvidenceProvenance(validRecord({ skipped: 4, skippedDetails: [] }), {
        expectedCommitSha: COMMIT,
        nowMs: NOW,
      }).status,
    ).toBe("INSUFFICIENT_EVIDENCE");

    // 5. failed=0 but non-zero exitCode
    expect(
      validateEvidenceProvenance(validRecord({ failed: 0, exitCode: 1 }), {
        expectedCommitSha: COMMIT,
        nowMs: NOW,
      }).status,
    ).toBe("FAIL");

    // 6. explicit NOT_RUN / BLOCKED execution status
    expect(
      validateEvidenceProvenance(validRecord({ executionStatus: "NOT_RUN" }), {
        expectedCommitSha: COMMIT,
        nowMs: NOW,
      }).status,
    ).toBe("NOT_RUN");
    expect(
      validateEvidenceProvenance(validRecord({ executionStatus: "BLOCKED" }), {
        expectedCommitSha: COMMIT,
        nowMs: NOW,
      }).status,
    ).toBe("BLOCKED");

    // 7. build completed before last code modification
    expect(
      validateEvidenceProvenance(
        validRecord({
          buildCompletedAt: "2026-12-25T10:00:00.000Z",
          lastCodeModifiedAt: "2026-12-25T11:00:00.000Z",
        }),
        { expectedCommitSha: COMMIT, nowMs: NOW },
      ).status,
    ).toBe("INSUFFICIENT_EVIDENCE");

    // 8. DB source type mismatch (e.g. production DB vs expected temporary fixture)
    expect(
      validateEvidenceProvenance(validRecord({ dbSourceType: "production-read-only" }), {
        expectedCommitSha: COMMIT,
        expectedDbSourceType: "temporary-fixture",
        nowMs: NOW,
      }).status,
    ).toBe("FAIL");
  });
});

const collectorDirs: string[] = [];
afterEach(() => {
  while (collectorDirs.length > 0) {
    fs.rmSync(collectorDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Evidence provenance real runtime collector", () => {
  const hasGitCli =
    fs.existsSync(path.join(process.cwd(), ".git")) &&
    spawnSync("git", ["--version"], { stdio: "ignore" }).status === 0;

  it("reads real git commit SHA and dirty state from repository (or fails closed to null without git CLI)", () => {
    const git = collectGitProvenance(process.cwd());
    if (hasGitCli) {
      expect(git.commitSha).toMatch(/^[0-9a-f]{40}$/i);
      expect(typeof git.workingTreeClean).toBe("boolean");
    } else {
      // Cloud Build 的 node:24-bookworm-slim 容器雖有 .git 但未安裝 git CLI，必須誠實回傳 null
      expect(git.commitSha).toBeNull();
      expect(git.workingTreeClean).toBeNull();
    }
  });

  it("leaves buildCompletedAt null when .next/BUILD_ID is missing and detects stale build when code is newer", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ev-col-"));
    collectorDirs.push(dir);
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    fs.writeFileSync(path.join(dir, "src", "a.ts"), "export const a = 1;");

    const noBuild = collectBuildAndCodeTimestamps(dir, ["src"]);
    expect(noBuild.buildCompletedAt).toBeNull();
    expect(noBuild.lastCodeModifiedAt).not.toBeNull();

    // 模擬 build 時間早於最後一次程式修改
    fs.mkdirSync(path.join(dir, ".next"), { recursive: true });
    const buildFile = path.join(dir, ".next", "BUILD_ID");
    fs.writeFileSync(buildFile, "test-build");
    const older = new Date(Date.now() - 60_000);
    const newer = new Date(Date.now());
    fs.utimesSync(buildFile, older, older);
    fs.utimesSync(path.join(dir, "src", "a.ts"), newer, newer);

    const stale = collectBuildAndCodeTimestamps(dir, ["src"]);
    expect(stale.buildCompletedAt).not.toBeNull();
    expect(Date.parse(stale.buildCompletedAt!)).toBeLessThan(
      Date.parse(stale.lastCodeModifiedAt!),
    );
  });

  it("captures real non-zero exit code via collectCommandEvidence and fails closed", () => {
    const { record, validation } = collectCommandEvidence({
      repoRoot: process.cwd(),
      command: process.execPath,
      args: ["-e", "console.log('Tests  1 passed | 0 failed (1)'); process.exit(2);"],
      datasetVersion: "v1-probe",
      fixtureCount: 1,
      environment: "windows-isolated-temp",
      dbSourceType: "temporary-fixture",
    });
    expect(record.exitCode).toBe(2);
    expect(record.executionStatus).toBe("EXECUTED");
    if (hasGitCli) {
      expect(record.commitSha).toMatch(/^[0-9a-f]{40}$/i);
    } else {
      expect(record.commitSha).toBeNull();
    }
    // 即使輸出顯示 1 passed / 0 failed，因工作樹 dirty、缺少 .git 或 exitCode=2 仍絕不可 PASS
    expect(validation.status).not.toBe("PASS");
  });
});
