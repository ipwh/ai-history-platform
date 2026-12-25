import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ui-server-iso-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("tests/ui/run-server.mjs database isolation", () => {
  it("fails immediately when UI_TEST_SOURCE_DB is missing (no data/app.db fallback)", () => {
    const env = { ...process.env };
    delete env.UI_TEST_SOURCE_DB;
    const defaultDb = path.join(process.cwd(), "data", "app.db");
    const mtimeBefore = fs.existsSync(defaultDb) ? fs.statSync(defaultDb).mtimeMs : null;

    const res = spawnSync(process.execPath, ["tests/ui/run-server.mjs"], {
      cwd: process.cwd(),
      env,
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(res.status).not.toBe(0);
    expect(`${res.stdout}\n${res.stderr}`).toContain("UI_TEST_SOURCE_DB");
    if (mtimeBefore !== null) {
      expect(fs.statSync(defaultDb).mtimeMs).toBe(mtimeBefore);
    }
  });

  it("fails when UI_TEST_SOURCE_DB points to a nonexistent database", () => {
    const nonexistent = path.join(makeTempDir(), "does-not-exist.db");
    const res = spawnSync(process.execPath, ["tests/ui/run-server.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, UI_TEST_SOURCE_DB: nonexistent },
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(res.status).not.toBe(0);
    expect(`${res.stdout}\n${res.stderr}`).toContain("找不到 UI_TEST_SOURCE_DB");
  });

  it("explicitly refuses using default data/app.db as UI_TEST_SOURCE_DB", () => {
    const defaultDb = path.join(process.cwd(), "data", "app.db");
    const mtimeBefore = fs.existsSync(defaultDb) ? fs.statSync(defaultDb).mtimeMs : null;

    const res = spawnSync(process.execPath, ["tests/ui/run-server.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, UI_TEST_SOURCE_DB: defaultDb },
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(res.status).not.toBe(0);
    expect(`${res.stdout}\n${res.stderr}`).toContain("禁止將原始 data/app.db");
    if (mtimeBefore !== null) {
      expect(fs.statSync(defaultDb).mtimeMs).toBe(mtimeBefore);
    }
  });

  it("snapshots an isolated temp DB read-only without changing source SHA-256", () => {
    const dir = makeTempDir();
    const srcDb = path.join(dir, "src.db");
    const copyDb = path.join(dir, "snapshot.db");
    const db = new DatabaseSync(srcDb);
    db.exec("CREATE TABLE marker (id TEXT PRIMARY KEY); INSERT INTO marker VALUES ('ok');");
    db.close();

    const hashBefore = createHash("sha256").update(fs.readFileSync(srcDb)).digest("hex");
    const ro = new DatabaseSync(srcDb, { readOnly: true });
    try {
      ro.exec(`VACUUM INTO '${copyDb.replace(/\\/g, "/").replace(/'/g, "''")}'`);
    } finally {
      ro.close();
    }
    const hashAfter = createHash("sha256").update(fs.readFileSync(srcDb)).digest("hex");
    expect(hashAfter).toBe(hashBefore);
    expect(fs.existsSync(copyDb)).toBe(true);
  });
});
