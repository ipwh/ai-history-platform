/**
 * 共用 CLI／維運腳本資料庫路徑解析器（fail-closed）。
 *
 * 設計原則：
 *   - 任何具寫入能力、評測或發布閘門 CLI 皆不得默默退回預設 `data/app.db`。
 *   - 呼叫端必須明確透過命令列參數（如 `--database`／`--source`）或環境變數
 *     `APP_DATABASE_PATH` 指定目標資料庫路徑，否則立即拋出例外退出。
 */
import path from "node:path";

export class ExplicitDatabasePathRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExplicitDatabasePathRequiredError";
  }
}

export interface ResolveExplicitDatabasePathOptions {
  cliArg?: string | null;
  envPath?: string | undefined;
  flagName?: string;
  purpose: string;
}

export function resolveExplicitDatabasePath(
  options: ResolveExplicitDatabasePathOptions,
): string {
  const flag = options.flagName ?? "--database";
  const rawCli = options.cliArg?.trim() ?? "";
  // `--database --apply` 這類缺少值的寫法，下一個參數會被當成路徑（會在工作目錄建立名為 `--apply` 的資料庫），一律拒絕。
  if (rawCli.startsWith("--")) {
    throw new ExplicitDatabasePathRequiredError(
      `${flag} 缺少路徑值（收到「${rawCli}」，看似另一個參數）；用途：${options.purpose}。`,
    );
  }
  const candidate = rawCli || options.envPath?.trim() || "";
  if (!candidate) {
    throw new ExplicitDatabasePathRequiredError(
      `必須明確指定 ${flag} <路徑> 或 APP_DATABASE_PATH 環境變數（用途：${options.purpose}）；` +
        "為保護本機 data/app.db，已 fail-closed 拒絕使用預設路徑。",
    );
  }
  return path.resolve(candidate);
}

/**
 * 由命令列參數讀取 `--flag <value>` 或 `--flag=<value>`。
 *
 * 對抗性防護：
 * - 若重複指定同一個旗標（例如 `--database a.db --database b.db`）→ 拋錯拒絕；
 * - 若旗標存在但缺少值、值為空／純空白、或值以 `--` 開頭（如 `--database --apply`／`--database=--apply`）→ 拋錯拒絕，
 *   絕不會默默退回 `APP_DATABASE_PATH` 或把下一個參數當成檔名。
 */
export function readCliDatabaseFlag(argv: string[], flagName = "--database"): string | null {
  const prefix = `${flagName}=`;
  const values: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === flagName) {
      const next = argv[i + 1];
      if (next === undefined) {
        throw new ExplicitDatabasePathRequiredError(`${flagName} 缺少路徑值（參數結尾無值）。`);
      }
      if (next.trim().length === 0) {
        throw new ExplicitDatabasePathRequiredError(`${flagName} 不可為空字串或純空白路徑。`);
      }
      if (next.trim().startsWith("--")) {
        throw new ExplicitDatabasePathRequiredError(
          `${flagName} 缺少路徑值（收到「${next}」，看似另一個參數）。`,
        );
      }
      values.push(next.trim());
      i += 1;
    } else if (arg.startsWith(prefix)) {
      const raw = arg.slice(prefix.length);
      if (raw.trim().length === 0) {
        throw new ExplicitDatabasePathRequiredError(`${flagName}= 不可為空字串或純空白路徑。`);
      }
      if (raw.trim().startsWith("--")) {
        throw new ExplicitDatabasePathRequiredError(
          `${flagName}= 缺少合法路徑值（收到「${raw}」，看似另一個參數）。`,
        );
      }
      values.push(raw.trim());
    }
  }

  if (values.length > 1) {
    throw new ExplicitDatabasePathRequiredError(`不可重複指定 ${flagName} 參數（收到 ${values.length} 次）。`);
  }
  return values[0] ?? null;
}
