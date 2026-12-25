# AI History Platform — Database Entry-Point Closure & Test Evidence Recovery 報告

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**生產環境 URL：** `https://history-self-study-4sija7xvrq-df.a.run.app`  
**分支 / HEAD / `origin/main`：** `main` / `2af233732305b854323d37be4c03051658250d13`  
**前序回滾基線：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（Cloud Build：`80c0aa6a-b31e-4207-958f-6bcef816bcfe`；Cloud Run Revision：`history-self-study-00161-rx2`）

**範圍與安全聲明：**
- 本輪**未執行** `git commit`、`git push`、`deploy`、正式資料庫寫入、持久 migration、破壞性 Git 操作或新增付費 AI 呼叫（本輪花費 `$0.0000 USD`；既有累計約 `$0.2073 / $2.0000 USD`）。
- 本輪**未開啟、未複製、未修改、未修復**原始 `data/app.db`、`data/app.db-wal`、`data/app.db-shm`；全程前後檔案大小與 `LastWriteTime` 完全不變。
- 本輪**未繞過**任何 TLS / SSL 驗證。
- 依擁有者決定：**教師評分校準**與 **xAI API Key 輪替**均不屬本輪阻塞條件，但教師評分校準之真實狀態仍如實保留為 `NOT_CALIBRATED`（`0/30`）。
- 已確認倉庫不存在 `CLAUDE.md`；已遵循 `AGENTS.md`（Next.js 16 規範）與所有既有未提交報告及修改。

---

## 1. Executive Verdict

**`READY FOR AI VERIFICATION`**

**證據狀態嚴格分類：**

| 類別 | 狀態 | 說明 |
|---|---|---|
| 高風險資料庫 CLI fail-closed 閉環（31 支） | **PASS** | 全部統一使用 `resolveExplicitDatabasePath()`；10 支代表性 CLI 實測無 DB 路徑即拒絕退出 |
| 正式環境啟動 DB 路徑防護（config / connection / instrumentation） | **PASS** | `production` 執行期未設 `APP_DATABASE_PATH` 即 fail-closed；build 階段與 dev 流程維持正常 |
| 學伴檢索跳過測試恢復（68 項） | **PASS** | 以版本化合成夾具（`v1-2026-12-25`）全數恢復，**零修改測試斷言**（111/111 通過） |
| 授權教材 DOCX 解析測試（4 項） | **BLOCKED**（skipped） | `tests/materials-parsers.test.ts` 需受版權保護之外部試點教材（500+ 段落 DOCX），維持明確跳過，**未計作 PASS** |
| Mock GCS 備份／還原 9 種故障模式 | **PASS** | 全數於隔離 `%TEMP%` DB + mock GCS 驗證，**不等同真實 GCS** |
| 真實 GCS Backup / Restore 整合測試 | **BLOCKED** | 未設定專用測試 bucket；未建立 bucket、未改 IAM、未觸碰正式備份 |
| Cloud Build / Cloud Run `2af2337` 基礎設施鏈 | **BLOCKED** | 本機 `gcloud` 代理 SSL 憑證更新失敗（未繞過 TLS）；需於無代理攔截環境或 GCP Console 補齊 |
| 證據來源追溯（Evidence Provenance）與時效性驗證 | **PASS** | 舊 commit 即使更新時間戳亦不得 PASS；`fixtureCount` 不符即 FAIL；缺欄位即 `INSUFFICIENT_EVIDENCE` |
| 教師人工批改評分校準 | **NOT_APPLICABLE** | 真實狀態仍為 `0/30`（`NOT_CALIBRATED`）；依擁有者決定列為非阻塞範圍，不得宣稱教師等效 |

---

## 2. Database CLI Inventory

### 2.1 已硬化為 Fail-Closed 的 31 支 CLI（統一採用 `resolveExplicitDatabasePath()`）

全部已於 `tests/cli-database-isolation.test.ts` 通過靜態檢查（確認呼叫 `resolveExplicitDatabasePath` 且不含 `path.join(..., "data", "app.db")` 退回邏輯）：

