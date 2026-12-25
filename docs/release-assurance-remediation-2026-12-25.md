# AI History Platform — Release Assurance & Remaining Remediation Report

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**分支 / HEAD / `origin/main`：** `main` / `2af233732305b854323d37be4c03051658250d13`  
**前序已部署基線：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（Cloud Build：`80c0aa6a-b31e-4207-958f-6bcef816bcfe`；Rollback Revision：`history-self-study-00161-rx2`）  
**本輪範圍聲明：** 未執行 commit、push、deploy、正式資料庫寫入、持久 migration 或新增付費 AI 呼叫。依擁有者決定，**教師評分校準**與 **xAI API Key 輪替**均**不列作本輪阻塞項目**（但如實記錄教師評分校準狀態為 `NOT_CALIBRATED`）。

---

## A. Executive Verdict

**`READY FOR AI VERIFICATION`**

**明確區分三類證據狀態：**
1. **軟體測試通過：** `typecheck`、`lint`、`build`、`verify:build`、全套隔離 Vitest（209 通過＋1 整檔跳過／3,098 通過、72 跳過、0 失敗）、Playwright（4/4）與所有匿名正式環境 HTTP 負向檢查全數通過。
2. **AI 評測通過：** 既有授權小樣本評測（DeepSeek＋Grok 雙模型 MCQ 交叉查核、Vertex AI Vision OCR 4/4、DeepSeek 發佈後 4 題零照抄零洩題）已記錄，累計費用約 **`$0.2073 / $2.00 USD`**。
3. **教師評分校準尚未進行：** 真實教師批改樣本數仍為 `0/30`（`NOT_CALIBRATED`）；依擁有者決定，不屬本輪阻塞條件，但不得將 AI 評分宣稱為教師等效。

> 本判決**不代表**正式學生試行或全校發布批准。

---

## B. Completed Remediation

| 原問題 | Root Cause | 修改檔案 | 修改內容 | 測試證據 | 是否已在 Production 驗證 |
|---|---|---|---|---|---|
| **P0 測試環境可能誤開預設 `data/app.db`** | `openDatabase()` 無測試環境預設路徑防護 | `src/server/db/connection.ts` | 新增 `DatabasePathIsolationError` 與 `assertNotDefaultDatabaseInTest()`：當 `VITEST==="true"` 或 `NODE_ENV==="test"` 且未顯式授權時，拒絕以讀寫模式開啟 `data/app.db` | `tests/release-assurance-p0-p1.test.ts`（2/2） | 不適用（本機防護，未部署） |
| **P0 `release:gate` 默默退回預設 `data/app.db`** | `scripts/release-gate.ts` 於未提供 `--database` 時直接退回 `path.join(repo, "data", "app.db")` | `scripts/release-gate.ts` | 改為必須明確提供 `--database` 或 `APP_DATABASE_PATH`，否則 **fail-closed 拋錯退出（exit 1）** | 實測未指定參數時 `RG_FAIL_CLOSED_EXIT=1`；指定暫存 DB 時 `RG_ISO_EXIT=0` | 不適用（CLI，未部署） |
| **P0 Release Gate 缺乏 `BLOCKED`/`NOT_RUN`/`NOT_APPLICABLE` 狀態與中繼資料** | 僅有 5 種狀態，且 `ai-marking-calibration` 固定為阻塞性的 `INSUFFICIENT_EVIDENCE` | `src/server/quality/release-gates.ts`、`src/server/quality/release-gate.ts`、`scripts/release-gate.ts` | 向後相容擴充 `GATE_STATUSES`（含 `BLOCKED`／`NOT_RUN`／`NOT_APPLICABLE`）；保留 `ai-marking-calibration` 真實 `0/30` 與 `NOT_CALIBRATED` 文字，狀態改為非阻塞之 `NOT_APPLICABLE`；新增 `evaluationMeta`（`evaluatedAt`、`commitSha`、`goldenDatasetVersion`、`goldenFixtureCount`） | `tests/release-assurance-p0-p1.test.ts`（2/2）與 `tests/release-gate.test.ts`（17/17） | 不適用（未部署） |
| **P1 缺乏 PDPO payload、Session 過期、版權真實性分離與 Backup/Restore 整合演練測試** | 既有測試分散，缺端對端隔離演練 | `tests/release-assurance-p0-p1.test.ts`（新增） | 新增 8 項隔離整合測試：DB 隔離、release-gate 唯讀／`NOT_APPLICABLE`、AI prompt 無 PII、過期 cookie 立即失效、6 種 `sourceAuthenticity` 狀態分離、SQLite `backupNow()` `ifGenerationMatch` ＋ `restoreOnStartup()` ＋ `PRAGMA quick_check === "ok"` 完整演練 | `tests/release-assurance-p0-p1.test.ts`（**8/8 PASS**） | 部分已於正式環境確認（真實性標籤、無 `reviewerNote`、匿名 401） |

