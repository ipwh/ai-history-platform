/**
 * 批次從 Wikimedia Commons 與美國國會圖書館（loc.gov）下載 HKDSE 經典公有領域歷史圖像，
 * 落盤保存至 `dbq_assets` 與 `dbq_media_library`（預設待教師核實），同時寫入 5 筆原創校本
 * DBQ 結構參考模式至 `dbq_reference_samples`。
 *
 * 用法：
 *   npm run import:pd-visuals
 *   npm run import:pd-visuals -- --topic hs-topic-4
 *   npm run import:pd-visuals -- --exact
 */
import {
  readCliDatabaseFlag,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";
import { closeDefaultDatabase, getDb } from "../src/server/db/connection";
import { seedHkdseDbqStructuralReferences } from "../src/server/seed/hkdse-starter-extensions";
import { batchImportCuratedPublicDomainVisuals } from "../src/server/services/dbq-web-sources";

function parseTopicArg(argv: string[]): string | undefined {
  const idx = argv.indexOf("--topic");
  if (idx >= 0 && typeof argv[idx + 1] === "string" && argv[idx + 1].trim().length > 0) {
    return argv[idx + 1].trim();
  }
  return undefined;
}

async function main() {
  const argv = process.argv.slice(2);
  const databasePath = resolveExplicitDatabasePath({
    cliArg: readCliDatabaseFlag(argv),
    envPath: process.env.APP_DATABASE_PATH,
    purpose: "批次匯入公有領域歷史圖像及 DBQ 結構參考",
  });
  process.env.APP_DATABASE_PATH = databasePath;

  const topicId = parseTopicArg(argv);
  const exactFilesOnly = argv.includes("--exact");
  getDb();

  console.log("=== 1. 寫入原創校本 DBQ 結構參考模式 ===");
  const refRes = seedHkdseDbqStructuralReferences();
  console.log(`結構參考模式：新增 ${refRes.inserted} 筆，略過既有 ${refRes.skipped} 筆`);

  console.log(
    `=== 2. 批次下載公有領域歷史圖像（範圍：${topicId ?? "全部 hs-topic-1 至 hs-topic-5"}） ===`,
  );
  const imgRes = await batchImportCuratedPublicDomainVisuals({
    topicId,
    exactFilesOnly,
    createdBy: "script:pd-visual-import",
  });

  console.log(`新增圖像：${imgRes.imported.length} 幅`);
  for (const item of imgRes.imported) {
    console.log(`  [+] [${item.topicId}] ${item.title} (${item.originType})`);
  }
  if (imgRes.skipped.length > 0) {
    console.log(`略過既有：${imgRes.skipped.length} 幅`);
  }
  if (imgRes.failed.length > 0) {
    console.log(`未完成項目：${imgRes.failed.length} 幅`);
    for (const f of imgRes.failed) {
      console.log(`  [!] ${f.id} ${f.title}: ${f.reason}`);
    }
  }

  closeDefaultDatabase();
}

main().catch((error) => {
  console.error("批次匯入腳本失敗：", error);
  closeDefaultDatabase();
  process.exit(1);
});