#### A. 前序已完成硬化（11 支）
1. `scripts/release-gate.ts`
2. `scripts/apply-content-improvement-flags.ts`
3. `scripts/apply-explanation-rewrites.ts`
4. `scripts/build-review-package.ts`
5. `scripts/verify-questionbank-sync.ts`
6. `scripts/tutor-student-simulation-live.ts`
7. `scripts/apply-roman-labels-from-source.ts`
8. `scripts/apply-roman-labels.ts`
9. `scripts/apply-s19-decisions.ts`
10. `scripts/delete-questions.ts`
11. `scripts/fix-fbq-09015.ts`

#### B. 本輪補齊高風險寫入／遷移／匯入／發布 CLI（20 支）

| 腳本 | 類別 | 關鍵防護／變更 | 既有安全模式 |
|---|---|---|---|
| `scripts/db-migrate.ts` | migration | `resolveExplicitDatabasePath()` 置於 dynamic import 之前；移除未使用 `path` import | 無預設值，只套用未執行 migration |
| `scripts/setup.ts` | seed / import | 於 `main()` 頂部強制解析 DB 路徑後才呼叫 `getServerConfig()` / `getDb()` | 須明確指定暫存／目標 DB |
| `scripts/apply-question-queue.ts` | repair / queue | 於 `main()` 頂部強制解析 DB 路徑後才執行 `isProductionRuntime()` / `getDb()` | 預設模擬，`--apply` 才寫入 |
| `scripts/approve-questions.ts` | approve | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋`--owner-email`＋`--reason` |
| `scripts/approve-verified-questions.ts` | approve | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋`--verification` |
| `scripts/fix-chronology-stem-years.ts` | repair | 於 dynamic import DB 模組前改為 `resolveExplicitDatabasePath()` | 預設模擬，`--apply`＋`--actor` |
| `scripts/fix-question-content.ts` | repair | 於 `main()` 頂部強制解析 DB 路徑；移除未使用 `getServerConfig` import | 預設模擬，`--apply`＋`--owner-email` |
| `scripts/repair-question-bank.ts` | repair | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋`--owner-email` |
| `scripts/generate-question-bank.ts` | generation | 於 `main()` 頂部強制解析 DB 路徑 | 支援 `--draft-only` |
| `scripts/import-history-docx-assets.ts` | import | 於 `main()` 頂部強制解析 DB 路徑 | 預設 `--dry-run`，`--apply` 才寫入 |
| `scripts/import-materials.ts` | import | 於 `main()` 頂部強制解析 DB 路徑 | 須明確指定目標 DB |
| `scripts/import-public-domain-visuals.ts` | import | 於 `main()` 頂部強制解析 DB 路徑 | 預設寫入待教師核實 |
| `scripts/open-materials.ts` | publish / open | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋`--owner-email`＋`--reason` |
| `scripts/retire-materials.ts` | delete / retire | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋明確 `--files` |
| `scripts/publish-draft-questions.ts` | publish | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply`＋`--owner-email`＋`--reason` |
| `scripts/publish-senior.ts` | publish | 於 `main()` 頂部強制解析 DB 路徑 | 預設檢查教材與已發布題數 |
| `scripts/remap-material-references.ts` | repair / remap | 於 `main()` 頂部強制解析 DB 路徑 | 預設模擬，`--apply` 才寫入 |
| `scripts/remap-material-sections.ts` | repair / remap | **修正模組載入副作用**：將原本 top-level `const db = getDb()` 包入 `main()` 並先解析 DB 路徑 | 預設模擬，`--apply` 才寫入 |
| `scripts/resolve-teacher-confirmation.ts` | teacher confirm | **修正模組載入副作用**：將原本 top-level `getServerConfig().databasePath` 移入 `main()` 並改用 `resolveExplicitDatabasePath()` | 預設模擬，`--apply`＋`--owner-email` |
| `scripts/scan-upload-hist-dbq.ts` | import / upload | 非 `--remote` 模式於 `main()` 頂部強制解析 DB 路徑（保留 `--remote` 遠端 API 流程） | 預設 `--dry-run`，`--apply-local` 才寫本機 DB |

**全量 SQL 寫入掃描確認：** 經掃描 `scripts/*.ts` 中所有 `INSERT INTO` / `UPDATE ... SET` / `DELETE FROM` / `CREATE TABLE` / `ALTER TABLE`，共命中 6 支檔案，其中 5 支（`apply-roman-labels.ts`、`apply-s19-decisions.ts`、`delete-questions.ts`、`remap-material-sections.ts`、`repair-question-bank.ts`）**均已納入上述 31 支 fail-closed 清單**；另 1 支為 `export-production-snapshot.ts`（快照匯出工具），保留於下方未改動盤點清單。

### 2.2 其餘已盤點之唯讀稽核／匯出／快照腳本（未改動）

- 快照匯出：`export-production-snapshot.ts`（建議後續亦納入 `resolveExplicitDatabasePath()`）
- 唯讀稽核／報表／評測：`audit-approval-drift.ts`、`audit-governance-evidence.ts`、`audit-option-bias.ts`、`audit-repair-provenance.ts`、`audit-review-provenance.ts`、`audit-servability-evidence.ts`、`audit-servability.ts`、`build-answer-verification-plan.ts`、`build-content-quality-queue.ts`、`build-explanation-batch.ts`、`build-golden-candidates.ts`、`build-owner-spot-check-sample.ts`、`build-teacher-adjudication.ts`、`dbq-golden-eval.ts`、`essay-golden-eval.ts`、`export-golden-fixtures.ts`、`export-grade-practice-daily.ts`、`export-tutor-review-packet.ts`、`export-tutor-utterances.ts`、`golden-eval.ts`、`pilot-deepseek.ts`、`plan-topic-focus.ts`、`report-grade-makeup.ts`、`report-platform-usage.ts`、`verify-provenance-manifest.ts`

### 2.3 執行期負向與正向測試證據（`tests/cli-database-isolation.test.ts` — 3/3 PASS）
- 靜態全檢：31/31 支已硬化 CLI 皆含 `resolveExplicitDatabasePath` 且無 `path.join(..., "data", "app.db")`。
- 執行期負向測試（清除 `APP_DATABASE_PATH` 且不傳 `--database`）：`db-migrate.ts`、`setup.ts`、`publish-senior.ts`、`repair-question-bank.ts`、`import-materials.ts`、`delete-questions.ts`、`release-gate.ts`、`fix-chronology-stem-years.ts`、`remap-material-sections.ts`、`resolve-teacher-confirmation.ts` 全部回傳非零退出碼，錯誤訊息明確要求 `--database` / `APP_DATABASE_PATH`，且 `data/app.db` `mtime` 完全不變。
- 執行期正向測試：`db-migrate.ts --database <tempDb>` 回傳 exit 0，並建立 `schema_migrations` 資料表（43 個 migrations）。

---

## 3. Production DB Path Safety

| 檔案 | 變更 | 行為驗證 |
|---|---|---|
| `src/server/config.ts` | 新增並匯出 `ProductionDatabasePathRequiredError` 與 `resolveDatabasePath(env = process.env)`，`getServerConfig()` 改用之 | `production`（非 `phase-production-build`）未設 `APP_DATABASE_PATH` 立即拋錯，不洩漏任何機密環境變數；`phase-production-build`（Dockerfile builder 階段）容許建置通過；`development`/`test` 維持本機預設行為 |
| `src/server/db/connection.ts` | 新增 `assertProductionDatabasePathConfigured()` 並於 `openDatabase()` 內與 `assertNotDefaultDatabaseInTest()` 併行檢查 | `createDatabase()` 於 production 執行期缺 `APP_DATABASE_PATH` 時 fail-closed；test 環境仍由 `DatabasePathIsolationError` 阻擋讀寫開啟 `data/app.db` |
| `src/instrumentation.ts` | 於 `register()` 頂部（`try/catch` 之外）呼叫 `resolveDatabasePath()` | 正式容器若漏設 `APP_DATABASE_PATH`，啟動掛勾立即 fail-closed，不會被備份錯誤捕捉吞掉 |
| `Dockerfile` / `cloudbuild.yaml` | 唯讀核實（未修改） | `Dockerfile` `runner` 階段已設 `ENV APP_DATABASE_PATH=/tmp/data/app.db`；未改動 Cloud Run 設定 |

**測試證據：** `tests/startup-database-safety.test.ts`（**5/5 PASS**）：涵蓋 production 缺路徑拋錯（含不洩漏 `AUTH_SECRET` / `LLM_API_KEY`）、`phase-production-build` 放行、production 顯式路徑通過、development 預設退回保留、test 環境 `DatabasePathIsolationError` 阻擋。

---

## 4. Recovered / Skipped Test Results

### 4.1 學伴檢索測試恢復（68 / 68 全部恢復，**零修改測試斷言**）

建立可重複、版本化、不含版權課文與學生個資的合成教材資料庫夾具：
- 檔案：`tests/fixtures/tutor-retrieval-fixture-db.ts`（`TUTOR_RETRIEVAL_FIXTURE_VERSION = "v1-2026-12-25"`）
- 機制：當 `loadTutorCurriculumIndex().topics.length === 0` 時，於 `%TEMP%` 建立獨立暫存 SQLite，呼叫 `seedCurriculum()`，將涵蓋測試的課題設為 `published = 1`，並寫入合成 `material_documents`（`student_distribution=1`, `rights_confirmed_at` 已填）及合成 `material_blocks`。

| 測試檔案 | 原跳過數 | 現況 | 結果 |
|---|---|---|---|
| `tests/tutor-retrieval-recall.test.ts` | 24 | **24 / 24 通過（0 跳過）** | **PASS**（`recallAt3=1`, `topicInferenceAccuracy=1`, `crossLanguageRecall=1`, `falseEvidenceRate=0`, `falseNoMaterialRate=0`） |
| `tests/tutor-keyword-miss-regression.test.ts` | 22 | **55 / 55 通過（0 跳過）** | **PASS** |
| `tests/tutor-retrieval-recall-gap.test.ts` | 16 | **19 / 19 通過（0 跳過）** | **PASS** |
| `tests/tutor-retrieval-short-term.test.ts` | 6 | **13 / 13 通過（0 跳過）** | **PASS** |
| **小計** | **68** | **111 / 111 通過（0 跳過）** | **PASS** |

> **合成夾具誠實限制：** 合成夾具驗證的是檢索演算法、課題推斷、程度偏好、反向對照與可答性判定邏輯，**不等同真實受版權保護課本之全量段落分佈驗收**。

### 4.2 維持明確跳過（4 項 — `BLOCKED`）

| 測試檔案 | 跳過數 | 原因 | 狀態 |
|---|---|---|---|
| `tests/materials-parsers.test.ts` | 4 | 驗證受版權限制之試點教材 DOCX（`課題5 近代歐洲的興起/課題5 近代歐洲的興起.docx`，500+ 段落與表格結構），依政策未以合成檔假冒通過 | **BLOCKED**（skipped，**未計作 PASS**） |

---

## 5. Backup / Restore Failure Tests

### 5.1 程式碼強化（`src/server/db/backup.ts`）
- `downloadBackup()`：新增選用完整性校驗標頭核對——支援 `x-backup-sha256`（十六進位 SHA-256）與 GCS `x-goog-hash`（`md5=<base64>`），於解壓縮與寫入目的檔之前核對，不符即拋出 `checksum mismatch` 並 fail-closed。
- `uploadBackup()`：收緊 `generation` 回應中繼資料解析，僅接受純數字字串 `/^\d+$/`，損毀或非法 JSON 不會覆寫或倒退 `lastKnownGeneration`。

### 5.2 Mock GCS 故障模式測試結果（`tests/backup-failure-modes.test.ts` — 8 tests 覆蓋 9 項情境，全數 PASS）

| # | 故障模式 | 結果 | 關鍵斷言 |
|---|---|---|---|
| 1 | Permission denied（HTTP 403） | **PASS** | 上傳與下載各僅呼叫 1 次（無無效重試）、`uploads=0`、本機 DB SHA-256 不變 |
| 2 | Upload interrupted（`ECONNRESET`） | **PASS** | `lastError` 記錄錯誤、`uploads` 與 `lastKnownGeneration` 未推進 |
| 3 | Download interrupted（截斷 gzip 串流） | **PASS** | `restore="failed"`、無 `.tmp` 殘留、本機 DB SHA-256 不變 |
| 4 | Corrupted metadata（非法 JSON／非數字 generation） | **PASS** | `lastKnownGeneration` 維持 `"500"` 不損毀不倒退 |
| 5 | Checksum mismatch（`x-goog-hash` MD5 與 `x-backup-sha256`） | **PASS** | 兩者皆 `restore="failed"`、訊息含 `checksum mismatch`、本機 DB 不變 |
| 6 | Restore interrupted（無效 SQLite 內容） | **PASS** | `restore="failed"`、無 `.tmp` 殘留 |
| 7 | 還原失敗後保護既有 DB 與禁止覆蓋雲端 | **PASS** | 本機 SHA-256 與 `PRAGMA quick_check="ok"` 不變；後續 `backupNow()` 被阻止上載 |
| 8 | 模擬程序重啟後完整還原 | **PASS** | 清除本機 DB/WAL/SHM 並重設狀態後 `restoreOnStartup()` 回傳 `"restored"`，資料與 generation 完整一致 |
| 9 | 並發備份 generation 衝突（HTTP 412） | **PASS** | `lastError` 含 `HTTP 412`、`lastKnownGeneration` 維持 `"700"`、`uploads` 未增加 |

> **聲明：** 以上全數為隔離暫存 SQLite + **Mock GCS** 驗證，**不等同真實 GCS 整合測試**。真實 GCS bucket 整合測試因環境未設定專用測試 bucket，仍維持 **`BLOCKED`**（未建立 bucket、未改 IAM、未觸碰正式備份）。

---

## 6. Evidence Provenance

新增 `src/server/quality/evidence-provenance.ts`（匯出 `EvidenceDbSourceType`、`EvidenceProvenanceRecord`、`validateEvidenceProvenance()`）：
- 強制驗證 10 項欄位：`commitSha`、`evaluatedAt`、`testCommand`、`datasetVersion`、`fixtureCount`、`passed`、`failed`、`skipped`、`environment`、`dbSourceType`（`temporary-fixture` / `local-test` / `production-read-only`）。
- 規則：
  1. 缺失任何必要欄位或無效 `dbSourceType` → **`INSUFFICIENT_EVIDENCE`**。
  2. `commitSha` 與預期版本不符 → **`INSUFFICIENT_EVIDENCE`**（即使 `evaluatedAt` 時間戳更新亦不得當成當前版本 `PASS`）。
  3. `fixtureCount` 與預期不符或 `failed > 0` → **`FAIL`**。
  4. `evaluatedAt` 超過 `maxAgeDays`（預設 14 天）→ **`WARN`**。
  5. 其餘齊備有效且零失敗 → **`PASS`**（摘要明確列明跳過項目不計作通過）。
- 既有的 `docs/release-evidence-2026-10-19.json`、`docs/deployment-evidence-2026-10-19.json` 與歷次報告皆完整保留未覆蓋。

**測試證據：** `tests/evidence-provenance.test.ts`（**7/7 PASS**）：含完整有效 `PASS`、舊 commit 配新時間戳 `INSUFFICIENT_EVIDENCE`、`fixtureCount` 不符 `FAIL`、`failed > 0` `FAIL`、過期 `WARN`、逐欄缺失 `INSUFFICIENT_EVIDENCE`、`NOT_RUN` / `BLOCKED` / `NOT_APPLICABLE` 彙整驗證。

---

## 7. Test Results（全數於隔離 `%TEMP%` DB 執行，**跳過項目未計作 PASS**）

| 檢查／測試項目 | 狀態 | 精確數據與輸出 | 備註 |
|---|---|---|---|
| `npm run typecheck`（最終複驗） | **PASS** | `TYPECHECK_RECHECK_EXIT=0`（0 錯誤） | 首次跑出 `tests/startup-database-safety.test.ts` `TS2540`（`NODE_ENV` 唯讀型別），修正為 `mutableEnv` 後複驗通過 |
| `npm run lint` | **PASS** | `LINT_EXIT=0`（0 錯誤、0 警告） | 修正 `startup-database-safety.test.ts` 後另跑 `npx eslint tests/startup-database-safety.test.ts` → `ESLINT_STARTUP_EXIT=0` |
| `npm run build` | **PASS** | `BUILD_EXIT=0`（56/56 dynamic routes） | 1 既有 Turbopack `backup.ts:524` 動態路徑警告 |
| `npm run verify:build` | **PASS** | `VERIFY_BUILD_EXIT=0`（0 預渲染頁面） | — |
| `npm test`（全套 Vitest，隔離暫存 DB） | **PASS（含 4 跳過）** | **214 / 214 檔通過（0 整檔跳過）；3,192 通過、4 跳過、0 失敗**（27.95 s，`VITEST_EXIT=0`） | 較前輪 **3,101 通過 / 72 跳過**淨增 **+91 通過**（68 恢復 + 23 新測試）；4 跳過全數來自 `materials-parsers.test.ts`（`BLOCKED`） |
| ├ `tests/cli-database-isolation.test.ts` | **PASS** | **3 / 3 通過**（25,661 ms） | 涵蓋 31 支靜態檢驗 + 10 支執行期負向 + `db-migrate.ts` 暫存 DB 正向 |
| ├ `tests/startup-database-safety.test.ts` | **PASS** | **5 / 5 通過**（98 ms） | — |
| ├ `tests/backup-failure-modes.test.ts` | **PASS** | **8 / 8 通過**（1,336 ms） | 涵蓋全部 9 項 mock GCS 故障模式 |
| ├ `tests/evidence-provenance.test.ts` | **PASS** | **7 / 7 通過**（8 ms） | — |
| ├ `tests/release-assurance-p0-p1.test.ts` | **PASS** | **11 / 11 通過**（524 ms） | — |
| ├ `tests/release-gate.test.ts` | **PASS** | **17 / 17 通過**（13 ms） | — |
| ├ `tests/db-backup.test.ts` | **PASS** | **19 / 19 通過**（7,054 ms） | — |
| ├ `tests/dbq-storage-limits.test.ts` | **PASS** | **7 / 7 通過**（2,288 ms） | — |
| ├ `tests/authz-negative.test.ts` | **PASS** | **286 / 286 通過**（4,926 ms） | — |
| ├ `tests/tutor-retrieval-recall.test.ts` | **PASS** | **24 / 24 通過**（14 ms） | 原 24 跳過 → 全部恢復 |
| ├ `tests/tutor-keyword-miss-regression.test.ts` | **PASS** | **55 / 55 通過**（1,146 ms） | 原 22 跳過 → 全部恢復 |
| ├ `tests/tutor-retrieval-recall-gap.test.ts` | **PASS** | **19 / 19 通過**（670 ms） | 原 16 跳過 → 全部恢復 |
| ├ `tests/tutor-retrieval-short-term.test.ts` | **PASS** | **13 / 13 通過**（208 ms） | 原 6 跳過 → 全部恢復 |
| └ `tests/materials-parsers.test.ts` | **BLOCKED（部分）** | **1 通過、4 跳過**（187 ms） | 4 項受版權試點 DOCX 限制，維持跳過 |
| Playwright `tests/ui/remediation-journeys.spec.ts` | **PASS** | **4 / 4 通過**（5.7 s，`PW_EXIT=0`） | 使用 `%TEMP%` 獨立 migrated DB（`MIGRATE_EXIT=0`，43 migrations）搭配 `UI_TEST_SOURCE_DB` 與 `APP_DATABASE_PATH` |
| 真實 GCS Backup / Restore 整合測試 | **BLOCKED** | 未執行 | 無專用測試 bucket |
| Cloud Build / Cloud Run 基礎設施查詢 | **BLOCKED** | 未執行（前輪實測 `gcloud` SSL 錯誤） | 未繞過 TLS |
| 教師人工批改評分校準 | **NOT_APPLICABLE** | `0/30`（`NOT_CALIBRATED`） | 依擁有者決定排除於本輪阻塞 |

### 原始 `data/app.db*` 未觸碰確認
- `data/app.db`：`31,006,720 bytes`，`25/12/2026 9:44:58`
- `data/app.db-shm`：`32,768 bytes`，`25/12/2026 10:54:53`
- `data/app.db-wal`：`0 bytes`，`25/12/2026 9:45:04`

---

## 8. Remaining Risks

*(依擁有者決定，已排除「教師評分校準」與「xAI API Key 輪替」作為本輪阻塞項目)*

1. **真實 GCS Backup / Restore 整合測試仍為 `BLOCKED`：** Mock GCS 驗證不等同真實雲端權限、網路與物件生命週期行為。
2. **Cloud Build / Cloud Run `2af2337` 基礎設施鏈仍為 `BLOCKED`：** 尚缺新 Build ID、Image Digest、Cloud Run Revision 與流量分配證據。
3. **本機 `data/app.db` 既有 B-tree 損壞（`Tree 24 page 24 cell 0`）：** 仍處封存未觸碰狀態，待另行授權唯讀鑑證副本比對。
4. **`materials-parsers.test.ts` 4 項跳過（`BLOCKED`）：** 需獲授權試點 DOCX 才能執行完整排版解析驗證。
5. **合成檢索夾具限制：** 已恢復之 68 項學伴檢索測試使用版本化合成教材（`v1-2026-12-25`），不等同真實全量課本段落分佈。
6. **SQLite 單實例架構限制：** `max-instances=1` 搭配 `/tmp` SQLite 無法支援多實例高可用（HA）。
7. **其餘 26 支歷史唯讀稽核／匯出腳本（含 `export-production-snapshot.ts`）尚未統一改用 `resolveExplicitDatabasePath()`。**
8. **既有證據檔時效性警告與 PDPO／版權政策項目**仍待擁有者／學校核定。

---

## 9. Complete Git Status

未執行 `git commit`、`git push`、`git deploy` 或任何破壞性 Git 操作，完整保留既有工作：

### 修改的追蹤檔案（41 份）
- `scripts/`（31 支全部已 fail-closed 硬化）：
  `apply-content-improvement-flags.ts`、`apply-explanation-rewrites.ts`、`apply-question-queue.ts`、`apply-roman-labels-from-source.ts`、`apply-roman-labels.ts`、`apply-s19-decisions.ts`、`approve-questions.ts`、`approve-verified-questions.ts`、`build-review-package.ts`、`db-migrate.ts`、`delete-questions.ts`、`fix-chronology-stem-years.ts`、`fix-fbq-09015.ts`、`fix-question-content.ts`、`generate-question-bank.ts`、`import-history-docx-assets.ts`、`import-materials.ts`、`import-public-domain-visuals.ts`、`open-materials.ts`、`publish-draft-questions.ts`、`publish-senior.ts`、`release-gate.ts`、`remap-material-references.ts`、`remap-material-sections.ts`、`repair-question-bank.ts`、`resolve-teacher-confirmation.ts`、`retire-materials.ts`、`scan-upload-hist-dbq.ts`、`setup.ts`、`tutor-student-simulation-live.ts`、`verify-questionbank-sync.ts`
- `src/`（6 份）：
  `src/instrumentation.ts`、`src/server/config.ts`、`src/server/db/backup.ts`、`src/server/db/connection.ts`、`src/server/quality/release-gate.ts`、`src/server/quality/release-gates.ts`
- `tests/`（4 份）：
  `tests/tutor-keyword-miss-regression.test.ts`、`tests/tutor-retrieval-recall-gap.test.ts`、`tests/tutor-retrieval-recall.test.ts`、`tests/tutor-retrieval-short-term.test.ts`

### 未追蹤／新增檔案（14 份，含本報告）
- `src/server/db/cli-database-path.ts`
- `src/server/quality/evidence-provenance.ts`
- `tests/backup-failure-modes.test.ts`
- `tests/cli-database-isolation.test.ts`
- `tests/evidence-provenance.test.ts`
- `tests/fixtures/tutor-retrieval-fixture-db.ts`
- `tests/release-assurance-p0-p1.test.ts`
- `tests/startup-database-safety.test.ts`
- `docs/sprint-db-closure-test-recovery-2026-12-25.md`（本報告）
- `docs/sprint-operational-hardening-2026-12-25.md`（保留前輪報告）
- `docs/release-assurance-remediation-2026-12-25.md`（保留前輪報告）
- `docs/release-deployment-production-verification-2026-12-25.md`（保留前輪報告）
- `docs/release-gate-2026-12-25T02-54-53-536Z.json`（保留前輪輸出）
- `docs/release-gate-2026-12-25T02-54-53-536Z.md`（保留前輪輸出）
