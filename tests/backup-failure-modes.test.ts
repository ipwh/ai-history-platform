import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  backupNow,
  getBackupStatus,
  resetBackupStateForTest,
  restoreOnStartup,
} from "../src/server/db/backup";
import { closeDefaultDatabase, createDatabase } from "../src/server/db/connection";

const tempDirs: string[] = [];
const savedEnv = {
  APP_DATABASE_PATH: process.env.APP_DATABASE_PATH,
  BACKUP_BUCKET: process.env.BACKUP_BUCKET,
  BACKUP_RESTORE_ON_START: process.env.BACKUP_RESTORE_ON_START,
  BACKUP_PREFER_CLOUD: process.env.BACKUP_PREFER_CLOUD,
  BACKUP_ENABLED: process.env.BACKUP_ENABLED,
};

function makeSeededTempDb(tag: string, note = "intact-local"): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `backup-fm-${tag}-`));
  tempDirs.push(dir);
  const dbPath = path.join(dir, "app.db");
  const db = createDatabase(dbPath);
  db.exec("CREATE TABLE IF NOT EXISTS drill_marker (id TEXT PRIMARY KEY, note TEXT)");
  db.prepare("INSERT OR REPLACE INTO drill_marker (id, note) VALUES (?, ?)").run("m1", note);
  db.close();
  return { dir, dbPath };
}

function sha256File(filePath: string): string {
  return createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function assertLocalDbIntact(dbPath: string, expectedHash: string, expectedNote = "intact-local"): void {
  expect(sha256File(dbPath)).toBe(expectedHash);
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    expect((db.prepare("PRAGMA quick_check").get() as { quick_check: string }).quick_check).toBe("ok");
    expect((db.prepare("SELECT note FROM drill_marker WHERE id = 'm1'").get() as { note: string }).note).toBe(
      expectedNote,
    );
  } finally {
    db.close();
  }
}

beforeEach(() => {
  process.env.BACKUP_BUCKET = "mock-only-test-bucket";
  process.env.BACKUP_RESTORE_ON_START = "true";
  process.env.BACKUP_PREFER_CLOUD = "true";
  process.env.BACKUP_ENABLED = "true";
  resetBackupStateForTest();
});

