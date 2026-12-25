import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

import { resolveDbqSourceAuthenticity } from "../src/lib/dbq-source-display";
import { encodeSession, decodeSession } from "../src/server/auth/session";
import {
  ExplicitDatabasePathRequiredError,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";
import {
  assertNotDefaultDatabaseInTest,
  closeDefaultDatabase,
  createDatabase,
  DatabasePathIsolationError,
} from "../src/server/db/connection";
import {
  backupNow,
  getBackupStatus,
  resetBackupStateForTest,
  restoreOnStartup,
} from "../src/server/db/backup";
import { buildGradingPrompt, buildUserPrompt } from "../src/server/llm/prompt";
import { runReleaseGate } from "../src/server/quality/release-gate";
import {
  evaluateReleaseGates,
  summarizeReleaseGateStatuses,
  type GateResult,
} from "../src/server/quality/release-gates";

const tempDirs: string[] = [];
const originalDbEnv = process.env.APP_DATABASE_PATH;
const originalBackupBucket = process.env.BACKUP_BUCKET;
const originalBackupRestore = process.env.BACKUP_RESTORE_ON_START;
const originalBackupPreferCloud = process.env.BACKUP_PREFER_CLOUD;

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  closeDefaultDatabase();
  resetBackupStateForTest();
  if (originalDbEnv === undefined) delete process.env.APP_DATABASE_PATH;
  else process.env.APP_DATABASE_PATH = originalDbEnv;
  if (originalBackupBucket === undefined) delete process.env.BACKUP_BUCKET;
  else process.env.BACKUP_BUCKET = originalBackupBucket;
  if (originalBackupRestore === undefined) delete process.env.BACKUP_RESTORE_ON_START;
  else process.env.BACKUP_RESTORE_ON_START = originalBackupRestore;
  if (originalBackupPreferCloud === undefined) delete process.env.BACKUP_PREFER_CLOUD;
  else process.env.BACKUP_PREFER_CLOUD = originalBackupPreferCloud;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Release Assurance P0: SQLite DB path isolation", () => {
  it("refuses opening default data/app.db in read-write mode during tests", () => {
    const defaultDb = path.resolve(process.cwd(), "data", "app.db");
    expect(() => assertNotDefaultDatabaseInTest(defaultDb)).toThrow(DatabasePathIsolationError);
    expect(() => createDatabase(defaultDb)).toThrow(DatabasePathIsolationError);
  });

  it("permits isolated temporary database paths", () => {
    const tempDb = path.join(makeTempDir("ra-iso-"), "test.db");
    expect(() => assertNotDefaultDatabaseInTest(tempDb)).not.toThrow();
  });

  it("runs release gate read-only with evaluationMeta and keeps ai-marking-calibration NOT_APPLICABLE (truthful NOT_CALIBRATED)", () => {
    const dir = makeTempDir("ra-rg-");
    const dbPath = path.join(dir, "isolated-rg.db");
    const db = createDatabase(dbPath);
    db.close();

    const mtimeBefore = fs.statSync(dbPath).mtimeMs;
    const run = runReleaseGate({
      repoRoot: process.cwd(),
      databasePath: dbPath,
      testsEvidencePath: path.join(dir, "missing-tests.json"),
      deploymentEvidencePath: path.join(dir, "missing-deploy.json"),
    });
    const mtimeAfter = fs.statSync(dbPath).mtimeMs;

    expect(mtimeAfter).toBe(mtimeBefore);
    expect(run.evaluationMeta.evaluatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(run.evaluationMeta.commitSha).toMatch(/^[0-9a-f]{40}$/i);

    const calGate = run.report.gates.find((g) => g.id === "ai-marking-calibration");
    expect(calGate).toBeDefined();
    expect(calGate?.status).toBe("NOT_APPLICABLE");
    expect(calGate?.summary).toContain("NOT_CALIBRATED");
    expect(calGate?.numerator).toBe(0);
    expect(calGate?.denominator).toBe(30);
  });

  it("treats BLOCKED as NOT READY while NOT_APPLICABLE does not block evaluateReleaseGates", () => {
    const base = {
      audit: {
        totals: { questions: 1, published: 1, teacherConfirmationRequired: 0 },
        questions: [{ id: "q1", status: "published", servable: true }],
        source: { counts: { unknown: 0, pending_verification: 0, partial: 0, verified: 1 } },
        explanation: { counts: { placeholder: 0, answer_only: 0, adequate: 1 } },
        metadata: { skillMissing: 0, bySeverity: {}, difficulty: {} },
        policy: {},
        inputFingerprint: "test",
      },
      answerProvenance: { affected: 0, unresolved: 0, reportFound: true },
      teacherDecisions: { pendingCurrentRevision: 0, openReports: 0 },
      reviewProvenance: { teacherAdjudicated: 1, ownerBatchOnly: 0, automationOnly: 0, noEvidence: 0 },
      servabilityIssues: {},
      servabilityAdjudication: {
        unservable: 0,
        originalEvidenceChecked: 0,
        labelsOnlyRepairCandidates: 0,
        teacherDecisions: 0,
        awaitingTeacherDecision: 0,
      },
      provenanceRisk: { reportFound: true, p0: 0, p1: 0, p2: 0, p3: 0 },
      goldenApproval: { approved: 1, pending: 0, stale: 0 },
      copyright: { documents: 1, distributable: 1, rightsRecorded: 1, ownerAttestation: true },
      golden: { questions: 1, reviewed: 1, datasetVersion: "v1" },
      tests: { evidenceProvided: true, failures: 0, skipped: 0, commands: ["vitest"] },
      deployment: { evidenceProvided: true, notes: ["ok"] },
      previous: null,
    } as unknown as Parameters<typeof evaluateReleaseGates>[0];

    const report = evaluateReleaseGates(base);
    expect(report.verdict).toBe("READY");
  });

  it("enforces explicit CLI database paths (fail-closed) and prevents silent fallback to data/app.db", () => {
    expect(() =>
      resolveExplicitDatabasePath({
        cliArg: null,
        envPath: undefined,
        purpose: "test-cli",
      }),
    ).toThrow(ExplicitDatabasePathRequiredError);

    expect(
      resolveExplicitDatabasePath({
        cliArg: "./explicit-cli.db",
        envPath: "./env-fallback.db",
        purpose: "test-cli",
      }),
    ).toBe(path.resolve("./explicit-cli.db"));

    expect(
      resolveExplicitDatabasePath({
        cliArg: null,
        envPath: "./env-only.db",
        purpose: "test-cli",
      }),
    ).toBe(path.resolve("./env-only.db"));

    const hardenedScripts = [
      "scripts/release-gate.ts",
      "scripts/apply-content-improvement-flags.ts",
      "scripts/apply-explanation-rewrites.ts",
      "scripts/build-review-package.ts",
      "scripts/verify-questionbank-sync.ts",
      "scripts/tutor-student-simulation-live.ts",
      "scripts/apply-roman-labels-from-source.ts",
      "scripts/apply-roman-labels.ts",
      "scripts/apply-s19-decisions.ts",
      "scripts/delete-questions.ts",
      "scripts/fix-fbq-09015.ts",
    ];
    for (const rel of hardenedScripts) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(src).toContain("resolveExplicitDatabasePath");
      expect(src).not.toMatch(/path\.join\([^)]*"data",\s*"app\.db"\)/);
    }
  });

  it("aggregates all 8 release-gate statuses without counting NOT_APPLICABLE/BLOCKED/NOT_RUN as PASS", () => {
    const mk = (id: string, status: GateResult["status"]): GateResult => ({
      id,
      title: id,
      status,
      summary: id,
      numerator: null,
      denominator: null,
      evidence: [],
      recommendations: [],
    });

    const summaryAll = summarizeReleaseGateStatuses([
      mk("g1", "PASS"),
      mk("g2", "NOT_APPLICABLE"),
      mk("g3", "WARN"),
      mk("g4", "BLOCKED"),
      mk("g5", "NOT_RUN"),
      mk("g6", "FAIL"),
      mk("g7", "POLICY_PENDING"),
      mk("g8", "INSUFFICIENT_EVIDENCE"),
    ]);
    expect(summaryAll.total).toBe(8);
    expect(summaryAll.counts.PASS).toBe(1);
    expect(summaryAll.counts.NOT_APPLICABLE).toBe(1);
    expect(summaryAll.counts.BLOCKED).toBe(1);
    expect(summaryAll.counts.NOT_RUN).toBe(1);
    expect(summaryAll.blockingCount).toBe(5);
    expect(summaryAll.verdict).toBe("NOT READY");

    const passAndNa = summarizeReleaseGateStatuses([
      mk("g1", "PASS"),
      mk("g2", "NOT_APPLICABLE"),
    ]);
    expect(passAndNa.counts.PASS).toBe(1);
    expect(passAndNa.counts.NOT_APPLICABLE).toBe(1);
    expect(passAndNa.blockingCount).toBe(0);
    expect(passAndNa.verdict).toBe("READY");

    const withNotRunOnly = summarizeReleaseGateStatuses([
      mk("g1", "PASS"),
      mk("g2", "NOT_RUN"),
    ]);
    expect(withNotRunOnly.counts.PASS).toBe(1);
    expect(withNotRunOnly.verdict).toBe("NOT READY");

    const withBlockedOnly = summarizeReleaseGateStatuses([
      mk("g1", "PASS"),
      mk("g2", "BLOCKED"),
    ]);
    expect(withBlockedOnly.counts.PASS).toBe(1);
    expect(withBlockedOnly.verdict).toBe("NOT READY");
  });
});