> 註：其他既有未追蹤／歷史報告與 `scripts/` 盤點結果顯示，除了 `scripts/release-gate.ts` 外，仍有部分維運 CLI（例如 `apply-content-improvement-flags.ts`、`build-review-package.ts`、`verify-questionbank-sync.ts`、`tutor-student-simulation-live.ts`）保留 `--database` 預設值 `data/app.db` 供維運人員於受控環境使用；本輪未改動這些非本次目標的維運腳本，但已完整盤點紀錄。

---

## C. Database Safety

- **本輪是否開啟原始 `data/app.db`：** **否（0 次）**。
- **本輪是否修改原始 `data/app.db`／`-wal`／`-shm`：** **否**。全程中繼資料保持完全不變：
  - `data/app.db`：`31,006,720 bytes`，`12/25/2026 09:44:58`
  - `data/app.db-wal`：`0 bytes`，`12/25/2026 09:45:04`
  - `data/app.db-shm`：`32,768 bytes`，`12/25/2026 10:54:53`（前輪 `release-gate.ts` 產生；本輪修正後已確認不會再觸及）
- **Temporary DB 隔離：** 本輪所有 Vitest、Playwright 與 `release:gate` 驗證皆使用 `%TEMP%` 獨立暫存 SQLite（顯式指定 `APP_DATABASE_PATH` 與 `UI_TEST_SOURCE_DB`），完成後清除暫存目錄。
- **既有 B-tree 損壞事故進度：** 事前已知 `PRAGMA quick_check` 錯誤（`Tree 24 page 24 cell 0: 2nd reference to page 7335`）維持未觸碰、未修復狀態，待另行授權唯讀鑑證複本比對。

---

## D. Deployment Evidence

- **Git Commit（`HEAD` / `origin/main`）：** `2af233732305b854323d37be4c03051658250d13`
- **前序已知 Cloud Build / Revision：** `80c0aa6a-b31e-4207-958f-6bcef816bcfe` / `history-self-study-00161-rx2`（`553eff5`）
- **新 Cloud Build ID / Image Digest / 新 Cloud Run Revision / Traffic 分配：** **BLOCKED** — 本機 `gcloud auth print-access-token` 因代理憑證更新失敗（`SSLCertVerificationError: unable to get local issuer certificate`），嚴格遵守不繞過 TLS／SSL 驗證原則，故無法在本機取得基礎設施鏈 ID。
- **正式環境功能與健康狀態（實測確認）：**
  - `GET /api/health` → `HTTP 200`（`private, no-store, max-age=0, must-revalidate`）
  - 匿名 `GET /` → `HTTP 307`（導向登入）
  - 匿名 `GET /api/teacher/analytics`、`GET /api/admin/system/overview`、`GET /api/records`、`GET /api/dbq/prompts/dbq_e006807331104ae3`、`GET /api/dbq/prompts/dbq_6c55e5f92a894591` → 全數 **`HTTP 401`**（`private, no-store`）
  - 前輪瀏覽器已證實 `dbq_e006807331104ae3` 實際渲染 `2af2337` 之「威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）」與分離聲明，且無 `reviewerNote`。

---

## E. PDPO / Copyright / Provenance

### PDPO 資料盤點與保護狀態

| 資料類型 | 存放／傳送路徑 | 技術保護 | 待確認事項（`OWNER / POLICY DECISION`） |
|---|---|---|---|
| 學生帳戶與班別名冊 | SQLite `learners`／`roster_students`；Google OAuth | HMAC-SHA256 HttpOnly cookie、每次讀取 `revalidateSessionUser()` 重判角色、過期立即失效 | 畢業／離校後帳戶保留期限 |
| 作答與學習紀錄 | SQLite `attempts`／`dbq_*`／`essay_*` | 伺服器端 `learnerId` 擁有權檢查（`authz-negative.test.ts` 286/286） | 學生要求刪除個人紀錄之正式作業流程 |
| 外部 AI Payload | DeepSeek／Vertex AI | 已測試 `buildUserPrompt()`／`buildGradingPrompt()` **不含電郵／姓名／班別** | 供應商端資料保留條款之校內私隱聲明 |
| 備份檔（GCS） | `BACKUP_BUCKET`（gzip 快照＋`ifGenerationMatch`） | 防止舊實例覆蓋新備份；還原前執行 `PRAGMA quick_check` | 刪除個別學生紀錄後既有歷史備份之過期輪替期限 |
| 稽核／用量日誌 | `ai_operations`／`release-gate` | 保留期自動清理（`/api/health` 顯示 `ai-operation-retention` 定期執行） | 校內 PDPO 稽核保存年數 |

