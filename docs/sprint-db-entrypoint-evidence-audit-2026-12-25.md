# AI History Platform — Database Entry-Point Completeness & Evidence Integrity Audit

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**分支 / HEAD / `origin/main`：** `main` / `2af233732305b854323d37be4c03051658250d13`  
**前序回滾基線：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（Cloud Build：`80c0aa6a-b31e-4207-958f-6bcef816bcfe`；Revision：`history-self-study-00161-rx2`）

**硬性邊界聲明：**
- 本輪**未執行** `git commit`、`git push`、`deploy`、`git reset`、`git clean`、forced checkout、rebase、正式資料庫寫入、持久 migration、TLS/SSL 繞過或任何付費 AI 呼叫。
- 本輪**未開啟、未複製、未修改、未修復**原始 `data/app.db`、`data/app.db-wal`、`data/app.db-shm`。
- 未輪替 xAI API key；教師人工評分校準維持真實 `NOT_CALIBRATED (0/30)`，依擁有者決定不列為本輪 blocker。

---

## 1. Executive Verdict

**`READY FOR AI VERIFICATION`**

本輪對抗性審核確實發現並以最小修正封堵了 **5 項具體缺陷**（`scripts/export-production-snapshot.ts` 預設讀 `data/app.db` 且寫入無 dry-run、`resolveExplicitDatabasePath()` 接受 `--database --apply` 旗標當路徑、4 支 Tutor 測試存在條件式跳過夾具風險、`tutor-retrieval-fixture-db.ts` 缺明確合成授權標識、`evidence-provenance.ts` 無法偵測工作樹未提交變更／命令／資料集版本／DB 來源不符／缺 `skippedDetails`／非零退出碼／過時建置）。

**六類獨立證據狀態（嚴格不可互相替代）：**

| 證據類別 | 狀態 | 說明 |
|---|---|---|
| Software correctness（軟體與隔離防護） | **PASS** | `typecheck`、`lint`、`build`、`verify:build`、全套 Vitest（214/214 檔；3,195 通過、4 跳過、0 失敗）、Playwright（4/4） |
| Synthetic fixture evaluation（合成夾具評測） | **PASS** | 68/68 Tutor 檢索回歸測試於版本化合成 DB（`v1-2026-12-25`）全數無條件初始化通過（111/111） |
| Real textbook validation（真實受版權教材驗證） | **BLOCKED** | `tests/materials-parsers.test.ts` 4 項需授權試點 DOCX 維持跳過（未計作 PASS） |
| Real GCS integration（真實雲端備份／還原） | **BLOCKED** | 未設定專用測試 bucket；目前僅有 mock GCS 故障模式測試（8/8 覆蓋 9 種故障） |
| Cloud Build / Cloud Run deployment evidence | **BLOCKED** | 本機 `gcloud` 代理 SSL 憑證失敗（未繞過 TLS），尚缺 `2af2337` 之新 Build ID／Digest／Revision |
| Human teacher validation（教師人工評分校準） | **NOT_CALIBRATED (`0/30`)** | 依擁有者決定設為 **`NOT_APPLICABLE`**（非本輪 blocker），絕不得宣稱教師等效 |

---

## 2. Git Baseline / Working Tree

- **Branch：** `main`
- **HEAD：** `2af233732305b854323d37be4c03051658250d13`
- **`origin/main`：** `2af233732305b854323d37be4c03051658250d13`
- **Staged changes（審核開始時）：** `0`
- **審核開始時工作區規模：** 55 項（41 份修改追蹤＋14 份未追蹤）
- **審核結束時工作區規模：** 57 項（**42 份修改追蹤**＋**15 份未追蹤**，新增 `scripts/export-production-snapshot.ts` 修改與本報告）
- **原始 `data/app.db*` 前後中繼資料完全一致：**
  - `data/app.db`：`31,006,720 bytes`，`25/12/2026 9:44:58`
  - `data/app.db-shm`：`32,768 bytes`，`25/12/2026 10:54:53`
  - `data/app.db-wal`：`0 bytes`，`25/12/2026 9:45:04`

---

## 3. 全量 DB Entry-Point Inventory

