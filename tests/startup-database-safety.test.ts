import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  getServerConfig,
  ProductionDatabasePathRequiredError,
  resolveDatabasePath,
} from "../src/server/config";
import {
  assertNotDefaultDatabaseInTest,
  createDatabase,
  DatabasePathIsolationError,
} from "../src/server/db/connection";

const savedEnv = {
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PHASE: process.env.NEXT_PHASE,
  K_SERVICE: process.env.K_SERVICE,
  APP_DATABASE_PATH: process.env.APP_DATABASE_PATH,
  AUTH_SECRET: process.env.AUTH_SECRET,
  LLM_API_KEY: process.env.LLM_API_KEY,
};

const tempDirs: string[] = [];

const mutableEnv = process.env as Record<string, string | undefined>;

function restoreKey(key: keyof typeof savedEnv, value: string | undefined): void {
  if (value === undefined) delete mutableEnv[key];
  else mutableEnv[key] = value;
}

afterEach(() => {
  for (const key of Object.keys(savedEnv) as Array<keyof typeof savedEnv>) {
    restoreKey(key, savedEnv[key]);
  }
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Production database path startup safety", () => {
  it("fails closed in production runtime when APP_DATABASE_PATH is missing (config + createDatabase)", () => {
    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.NEXT_PHASE;
    delete mutableEnv.K_SERVICE;
    delete mutableEnv.APP_DATABASE_PATH;
    mutableEnv.AUTH_SECRET = "TOP_SECRET_AUTH_VALUE_123";
    mutableEnv.LLM_API_KEY = "TOP_SECRET_LLM_KEY_456";

    let caughtMessage = "";
    try {
      getServerConfig();
    } catch (err) {
      expect(err).toBeInstanceOf(ProductionDatabasePathRequiredError);
      caughtMessage = err instanceof Error ? err.message : String(err);
    }
    expect(caughtMessage).toContain("APP_DATABASE_PATH");
    expect(caughtMessage).not.toContain("TOP_SECRET_AUTH_VALUE_123");
    expect(caughtMessage).not.toContain("TOP_SECRET_LLM_KEY_456");

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prod-db-guard-"));
    tempDirs.push(dir);
    expect(() => createDatabase(path.join(dir, "x.db"))).toThrow(
      ProductionDatabasePathRequiredError,
    );
  });

  it("allows Next.js production build phase without APP_DATABASE_PATH", () => {
    const resolved = resolveDatabasePath({
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
    });
    expect(resolved).toBe(path.join(process.cwd(), "data", "app.db"));
  });

  it("succeeds in production runtime when APP_DATABASE_PATH is explicitly set", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prod-db-ok-"));
    tempDirs.push(dir);
    const dbPath = path.join(dir, "prod-sim.db");
    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.NEXT_PHASE;
    mutableEnv.APP_DATABASE_PATH = dbPath;

    expect(getServerConfig().databasePath).toBe(dbPath);
    const db = createDatabase(dbPath);
    db.close();
  });

  it("preserves default data/app.db fallback in development mode", () => {
    const resolved = resolveDatabasePath({
      NODE_ENV: "development",
    });
    expect(resolved).toBe(path.join(process.cwd(), "data", "app.db"));
  });

  it("keeps DatabasePathIsolationError blocking default data/app.db in test environment", () => {
    const defaultDb = path.join(process.cwd(), "data", "app.db");
    expect(() => assertNotDefaultDatabaseInTest(defaultDb)).toThrow(
      DatabasePathIsolationError,
    );
  });
});