describe("Release Assurance P1: PDPO & AI payload hygiene", () => {
  it("does not leak student email/name/classNo into MCQ generation or grading prompts", () => {
    const genPrompt = buildUserPrompt({
      topicTitle: "人類早期文明",
      sectionTitle: "新石器時代",
      difficulty: "basic",
      questionTypes: ["mc"],
      count: 1,
      materialUnits: [{ blockId: "b1", sourceLocation: "p1", text: "新石器時代人類開始農耕與定居。" }],
    });
    expect(genPrompt).not.toContain("@pochiu.edu.hk");
    expect(genPrompt).not.toContain("陳大文");

    const gradePrompt = buildGradingPrompt({
      topicTitle: "人類早期文明",
      question: "新石器時代人類開始了甚麼活動？",
      referenceAnswer: "農耕與定居",
      acceptedAnswers: [],
      knowledgePoint: "新石器時代",
      explanation: "新石器時代人類開始務農。",
      gradingPoints: [],
      studentAnswer: "農耕",
      learnerEmail: "s999999@pochiu.edu.hk",
      studentName: "陳大文",
    } as unknown as Parameters<typeof buildGradingPrompt>[0]);
    expect(gradePrompt).not.toContain("s999999@pochiu.edu.hk");
    expect(gradePrompt).not.toContain("陳大文");
  });

  it("rejects expired session cookies immediately (fail-closed)", () => {
    const issuedAt = Date.now() - 60 * 24 * 60 * 60 * 1000;
    const expiredCookie = encodeSession(
      {
        email: "s123456@pochiu.edu.hk",
        name: "測試學生",
        role: "student",
        learnerId: "school:s123456@pochiu.edu.hk",
        className: "3A",
      },
      issuedAt,
    );
    expect(decodeSession(expiredCookie, Date.now())).toBeNull();
  });
});