> **聲明：** 技術防護不等同完整法律合規，本報告**不宣稱**平台已完全符合 PDPO。

### 版權、史料來源與 AI 重建分類

- 已支援並測試 6 種獨立狀態：`verified-archival-source`、`verified-published-source`、`verified-textbook-adaptation`、`ai-reconstruction`、`unverified`（UI：`待核實史料`）、`rejected`（UI：`已退回素材`）。
- 原圖 URL 永不被譯註覆蓋；OCR 結果不會被當作原始史料證據；譯註正確不會將 `ai-reconstruction` 或 `unverified` 升級為已核實史料。
- 兩則線上 DBQ（`dbq_e006807331104ae3`、`dbq_6c55e5f92a894591`）維持 `待核實史料` 標籤，其版權授權／館藏號仍須獨立核對（**不自動改成已驗證**）。

---

## F. Test Results（全數於隔離 `%TEMP%` DB 執行）

| Test | Result | Evidence | Limitation |
|---|---|---|---|
| `npm run typecheck` | **PASS** | `TYPECHECK=0`（0 錯誤） | — |
| `npm run lint` | **PASS** | `LINT=0`（0 錯誤、1 既有警告 `scripts/verify-questionbank-sync.ts:29:8`） | — |
| `npm run build` | **PASS** | `BUILD=0`（56/56 dynamic routes，清除 OneDrive ReadOnly 後通過） | 1 既有 Turbopack `backup.ts` 動態路徑警告 |
| `npm run verify:build` | **PASS** | `VERIFY_BUILD=0`（0 預渲染頁面） | — |
| `tests/release-assurance-p0-p1.test.ts` | **PASS** | **8/8 通過**（DB 隔離、release-gate 唯讀、`NOT_APPLICABLE`、PDPO prompt、過期 session、6 種真實性分離、`backupNow`/`ifGenerationMatch`/`restoreOnStartup`＋`quick_check`） | Mock GCS，非真實雲端 bucket |
| `npm test`（全套 Vitest，隔離暫存 DB） | **PASS（含跳過）** | **209 通過＋1 整檔跳過（210 檔）；3,098 通過、72 跳過、0 失敗**（22.56s） | 72 跳過項目需真實已匯入教材 DB（未計作 passed） |
| `scripts/release-gate.ts`（無指定 DB） | **PASS（fail-closed）** | `RG_FAIL_CLOSED_EXIT=1`（拒絕預設 `data/app.db`） | — |
| `scripts/release-gate.ts`（隔離空白 DB） | **PASS** | `RG_ISO_EXIT=0`；`ai-marking-calibration` = `NOT_APPLICABLE`（`0/30`，`NOT_CALIBRATED`） | 空白 DB 無題目故題庫類閘門呈 `INSUFFICIENT_EVIDENCE` |
| Playwright `tests/ui/remediation-journeys.spec.ts` | **PASS** | **4/4 通過**（9.8s，Chromium，含 `375×812` 手機版面） | 使用 `page.route` 模擬 DBQ 資料與隔離 DB |
| Production 匿名 HTTP 負向測試 | **PASS** | `/` `307`、`/api/health` `200`、其餘 5 個受保護 API 皆 `401`（`no-store`） | — |
| Cloud Build / Cloud Run 基礎設施查詢 | **BLOCKED** | 本機 `gcloud` SSL 憑證更新失敗（未繞過 TLS） | 需於無代理攔截環境或 GCP Console 補錄 |
| 真實教師人工批改評分校準 | **NOT APPLICABLE（本輪排除）** | 真實狀態仍為 `0/30`（`NOT_CALIBRATED`） | 不屬本輪阻塞條件，但不得宣稱教師等效 |

---

## G. AI Evaluation

本輪未新增付費 AI 呼叫（花費 **`$0.0000 USD`**）。沿用前輪已驗證之真實 AI 評測帳本：