afterEach(() => {
  closeDefaultDatabase();
  resetBackupStateForTest();
  for (const key of Object.keys(savedEnv) as Array<keyof typeof savedEnv>) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Backup / Restore failure modes (isolated temp DB + mock GCS)", () => {
  it("1. permission denied (HTTP 403) fails immediately without retrying or altering local DB", async () => {
    const { dbPath } = makeSeededTempDb("403");
    process.env.APP_DATABASE_PATH = dbPath;
    const originalHash = sha256File(dbPath);
    let uploadCalls = 0;
    let downloadCalls = 0;

    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async (input: Parameters<typeof fetch>[0]) => {
        const url = String(input);
        if (url.includes("/upload/storage/v1/")) {
          uploadCalls += 1;
          return new Response("Forbidden", { status: 403 });
        }
        downloadCalls += 1;
        return new Response("Forbidden", { status: 403 });
      }) as typeof fetch,
    };

    await backupNow(io, { force: true });
    expect(uploadCalls).toBe(1);
    expect(getBackupStatus().uploads).toBe(0);
    expect(getBackupStatus().lastSuccessAt).toBeNull();
    expect(getBackupStatus().lastError).toContain("HTTP 403");

    const restore = await restoreOnStartup(io);
    expect(downloadCalls).toBe(1);
    expect(restore).toBe("failed");
    expect(getBackupStatus().restore).toBe("failed");
    expect(getBackupStatus().restoreMessage).toContain("HTTP 403");
    assertLocalDbIntact(dbPath, originalHash);
  });

  it("2. upload interrupted records error without advancing uploads or generation", async () => {
    const { dbPath } = makeSeededTempDb("up-int");
    process.env.APP_DATABASE_PATH = dbPath;
    let calls = 0;
    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ generation: "300" }), { status: 200 });
        }
        throw new Error("socket hang up (ECONNRESET)");
      }) as typeof fetch,
    };

    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(1);
    expect(getBackupStatus().lastKnownGeneration).toBe("300");

    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(1);
    expect(getBackupStatus().lastKnownGeneration).toBe("300");
    expect(getBackupStatus().lastError).toContain("ECONNRESET");
  });

  it("3. download interrupted (truncated gzip stream) fails closed with no .tmp leak", async () => {
    const { dir, dbPath } = makeSeededTempDb("dl-int");
    process.env.APP_DATABASE_PATH = dbPath;
    const originalHash = sha256File(dbPath);
    const fullGzip = gzipSync(fs.readFileSync(dbPath));
    const truncated = fullGzip.subarray(0, Math.floor(fullGzip.byteLength / 2));

    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () => new Response(new Uint8Array(truncated), { status: 200 })) as typeof fetch,
    };

    const restore = await restoreOnStartup(io);
    expect(restore).toBe("failed");
    expect(getBackupStatus().restore).toBe("failed");
    expect(fs.readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toHaveLength(0);
    assertLocalDbIntact(dbPath, originalHash);
  });

  it("4. corrupted upload metadata does not corrupt or regress lastKnownGeneration", async () => {
    const { dbPath } = makeSeededTempDb("meta");
    process.env.APP_DATABASE_PATH = dbPath;
    let step = 0;
    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () => {
        step += 1;
        if (step === 1) return new Response(JSON.stringify({ generation: "500" }), { status: 200 });
        if (step === 2) return new Response("{not-json", { status: 200 });
        return new Response(JSON.stringify({ generation: "corrupted-gen" }), { status: 200 });
      }) as typeof fetch,
    };

    await backupNow(io, { force: true });
    expect(getBackupStatus().lastKnownGeneration).toBe("500");

    await backupNow(io, { force: true });
    expect(getBackupStatus().lastKnownGeneration).toBe("500");

    await backupNow(io, { force: true });
    expect(getBackupStatus().lastKnownGeneration).toBe("500");
  });

  it("5. checksum mismatch (x-goog-hash md5 and x-backup-sha256) fails closed", async () => {
    const { dbPath } = makeSeededTempDb("csum");
    process.env.APP_DATABASE_PATH = dbPath;
    const originalHash = sha256File(dbPath);
    const gzPayload = gzipSync(fs.readFileSync(dbPath));

    const md5Io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () =>
        new Response(new Uint8Array(gzPayload), {
          status: 200,
          headers: { "x-goog-hash": "md5=AAAAAAAAAAAAAAAAAAAAAA==" },
        })) as typeof fetch,
    };
    expect(await restoreOnStartup(md5Io)).toBe("failed");
    expect(getBackupStatus().restoreMessage).toContain("checksum mismatch");
    assertLocalDbIntact(dbPath, originalHash);

    resetBackupStateForTest();
    const shaIo = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () =>
        new Response(new Uint8Array(gzPayload), {
          status: 200,
          headers: { "x-backup-sha256": "0".repeat(64) },
        })) as typeof fetch,
    };
    expect(await restoreOnStartup(shaIo)).toBe("failed");
    expect(getBackupStatus().restoreMessage).toContain("checksum mismatch");
    assertLocalDbIntact(dbPath, originalHash);
  });

  it("6 & 7. restore interrupted with invalid SQLite leaves existing DB untouched and clean", async () => {
    const { dir, dbPath } = makeSeededTempDb("rst-int");
    process.env.APP_DATABASE_PATH = dbPath;
    const originalHash = sha256File(dbPath);
    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async () =>
        new Response(Buffer.from("SQLite format 3\0CORRUPTED-BODY"), { status: 200 })) as typeof fetch,
    };

    const restore = await restoreOnStartup(io);
    expect(restore).toBe("failed");
    expect(getBackupStatus().restore).toBe("failed");
    expect(fs.readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toHaveLength(0);
    assertLocalDbIntact(dbPath, originalHash);

    // 還原失敗後，backupNow() 必須拒絕上載以免覆蓋雲端唯一備份
    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(0);
    expect(getBackupStatus().lastError).toContain("啟動還原失敗");
  });

  it("8. recovers intact database after simulated process restart", async () => {
    const { dbPath } = makeSeededTempDb("restart", "before-restart-snapshot");
    process.env.APP_DATABASE_PATH = dbPath;
    let storedBody: Buffer | null = null;
    let storedGen = "1";

    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/upload/storage/v1/")) {
          storedBody = Buffer.from(init?.body as Uint8Array);
          storedGen = "42";
          return new Response(JSON.stringify({ generation: storedGen }), { status: 200 });
        }
        if (!storedBody) return new Response("Not Found", { status: 404 });
        return new Response(new Uint8Array(storedBody), {
          status: 200,
          headers: {
            "x-goog-generation": storedGen,
            "x-backup-sha256": createHash("sha256").update(storedBody).digest("hex"),
          },
        });
      }) as typeof fetch,
    };

    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(1);
    expect(getBackupStatus().lastKnownGeneration).toBe("42");

    // 模擬程序重啟與本機暫存目錄清空
    closeDefaultDatabase();
    resetBackupStateForTest();
    fs.rmSync(dbPath, { force: true });
    fs.rmSync(`${dbPath}-wal`, { force: true });
    fs.rmSync(`${dbPath}-shm`, { force: true });

    const restore = await restoreOnStartup(io);
    expect(restore).toBe("restored");
    expect(getBackupStatus().lastKnownGeneration).toBe("42");
    assertLocalDbIntact(dbPath, sha256File(dbPath), "before-restart-snapshot");
  });

  it("9. concurrent backup generation conflict (HTTP 412) preserves generation and upload count", async () => {
    const { dbPath } = makeSeededTempDb("412");
    process.env.APP_DATABASE_PATH = dbPath;
    let remoteGen = "700";

    const io = {
      tokenProvider: async () => "mock-token",
      fetchImpl: (async (input: Parameters<typeof fetch>[0]) => {
        const url = new URL(String(input));
        const ifGen = url.searchParams.get("ifGenerationMatch");
        if (ifGen && ifGen !== remoteGen) {
          return new Response("Precondition Failed", { status: 412 });
        }
        return new Response(JSON.stringify({ generation: remoteGen }), { status: 200 });
      }) as typeof fetch,
    };

    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(1);
    expect(getBackupStatus().lastKnownGeneration).toBe("700");

    remoteGen = "701";
    await backupNow(io, { force: true });
    expect(getBackupStatus().uploads).toBe(1);
    expect(getBackupStatus().lastKnownGeneration).toBe("700");
    expect(getBackupStatus().lastError).toContain("HTTP 412");
  });
});
