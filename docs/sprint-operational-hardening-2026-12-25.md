# AI History Platform — Operational Hardening & Release Evidence Completion 報告

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**生產環境 URL：** `https://history-self-study-4sija7xvrq-df.a.run.app`  
**分支 / HEAD / `origin/main`：** `main` / `2af233732305b854323d37be4c03051658250d13`  
**前序已部署基線（Rollback）：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（Cloud Build：`80c0aa6a-b31e-4207-958f-6bcef816bcfe`；Cloud Run Revision：`history-self-study-00161-rx2`）

**範圍與安全聲明：**
- 本輪未執行 commit、push、deploy、正式資料庫寫入、持久 migration 或任何新增付費 AI 呼叫（本輪花費 `$0.0000 USD`；既有累計約 `$0.2073 / $2.0000 USD`）。
- 本輪未開啟、複製、修改、遷移或修復原始 `data/app.db`、`data/app.db-wal`、`data/app.db-shm`。
- 本輪未繞過任何 TLS / SSL 驗證。
- 依擁有者決定：**教師評分校準**與 **xAI API Key 輪替**均**不列作本輪阻塞項目**，但教師評分校準之真實狀態仍如實保留為 `NOT_CALIBRATED`（`0/30`）。

---

## 1. Executive Verdict

**`READY FOR AI VERIFICATION`**

**明確區分四類證據狀態：**
1. **軟體與營運硬化測試（PASS）：** `typecheck`、`lint`、`build`、`verify:build`、全套隔離 Vitest（**209 通過、1 整檔跳過；3,101 通過、72 跳過、0 失敗**）、`tests/release-assurance-p0-p1.test.ts`（**11/11 通過**）與 Playwright `remediation-journeys.spec.ts`（**4/4 通過**）皆於 `%TEMP%` 獨立暫存 SQLite 上通過。**72 項跳過測試未計作通過。**
2. **Mock GCS 備份／還原演練（PASS）與真實 GCS 整合測試（BLOCKED）：** 本機環境未設定專用 GCS 測試 bucket，故真實雲端 bucket 整合測試標記為 **`BLOCKED`**；已以 mock GCS 完整驗證 `ifGenerationMatch`、HTTP 412 並發衝突拒絕、中繼資料、SHA-256、`PRAGMA quick_check` 及損毀下載 fail-closed 不覆蓋本機資料庫。
3. **Cloud Build / Cloud Run 基礎設施鏈（BLOCKED）：** 本機 `gcloud auth print-access-token` 受代理憑證影響出現 `SSLCertVerificationError`（未繞過 TLS），故 `2af2337` 之新 Build ID、Image Digest、Cloud Run Revision 與流量分配維持 **`BLOCKED`**。
4. **教師評分校準（NOT_APPLICABLE — 本輪排除）：** 真實教師批改樣本仍為 `0/30`（`NOT_CALIBRATED`），依擁有者決定不屬本輪阻塞條件，但不得宣稱 AI 評分等同教師評改。

> 本判決反映可信的營運硬化現況，**不等同** `READY`、正式學生試行批准或全校發布批准。

---

## 2. Database Entry Point Inventory

### 2.1 執行期預設行為（Runtime）

- `src/server/config.ts:852-853`：`databasePath` 讀取 `APP_DATABASE_PATH`，未設定時退回 `path.join(projectRoot, "data", "app.db")`（正式容器透過環境變數指向 `/tmp` SQLite 並搭配 `BACKUP_BUCKET`）。
- `src/server/db/connection.ts`：已新增 `DatabasePathIsolationError` 與 `assertNotDefaultDatabaseInTest()`，於 `openDatabase()` 內執行 fail-closed 防護——凡 `VITEST === "true"` 或 `NODE_ENV === "test"` 且未顯式設定 `ALLOW_DEFAULT_DB_IN_TEST=1`，拒絕以讀寫模式開啟預設 `data/app.db`。

### 2.2 已硬化為 Fail-Closed 的 11 支 CLI（必須顯式指定 `--database`／`--source` 或 `APP_DATABASE_PATH`）

全部統一改用共用模組 `src/server/db/cli-database-path.ts`（`resolveExplicitDatabasePath()`），不再靜默退回 `data/app.db`：