掃描涵蓋 `src/`（含 `src/instrumentation.ts`）、`scripts/`、`tests/`，追蹤 `getDb()`、`createDatabase()`、`openReadOnlyDatabase()`、`new DatabaseSync()`、`better-sqlite3`、`APP_DATABASE_PATH`、`data/app.db` 及模組頂層呼叫。**全倉庫無任何 `better-sqlite3` 匯入。**

| Script / Module | Read / Write | DB entry | Explicit path required | Import side effect | Risk | Evidence |
|---|---|---|---|---|---|---|
| `src/server/config.ts` | N/A（設定） | `resolveDatabasePath()` | Production 強制（build 階段除外） | 無 | 低 | `startup-database-safety.test.ts`（5/5） |
| `src/server/db/connection.ts` | Read / Write | `openDatabase()` / `openReadOnlyDatabase()` / `getDb()` / `createDatabase()` | Prod 執行期強制；Test 擋預設 `data/app.db` | 無 | 低 | `startup-database-safety.test.ts`（5/5） |
| `src/server/db/backup.ts` | Read（`VACUUM INTO` / `probe`） | `new DatabaseSync(tempPath, { readOnly: true })` line 274 | 使用 `getServerConfig().databasePath` | 無 | 低（mock 已測；真實 GCS BLOCKED） | `db-backup.test.ts`（19/19）、`backup-failure-modes.test.ts`（8/8） |
| `src/instrumentation.ts` | 啟動檢查 | `resolveDatabasePath()`（`try/catch` 之外） | Production 強制 | 僅於 `register()` 執行 | 低 | 程式碼確認（line 16-18） |
| `src/server/quality/content-audit.ts` | Read-only | `new DatabaseSync(databasePath, { readOnly: true })` line 185 | 由呼叫端傳入 | 無 | 低 | 唯讀模式 |
| `src/server/quality/release-gate.ts` | Read-only | `new DatabaseSync(databasePath, { readOnly: true })` lines 179, 375 | 由呼叫端傳入（CLI 已強制） | 無 | 低 | `release-assurance-p0-p1.test.ts`（11/11） |
| `src/server/services/content-improvement.ts` | Read-only | `new DatabaseSync(databasePath, { readOnly: true })` line 155 | 由呼叫端傳入 | 無 | 低 | 唯讀模式 |
| `src/server/services/tutor-grounding.ts` | Read-only | `loadTutorCurriculumIndex()`（無 singleton cache） | 依賴 `getDb()` | 無 | 低 | line 1754-1774 每次現查DB |
| `scripts/export-production-snapshot.ts` | Read source / Write output | `new DatabaseSync(source, { readOnly: true })` + `VACUUM INTO` | **是（本輪修正）** | 無 | 低（原為高，已修） | `cli-database-isolation.test.ts`（5/5） |
| 其餘 31 支已硬化 CLI（詳見第 4 節） | 視腳本（多為 Write） | `resolveExplicitDatabasePath()` 後再呼叫 `getDb()` / `DatabaseSync` | **是（全部 31 支）** | `verify-questionbank-sync.ts` line 81-82 為路徑檢查後開啟（見第 4 節） | 低 | `cli-database-isolation.test.ts`（5/5；23 支執行期負向測試） |
| 其餘 25 支唯讀稽核／報表／評測腳本 | Read-only / 匯出報表 | 尚未統一套用 `resolveExplicitDatabasePath()` | 否（部分支援 `--database`／`APP_DATABASE_PATH`） | 待個別稽核 | 中（可能誤讀預設 DB，但無 SQL 寫入） | 前輪全量 SQL 寫入掃描確認無 `INSERT`/`UPDATE`/`DELETE`/`CREATE`/`ALTER` |
| `tests/test-database.ts` | Test temp | `freshTestDatabasePath()` | 強制於 `os.tmpdir()` 內 | 無 | 低 | `setup-databases.ts` `afterAll` 清理 DB/WAL/SHM |
| `tests/ui/run-server.mjs` | Read-only snapshot | `UI_TEST_SOURCE_DB`（缺值時退回 `data/app.db`） | 支援顯式指定 | 僅於腳本啟動時執行 | 低（本輪測試已顯式傳 `%TEMP%`） | 本輪 Playwright 實測 `PW_EXIT=0` |

