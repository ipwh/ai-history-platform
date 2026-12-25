/**
 * 匯出「正式環境用」的資料庫快照。
 *
 * 用途：正式環境（Cloud Run）的資料庫位於容器內，重新部署後會由備份 bucket 還原，
 * 因此要把本機已整理好的內容（教材段落、題目、已發布狀態）帶到正式環境，就要
 * 產出一份**乾淨**的快照並上載到 `<BACKUP_BUCKET>/<BACKUP_PREFIX>/data/app.db`。
 *
 * 快照會保留：教材段落、題目及狀態、練習記錄（原樣保留，不會刪除任何學習記錄）。
 * 快照會清除：
 *   1. 教材的「已開放給學生」及使用授權／內容確認欄位——這些確認必須由擁有者／管理員
 *      在管理端逐份確認；本機的確認紀錄可能來自測試或示範流程，**不可**當作正式授權
 *      （見 docs/teacher-review/README.md）。清除後正式環境維持 fail-closed。
 *   2. `distribution_audit`（教材開放稽核）：紀錄已被清除，保留會令人誤以為正式環境
 *      曾有過這些開放決定。
 *
 * 用法（來源資料庫必須明確指定，不再默默退回 data/app.db）：
 *   npm run snapshot:production -- --database <來源.db> --dry-run      # 只統計，不寫任何檔案
 *   npm run snapshot:production -- --database <來源.db>                # 輸出 data/exports/app.db
 *   npm run snapshot:production -- --database <來源.db> --out path.db --force
 *   （亦可改設 APP_DATABASE_PATH；兩者同時存在時 --database 優先。）
 *
 * 安全限制：
 *   - 來源資料庫一律以**唯讀**連線開啟（不執行 migration）；
 *   - **預設匿名化匯出（不含個人資料）**：未明確指定 `--include-personal-data` 時，自動清空所有
 *     個人資料與互動記錄資料表；
 *   - 需保留個資時必須同時提供 `--include-personal-data --owner-email <電郵>`，並在執行前印出
 *     PDPO 警示與實際保留之資料表／欄位清單（是否符合 PDPO 屬 `OWNER / POLICY DECISION`）；
 *   - 輸出路徑**僅允許**位於作業系統暫存目錄（`os.tmpdir()`）或已納入 `.gitignore` 的 `data/exports/`；
 *     嚴禁寫入 `src/`、`public/`、`docs/`、`scripts/`、`tests/` 或版本庫根目錄；
 *   - 禁止 `source === outPath`；既有輸出檔需 `--force` 才會覆寫；
 *   - 輸出完成後印出完整 **SHA-256** 與 `PRAGMA integrity_check` 結果。
 *
 * 上載（需要 gcloud 已登入並有該 bucket 的寫入權限）：
 *   gcloud storage cp data/exports/app.db gs://<專案ID>-history-backup/history/data/app.db
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  readCliDatabaseFlag,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";
import { isProductionRuntime } from "../src/server/config";

function readArg(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : null;
}

const PERSONAL_DATA_TABLES = [
  "learners",
  "practice_sessions",
  "attempts",
  "dbq_attempts",
  "dbq_submissions",
  "essay_attempts",
  "essay_submissions",
  "tutor_sessions",
  "tutor_messages",
  "tutor_query_events",
  "roster_students",
  "ai_operations",
  "ai_grading_logs",
  "llm_usage_logs",
] as const;

const outPath = path.resolve(readArg("--out") ?? "data/exports/app.db");
const force = process.argv.includes("--force");
const dryRun = process.argv.includes("--dry-run");
const includePersonalData = process.argv.includes("--include-personal-data");
const ownerEmail = (readArg("--owner-email") ?? "").trim();

function isWithinDir(target: string, dir: string): boolean {
  const rel = path.relative(path.resolve(dir), path.resolve(target));
  return rel === "" || (!rel.startsWith(`..${path.sep}`) && rel !== ".." && !path.isAbsolute(rel));
}

function assertSafeOutputPath(target: string): void {
  const repoRoot = process.cwd();
  const allowedExportsDir = path.join(repoRoot, "data", "exports");
  const tempRoot = os.tmpdir();
  const inAllowedExports = isWithinDir(target, allowedExportsDir) && path.resolve(target) !== path.resolve(allowedExportsDir);
  const inTempDir = isWithinDir(target, tempRoot) && path.resolve(target) !== path.resolve(tempRoot);
  if (!inAllowedExports && !inTempDir) {
    console.error(
      `\n無法執行：輸出路徑僅允許位於 data/exports/ 或暫存目錄（收到：${target}），禁止寫入版本庫或公開目錄。\n`,
    );
    process.exit(1);
  }
}

function tableExists(db: DatabaseSync, table: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
    .get(table) as { name?: string } | undefined;
  return row?.name === table;
}

function count(db: DatabaseSync, sql: string): number {
  return (db.prepare(sql).get() as unknown as { c: number }).c;
}

function tableColumns(db: DatabaseSync, table: string): string[] {
  if (!tableExists(db, table)) return [];
  const rows = db.prepare(`PRAGMA table_info("${table}")`).all() as unknown as { name: string }[];
  return rows.map((r) => r.name);
}

function main(): void {
  const source = resolveExplicitDatabasePath({
    cliArg: readCliDatabaseFlag(process.argv.slice(2)),
    envPath: process.env.APP_DATABASE_PATH,
    purpose: "匯出正式環境資料庫快照（來源，唯讀）",
  });
  if (isProductionRuntime()) {
    console.error("\n無法執行：本腳本只在本機使用（正式環境請以備份還原方式更新）。\n");
    process.exit(1);
  }
  if (includePersonalData && ownerEmail.length === 0) {
    console.error(
      "\n無法執行：--include-personal-data 必須同時提供 --owner-email <擁有者電郵>（需明確擁有者授權，預設為匿名化匯出）。\n",
    );
    process.exit(1);
  }
  assertSafeOutputPath(outPath);
  if (!fs.existsSync(source)) {
    console.error(`\n無法執行：找不到來源資料庫 ${source}\n`);
    process.exit(1);
  }
  if (path.resolve(source).toLowerCase() === outPath.toLowerCase()) {
    console.error("\n無法執行：輸出路徑不可與來源資料庫相同。\n");
    process.exit(1);
  }
  if (!dryRun && fs.existsSync(outPath) && !force) {
    console.error(
      `\n無法執行：${outPath} 已存在。請先確認那是舊快照，或加上 --force 覆寫。\n`,
    );
    process.exit(1);
  }

  if (dryRun) {
    const probe = new DatabaseSync(source, { readOnly: true });
    try {
      console.log(`（--dry-run）來源：${source}；不會寫入任何檔案。`);
      console.log(
        `  模式：${includePersonalData ? `保留個人資料（授權者：${ownerEmail}，PDPO 屬 OWNER / POLICY DECISION）` : "預設匿名化（清空個人資料表）"}`,
      );
      console.log(
        `  題目 ${tableExists(probe, "questions") ? count(probe, "SELECT COUNT(*) AS c FROM questions") : 0}、` +
          `學習者 ${tableExists(probe, "learners") ? count(probe, "SELECT COUNT(*) AS c FROM learners") : 0}、` +
          `作答 ${tableExists(probe, "attempts") ? count(probe, "SELECT COUNT(*) AS c FROM attempts") : 0}`,
      );
      for (const tbl of PERSONAL_DATA_TABLES) {
        const cols = tableColumns(probe, tbl);
        if (cols.length > 0) console.log(`  [${includePersonalData ? "保留" : "清空"}] ${tbl}: ${cols.join(", ")}`);
      }
    } finally {
      probe.close();
    }
    return;
  }

  if (includePersonalData) {
    console.warn(
      `\n⚠️ PDPO 個人資料匯出警示（授權者：${ownerEmail}）：本次快照將保留學生電郵、姓名、作答與對話記錄；是否符合 PDPO 與校內保留政策屬 OWNER / POLICY DECISION。\n`,
    );
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.rmSync(outPath, { force: true });

  // VACUUM INTO 會在單一交易內把資料庫完整複製到新檔案；來源以唯讀連線開啟（不 migration）
  const sourceDb = new DatabaseSync(source, { readOnly: true });
  try {
    sourceDb.prepare("VACUUM INTO ?").run(outPath);
  } finally {
    sourceDb.close();
  }

  const snapshot = new DatabaseSync(outPath);
  try {
    const beforeOpen = count(
      snapshot,
      "SELECT COUNT(*) AS c FROM material_documents WHERE student_distribution = 1",
    );
    const beforeAudit = count(snapshot, "SELECT COUNT(*) AS c FROM distribution_audit");

    snapshot.exec(
      `UPDATE material_documents
         SET student_distribution = 0,
             rights_confirmed_at = NULL,
             rights_confirmed_by = NULL,
             content_reviewed_at = NULL,
             content_reviewed_by = NULL
       WHERE student_distribution = 1
          OR rights_confirmed_at IS NOT NULL
          OR content_reviewed_at IS NOT NULL`,
    );
    snapshot.exec("DELETE FROM distribution_audit");

    const clearedTables: string[] = [];
    const retainedPiiTables: string[] = [];
    for (const tbl of PERSONAL_DATA_TABLES) {
      if (!tableExists(snapshot, tbl)) continue;
      if (includePersonalData) {
        retainedPiiTables.push(`${tbl}(${tableColumns(snapshot, tbl).join(",")})`);
      } else {
        snapshot.exec(`DELETE FROM "${tbl}"`);
        clearedTables.push(tbl);
      }
    }

    const integrity = (snapshot.prepare("PRAGMA integrity_check").get() as unknown as {
      integrity_check: string;
    }).integrity_check;

    const summary = {
      questions: count(snapshot, "SELECT COUNT(*) AS c FROM questions"),
      published: count(snapshot, "SELECT COUNT(*) AS c FROM questions WHERE status = 'published'"),
      drafts: count(snapshot, "SELECT COUNT(*) AS c FROM questions WHERE status = 'draft'"),
      blocks: count(snapshot, "SELECT COUNT(*) AS c FROM material_blocks"),
      documentsOpen: count(
        snapshot,
        "SELECT COUNT(*) AS c FROM material_documents WHERE student_distribution = 1",
      ),
      practiceSessions: count(snapshot, "SELECT COUNT(*) AS c FROM practice_sessions"),
      attempts: count(snapshot, "SELECT COUNT(*) AS c FROM attempts"),
      learners: count(snapshot, "SELECT COUNT(*) AS c FROM learners"),
    };

    console.log(`快照已建立：${outPath}`);
    console.log(`  資料庫完整性檢查：${integrity}`);
    console.log(
      `  教材開放狀態：原有 ${beforeOpen} 份已開放 → 現有 ${summary.documentsOpen} 份（正式環境維持 fail-closed）`,
    );
    console.log(`  教材開放稽核紀錄：原有 ${beforeAudit} 筆 → 全部清除（0 筆）`);
    console.log(`  題目：${summary.questions} 題（已發布 ${summary.published}、草稿 ${summary.drafts}）`);
    console.log(`  教材段落：${summary.blocks}`);
    console.log(
      `  練習記錄：${summary.practiceSessions} 次練習、${summary.attempts} 次作答、${summary.learners} 位學習者` +
        (includePersonalData
          ? `（已依擁有者 ${ownerEmail} 授權保留；屬 PDPO 個人資料）`
          : "（預設匿名化已清空）"),
    );
    if (clearedTables.length > 0) console.log(`  已清空個資／互動表：${clearedTables.join("、")}`);
    if (retainedPiiTables.length > 0) console.log(`  已保留個資表欄位：${retainedPiiTables.join("；")}`);
  } finally {
    snapshot.close();
  }
  const sha256 = createHash("sha256").update(fs.readFileSync(outPath)).digest("hex");
  console.log(`  輸出檔 SHA-256：${sha256}`);
  console.log(
    "\n上載：gcloud storage cp " +
      `${path.relative(process.cwd(), outPath)} gs://<專案ID>-history-backup/history/data/app.db`,
  );
}

main();