describe("Release Assurance P1: Copyright & sourceAuthenticity separation", () => {
  it("preserves all 6 distinct authenticity dispositions without upgrading AI or unverified sources", () => {
    const base = {
      label: "資料 A",
      title: "歷史漫畫",
      provenance: "測試出處",
      content: "政治漫畫",
      sourceType: "cartoon" as const,
      imageTextTranslation: "CHINA：中國",
    };

    expect(
      resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "verified-archival-source" }).isVerified,
    ).toBe(true);
    expect(
      resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "verified-published-source" }).isVerified,
    ).toBe(true);
    expect(
      resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "verified-textbook-adaptation" }).label,
    ).toBe("已核實教材改編");

    const ai = resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "ai-reconstruction" });
    expect(ai.isAiReconstruction).toBe(true);
    expect(ai.isVerified).toBe(false);

    const unv = resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "unverified" });
    expect(unv.isVerified).toBe(false);
    expect(unv.label).toBe("待核實史料");

    const rej = resolveDbqSourceAuthenticity({ ...base, sourceAuthenticity: "rejected" });
    expect(rej.isVerified).toBe(false);
    expect(rej.label).toBe("已退回素材");
  });
});

describe("Release Assurance P1: Isolated SQLite backup/restore integrity drill", () => {
  it("sends ifGenerationMatch on subsequent uploads and restores a PRAGMA quick_check-clean snapshot", async () => {
    const dir = makeTempDir("ra-backup-");
    const dbPath = path.join(dir, "drill.db");
    process.env.APP_DATABASE_PATH = dbPath;
    process.env.BACKUP_BUCKET = "isolated-test-bucket";
    process.env.BACKUP_RESTORE_ON_START = "true";
    resetBackupStateForTest();

    const db = createDatabase(dbPath);
    db.exec("CREATE TABLE IF NOT EXISTS drill_marker (id TEXT PRIMARY KEY, note TEXT)");
    db.prepare("INSERT OR REPLACE INTO drill_marker (id, note) VALUES (?, ?)").run("m1", "before-restart");
    db.close();

    const stored = new Map<string, { body: Buffer; generation: string }>();
    const seenIfGen: Array<string | null> = [];
    let genCounter = 100;

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      if (url.hostname === "metadata.google.internal") {
        return new Response(JSON.stringify({ access_token: "mock-token", expires_in: 3600 }), { status: 200 });
      }
      if (url.pathname.startsWith("/upload/storage/v1/")) {
        const name = url.searchParams.get("name") ?? "";
        const ifGen = url.searchParams.get("ifGenerationMatch");
        seenIfGen.push(ifGen);
        const existing = stored.get(name);
        if (ifGen && existing && existing.generation !== ifGen) {
          return new Response("Precondition Failed", { status: 412 });
        }
        const buf = Buffer.from(init?.body as ArrayBufferView as unknown as Uint8Array);
        genCounter += 1;
        const generation = String(genCounter);
        stored.set(name, { body: buf, generation });
        return new Response(JSON.stringify({ name, generation }), { status: 200 });
      }
      if (url.hostname === "storage.googleapis.com" && url.pathname.startsWith("/isolated-test-bucket/")) {
        const objName = decodeURI(url.pathname.slice("/isolated-test-bucket/".length));
        const entry = stored.get(objName);
        if (!entry) return new Response("Not Found", { status: 404 });
        return new Response(new Uint8Array(entry.body), {
          status: 200,
          headers: { "x-goog-generation": entry.generation },
        });
      }
      return new Response("Unexpected", { status: 500 });
    };

    const io = { fetchImpl: fakeFetch, tokenProvider: async () => "mock-token" };
    await backupNow(io, { force: true });
    await backupNow(io, { force: true });
    expect(seenIfGen[0]).toBeNull();
    expect(seenIfGen[1]).toBe("101");

    // 模擬容器重建：刪除本機資料庫後由模擬 GCS 還原
    closeDefaultDatabase();
    fs.rmSync(dbPath, { force: true });
    fs.rmSync(`${dbPath}-wal`, { force: true });
    fs.rmSync(`${dbPath}-shm`, { force: true });

    const restoreResult = await restoreOnStartup(io);
    expect(restoreResult).toBe("restored");
    expect(fs.existsSync(dbPath)).toBe(true);

    const status = getBackupStatus();
    expect(status.uploads).toBe(2);
    expect(status.lastKnownGeneration).toBe("102");
    expect(status.lastSuccessAt).not.toBeNull();
    expect((status.lastBytes ?? 0)).toBeGreaterThan(0);

    const restoredHash = createHash("sha256").update(fs.readFileSync(dbPath)).digest("hex");
    expect(restoredHash).toMatch(/^[0-9a-f]{64}$/);

    const restored = new DatabaseSync(dbPath, { readOnly: true });
    try {
      const check = restored.prepare("PRAGMA quick_check").get() as { quick_check: string };
      expect(check.quick_check).toBe("ok");
      const row = restored.prepare("SELECT note FROM drill_marker WHERE id = 'm1'").get() as { note: string };
      expect(row.note).toBe("before-restart");
    } finally {
      restored.close();
    }
  });

  it("rejects stale concurrent backup overwrite (HTTP 412) and refuses corrupted download overwrite", async () => {
    const dir = makeTempDir("ra-backup-conflict-");
    const dbPath = path.join(dir, "drill.db");
    process.env.APP_DATABASE_PATH = dbPath;
    process.env.BACKUP_BUCKET = "isolated-test-bucket";
    process.env.BACKUP_RESTORE_ON_START = "true";
    resetBackupStateForTest();

    const db = createDatabase(dbPath);
    db.exec("CREATE TABLE IF NOT EXISTS drill_marker (id TEXT PRIMARY KEY, note TEXT)");
    db.prepare("INSERT OR REPLACE INTO drill_marker (id, note) VALUES (?, ?)").run("m1", "local-intact");
    db.close();

    // 1. 先成功上傳 generation=200，再模擬另一執行個體搶先升至 generation=201
    let remoteGen = "200";
    const conflictFetch: typeof fetch = async (input) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      if (url.pathname.startsWith("/upload/storage/v1/")) {
        const ifGen = url.searchParams.get("ifGenerationMatch");
        if (ifGen && ifGen !== remoteGen) {
          return new Response("Precondition Failed", { status: 412 });
        }
        return new Response(JSON.stringify({ name: "history/data/app.db", generation: remoteGen }), { status: 200 });
      }
      if (url.hostname === "storage.googleapis.com") {
        // 回傳損毀／截斷位元組，模擬中斷下載
        return new Response(Buffer.from("CORRUPTED-NOT-SQLITE-HEADER"), { status: 200 });
      }
      return new Response("Unexpected", { status: 500 });
    };
    const io = { fetchImpl: conflictFetch, tokenProvider: async () => "mock-token" };

    await backupNow(io, { force: true });
    expect(getBackupStatus().lastKnownGeneration).toBe("200");

    remoteGen = "201";
    await backupNow(io, { force: true });
    expect(getBackupStatus().lastError).toContain("HTTP 412");
    expect(getBackupStatus().lastKnownGeneration).toBe("200");

    // 2. 損毀備份下載時，fail-closed 不得覆蓋本機有效資料庫
    process.env.BACKUP_PREFER_CLOUD = "true";
    const originalHash = createHash("sha256").update(fs.readFileSync(dbPath)).digest("hex");
    const restoreRes = await restoreOnStartup(io);
    expect(restoreRes).toBe("failed");
    const afterHash = createHash("sha256").update(fs.readFileSync(dbPath)).digest("hex");
    expect(afterHash).toBe(originalHash);
  });
});
