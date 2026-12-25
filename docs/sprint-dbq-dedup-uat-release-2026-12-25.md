# Sprint 報告 — DBQ 譯註去重、全流程質素審核、Antigravity Browser 實機 UAT 與有條件發布

**日期：** 2026-12-25  
**Repository：** https://github.com/ipwh/ai-history-platform  
**正式環境：** https://history-self-study-4sija7xvrq-df.a.run.app  
**前序已部署基線 Commit：** `2af233732305b854323d37be4c03051658250d13`（前序 rollback 基線：`553eff5afce1d9e0e7716fb0868ee75418f1748e` / Cloud Build `80c0aa6a-b31e-4207-958f-6bcef816bcfe` / Cloud Run Revision `history-self-study-00161-rx2`）  
**本次推送 Commit SHA：** `54ded28947c623169c9602c450908826d32ee03b`（`main` → `origin/main`，80 檔選擇性提交，無強制推送）

---

## 1. Executive Verdict（總體判決）

> **結論：`READY FOR AI VERIFICATION`（程式與本機實機 UAT 全數通過；正式環境部署確認目前為 `BLOCKED`）**

- **程式碼與本機驗證：** **PASS**。DBQ 翻譯重複問題已完成五層根因修正並於本機真實 Antigravity Browser 確認 `League of Nations`、`國際聯盟`、`CHINA`、`中國`、`Valtman'78` 皆精確出現 **1 次**；同時由實機 UAT 捕獲並修補了 `/login?denied=admin` 無限 307 重導向迴圈（`ERR_TOO_MANY_REDIRECTS`）及 `tests/tutor-topic-scope-regression.test.ts` 在未設 `APP_DATABASE_PATH` 時的 CI 隔離缺口。
- **正式環境部署確認：** **`BLOCKED`**。`54ded28` 已成功推送至 `origin/main`，但本機 `gcloud` CLI 受學校代理 SSL 憑證驗證阻擋（`SSLCertVerificationError _ssl.c:1087`；依規定不繞過 TLS/SSL）。截至 `2026-12-25T05:38:10Z`，透過 `/api/health` 與全新正式環境瀏覽器檢查確認，正式站**仍執行前序版本 `2af2337`**（`materialsAutoImport.startedAt` 為 `2026-12-25T05:29:18.623Z`，無新 `data-testid`，譯註出現次數仍為 **2 次**）。**不得宣稱 `54ded28` 已在正式環境生效**，須於 Cloud Build 主控台確認建置完成後再補跑正式站複驗。
- **教師評分校準：** 依擁有者決定維持真實狀態 **`NOT_CALIBRATED (0/30)`**，本輪不列為發布阻塞項。
- **xAI API Key 輪替：** 依擁有者決定不列入本輪工作或阻塞項。
- **原始本機資料庫保護：** `data/app.db`、`data/app.db-shm`、`data/app.db-wal` 全程未被開啟、複製、修改、遷移或修復。

---

## 2. 修改檔案與根因摘要

### 2.1 DBQ 翻譯重複問題（五層根因修正）
- **根因：**
  1. `src/components/DbqWorkbenchView.tsx` 在來源卡片與燈箱（lightbox）同時渲染 `src.imageTextTranslation` 及 `src.imageTextCallouts`，造成每個標籤顯示兩次。
  2. `src/lib/dbq-source-display.ts` 之 `applyCuratedDbqImageTranslations()` 在 `objectLocation` 不同時直接追加新 callout，未覆蓋舊的同詞非人工項目。
  3. `src/server/services/dbq-generator.ts` 之 `backfillMissingImageTextTranslations()` 在結構化 `callouts` 已存在時，仍同時保存冗餘的原始 LLM `translation` 散文。