- 累計估算費用：約 **`$0.2073 / $2.0000 USD`**（剩餘約 **`$1.7927 USD`**）
  - Grok（`grok-4.20-0309-non-reasoning`）＋ DeepSeek（`deepseek-flash`）：Part A（18 合成題，13/13 缺陷召回、2 誤報）與 Part B（12 即時題）；發佈後 DeepSeek 另測 4 題零照抄零洩題（`$0.0027`）
  - Vertex AI Vision（`gemini-3.8-flash`）：4 張正式環境漫畫截圖 **4/4 PASS**（`$0.0038`）
- **限制：** 上述屬工程與語意診斷樣本，**不可稱為教師評分校準**，亦不可推論全學科統計泛化。

---

## H. Remaining Risks

*(依擁有者範圍決定，已排除「教師評分校準」及「xAI API Key 輪替」作為本輪阻塞項目)*

1. **SQLite 單實例架構限制：** Cloud Run 設為 `max-instances=1` 搭配 `/tmp` SQLite＋GCS 備份；**不具備多實例高可用（HA）**，長期全校規模仍須評估遷移至 managed PostgreSQL（Cloud SQL）＋ GCS。
2. **Cloud Build New Build ID / Image Digest / 新 Revision ID 尚未補錄**（受本機 `gcloud` 代理 SSL 憑證限制）。
3. **本機 `data/app.db` 既有 B-tree 損壞**（`Tree 24 page 24 cell 0`）仍待獨立唯讀複本鑑證。
4. **部分歷史維運 CLI 腳本仍保留 `--database` 預設值 `data/app.db`**，後續可視需要逐一改為必須顯式指定。
5. **PDPO 保留／刪除期限政策與部分 DBQ 圖片版權／典藏查核**仍待擁有者與學校政策確認。
6. **測試與部署證據檔（`docs/release-evidence-2026-10-19.json` 等）已超過 14 天上限**（`release:gate` 正確發出 `WARN`）。

---

## I. Git Status（無 commit / push / deploy，完整保留現有工作）

- **修改檔案（4 份）：**
  - `M scripts/release-gate.ts`（強制明確指定 DB 路徑、支援新狀態標籤、輸出 `evaluationMeta`）
  - `M src/server/db/connection.ts`（新增測試環境預設 DB 隔離防護 `assertNotDefaultDatabaseInTest`）
  - `M src/server/quality/release-gate.ts`（`ai-marking-calibration` 誠實標記 `NOT_APPLICABLE`／`NOT_CALIBRATED`、加入 `evaluationMeta`）
  - `M src/server/quality/release-gates.ts`（擴充 `BLOCKED`／`NOT_RUN`／`NOT_APPLICABLE`）
- **新增檔案（2 份）：**
  - `?? tests/release-assurance-p0-p1.test.ts`（8 項 P0/P1 隔離驗證與還原演練測試）
  - `?? docs/release-assurance-remediation-2026-12-25.md`（本報告）
- **保留之既有未追蹤檔案（3 份，未更動）：**
  - `?? docs/release-deployment-production-verification-2026-12-25.md`
  - `?? docs/release-gate-2026-12-25T02-54-53-536Z.json`
  - `?? docs/release-gate-2026-12-25T02-54-53-536Z.md`

---

## J. Next Decision

1. **已完成之技術修正：** SQLite 測試路徑 fail-closed 隔離防護、`release-gate.ts` 拒絕預設 DB、`release-gate` 狀態分類與 `evaluationMeta` 誠實呈報、PDPO/Session/真實性分離與 `backupNow`/`restoreOnStartup` 完整隔離演練測試（8/8）。
2. **已確認之正式環境證據：** `/api/health` 200、匿名負向 API 全數 401 `no-store`、兩則線上 DBQ 桌面／燈箱／手機版面與分離聲明正常、無 `reviewerNote` 洩漏。
3. **需擁有者決策事項：**
   - 是否授權將本輪 4 個修改檔＋`tests/release-assurance-p0-p1.test.ts` 提交推送並部署；
   - 於 GCP Console 補錄 `2af2337` 之 Build ID / Image Digest / Revision ID；
   - 核定 PDPO 學生資料保留／刪除年限、歷史圖片版權查核清單，以及未來遷移 Cloud SQL 時程；
   - 是否授權建立 `data/app.db` 獨立唯讀複本進行損壞鑑證。
4. **下一階段準備度：** 技術上已具備進入「受控提交並補齊最新 CI/Deploy 證據檔」之條件，維持 **`READY FOR AI VERIFICATION`**。
