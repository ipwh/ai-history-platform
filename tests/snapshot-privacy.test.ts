import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

import { createDatabase } from "../src/server/db/connection";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "snap-priv-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function createSeededSourceDb(dir: string): string {
  const srcDb = path.join(dir, "source.db");
  const db = createDatabase(srcDb);
  try {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO topics (id, title, description, published, sort_order, created_at, updated_at)
       VALUES ('t1', '測試課題', '', 1, 1, ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT OR IGNORE INTO sections (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       VALUES ('s1', 't1', NULL, '分節', '', '[]', 1, ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT INTO questions (id, topic_id, section_id, question_type, difficulty, question, options_json, correct_answer, accepted_answers_json, explanation, knowledge_point, source_excerpt, source_location, origin, status, source_verified, created_at)
       VALUES ('q1', 't1', 's1', 'fill', 'basic', '測試題？', '[]', '答案', '[]', '解釋', '知識點', '教材摘錄', 'p1', 'material-ai', 'published', 1, ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO learners (id, created_at)
       VALUES ('school:s123456@pochiu.edu.hk', ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO practice_sessions (id, learner_id, topic_id, difficulty, question_count, mode, origin, created_at, completed_at)
       VALUES ('ps1', 'school:s123456@pochiu.edu.hk', 't1', 'basic', 1, 'standard', 'material-ai', ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT INTO attempts (id, session_id, question_id, learner_id, answer, auto_graded, is_correct, answered_at)
       VALUES ('att1', 'ps1', 'q1', 'school:s123456@pochiu.edu.hk', '答案', 1, 1, ?)`,
    ).run(now);
  } finally {
    db.close();
  }
  return srcDb;
}

describe("export-production-snapshot.ts privacy & output safety", () => {
  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  const runSnap = (args: string[], envDb: string) =>
    spawnSync(npxBin, ["tsx", "scripts/export-production-snapshot.ts", ...args], {
      cwd: process.cwd(),
      env: { ...process.env, APP_DATABASE_PATH: envDb },
      encoding: "utf8",
      shell: process.platform === "win32",
      timeout: 25_000,
    });

  it("anonymizes personal data by default, preserves questions, and prints SHA-256", () => {
    const dir = makeTempDir();
    const srcDb = createSeededSourceDb(dir);
    const outDb = path.join(dir, "anon-out.db");

    const res = runSnap(["--database", srcDb, "--out", outDb], srcDb);
    expect(res.status, `${res.stdout}\n${res.stderr}`).toBe(0);
    expect(res.stdout).toMatch(/SHA-256：[0-9a-f]{64}/);
    expect(res.stdout).toContain("預設匿名化已清空");

    const snap = new DatabaseSync(outDb, { readOnly: true });
    try {
      expect((snap.prepare("SELECT COUNT(*) AS c FROM questions").get() as { c: number }).c).toBe(1);
      expect((snap.prepare("SELECT COUNT(*) AS c FROM learners").get() as { c: number }).c).toBe(0);
      expect((snap.prepare("SELECT COUNT(*) AS c FROM attempts").get() as { c: number }).c).toBe(0);
      expect(
        (snap.prepare("SELECT COUNT(*) AS c FROM practice_sessions").get() as { c: number }).c,
      ).toBe(0);
    } finally {
      snap.close();
    }

    // 既有輸出檔未加 --force 必須拒絕覆寫
    const noForce = runSnap(["--database", srcDb, "--out", outDb], srcDb);
    expect(noForce.status).not.toBe(0);
    expect(`${noForce.stdout}\n${noForce.stderr}`).toContain("--force");
  }, 45_000);

  it("requires --owner-email for --include-personal-data and prints PDPO warning when authorized", () => {
    const dir = makeTempDir();
    const srcDb = createSeededSourceDb(dir);
    const outDb = path.join(dir, "pii-out.db");

    const missingOwner = runSnap(["--database", srcDb, "--out", outDb, "--include-personal-data"], srcDb);
    expect(missingOwner.status).not.toBe(0);
    expect(`${missingOwner.stdout}\n${missingOwner.stderr}`).toContain("--owner-email");

    const ok = runSnap(
      ["--database", srcDb, "--out", outDb, "--include-personal-data", "--owner-email", "owner@school.edu.hk"],
      srcDb,
    );
    expect(ok.status, `${ok.stdout}\n${ok.stderr}`).toBe(0);
    expect(`${ok.stdout}\n${ok.stderr}`).toContain("PDPO 個人資料匯出警示");
    expect(ok.stdout).toMatch(/SHA-256：[0-9a-f]{64}/);

    const snap = new DatabaseSync(outDb, { readOnly: true });
    try {
      expect((snap.prepare("SELECT COUNT(*) AS c FROM learners").get() as { c: number }).c).toBe(1);
      expect((snap.prepare("SELECT COUNT(*) AS c FROM attempts").get() as { c: number }).c).toBe(1);
    } finally {
      snap.close();
    }
  }, 45_000);

  it("rejects exporting into public/ or src/ directories", () => {
    const dir = makeTempDir();
    const srcDb = createSeededSourceDb(dir);

    for (const bad of [
      path.join(process.cwd(), "public", "bad-snap.db"),
      path.join(process.cwd(), "src", "bad-snap.db"),
    ]) {
      const res = runSnap(["--database", srcDb, "--out", bad], srcDb);
      expect(res.status, `不可允許寫入 ${bad}`).not.toBe(0);
      expect(fs.existsSync(bad)).toBe(false);
    }
  }, 30_000);
});