- **修正：**
  - [dbq-source-display.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/lib/dbq-source-display.ts)：新增單一資料來源函式 `resolveDbqImageTranslationDisplay()`（按 `originalText + objectLocation` 去重，優先序 `manual > curated > vision-model`，保留不同位置項目，並過濾 `imageTextTranslation` 中已被 callout 覆蓋的重複行）；更新 `applyCuratedDbqImageTranslations()` 取代同詞非 `manual` 舊 callout 並重組 `imageTextTranslation`。
  - [DbqWorkbenchView.tsx](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/components/DbqWorkbenchView.tsx)：來源卡片（`data-testid="dbq-translation-box-${src.label}"`）與燈箱（`data-testid="dbq-lightbox-translation-box"`）統一改用 `resolveDbqImageTranslationDisplay(src)`，每個標籤僅渲染一次。
  - [dbq-generator.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/services/dbq-generator.ts)：存在結構化 `callouts` 時由 `nextCallouts` 推導 `imageTextTranslation`；同步收斂 Vision 系統提示以結構化 `callouts` 為主輸出。
  - [dbq-image-translation-quality.test.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/tests/dbq-image-translation-quality.test.ts)：新增 3 項去重回歸測試（共 **15/15 PASS**）。
  - [remediation-journeys.spec.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/tests/ui/remediation-journeys.spec.ts)：強化斷言要求來源卡片與燈箱內 `League of Nations`、`國際聯盟`、`CHINA`、`中國` 精確計數 **= 1**（**4/4 PASS**）。