| 腳本 | 資料庫存取方式 | 備註 |
|---|---|---|
| `scripts/release-gate.ts` | `resolveExplicitDatabasePath()` → `runReleaseGate()`（唯讀） | 拒絕預設 `data/app.db`；空 DB 內容閘門回 `INSUFFICIENT_EVIDENCE` |
| `scripts/apply-content-improvement-flags.ts` | `resolveExplicitDatabasePath()` → `getDb()` | 第 79 行說明文字仍提及舊 `data/app.db` 字樣，實際邏輯已 fail-closed；已移除未使用的 `path` import |
| `scripts/apply-explanation-rewrites.ts` | `resolveExplicitDatabasePath()` | 寫入類 CLI，必須顯式指定 DB |
| `scripts/build-review-package.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync`（唯讀） | 第 17、123 行註解／說明文字仍含舊字串，實際邏輯已 fail-closed |
| `scripts/verify-questionbank-sync.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 第 4、22-26 行僅為文件／註解範例，實際邏輯已 fail-closed；已移除未使用 `fs`/`path` import |
| `scripts/tutor-student-simulation-live.ts` | `resolveExplicitDatabasePath()` | 必須顯式指定 DB |
| `scripts/apply-roman-labels-from-source.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 必須顯式指定 DB |
| `scripts/apply-roman-labels.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 必須顯式指定 DB |
| `scripts/apply-s19-decisions.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 必須顯式指定 DB |
| `scripts/delete-questions.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 高風險刪除 CLI，必須顯式指定 DB |
| `scripts/fix-fbq-09015.ts` | `resolveExplicitDatabasePath()` → `DatabaseSync` | 必須顯式指定 DB |

### 2.3 其餘已盤點腳本（尚未改為強制 `resolveExplicitDatabasePath()`，後續硬化清單）

經全量掃描 `scripts/*.ts`（比對 `data/app.db`、`APP_DATABASE_PATH`、`getDb(`、`openDatabase(`、`node:sqlite`／`better-sqlite3`），全目錄**無**任何 `better-sqlite3` 匯入，其餘尚待後續逐批評估之腳本如下：

- **具寫入／遷移／匯入／發布能力（需優先規劃下一批 fail-closed）：**
  - `db-migrate.ts`（`data/app.db`、`getDb(`）、`setup.ts`（`getDb(`）
  - `apply-question-queue.ts`（`getDb(`）、`approve-questions.ts`（`getDb(`）、`approve-verified-questions.ts`（`getDb(`）
  - `fix-chronology-stem-years.ts`（`APP_DATABASE_PATH`）、`fix-question-content.ts`（`data/app.db`、`getDb(`）、`repair-question-bank.ts`（`getDb(`）
  - `generate-question-bank.ts`（`getDb(`）、`import-history-docx-assets.ts`（`getDb(`）、`import-materials.ts`（`getDb(`）、`import-public-domain-visuals.ts`（`getDb(`）、`open-materials.ts`（`getDb(`）、`retire-materials.ts`（`getDb(`）
  - `publish-draft-questions.ts`（`getDb(`）、`publish-senior.ts`（`getDb(`）、`remap-material-references.ts`（`getDb(`）、`remap-material-sections.ts`（`getDb(`）
  - `resolve-teacher-confirmation.ts`（`data/app.db`、`getDb(`）、`scan-upload-hist-dbq.ts`（`getDb(`）
- **唯讀稽核／匯出／評測腳本（仍應於 CI／自動化中顯式指定 `APP_DATABASE_PATH`）：**
  - `build-answer-verification-plan.ts`、`build-explanation-batch.ts`、`build-owner-spot-check-sample.ts`
  - `dbq-golden-eval.ts`、`essay-golden-eval.ts`、`export-golden-fixtures.ts`、`export-grade-practice-daily.ts`、`export-production-snapshot.ts`、`export-tutor-review-packet.ts`、`export-tutor-utterances.ts`
  - `pilot-deepseek.ts`、`plan-topic-focus.ts`、`report-grade-makeup.ts`、`report-platform-usage.ts`、`verify-provenance-manifest.ts`
  - 直接使用 `node:sqlite` (`DatabaseSync`) 的其他稽核腳本：`audit-approval-drift.ts`、`audit-governance-evidence.ts`、`audit-option-bias.ts`、`audit-repair-provenance.ts`、`audit-review-provenance.ts`、`audit-servability-evidence.ts`、`audit-servability.ts`、`build-content-quality-queue.ts`、`build-golden-candidates.ts`、`build-teacher-adjudication.ts`、`golden-eval.ts`

> **註：** `apply-content-improvement-flags.ts`、`build-review-package.ts`、`verify-questionbank-sync.ts` 的說明文字／註解仍留有舊 `data/app.db` 字樣，屬純文字差異，不影響 fail-closed 執行行為；後續可順手同步更新說明文字。

---

## 3. Changes by File

本輪（含前序未提交之 release-assurance 工作，全部完整保留未覆蓋）共 **15 個修改檔案**＋**2 個新增程式碼／測試檔案**：

| 檔案 | 狀態 | 變更摘要 |
|---|---|---|
| `src/server/db/cli-database-path.ts` | 新增 | 共用 `ExplicitDatabasePathRequiredError`、`resolveExplicitDatabasePath()`、`readCliDatabaseFlag()`（無 `--database`/`APP_DATABASE_PATH` 即 fail-closed） |
| `src/server/db/connection.ts` | 修改（+24） | 新增 `DatabasePathIsolationError`、`assertNotDefaultDatabaseInTest()`，於 `openDatabase()` 阻止測試環境以讀寫模式誤開預設 `data/app.db` |
| `src/server/db/backup.ts` | 修改（+1） | 修正真實測試狀態洩漏缺陷：於 `resetBackupStateForTest()` 補上 `status.lastKnownGeneration = null;`，避免前一次測試的 GCS generation 殘留至下一個測試 |
| `src/server/quality/release-gates.ts` | 修改（+50） | 支援 8 種狀態（`PASS`、`FAIL`、`WARN`、`BLOCKED`、`NOT_RUN`、`NOT_APPLICABLE`、`POLICY_PENDING`、`INSUFFICIENT_EVIDENCE`）；`hasBlocker` 阻塞 `FAIL`/`BLOCKED`/`NOT_RUN`/`POLICY_PENDING`/`INSUFFICIENT_EVIDENCE`；新增 `ReleaseGateStatusSummary` 與 `summarizeReleaseGateStatuses()` |
| `src/server/quality/release-gate.ts` | 修改（+50/-） | 納入 `NOT_RUN` 至最終 verdict 覆寫邏輯；保留 `ai-marking-calibration` 真實 `0/30` 與 `NOT_CALIBRATED`（狀態設為非阻塞 `NOT_APPLICABLE`）；輸出 `evaluationMeta`（`evaluatedAt`、`commitSha`、`goldenDatasetVersion`、`goldenFixtureCount`）；超過 14 天證據檔發出 `WARN` |
| `scripts/release-gate.ts` | 修改（+13/-） | 強制 `resolveExplicitDatabasePath()`、輸出 8 狀態標籤與 `evaluationMeta` |
| `scripts/apply-content-improvement-flags.ts` | 修改（+10/-） | 改用 `resolveExplicitDatabasePath()`，移除未使用 `path` import |
| `scripts/apply-explanation-rewrites.ts` | 修改（+9/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/apply-roman-labels-from-source.ts` | 修改（+7/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/apply-roman-labels.ts` | 修改（+7/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/apply-s19-decisions.ts` | 修改（+7/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/build-review-package.ts` | 修改（+14/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/delete-questions.ts` | 修改（+10/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/fix-fbq-09015.ts` | 修改（+7/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/tutor-student-simulation-live.ts` | 修改（+8/-） | 改用 `resolveExplicitDatabasePath()` |
| `scripts/verify-questionbank-sync.ts` | 修改（+10/-） | 改用 `resolveExplicitDatabasePath()`，移除未使用 `fs`、`path` import |
| `tests/release-assurance-p0-p1.test.ts` | 新增（擴充至 11 測試） | 覆蓋 DB 路徑隔離、11 支 CLI fail-closed 靜態檢查、8 狀態矩陣彙整、PDPO AI prompt 無 PII、過期 session 失效、6 種 `sourceAuthenticity` 分離、mock GCS `ifGenerationMatch`／HTTP 412／損毀下載 fail-closed 演練（本輪補上 `BACKUP_PREFER_CLOUD = "true"` 測試設定與 `afterEach` 還原） |

---

## 4. Release Gate Status Semantics

`src/server/quality/release-gates.ts` 定義並以 `summarizeReleaseGateStatuses()` 嚴格執行以下 8 狀態語意：

| 狀態 | 是否計入 `counts.PASS` | 是否阻塞（令 verdict = `NOT READY`） | 語意說明 |
|---|---|---|---|
| `PASS` | 是 | 否 | 具備有效證據且符合標準 |
| `WARN` | 否 | 否（無阻塞項時為 `READY WITH LIMITATIONS`） | 非阻塞警告（例如證據檔超過 14 天時效性上限） |
| `NOT_APPLICABLE` | **否** | 否（不降低其餘閘門標準） | 依擁有者決定排除於本輪阻塞範圍（如 `ai-marking-calibration` 保留真實 `0/30` 與 `NOT_CALIBRATED`） |
| `FAIL` | 否 | **是** | 明確違反門檻或測試失敗 |
| `BLOCKED` | 否 | **是** | 受外部環境／權限／資源阻礙無法取得證據 |
| `NOT_RUN` | 否 | **是** | 尚未執行，**絕不得**視同通過 |
| `POLICY_PENDING` | 否 | **是** | 待政策／擁有者核定 |
| `INSUFFICIENT_EVIDENCE` | 否 | **是** | 缺乏必要資料（如空 DB 0 題或缺少 Golden dataset／證據檔） |

**已驗證情境（`tests/release-assurance-p0-p1.test.ts` 11/11）：**
- 8 種狀態並存時：`total === 8`、`counts.PASS === 1`、`counts.NOT_APPLICABLE === 1`、`counts.BLOCKED === 1`、`counts.NOT_RUN === 1`、`blockingCount === 5`、`verdict === "NOT READY"`。
- 僅 `PASS` + `NOT_APPLICABLE`：`counts.PASS === 1`、`counts.NOT_APPLICABLE === 1`、`blockingCount === 0`、`verdict === "READY"`（證明 `NOT_APPLICABLE` 未被混入 `PASS`）。
- 僅 `PASS` + `NOT_RUN`：`counts.PASS === 1`、`verdict === "NOT READY"`。
- 僅 `PASS` + `BLOCKED`：`counts.PASS === 1`、`verdict === "NOT READY"`。
- 空白隔離 DB 執行 `runReleaseGate()`：不修改檔案 mtime、`evaluationMeta.evaluatedAt` 與 `commitSha` 均為真實值、`ai-marking-calibration` 為 `NOT_APPLICABLE` 且 `numerator === 0`、`denominator === 30`、summary 含 `NOT_CALIBRATED`。

---

## 5. GCS Backup / Restore Evidence

### 5.1 真實 GCS 整合測試狀態：**`BLOCKED`**

- 檢查 `.env.example` 與 `.env.local`（未輸出任何機密值）：**未設定任何專用 GCS 測試 bucket（`BACKUP_BUCKET` / `GCS_BUCKET` 僅出現於註解範例）**。
- 依安全原則：**未建立新 bucket、未改動 IAM、未觸碰正式環境備份。**

### 5.2 隔離 Mock GCS 演練與既有單元測試：**PASS**

| 驗證項目 | 結果 | 證據 |
|---|---|---|
| 連續上傳帶入 `ifGenerationMatch` 防止舊實例覆蓋 | **PASS** | `tests/release-assurance-p0-p1.test.ts`：首次 `ifGenerationMatch` 為 `null`、第二次為 `"101"`，成功更新 `lastKnownGeneration === "102"`、`uploads === 2`、`lastBytes > 0` |
| 模擬容器重建後還原＋SHA-256＋`PRAGMA quick_check` | **PASS** | 刪除本機暫存 DB／WAL／SHM 後執行 `restoreOnStartup()` 回傳 `"restored"`，SHA-256 為有效 64 位十六進位，`PRAGMA quick_check === "ok"`，資料列 `drill_marker.m1 === "before-restart"` 完整保留 |
| 並發上傳衝突（HTTP 412）拒絕覆蓋 | **PASS** | 遠端 generation 搶先升至 `201` 時，`backupNow()` 記錄 `lastError` 含 `HTTP 412`，`lastKnownGeneration` 維持 `"200"` |
| 下載損毀／截斷檔案時 fail-closed | **PASS** | 設定 `BACKUP_PREFER_CLOUD="true"` 強制觸發還原；遇非 SQLite 檔頭損毀下載時，`restoreOnStartup()` 回傳 `"failed"`，錯誤訊息 `file is not a database`，**本機原始 DB SHA-256 完全不變** |
| `resetBackupStateForTest()` 缺陷修正 | **PASS** | 修正 `src/server/db/backup.ts` 漏重設 `lastKnownGeneration` 的問題，避免測試間狀態汙染 |
| 既有備份單元測試套件 | **PASS** | `tests/db-backup.test.ts`：**19/19 通過**；`tests/dbq-storage-limits.test.ts`：**7/7 通過** |

> **單實例架構限制聲明：** 正式環境採 `max-instances=1` 搭配 `/tmp` SQLite＋GCS 備份，**不具備多實例高可用（HA）**；備份演練亦僅為本機 mock 證據，不等同真實 GCS 整合測試。

---

## 6. Cloud Build / Cloud Run Evidence

### 6.1 本機 GCP 唯讀查詢狀態：**`BLOCKED`**

於不繞過 TLS / SSL 驗證的前提下執行唯讀查詢：

```text
Command: gcloud auth print-access-token
Exit Code: 1
Error:
ERROR: (gcloud.auth.print-access-token) HTTPSConnectionPool(host='oauth2.googleapis.com', port=443):
Max retries exceeded with url: /token (Caused by SSLError(SSLCertVerificationError(1,
'[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate (_ssl.c:1087)')))
```

### 6.2 已知與待補齊欄位對照

| 欄位 | 狀態 | 值／說明 |
|---|---|---|
| Production URL | 已確認 | `https://history-self-study-4sija7xvrq-df.a.run.app` |
| Git `HEAD` / `origin/main` | 已確認 | `2af233732305b854323d37be4c03051658250d13` |
| 前序已部署基線（Rollback） | 既有已記錄 | Commit `553eff5afce1d9e0e7716fb0868ee75418f1748e` / Build `80c0aa6a-b31e-4207-958f-6bcef816bcfe` / Revision `history-self-study-00161-rx2` |
| `2af2337` 新 Cloud Build ID | **BLOCKED** | 受上述本機 `gcloud` 代理憑證錯誤限制 |
| `2af2337` Build Image Digest | **BLOCKED** | 同上 |
| Artifact Registry URI | **BLOCKED** | 同上 |
| `2af2337` Cloud Run Revision | **BLOCKED** | 同上 |
| Revision Ready Condition / Traffic Allocation | **BLOCKED** | 同上 |

**補齊方式（不繞過 TLS）：** 請於無 HTTPS 代理攔截之環境或直接透過 Google Cloud Console（Cloud Build → 歷史記錄；Cloud Run → `history-self-study` → 修訂版本與流量）唯讀匯出上述欄位並更新部署證據檔。

---

## 7. Database Forensic Preparation

> **絕對保護確認：** 本輪**未開啟、未複製、未執行任何 SQL、未修改**原始 `data/app.db`、`data/app.db-wal`、`data/app.db-shm`。

### 7.1 原始檔案唯讀中繼資料（本輪前後完全一致）

| 檔案 | 大小（bytes） | LastWriteTime |
|---|---|---|
| `data/app.db` | `31,006,720` | `2026-12-25 09:44:58` |
| `data/app.db-wal` | `0` | `2026-12-25 09:45:04` |
| `data/app.db-shm` | `32,768` | `2026-12-25 10:54:53` |

*(歷史背景：既有已知 `PRAGMA quick_check` 錯誤為 `Tree 24 page 24 cell 0: 2nd reference to page 7335`；`09:44:58` 與前輪誤設 `DATABASE_PATH` 相關，`10:54:53` `-shm` 屬前輪未硬化前 `release-gate.ts` 唯讀開啟所致，現已修正 fail-closed。)*

### 7.2 未來取得明確授權後方可執行之唯讀鑑證程序（Standard Operating Procedure）

1. **前置確認（停寫）：** 確認無任何 Node／Next.js／Vitest／CLI 行程正在存取 `data/app.db*`。
2. **一致性複製（保留原始檔不動）：**
   - 建立獨立隔離目錄（例如 `D:\forensics\app-db-copy-YYYYMMDD\`），禁止放在專案 `data/` 下。
   - 同時依序複製 `app.db`、`app.db-wal`、`app.db-shm`（不可遺漏 WAL／SHM）。
3. **SHA-256 證據清冊：**
   - 分別對「原始三檔」與「副本三檔」計算 `Get-FileHash -Algorithm SHA256`（唯讀讀取，不啟動 SQLite），確認兩組雜湊完全一致並保存為 `sha256-manifest.txt`。
4. **僅於副本上執行唯讀完整性檢查：**
   - 使用 `new DatabaseSync("<copy>/app.db", { readOnly: true })`（嚴禁對原始檔開啟任何 SQLite 連線，嚴禁 `VACUUM`、`REINDEX`、`wal_checkpoint`）。
   - 依序執行：
     - `PRAGMA quick_check;`
     - `PRAGMA integrity_check;`
     - `PRAGMA foreign_key_check;`
     - 受損頁關聯表結構識別（查詢 `sqlite_master` 找出 `rootpage = 24` 對應之表或索引）。
5. **副本調查報告格式：**
   - 記錄：鑑證時間、執行者、原始與副本 SHA-256、SQLite 版本、`quick_check`/`integrity_check`/`foreign_key_check` 完整輸出、`rootpage=24` 對應物件、與雲端最新備份之列數／checksum 差異比對。
6. **不回寫保證：**
   - **嚴禁**將副本或任何修復後產物回寫覆蓋原始 `data/app.db*`。原始檔案應作為事故證據封存，任何資料復原均須另行經擁有者批准並寫入全新目標路徑。

---

## 8. Test Results

所有測試皆在 `%TEMP%` 獨立暫存 SQLite（顯式指定 `APP_DATABASE_PATH`、`LLM_PROVIDER=mock`、`VISION_LLM_PROVIDER=mock`）執行。**跳過測試（72 項）絕未計作通過。**

| 測試／檢查項目 | 結果 | 精確數據與證據 | 備註／限制 |
|---|---|---|---|
| `tests/release-assurance-p0-p1.test.ts` | **PASS** | **11/11 通過**（192 ms，`TARGETED_EXIT=0`） | Mock GCS，非真實雲端 bucket |
| 全套 Vitest（`npm test`） | **PASS（含跳過）** | **209 檔通過、1 整檔跳過（共 210 檔）；3,101 通過、72 跳過、0 失敗**（25.41 s，`VITEST_EXIT=0`） | 跳過明細：`tutor-retrieval-recall.test.ts`（24）、`tutor-keyword-miss-regression.test.ts`（22）、`tutor-retrieval-recall-gap.test.ts`（16）、`tutor-retrieval-short-term.test.ts`（6）、`materials-parsers.test.ts`（4） |
| ├ `tests/authz-negative.test.ts` | **PASS** | **286/286 通過**（4,522 ms） | 涵蓋特權路由與 `no-store` / `Vary: Cookie` |
| ├ `tests/db-backup.test.ts` | **PASS** | **19/19 通過**（6,781 ms） | — |
| ├ `tests/dbq-storage-limits.test.ts` | **PASS** | **7/7 通過**（2,133 ms） | — |
| ├ `tests/mcq-quality-verification.test.ts` | **PASS** | **28/28 通過**（87 ms） | — |
| ├ `tests/dbq-image-translation-quality.test.ts` | **PASS** | **12/12 通過**（22 ms） | — |
| └ `tests/release-gate.test.ts` | **PASS** | **17/17 通過**（16 ms） | — |
| `npm run typecheck` | **PASS** | **0 錯誤**（`TYPECHECK_EXIT=0`） | `next typegen && tsc --noEmit` |
| `npx eslint tests/release-assurance-p0-p1.test.ts` | **PASS** | **0 錯誤、0 警告**（`ESLINT_TEST_EXIT=0`） | 稍早全專案 `npm run lint` 亦為 0 錯誤、0 警告 |
| `npm run build` / `npm run verify:build` | **PASS**（先前執行） | `BUILD=0`、`VERIFY_BUILD=0`（56/56 dynamic routes，0 預渲染） | 執行於 `backup.ts` 測試輔助函式 1 行修正（`resetBackupStateForTest`）與測試檔 4 行修正之前；無執行期邏輯變更 |
| Playwright `tests/ui/remediation-journeys.spec.ts` | **PASS**（先前執行） | **4/4 通過**（隔離 temp DB via `APP_DATABASE_PATH` + `UI_TEST_SOURCE_DB`） | 使用 `page.route` 模擬 DBQ 資料與隔離 DB |
| 真實 GCS Backup / Restore 整合測試 | **BLOCKED** | 未設定專用 GCS 測試 bucket | 未建立 bucket、未觸碰正式備份 |
| Cloud Build / Cloud Run 基礎設施查詢 | **BLOCKED** | `gcloud` SSL 憑證驗證失敗（`GCLOUD_EXIT=1`） | 未繞過 TLS |
| 教師評分校準 | **NOT_APPLICABLE** | 真實狀態 `0/30`（`NOT_CALIBRATED`） | 依擁有者決定排除於本輪阻塞項目 |

---

## 9. Remaining Risks

*(依擁有者決定，已排除「教師評分校準」及「xAI API Key 輪替」作為本輪阻塞項目)*

1. **真實 GCS 備份／還原整合尚未實測（`BLOCKED`）：** 目前僅完成 mock 演練，需專用測試 bucket 與授權後再做真實雲端驗證。
2. **Cloud Build / Cloud Run `2af2337` 基礎設施鏈未補齊（`BLOCKED`）：** 本機 `gcloud` 代理 SSL 問題導致尚缺新 Build ID、Image Digest、Revision ID 與流量分配快照。
3. **本機 `data/app.db` 既有 B-tree 損壞（待授權唯讀鑑證）：** `Tree 24 page 24 cell 0: 2nd reference to page 7335` 維持封存未觸碰狀態。
4. **其餘 35 支歷史維運／稽核腳本尚未全部改用 `resolveExplicitDatabasePath()`：** 寫入類腳本（如 `db-migrate.ts`、`repair-question-bank.ts`、`delete`／`publish`／`approve` 類）建議於下一輪分批改為 fail-closed。
5. **SQLite 單實例架構限制：** `max-instances=1` 搭配 `/tmp` SQLite 無法提供多實例高可用（HA）；長期仍須評估遷移至 managed PostgreSQL（Cloud SQL）＋ GCS。
6. **既有證據檔時效性警告：** `docs/release-evidence-2026-10-19.json` 等超過 14 天上限，`release-gate` 正確發出 `WARN`。
7. **72 項 Vitest 測試因缺乏已匯入教材資料庫而跳過：** 在隔離空白環境下無法驗證該 72 項檢索／解析回歸案例，不可視為已通過。
8. **PDPO 留存／刪除年限與部分 DBQ 圖片版權／典藏查核：** 屬擁有者／學校政策決策項目，尚待確認。

---

## 10. Complete Git Status

未執行 `git commit`、`git push`、`git deploy` 或任何破壞性 Git 操作，完整保留既有工作：

### 修改的追蹤檔案（15 份）
- `M scripts/apply-content-improvement-flags.ts`
- `M scripts/apply-explanation-rewrites.ts`
- `M scripts/apply-roman-labels-from-source.ts`
- `M scripts/apply-roman-labels.ts`
- `M scripts/apply-s19-decisions.ts`
- `M scripts/build-review-package.ts`
- `M scripts/delete-questions.ts`
- `M scripts/fix-fbq-09015.ts`
- `M scripts/release-gate.ts`
- `M scripts/tutor-student-simulation-live.ts`
- `M scripts/verify-questionbank-sync.ts`
- `M src/server/db/backup.ts`
- `M src/server/db/connection.ts`
- `M src/server/quality/release-gate.ts`
- `M src/server/quality/release-gates.ts`

### 未追蹤／新增檔案（7 份，含本報告）
- `?? src/server/db/cli-database-path.ts`
- `?? tests/release-assurance-p0-p1.test.ts`
- `?? docs/sprint-operational-hardening-2026-12-25.md`（本報告）
- `?? docs/release-assurance-remediation-2026-12-25.md`（保留前輪報告）
- `?? docs/release-deployment-production-verification-2026-12-25.md`（保留前輪報告）
- `?? docs/release-gate-2026-12-25T02-54-53-536Z.json`（保留前輪輸出）
- `?? docs/release-gate-2026-12-25T02-54-53-536Z.md`（保留前輪輸出）
