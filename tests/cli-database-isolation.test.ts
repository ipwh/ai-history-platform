import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

import {
  ExplicitDatabasePathRequiredError,
  readCliDatabaseFlag,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-db-iso-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

const ALL_HARDENED_SCRIPTS = [
  // 前序已硬化（11 支）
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
  // 本輪補齊高風險寫入／遷移／匯入／發布 CLI（20 支）
  "scripts/db-migrate.ts",
  "scripts/setup.ts",
  "scripts/apply-question-queue.ts",
  "scripts/approve-questions.ts",
  "scripts/approve-verified-questions.ts",
  "scripts/fix-chronology-stem-years.ts",
  "scripts/fix-question-content.ts",
  "scripts/repair-question-bank.ts",
  "scripts/generate-question-bank.ts",
  "scripts/import-history-docx-assets.ts",
  "scripts/import-materials.ts",
  "scripts/import-public-domain-visuals.ts",
  "scripts/open-materials.ts",
  "scripts/retire-materials.ts",
  "scripts/publish-draft-questions.ts",
  "scripts/publish-senior.ts",
  "scripts/remap-material-references.ts",
  "scripts/remap-material-sections.ts",
  "scripts/resolve-teacher-confirmation.ts",
  "scripts/scan-upload-hist-dbq.ts",
  // 本輪補齊正式環境快照匯出工具（唯讀來源 + dry-run + 禁同路徑覆寫）
  "scripts/export-production-snapshot.ts",
] as const;

describe("CLI database path isolation (32 hardened scripts)", () => {
  it("all 32 hardened scripts use resolveExplicitDatabasePath() and have no hardcoded data/app.db path.join fallback", () => {
    for (const rel of ALL_HARDENED_SCRIPTS) {
      const fullPath = path.join(process.cwd(), rel);
      const src = fs.readFileSync(fullPath, "utf8");
      expect(src, `${rel} 缺少 resolveExplicitDatabasePath`).toContain(
        "resolveExplicitDatabasePath",
      );
      expect(src, `${rel} 不可保留 path.join(..., "data", "app.db") 退回邏輯`).not.toMatch(
        /path\.join\([^)]*"data",\s*"app\.db"\)/,
      );
    }
  });

  it("rejects flag-as-value (--database --apply) and enforces --database precedence over APP_DATABASE_PATH", () => {
    expect(() =>
      resolveExplicitDatabasePath({
        cliArg: "--apply",
        envPath: path.join(makeTempDir(), "should-not-use.db"),
        purpose: "flag-guard-test",
      }),
    ).toThrow(ExplicitDatabasePathRequiredError);

    const cliDb = path.join(makeTempDir(), "cli-wins.db");
    const envDb = path.join(makeTempDir(), "env-loses.db");
    expect(
      resolveExplicitDatabasePath({
        cliArg: cliDb,
        envPath: envDb,
        purpose: "precedence-test",
      }),
    ).toBe(path.resolve(cliDb));
  });

  it("handles all 8 adversarial CLI argument cases deterministically", () => {
    // 1. --database --apply
    expect(() => readCliDatabaseFlag(["--database", "--apply"])).toThrow(
      ExplicitDatabasePathRequiredError,
    );
    // 2. --database with no value
    expect(() => readCliDatabaseFlag(["--database"])).toThrow(ExplicitDatabasePathRequiredError);
    // 3. duplicate --database
    expect(() => readCliDatabaseFlag(["--database", "a.db", "--database", "b.db"])).toThrow(
      ExplicitDatabasePathRequiredError,
    );
    expect(() => readCliDatabaseFlag(["--database=a.db", "--database=b.db"])).toThrow(
      ExplicitDatabasePathRequiredError,
    );
    // 4. --database=--apply
    expect(() => readCliDatabaseFlag(["--database=--apply"])).toThrow(
      ExplicitDatabasePathRequiredError,
    );
    // 5. empty string path
    expect(() => readCliDatabaseFlag(["--database", ""])).toThrow(ExplicitDatabasePathRequiredError);
    expect(() => readCliDatabaseFlag(["--database="])).toThrow(ExplicitDatabasePathRequiredError);
    // 6. whitespace-only & leading/trailing whitespace
    expect(() => readCliDatabaseFlag(["--database", "   "])).toThrow(
      ExplicitDatabasePathRequiredError,
    );
    expect(readCliDatabaseFlag(["--database", "  foo.db  "])).toBe("foo.db");
    expect(readCliDatabaseFlag(["--database=  bar.db  "])).toBe("bar.db");

    // 7. --remote mixed with --database in scan-upload-hist-dbq.ts
    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
    const conflict = spawnSync(
      npxBin,
      [
        "tsx",
        "scripts/scan-upload-hist-dbq.ts",
        "--remote",
        "https://example.invalid",
        "--database",
        path.join(makeTempDir(), "should-not-open.db"),
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env },
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      },
    );
    expect(conflict.status).not.toBe(0);
    expect(`${conflict.stdout}\n${conflict.stderr}`).toContain("不可與 --database 同時使用");

    // 8. nonexistent temp DB path rejected without creating file
    const missingDb = path.join(makeTempDir(), "missing-never-created.db");
    const missing = spawnSync(
      npxBin,
      ["tsx", "scripts/release-gate.ts", "--database", missingDb],
      {
        cwd: process.cwd(),
        env: { ...process.env },
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      },
    );
    expect(missing.status).not.toBe(0);
    expect(fs.existsSync(missingDb)).toBe(false);
  }, 45_000);

  it("refuses to run remaining 9 CLIs + newly hardened read-only CLIs without DB path", () => {
    const remainingAndReadOnly = [
      // 剩餘 9 支先前未跑子行程負向測試的 CLI
      "scripts/apply-explanation-rewrites.ts",
      "scripts/apply-roman-labels-from-source.ts",
      "scripts/apply-roman-labels.ts",
      "scripts/apply-s19-decisions.ts",
      "scripts/fix-fbq-09015.ts",
      "scripts/import-history-docx-assets.ts",
      "scripts/import-public-domain-visuals.ts",
      "scripts/scan-upload-hist-dbq.ts",
      "scripts/tutor-student-simulation-live.ts",
      // 本輪補齊之高風險唯讀稽核／匯出／評測 CLI（抽樣覆蓋）
      "scripts/build-answer-verification-plan.ts",
      "scripts/audit-approval-drift.ts",
      "scripts/golden-eval.ts",
      "scripts/report-platform-usage.ts",
      "scripts/plan-topic-focus.ts",
      "scripts/export-tutor-review-packet.ts",
    ];
    const cleanEnv = { ...process.env };
    delete cleanEnv.APP_DATABASE_PATH;

    const defaultDb = path.join(process.cwd(), "data", "app.db");
    const mtimeBefore = fs.existsSync(defaultDb) ? fs.statSync(defaultDb).mtimeMs : null;

    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
    for (const script of remainingAndReadOnly) {
      const res = spawnSync(npxBin, ["tsx", script], {
        cwd: process.cwd(),
        env: cleanEnv,
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      });
      expect(res.status, `${script} 缺少 DB 路徑時不可回傳 0`).not.toBe(0);
    }

    if (mtimeBefore !== null) {
      expect(fs.statSync(defaultDb).mtimeMs).toBe(mtimeBefore);
    }
  }, 120_000);

  it("refuses to run all high-risk CLIs without --database or APP_DATABASE_PATH (runtime negative tests)", () => {
    const representative = [
      "scripts/db-migrate.ts",
      "scripts/setup.ts",
      "scripts/publish-senior.ts",
      "scripts/repair-question-bank.ts",
      "scripts/import-materials.ts",
      "scripts/delete-questions.ts",
      "scripts/release-gate.ts",
      "scripts/fix-chronology-stem-years.ts",
      "scripts/remap-material-sections.ts",
      "scripts/resolve-teacher-confirmation.ts",
      "scripts/export-production-snapshot.ts",
      "scripts/apply-question-queue.ts",
      "scripts/approve-questions.ts",
      "scripts/approve-verified-questions.ts",
      "scripts/fix-question-content.ts",
      "scripts/generate-question-bank.ts",
      "scripts/open-materials.ts",
      "scripts/retire-materials.ts",
      "scripts/publish-draft-questions.ts",
      "scripts/remap-material-references.ts",
      "scripts/verify-questionbank-sync.ts",
      "scripts/apply-content-improvement-flags.ts",
      "scripts/build-review-package.ts",
    ];
    const cleanEnv = { ...process.env };
    delete cleanEnv.APP_DATABASE_PATH;

    const defaultDb = path.join(process.cwd(), "data", "app.db");
    const mtimeBefore = fs.existsSync(defaultDb) ? fs.statSync(defaultDb).mtimeMs : null;

    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
    for (const script of representative) {
      const res = spawnSync(npxBin, ["tsx", script], {
        cwd: process.cwd(),
        env: cleanEnv,
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      });
      const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
      expect(res.status, `${script} 缺少 DB 路徑時不可回傳 0`).not.toBe(0);
      expect(
        combined,
        `${script} 錯誤訊息應明確說明需指定 APP_DATABASE_PATH 或 --database；實際：${combined}`,
      ).toMatch(/APP_DATABASE_PATH|--database|ExplicitDatabasePathRequiredError/);
    }

    if (mtimeBefore !== null) {
      expect(fs.statSync(defaultDb).mtimeMs).toBe(mtimeBefore);
    }
  }, 120_000);

  it("db-migrate.ts succeeds on an explicit isolated temporary database", () => {
    const tempDb = path.join(makeTempDir(), "migrated.db");
    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
    const res = spawnSync(npxBin, ["tsx", "scripts/db-migrate.ts", "--database", tempDb], {
      cwd: process.cwd(),
      env: { ...process.env, APP_DATABASE_PATH: tempDb },
      encoding: "utf8",
      shell: process.platform === "win32",
      timeout: 20_000,
    });
    expect(res.status, `${res.stdout}\n${res.stderr}`).toBe(0);
    expect(fs.existsSync(tempDb)).toBe(true);

    const db = new DatabaseSync(tempDb, { readOnly: true });
    try {
      const row = db
        .prepare("SELECT COUNT(*) AS c FROM schema_migrations")
        .get() as { c: number };
      expect(row.c).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  }, 30_000);

  it("export-production-snapshot.ts supports --dry-run safely and rejects same source/output path", () => {
    const dir = makeTempDir();
    const srcDb = path.join(dir, "src.db");
    const outDb = path.join(dir, "out.db");
    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";

    const mig = spawnSync(npxBin, ["tsx", "scripts/db-migrate.ts", "--database", srcDb], {
      cwd: process.cwd(),
      env: { ...process.env, APP_DATABASE_PATH: srcDb },
      encoding: "utf8",
      shell: process.platform === "win32",
      timeout: 20_000,
    });
    expect(mig.status).toBe(0);
    const mtimeBefore = fs.statSync(srcDb).mtimeMs;

    const dry = spawnSync(
      npxBin,
      ["tsx", "scripts/export-production-snapshot.ts", "--database", srcDb, "--out", outDb, "--dry-run"],
      {
        cwd: process.cwd(),
        env: { ...process.env, APP_DATABASE_PATH: srcDb },
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      },
    );
    expect(dry.status, `${dry.stdout}\n${dry.stderr}`).toBe(0);
    expect(fs.existsSync(outDb)).toBe(false);
    expect(fs.statSync(srcDb).mtimeMs).toBe(mtimeBefore);

    const samePath = spawnSync(
      npxBin,
      ["tsx", "scripts/export-production-snapshot.ts", "--database", srcDb, "--out", srcDb, "--force"],
      {
        cwd: process.cwd(),
        env: { ...process.env, APP_DATABASE_PATH: srcDb },
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: 20_000,
      },
    );
    expect(samePath.status).not.toBe(0);
    expect(`${samePath.stdout}\n${samePath.stderr}`).toContain("不可與來源資料庫相同");
  }, 45_000);
});