### 2.2 本機實機 UAT 捕獲：`/login?denied=admin` 無限重導向迴圈
- **根因：** [page.tsx](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/app/login/page.tsx#L39) 原僅檢查 `if (user && params.denied !== "teacher")`，遺漏 `params.denied !== "admin"`，導致已登入之學生（`S1`）或教師（`T2`、`T4`）進入 `/admin` 後被導向 `/login?denied=admin&next=%2Fadmin`，又被立即 307 導回 `/admin`，形成 `net::ERR_TOO_MANY_REDIRECTS`。
- **修正：** 補上 `&& params.denied !== "admin"`，並新增 [login-denied-redirect.test.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/tests/login-denied-redirect.test.ts)（**3/3 PASS**）。

### 2.3 Cloud Build `quality-gate` 隔離修補
- **根因：** 以未設 `APP_DATABASE_PATH` 執行全套 `npm test`（模擬 Cloud Build `quality-gate`）時，[tutor-topic-scope-regression.test.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/tests/tutor-topic-scope-regression.test.ts) 8 項 `findTutorGrounding()` 測試失敗回傳 `topicId: null`（因內部呼叫 `getDb()` 觸發 `DatabasePathIsolationError`，被外層 `catch` 吞掉）。
- **修正：** 於 `beforeAll` 呼叫 `freshTestDatabasePath("tutor-topic-scope-regression")` 建立獨立空暫存 SQLite（不加入合成段落、不放寬斷言、不移除 `DatabasePathIsolationError`），單檔 **31/31 PASS**，全套 217/217 檔案通過。

### 2.4 一併提交之前序硬化與稽核成果（保留既有工作）
- **42 支資料庫 CLI Fail-Closed 硬化：** 統一採用 `resolveExplicitDatabasePath()` / `readCliDatabaseFlag()`（[cli-database-path.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/db/cli-database-path.ts)），全數負向與對抗測試通過。
- **正式環境啟動資料庫路徑安全：** `src/server/config.ts`、`src/server/db/connection.ts`、`src/instrumentation.ts`（`ProductionDatabasePathRequiredError`，放行 `phase-production-build`）。
- **UI 測試伺服器隔離：** `tests/ui/run-server.mjs` 移除退回 `data/app.db` 之預設路徑。
- **快照隱私保護：** `scripts/export-production-snapshot.ts` 預設匿名化匯出，保留個資須明確 `--include-personal-data --owner-email`。
- **備份／還原失敗模式：** `src/server/db/backup.ts` 校驗 `x-backup-sha256`、`x-goog-hash` MD5 與 generation（Mock GCS 8/8 PASS；真實 GCS 整合測試維持 `BLOCKED`）。
- **學伴檢索測試恢復：** 版本化合成夾具 `tests/fixtures/tutor-retrieval-fixture-db.ts`（`v1-2026-12-25`），4 個測試檔共 111/111 PASS；僅 `tests/materials-parsers.test.ts` 4 項受版權限制 DOCX 測試維持 skipped（`BLOCKED`）。
- **證據來源追蹤：** `src/server/quality/evidence-provenance.ts`、`src/server/quality/evidence-collector.ts`、`src/server/quality/release-gate.ts`、`src/server/quality/release-gates.ts`。

---

## 3. MCQ 與 DBQ 全流程質素審核（嚴格區分三層證據）

| 證據層級 | MCQ 審核結果 | DBQ 審核結果 | 狀態 |
|---|---|---|---|
| **1. 確定性測試（Deterministic）** | 品質相關 11 檔 Vitest 184/184 PASS；`tests/tutor-topic-scope-regression.test.ts` 31/31 PASS；字數、年份、別名、選項重疊與決定矩陣皆由確定性程式把關。 | `npm run dbq:eval` **8/8 PASS**、`npm run essay:eval` **8/8 PASS**；`tests/dbq-image-translation-quality.test.ts` **15/15 PASS**。 | **PASS** |
| **2. 真實 AI 模型評測（Live AI）** | DeepSeek（`deepseek-flash`）2 題小樣本：`uat-j1`（33 字）與 `uat-s1`（39 字）均 `detStatus: "pass"`，並觸發 `answer-not-in-material` / `unsupported-causation` 警告，最終皆維持 `finalStatus: "pending-verification"`、`autoPublish: false`（零 DB 寫入）。 | 本輪未重複付費 Vertex AI OCR；沿用前輪已驗證之 `gemini-3.8-flash` 4/4 PASS（`$0.0038 USD`）結果（不代表大規模漫畫 OCR 基準達標）。 | **PASS（小樣本）** |
| **3. 教師人工校準（Human Validation）** | 無真實教師標註樣本。 | 無真實教師批改 DBQ／Essay 樣本，維持 **`NOT_CALIBRATED (0/30)`**。 | **NOT_CALIBRATED（依決定不作阻塞）** |

> 確定性測試與 AI 模型評測通過，不等同教師評分校準或真實學生學習成效已獲驗證。

---

## 4. 完整自動化測試結果（全部於 `login/page.tsx` 與 `tutor-topic-scope-regression.test.ts` 修補後執行）

| 命令 | 環境／DB 隔離 | Exit Code | 結果 | 備註 |
|---|---|---|---|---|
| `npx vitest run tests/tutor-topic-scope-regression.test.ts` | 未設 `APP_DATABASE_PATH`（內部建立空暫存 DB） | `0` | **31 passed / 31** | 修補 CI 隔離缺口 |
| `npx vitest run tests/login-denied-redirect.test.ts` | 單元 mock | `0` | **3 passed / 3** | 覆蓋 `denied=admin`、`denied=teacher`、正常登入重導 |
| `npm run typecheck` | — | `0` | **PASS** | 0 errors |
| `npm run lint` | — | `0` | **PASS** | 0 errors, 0 warnings |
| `npm run build` | Turbopack 56/56 動態路由 | `0` | **PASS** | 僅既有 `backup.ts:524` `statSync` tracing warning |
| `npm run verify:build` | — | `0` | **PASS** | 0 prerendered |
| `npm test` | **未設 `APP_DATABASE_PATH`**（與 Cloud Build `quality-gate` 一致） | `0` | **217/217 檔通過；3,213 passed｜4 skipped｜0 failed**（66.43s） | 4 skipped 為 `tests/materials-parsers.test.ts` 受版權限制 DOCX（**`BLOCKED`**，絕不計作 PASS） |
| `npx playwright test tests/ui/remediation-journeys.spec.ts` | 獨立遷移之 `%TEMP%\hp-pw-login-verify\source.db`（已清除） | `0` | **4 passed / 4**（6.9s） | 含雙 DBQ 精確計數 = 1、`/records`、401 隔離、手機版無 `reviewerNote` 洩漏 |

---

## 5. Antigravity Browser 實機 UAT 證據

### 5.1 本機隔離環境實機 UAT（`http://127.0.0.1:3102` 經暫存代理 `http://127.0.0.1:3103`，未修改倉庫認證碼）
- **主機驗證 Origins（`BROWSER_HOST_FACTS`）：** `http://127.0.0.1:3102`, `http://127.0.0.1:3103`（`blocked_origins: none`）
- **主機驗證截圖（僅引用 `BROWSER_HOST_FACTS` 列出之路徑）：**
  - 首輪全角色 UAT 結尾截圖：`C:/Users/steve/.gemini/antigravity/brain/6523b0d7-6af4-4d0e-9943-278f5a8ad7c3/browser_evidence/988ba34b-931e-4259-89d9-cf9ae1b80c31/final_step_58.png`
  - `/admin` 拒絕存取修補複驗截圖：`C:/Users/steve/.gemini/antigravity/brain/6523b0d7-6af4-4d0e-9943-278f5a8ad7c3/browser_evidence/988ba34b-931e-4259-89d9-cf9ae1b80c31/final_step_73.png`
- **角色結果（`S1`–`S6`、`T1`–`T4`）：**
  - **`S1`（中一 `1A`）：PASS**
    - `dbq_e006807331104ae3` 來源卡片及燈箱：`League of Nations` = **1**、`國際聯盟` = **1**、`橄欖枝` = **1**、`樹幹` = **1**；來源 B 顯示 AI 創作提示且無 `reviewerNote` 洩漏。
    - `dbq_6c55e5f92a894591` 來源卡片及燈箱：`CHINA` = **1**、`中國` = **1**、`Valtman'78` = **1**（有空格 `Valtman '78` = 0）；無 `reviewerNote` 洩漏。
    - 練習 `topic-9`：Q1 故意選錯（`《南京條約》`）顯示完整錯題回饋、參考答案 `《凡爾賽條約》`、解釋、知識點與教材來源；Q2 答對；`/records` 顯示 1 次練習、答對 1、答錯 1、準確率 50%。
    - 權限隔離：`/teacher/dbq`、`/teacher/review` 導向 `/login?denied=teacher` 並顯示拒絕警告；`/api/teacher/analytics` 回傳 **HTTP 403**；修補後 `/admin` 導向 `/login?denied=admin&next=%2Fadmin`（**HTTP 200**，顯示管理員端拒絕警告，零 `ERR_TOO_MANY_REDIRECTS`）。
    - *備註：* 直接訪問 `/topics/topic-9` 回傳 404（正常入口為首頁展開課題進入 `/practice/<sessionId>`）。
  - **`S2`（2A）、`S3`（3A）、`S5`（5A）、`S6`（6A）：PASS**（首頁 HTTP 200 正常載入）。
  - **`S4`（4A 高中）：PASS**（首頁 HTTP 200、`dbq_e006807331104ae3` 正常、`/teacher/dbq` 被拒導回 `/login?denied=teacher`）。
  - **`T1`（管理員）：PASS**（`/teacher/dbq` 可見全部 3 個 UAT DBQ 含草稿 `UAT 草稿：待教師審核的 DBQ`、`/teacher/review` 及 `/admin` 皆 HTTP 200 正常）。
  - **`T2`（教師）、`T3`（審核者）、`T4`（DBQ 教師）：PASS**（`/teacher/dbq` 及 `/teacher/review` 皆 HTTP 200；修補後 `T2` 與 `T4` 進入 `/admin` 皆正常回傳 HTTP 200 `/login?denied=admin&next=%2Fadmin` 並顯示拒絕警告）。
- 測試完成後已終止兩個本機背景行程（3102 與 3103）並刪除 `%TEMP%\hp-agy-uat-live`。

### 5.2 正式環境推送後唯讀驗收（`https://history-self-study-4sija7xvrq-df.a.run.app`）
- **匿名負向 API 檢查（`NODE_USE_SYSTEM_CA=1`）：**
  - `GET /api/health` → **200**（`ok: true`, `materialsAutoImport.startedAt: "2026-12-25T05:29:18.623Z"`）
  - `GET /` → **307** → `/login?next=%2F`
  - `GET /api/teacher/analytics`、`GET /api/admin/system/overview`、`GET /api/records`、`GET /api/dbq/prompts/dbq_e006807331104ae3` → 全部 **401**（`Cache-Control: private, no-store, max-age=0, must-revalidate`）
- **主機驗證 Origins（`BROWSER_HOST_FACTS`）：** `https://history-self-study-4sija7xvrq-df.a.run.app`（`blocked_origins: none`）
- **主機驗證截圖：** `C:/Users/steve/.gemini/antigravity/brain/6523b0d7-6af4-4d0e-9943-278f5a8ad7c3/browser_evidence/c3806411-7e74-46e0-a6a4-04e5116b4137/final_step_14.png`
- **實測狀態（已登入管理員 `ipwh@pochiu.edu.hk`）：**
  - `/dbq/dbq_e006807331104ae3`（200）：無 `data-testid`；`League of Nations` = **2**、`國際聯盟` = **2**；無 `reviewerNote` 洩漏。
  - `/dbq/dbq_6c55e5f92a894591`（200）：無 `data-testid`；`CHINA` = **2**、`中國` = **2**、`Valtman'78` = **2**；無 `reviewerNote` 洩漏。
  - `/teacher/dbq`（200）：正常渲染，無 JS/HTTP 4xx/5xx 錯誤。
  - `/login`（200）：因已登入而導回 `/`。
- **判讀：** **明確證實截至 `05:38:10Z` 正式環境仍執行前序版本 `2af2337`，尚未切換至 `54ded28`。**

---

## 6. AI 費用帳本（總預算上限：USD 2.00）

| 階段／供應商 | 模型 | 呼叫數 | 預估費用（USD） |
|---|---|---|---|
| 同日較早授權評測 — Grok + DeepSeek（2 輪） | `grok-4.20-0309-non-reasoning` + `deepseek-flash` | 55 | `~$0.2008` |
| 同日較早授權評測 — Vertex AI Vision OCR | `gemini-3.8-flash` | 4（5,776 / 692 tokens） | `~$0.0038` |
| 前序發佈評測 — DeepSeek | `deepseek-flash` | 2（6,563 / 825 tokens） | `$0.0027` |
| 本輪小樣本核查 — DeepSeek（`uat-j1` + `uat-s1`） | `deepseek-flash` | 2（token 欄位回傳 0，保守估算） | `~$0.0010` |
| **累計總計（保守估算）** | — | **63** | **`~$0.2083` / `$2.0000`（剩餘約 `$1.7917`）** |

---

## 7. Git SHA 與選擇性暫存清單

- **Branch：** `main`
- **Commit SHA：** **`54ded28947c623169c9602c450908826d32ee03b`**（`2af2337..54ded28`，`PUSH_EXIT=0`）
- **變更統計：** 80 檔（60 modified + 20 new），`5,991 insertions(+), 250 deletions(-)`；提交前秘密掃描（`DIFF_SECRET_SCAN_CLEAN`、`UNTRACKED_SECRET_SCAN_CLEAN`）零命中，無 `data/app.db*`、`.env*` 或暫存檔。
- **範圍：** 42 支 `scripts/*.ts`、10 支 `src/**` 修改 + 3 支新增（`cli-database-path.ts`、`evidence-collector.ts`、`evidence-provenance.ts`）、8 支 `tests/**` 修改 + 9 支新增（含 `login-denied-redirect.test.ts`、`tutor-retrieval-fixture-db.ts`、`cli-database-isolation.test.ts` 等）、8 份 `docs/*.md|json` 既有稽核報告。
- **本報告檔案：** `docs/sprint-dbq-dedup-uat-release-2026-12-25.md`（於推送後建立，尚未提交）。

---

## 8. 部署證據與 Rollback 方案

- **Direct `gcloud` 狀態：** **`BLOCKED`** — `gcloud auth print-access-token` 與 `gcloud builds list` 皆遭學校代理憑證阻擋：`SSLCertVerificationError(1, '[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate (_ssl.c:1087)')`。未繞過 TLS/SSL。
- **Cloud Build 自動部署狀態：** 推送 `54ded28` 後已輪詢 `/api/health` 兩次（約 8 分鐘），`materialsAutoImport.startedAt` 仍為 `2026-12-25T05:29:18.623Z`，且正式站尚未出現 `data-testid` 與去重結果。請擁有者於 GCP Console → Cloud Build 檢查 `54ded28947c623169c9602c450908826d32ee03b` 的建置狀態（或在可正常連線 TLS 的環境執行 `./scripts/deploy-preserving-config.ps1`）。
- **Rollback 指令（如新版本上線後出現回歸，回復至前序已知穩定版 `history-self-study-00161-rx2`）：**
  ```powershell
  gcloud run services update-traffic history-self-study `
    --project pccss-ai-history `
    --region asia-east2 `
    --to-revisions history-self-study-00161-rx2=100
  ```

---

## 9. 剩餘風險與 `data/app.db*` 完整性確認

### 原始本機資料庫未受觸碰
| 檔案 | 大小（bytes） | LastWriteTime |
|---|---|---|
| `data/app.db` | `31,006,720` | `25/12/2026 9:44:58` |
| `data/app.db-shm` | `32,768` | `25/12/2026 10:54:53` |
| `data/app.db-wal` | `0` | `25/12/2026 9:45:04` |

### 剩餘風險／待辦
1. **正式環境部署確認（`BLOCKED`）：** 須於 GCP Console 確認 `54ded28` 之 Cloud Build ID、Image Digest、Cloud Run Revision 與流量切換，隨後於正式站複驗兩個 DBQ 的譯註次數已由 `2` 降為 `1` 及 `/login?denied=admin` 不再重導向迴圈。
2. **真實 GCS 備份／還原整合測試（`BLOCKED`）：** 目前僅完成 Mock GCS 失敗模式測試（8/8 PASS），尚未連接專用測試 bucket。
3. **受版權限制 DOCX parser 測試（`BLOCKED`）：** `tests/materials-parsers.test.ts` 4 項維持 skipped，不計作 PASS。
4. **原始 SQLite B-tree 損毀鑑識：** 本機 `data/app.db` 維持凍結隔離，未執行任何讀取或修復，待另行授權副本鑑識。
5. **教師人工評分校準：** 維持 `NOT_CALIBRATED (0/30)`（依擁有者決定不作本輪阻塞項）。
6. **正式環境真實教材覆核與 PDPO／版權決策：** 合成夾具不可取代正式授權教材驗收。

---

## 10. 正式站真實用家模擬後續修補（2026-12-25 下午追加）

於正式環境（`https://history-self-study-4sija7xvrq-df.a.run.app`）完成 MCQ、填充題（FBQ）、DBQ 與 Essay 四項功能真實用家模擬後，另修補以下 4 項教學與品質缺陷：

1. **MCQ 近重複錯誤選項偵測與出題規則補強（P1）：**
   - [option-quality.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/quality/option-quality.ts)：於 `analyseOptionQuality()` 新增共用前綴 ≥ 8 字或 bigram Dice ≥ 0.70 之近重複錯誤選項警告（`option-duplicate`），攔截實測 Q4 樣式（「和談成功化解各國芥蒂」）。
   - [prompt.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/llm/prompt.ts)：強化規則 16，要求三個錯誤選項採用不同錯誤前提，並禁止只在正確選項重複題幹標籤。
2. **填充題題幹專名洩漏與循環句式攔截（P2）：**
   - [question-quality.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/llm/question-quality.ts)：於 `answerLeakReason()` 攔截填充題答案「≥3 字專名＋歷史類型後綴」（如「塞拉耶佛」→「塞拉耶佛事件」），不誤殺 2 字國名（如「美國革命」）。
   - [prompt.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/llm/prompt.ts)：強化規則 13，禁止題幹重複專名與循環因果。
3. **DBQ 1913《Punch》資產級核實譯註與 AI 示意數據表出處防幻覺（P1）：**
   - [dbq-source-display.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/lib/dbq-source-display.ts)：新增 `CURATED_DBQ_ASSET_TRANSLATIONS`，為 `dbqimg_22b9e01069344050` 補齊 `"The Unspeakable Turk."` 與 `"DEUTSCHLAND UEBER ALLES."` 繁中核實譯註並自動套用至所有引用題組。
   - [dbq-generator.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/server/services/dbq-generator.ts)：新增 `sanitizeAiReconstructionProvenance()`，清理 AI 創作示意數據表的可疑數據集版本號與未來年份（如實測 `Correlates of War 7.0（2026）`），不影響已核實真實史料；同步於生成提示加入禁止規則。
4. **Essay DSE 命題趨勢盲點提醒依時期收斂（P2）：**
   - [history-scaffolds.ts](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/lib/history-scaffolds.ts)：新增 `getScopedDseHotspotTip()`，將 `hs-topic-4` 按題目關鍵字區分為 `1900–1914`、`1919–1939` 及冷戰三個子時期。
   - [EssayWorkbenchView.tsx](file:///d:/OneDrive%20-%20PO%20CHIU%20CATHOLIC%20SECONDARY%20SCHOOL/AI/AI%20History%20Platform/src/components/EssayWorkbenchView.tsx)：改呼叫 `getScopedDseHotspotTip()`，避免 1919–1939 題目混入冷戰或巴爾幹危機提醒。
- **同時完成的正式站資產清理紀錄：**
  - 1957 年 Fritz Behrendt 漫畫已裁切為 `755×608` PNG 上載為 `dbqimg_61d6823e422d40fc`（`dbqmedia_f31315a978614f5f`，`verifiedForStudents: true`），並刪除兩張舊重複截圖資產（`dbqimg_286f4c4dc9444e01`、`dbqimg_2c87d1f523854b54`，皆已 `404`）。
  - 含 Gemini 水印的校本史料庫項目 `dbqmedia_2c8e8386d717407d` 已自 `/teacher/dbq` 移除（阻止日後 AI 選用）；對應個人 AI 題組 `dbq_eaaae135eafe4cfb` 之停用指令（`status: "disabled"`）已提供予擁有者於管理員瀏覽器執行。