> **註：** `src/server/` 與 `scripts/`、`tests/` 內經 PowerShell 遞迴掃描，確認**無任何** `export const x = getDb()` 或 `getServerConfig()` 之頂層連線建立副作用。

---

## 4. 31（＋1 共 32）支 CLI 對抗性審核

逐支追蹤 `resolveExplicitDatabasePath()` 執行行號與首次出現 DB 呼叫行號（`getDb`、`getServerConfig`、`createDatabase`、`new DatabaseSync`、`openReadOnlyDatabase`）：

1. **執行順序確認（32/32）：** 所有 32 支 CLI 的 `resolveExplicitDatabasePath()` 行號均**嚴格早於**首次 DB 呼叫行號。
   - **特別說明 `scripts/verify-questionbank-sync.ts`：** 第 38 行先執行 `resolveExplicitDatabasePath()`（旗標 `--source`），第 81-82 行才開啟 `target`／`source`；因無 `main()` 包裹而於第 81-82 行出現頂層 token，但仍嚴格位於路徑檢查與 `--target`／`--apply` 防護之後。
   - **特別說明 `scripts/release-gate.ts`、`apply-content-improvement-flags.ts`、`apply-explanation-rewrites.ts`：** 呼叫服務函式，未直接含 `getDb(` token；已核實 `resolveExplicitDatabasePath()` 在 `main()` 頂部最先執行。
2. **本輪新發現並修復之旗標繞過缺陷（`src/server/db/cli-database-path.ts`）：**
   - 舊版 `readCliDatabaseFlag()` 遇到 `--database --apply` 時，會把 `"--apply"` 當成合法資料庫路徑而繞過 fail-closed！
   - 已修正 `resolveExplicitDatabasePath()`：凡 `cliArg.trim().startsWith("--")` 即拋出 `ExplicitDatabasePathRequiredError`。
3. **優先次序確認：** `--database`（或 `--source`）優先於 `APP_DATABASE_PATH`，且經 `path.resolve()` 規範化；已由單元測試驗證。
4. **執行期負向測試覆蓋擴大：** 由前輪 **10 支**擴大至 **23 支**代表性／高風險 CLI（含 `export-production-snapshot.ts`、`apply-question-queue.ts`、`approve-questions.ts`、`approve-verified-questions.ts`、`fix-question-content.ts`、`generate-question-bank.ts`、`open-materials.ts`、`retire-materials.ts`、`publish-draft-questions.ts`、`remap-material-references.ts`、`verify-questionbank-sync.ts`、`apply-content-improvement-flags.ts`、`build-review-package.ts` 等），全部在移除 `APP_DATABASE_PATH` 且不傳 `--database` 時回傳非零退出碼，且 `data/app.db` `mtime` 不變。
   - **誠實聲明：** 其餘 9 支（`apply-explanation-rewrites.ts`、`apply-roman-labels-from-source.ts`、`apply-roman-labels.ts`、`apply-s19-decisions.ts`、`fix-fbq-09015.ts`、`import-history-docx-assets.ts`、`import-public-domain-visuals.ts`、`scan-upload-hist-dbq.ts`、`tutor-student-simulation-live.ts`）已完成靜態順序核實，**未**全部跑子行程負向測試，不得宣稱 32 支均經執行期負向實測。
5. **敏感資訊：** 錯誤訊息只列出旗標名稱與用途說明，絕不輸出 secret 或其他環境變數。

---

## 5. `scripts/export-production-snapshot.ts` 審核與修正結果

| 檢查項目 | 審核前狀態（風險） | 本輪最小修正與結果 |
|---|---|---|
| 是否預設讀取 `data/app.db` | **高風險**：呼叫 `getServerConfig().databasePath` 默默退回 `data/app.db` | 已改用 `resolveExplicitDatabasePath()`，未提供 `--database` 或 `APP_DATABASE_PATH` 立即 fail-closed |
| 是否於 import 時開啟 DB | 無（僅 `main()` 執行） | 維持安全 |
| 來源是否唯讀（不執行 migration） | **中風險**：原本呼叫 `getDb()` 會觸發 `openDatabase()` 與 `runMigrations()` | 已改用 `new DatabaseSync(source, { readOnly: true })` + `VACUUM INTO` |
| 是否防止覆蓋來源／既有輸出 | 已有 `--force` 保護既有輸出，但未攔截 `source === outPath` | 已新增 `source === outPath` 檢查並拒絕覆寫 |
| 是否具備 `--dry-run` | **缺漏** | 已新增 `--dry-run`（唯讀統計並印出個資保留提醒，不寫入任何檔案） |
| 個人資料／敏感欄位 | **保留原樣**：快照保留 `learners`、`practice_sessions`、`attempts`（含學生電郵） | 已於文件註解與 `--dry-run` 輸出明確警告屬 PDPO 個人資料，上載前須經擁有者核定（`OWNER / POLICY DECISION`）；本輪**未實際匯出正式資料** |

**驗證：** `tests/cli-database-isolation.test.ts` 已以隔離 `%TEMP%` DB 驗證：(1) 無路徑 fail-closed、(2) `--dry-run` exit 0 且不寫檔、來源 `mtime` 不變、(3) `--database <src> --out <src> --force` 拒絕同路徑。

---

## 6. Tutor 合成教材夾具抗污染審核

檢查檔案：`tests/fixtures/tutor-retrieval-fixture-db.ts` 及 4 個已恢復測試檔案。

1. **已核實安全項目：**
   - `loadTutorCurriculumIndex()`（`src/server/services/tutor-grounding.ts:1754-1774`）**無 module-level singleton cache**，每次呼叫皆即時查詢資料庫。
   - `freshTestDatabasePath(tag)` 依測試名稱與 `${process.pid}` 命名並建立於 `os.tmpdir()`，使用前先清除舊 `.db`/`.db-wal`/`.db-shm`，並由 `tests/setup-databases.ts` 之 `afterAll` 關閉連線並刪除三檔，平行執行不互相覆蓋。
2. **本輪發現並修正的 2 項缺陷：**
   - **條件式初始化風險：** 原 4 支測試皆寫成 `if (curriculum.topics.length === 0) setupTutorRetrievalFixtureDb(...)`，若外部環境殘留指向「有部分課題但內容不完整」的 DB，會跳過合成夾具初始化並產生污染／假結果。已改為**無條件**於 `loadTutorCurriculumIndex()` 之前呼叫 `setupTutorRetrievalFixtureDb(...)`（**零修改任何既有測試斷言**）。
   - **版權確認欄位標識：** 原先寫入 `rights_confirmed_at` 時未設定 `rights_confirmed_by`。已明確填入 `'synthetic-test-fixture-only'` 並加註「絕不可視為真實教材版權授權證據」。
3. **版權教材測試邊界：** `tests/materials-parsers.test.ts` 之 4 項受版權試點 DOCX 解析測試維持明確跳過（**`BLOCKED`**），**絕未**以合成夾具假冒通過。

---

## 7. Evidence Provenance 對抗性測試（全部 10 項情境）

於 `src/server/quality/evidence-provenance.ts` 與 `tests/evidence-provenance.test.ts`（**8/8 PASS**）實作並驗證全部 10 項對抗情境：

| # | 對抗情境 | 預期與實測結果 |
|---|---|---|
| 1 | 相同 commit SHA，但 `workingTreeClean: false` | **`INSUFFICIENT_EVIDENCE`**（PASS） |
| 2 | commit SHA 正確，但 `testCommand` 與預期不同 | **`FAIL`**（PASS） |
| 3 | `fixtureCount` 正確，但 `datasetVersion` 不同 | **`FAIL`**（PASS） |
| 4 | 舊 commit 結果被更新 `evaluatedAt` | **`INSUFFICIENT_EVIDENCE`**（PASS） |
| 5 | `skipped > 0` 但 `skippedDetails` 為空陣列 | **`INSUFFICIENT_EVIDENCE`**（PASS） |
| 6 | `failed = 0` 但 `exitCode = 1`；或 `executionStatus = "NOT_RUN"` / `"BLOCKED"` | **`FAIL`** / **`NOT_RUN`** / **`BLOCKED`**（PASS） |
| 7 | `buildCompletedAt` 早於 `lastCodeModifiedAt`（過時建置） | **`INSUFFICIENT_EVIDENCE`**（PASS） |
| 8 | `dbSourceType` 為 `production-read-only`，預期 `temporary-fixture` | **`FAIL`**（PASS） |
| 9 | 存在 `skipped: 4` 時摘要內容 | 明確輸出 `4 跳過` 與 `跳過項目不計作通過`，絕不宣稱全部通過（PASS） |
| 10 | `summarizeReleaseGateStatuses()` 彙整 | `BLOCKED`、`NOT_RUN`、`INSUFFICIENT_EVIDENCE` 皆計入 `blockingCount` 並令 verdict=`NOT READY`；`NOT_APPLICABLE` 永不計入 `counts.PASS`（PASS） |

> 歷史證據檔（`docs/release-evidence-2026-10-19.json`、`docs/deployment-evidence-2026-10-19.json` 等）皆完整保留未覆蓋。

---

## 8. Production DB Path 防護核實

| 檢查檔案 | 核實結果 |
|---|---|
| `src/server/config.ts` | `resolveDatabasePath()` 於 `NODE_ENV=production` 或 `K_SERVICE` 存在（且非 `phase-production-build`）時漏設 `APP_DATABASE_PATH` 立即拋出 `ProductionDatabasePathRequiredError`，不含敏感環境變數；`phase-production-build` 放行；`development`/`test` 維持本機預設值 |
| `src/server/db/connection.ts` | `openDatabase()` 同時執行 `assertProductionDatabasePathConfigured()` 與 `assertNotDefaultDatabaseInTest()` |
| `src/instrumentation.ts` | `register()` 於 `try/catch` 之外直接呼叫 `resolveDatabasePath()`（第 16-18 行），漏設即 fail-closed 阻斷啟動 |
| `Dockerfile` | `runner` 階段明確設定 `ENV APP_DATABASE_PATH=/tmp/data/app.db` |
| `cloudbuild.yaml` | 部署指令（第 248 行）明確設定 `APP_DATABASE_PATH=/tmp/data/app.db`、`NODE_ENV=production`、`BACKUP_RESTORE_ON_START=true`、`BACKUP_PREFER_CLOUD=true`（與 `Dockerfile` 一致，未修改） |

---

## 9. 本輪修改檔案及原因

| 檔案 | 修改原因 |
|---|---|
| `src/server/db/cli-database-path.ts` | 阻擋 `--database --apply` 這類旗標被誤判為資料庫路徑（fail-closed） |
| `scripts/export-production-snapshot.ts` | 補上 `resolveExplicitDatabasePath()`、唯讀來源連線、`--dry-run`、禁 `source === outPath` 及 PDPO 保留警告 |
| `src/server/quality/evidence-provenance.ts` | 擴充 `workingTreeClean`、`skippedDetails`、`exitCode`、`executionStatus`、`buildCompletedAt`/`lastCodeModifiedAt`、`expectedTestCommand`/`expectedDatasetVersion`/`expectedDbSourceType` 對抗性檢查 |
| `tests/fixtures/tutor-retrieval-fixture-db.ts` | 明確填入 `rights_confirmed_by = 'synthetic-test-fixture-only'`，區隔合成夾具與真實授權 |
| `tests/tutor-retrieval-recall.test.ts`、`tutor-retrieval-recall-gap.test.ts`、`tutor-retrieval-short-term.test.ts`、`tutor-keyword-miss-regression.test.ts` | 移除條件式 `if (curriculum.topics.length === 0)` 判斷，改為無條件初始化獨立合成夾具（未改動任何測試斷言） |
| `tests/cli-database-isolation.test.ts` | 擴充至 32 支靜態檢驗、23 支執行期負向測試、旗標繞過拒絕、參數優先序及 `export-production-snapshot.ts` 安全測試 |
| `tests/evidence-provenance.test.ts` | 新增全部 10 項對抗性證據驗證回歸測試 |

---

## 10. 完整測試結果（全數使用 `%TEMP%` 隔離 SQLite）

- **Vitest / Typecheck / Lint / Build DB 路徑：** `$env:TEMP\hp-audit-<guid>\iso.db`（`LLM_PROVIDER=mock`, `VISION_LLM_PROVIDER=mock`）
- **Playwright DB 路徑：** `$env:TEMP\hp-pw-audit-<guid>\source.db`（`db-migrate.ts` 套用 43 migrations，設 `APP_DATABASE_PATH` 與 `UI_TEST_SOURCE_DB`）

| 命令／測試套件 | Exit / 狀態 | 通過 | 失敗 | Skipped | 備註 |
|---|---|---|---|---|---|
| `npm run typecheck` | `0` / **PASS** | — | 0 | 0 | 0 錯誤 |
| `npm run lint` | `0` / **PASS** | — | 0 | 0 | 0 錯誤、0 警告 |
| `npm run build` | `0` / **PASS** | 56 routes | 0 | 0 | 1 既有 Turbopack `backup.ts:524` 動態路徑警告 |
| `npm run verify:build` | `0` / **PASS** | 56/56 dynamic | 0 | 0 | 0 預渲染頁面 |
| `npm test`（全套 Vitest） | `0` / **PASS（含 4 跳過）** | **214 檔 / 3,195** | **0** | **4** | 40.86s；跳過項目**未計作 PASS** |
| ├ `tests/cli-database-isolation.test.ts` | **PASS** | 5 | 0 | 0 | 40,489 ms |
| ├ `tests/startup-database-safety.test.ts` | **PASS** | 5 | 0 | 0 | 113 ms |
| ├ `tests/backup-failure-modes.test.ts` | **PASS** | 8 | 0 | 0 | 1,318 ms（Mock GCS） |
| ├ `tests/evidence-provenance.test.ts` | **PASS** | 8 | 0 | 0 | 12 ms |
| ├ `tests/release-assurance-p0-p1.test.ts` | **PASS** | 11 | 0 | 0 | 401 ms |
| ├ `tests/release-gate.test.ts` | **PASS** | 17 | 0 | 0 | 13 ms |
| ├ `tests/db-backup.test.ts` | **PASS** | 19 | 0 | 0 | 6,916 ms |
| ├ `tests/dbq-storage-limits.test.ts` | **PASS** | 7 | 0 | 0 | 2,132 ms |
| ├ `tests/authz-negative.test.ts` | **PASS** | 286 | 0 | 0 | 4,508 ms |
| ├ `tests/tutor-retrieval-recall.test.ts` | **PASS** | 24 | 0 | 0 | 合成夾具 `v1-2026-12-25` |
| ├ `tests/tutor-keyword-miss-regression.test.ts` | **PASS** | 55 | 0 | 0 | 合成夾具 `v1-2026-12-25` |
| ├ `tests/tutor-retrieval-recall-gap.test.ts` | **PASS** | 19 | 0 | 0 | 合成夾具 `v1-2026-12-25` |
| ├ `tests/tutor-retrieval-short-term.test.ts` | **PASS** | 13 | 0 | 0 | 合成夾具 `v1-2026-12-25` |
| └ `tests/materials-parsers.test.ts` | **BLOCKED（部分）** | 1 | 0 | 4 | 需受版權試點 DOCX |
| `npx playwright test tests/ui/remediation-journeys.spec.ts` | `0` / **PASS** | 4 | 0 | 0 | 7.3s（`MIGRATE_EXIT=0`） |

---

## 11. BLOCKED / NOT_RUN / NOT_APPLICABLE

- **BLOCKED：**
  1. `tests/materials-parsers.test.ts`（4 項）：缺少經授權之試點 DOCX 執行環境，維持跳過。
  2. 真實 GCS Backup / Restore 整合測試：未設定專用測試 bucket。
  3. Cloud Build / Cloud Run `2af2337` 基礎設施鏈查詢：本機 `gcloud` 受代理 SSL 憑證限制（未繞過 TLS）。
  4. 本機 `data/app.db` 既有 B-tree 損壞鑑證：未獲授權複製或開啟原始檔案。
- **NOT_RUN：**
  1. 32 支已硬化 CLI 中，其餘 9 支子行程負向測試僅完成靜態順序核實，未逐一啟動子行程實測。
  2. 25 支歷史唯讀稽核／報表腳本未納入 `resolveExplicitDatabasePath()` 改造範圍。
- **NOT_APPLICABLE：**
  1. 教師人工批改評分校準：真實狀態維持 `NOT_CALIBRATED (0/30)`；依擁有者決定不列為本輪 blocker。

---

## 12. 剩餘風險

1. 正式環境仍為 **SQLite single-instance**（`max-instances=1` + `/tmp` SQLite + GCS 備份），不具備多實例高可用（HA）。
2. `export-production-snapshot.ts` 產出快照會原樣保留學生個人資料（`learners` / `attempts` / `practice_sessions`），PDPO 保存／刪除／傳輸聲明仍屬 `OWNER / POLICY DECISION`。
3. 尚未完成真實 GCS 整合與 `2af2337` 之 GCP 基礎設施鏈證據補齊。
4. 合成教材夾具（`v1-2026-12-25`）不等同真實全量課本段落分佈驗收。
5. 本機 `data/app.db` 既有 B-tree 損壞（`Tree 24 page 24 cell 0`）仍封存未鑑證。

---

## 13. 最新 Release Verdict 與工作區狀態

**最新判決：`READY FOR AI VERIFICATION`**（未升級為 `READY`、`READY FOR LIMITED PILOT` 或全校發布）。  
未執行 `commit`、`push` 或 `deploy`。完整工作區狀態（**42 份修改追蹤**、**15 份未追蹤**）：

### 修改的追蹤檔案（42 份）
- `scripts/`（32 支）：
  `apply-content-improvement-flags.ts`、`apply-explanation-rewrites.ts`、`apply-question-queue.ts`、`apply-roman-labels-from-source.ts`、`apply-roman-labels.ts`、`apply-s19-decisions.ts`、`approve-questions.ts`、`approve-verified-questions.ts`、`build-review-package.ts`、`db-migrate.ts`、`delete-questions.ts`、`export-production-snapshot.ts`、`fix-chronology-stem-years.ts`、`fix-fbq-09015.ts`、`fix-question-content.ts`、`generate-question-bank.ts`、`import-history-docx-assets.ts`、`import-materials.ts`、`import-public-domain-visuals.ts`、`open-materials.ts`、`publish-draft-questions.ts`、`publish-senior.ts`、`release-gate.ts`、`remap-material-references.ts`、`remap-material-sections.ts`、`repair-question-bank.ts`、`resolve-teacher-confirmation.ts`、`retire-materials.ts`、`scan-upload-hist-dbq.ts`、`setup.ts`、`tutor-student-simulation-live.ts`、`verify-questionbank-sync.ts`
- `src/`（6 份）：
  `src/instrumentation.ts`、`src/server/config.ts`、`src/server/db/backup.ts`、`src/server/db/connection.ts`、`src/server/quality/release-gate.ts`、`src/server/quality/release-gates.ts`
- `tests/`（4 份）：
  `tests/tutor-keyword-miss-regression.test.ts`、`tests/tutor-retrieval-recall-gap.test.ts`、`tests/tutor-retrieval-recall.test.ts`、`tests/tutor-retrieval-short-term.test.ts`

### 未追蹤／新增檔案（15 份，含本報告）
- `src/server/db/cli-database-path.ts`
- `src/server/quality/evidence-provenance.ts`
- `tests/backup-failure-modes.test.ts`
- `tests/cli-database-isolation.test.ts`
- `tests/evidence-provenance.test.ts`
- `tests/fixtures/tutor-retrieval-fixture-db.ts`
- `tests/release-assurance-p0-p1.test.ts`
- `tests/startup-database-safety.test.ts`
- `docs/sprint-db-entrypoint-evidence-audit-2026-12-25.md`（本報告）
- `docs/sprint-db-closure-test-recovery-2026-12-25.md`
- `docs/sprint-operational-hardening-2026-12-25.md`
- `docs/release-assurance-remediation-2026-12-25.md`
- `docs/release-deployment-production-verification-2026-12-25.md`
- `docs/release-gate-2026-12-25T02-54-53-536Z.json`
- `docs/release-gate-2026-12-25T02-54-53-536Z.md`
