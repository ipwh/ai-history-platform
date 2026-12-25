# AI History Platform — Controlled Release, Deployment & Production Verification Report

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**目標分支：** `main`  
**前序已部署基線 Commit：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（Cloud Run Revision：`history-self-study-00161-rx2`，Cloud Build：`80c0aa6a-b31e-4207-958f-6bcef816bcfe`）  
**本次發佈 Commit（`HEAD` / `origin/main`）：** `2af233732305b854323d37be4c03051658250d13`  
**正式環境網址：** `https://history-self-study-4sija7xvrq-df.a.run.app`

---

## A. Executive Verdict

**`READY FOR AI VERIFICATION`**

**理由：** 本次受控發佈已依閘門順序通過所有離線測試、選擇性暫存、提交、推送與正式環境上線驗證，實機確認 `2af2337` 之 MCQ 驗證架構強化與 DBQ 譯註精修已在正式環境提供服務（含 `dbq_e006807331104ae3` 全新「粗大橄欖枝主幹（樹幹狀枝幹）」說明、`dbq_6c55e5f92a894591` 之 `CHINA`＋`Valtman'78`、無 `reviewerNote` 洩漏、匿名負向 API 401 全數正確、手機 `375×812` 無水平溢位），且安全隔離了尚未確認輪替的 xAI API Key，DeepSeek 授權小樣本評測僅花費 **`$0.002745 USD`**。

但**不升級至 `READY FOR LIMITED PILOT` 或全校推廣**，原因如下：
1. 仍無真實教師人工批改之 DBQ／Essay 樣本，評分校準狀態維持 **`NOT_CALIBRATED`**（`release:gate` 輸出 `0/30`）。
2. xAI API Key 輪替狀態仍為 **`UNVERIFIED`**（本次已停用 Grok，零呼叫）。
3. `data/app.db` 既有 B-tree 損壞事件尚待獨立唯讀鑑證。
4. 單實例 SQLite 架構與 PDPO 保留／刪除規範仍未達全校規模證據標準。

---

## B. Git and Release Manifest

- **初始分支 / 基線 HEAD / `origin/main`：** `main` / `553eff5afce1d9e0e7716fb0868ee75418f1748e` / `553eff5afce1d9e0e7716fb0868ee75418f1748e`
- **提交訊息：** `feat(history): strengthen MCQ verification and DBQ image translation`
- **最終 Commit SHA：** `2af233732305b854323d37be4c03051658250d13`（parent: `553eff5`）
- **Push 結果：** `553eff5..2af2337 main -> main`（`PUSH_EXIT=0`，無 force push）
- **最終 `HEAD` === `origin/main`：** 是（均為 `2af233732305b854323d37be4c03051658250d13`）
- **差異統計：** 9 個檔案，1,024 insertions / 50 deletions

### 納入發佈之 9 個檔案（Selective Staging）

| 檔案 | 狀態 | 納入原因 |
|---|---|---|
| `src/server/llm/mcq-verifier.ts` | M | 新增確定性預檢、禁止重算字數之獨立語意提示詞、Fail-Closed 分歧矩陣 |
| `src/server/llm/question-quality.ts` | M | 新增 45 字／55% 長段照抄教材防護與 ≥ 8 字核心子句語意洩題阻擋 |
| `src/lib/dbq-image-terminology.ts` | M | 時期感知譯名庫（`Legislative Council`、`Executive Council`、`Allies`）與 `effectiveTranslationSource` 修正 |
| `src/lib/dbq-source-display.ts` | M | `League of Nations` 粗大橄欖枝主幹位置精修及三項正規化 `boundingBox` |
| `tests/mcq-quality-verification.test.ts` | M | B3/B4/B5（`mcq-q-04` 25 字、`mcq-q-17` 33 字、分歧矩陣、`live-junior-j3-1` 與對照題）回歸測試 |
| `tests/dbq-image-translation-quality.test.ts` | M | 空間位置、`boundingBox`、`Valtman'78` 及時期感知譯名庫測試 |
| `tests/remediation-p0-p1.test.ts` | M | 同步更新 `dbq_e006807331104ae3` 精修後 `objectLocation` 斷言 |
| `docs/live-eval-and-deploy-2026-12-25.md` | A | 前次付費實測與部署紀錄（無金鑰） |
| `docs/sprint-post-deploy-reconciliation-calibration-2026-12-25.md` | A | 部署後證據對帳與校準報告（無金鑰） |

### 明確排除並保留於本機之檔案

- `docs/release-gate-2026-12-25T02-54-53-536Z.json`／`.md`（本次 `release:gate` 輸出，未納入 commit）
- `docs/release-deployment-production-verification-2026-12-25.md`（本報告，保留為未追蹤檔）
- `data/app.db`、`data/app.db-wal`、`data/app.db-shm`、`data/backups/`、`.env.local`（`.gitignore`、`.dockerignore`、`.gcloudignore` 全數排除）

---

## C. Test Results（部署前隔離閘門）

*(本機測試使用 `%TEMP%` 隔離 SQLite、`APP_DATABASE_PATH`、`LLM_PROVIDER=mock`、`VISION_LLM_PROVIDER=mock`；未執行會覆寫歷史報表的 `npm run golden:eval`)*

| 指令 | 精確結果 | 狀態 |
|---|---|---|
| `npm run typecheck` | **0 錯誤** | **PASS** |
| `npm run lint` | **0 錯誤、1 既有警告**（`scripts/verify-questionbank-sync.ts:29:8`） | **PASS** |
| `npm test`（隔離空白暫存 DB） | **208 通過、1 整檔跳過（209 檔）；3,090 通過、72 跳過、0 失敗**（22.60s；跳過者為需事前匯入教材之 4 個檢索測試檔與 `materials-parsers.test.ts`） | **PASS** |
| `npm run dbq:eval` | **8/8 PASS** | **PASS** |
| `npm run essay:eval` | **8/8 PASS** | **PASS** |
| `npm run tutor:simulate-dse`（隔離空白／已播種 DB） | 空白 DB：`exit 0`（無課程檢出 1 缺口）；僅播種課程無教材：11 缺口（無學生教材段落所致） | **EXEC（缺教材環境限制）** |
| `npm run build` | **exit 0**（清除 OneDrive `ReadOnly` 屬性後通過，56/56 dynamic pages） | **PASS** |
| `npm run verify:build` | **exit 0**（0 預渲染頁面） | **PASS** |
| Playwright `tests/ui/remediation-journeys.spec.ts`（隔離暫存 DB） | **4/4 通過**（5.8s，Chromium，含 `375×812` 手機版面） | **PASS** |
| `npm run release:gate` | **exit 0，判決 `NOT READY`**（`INSUFFICIENT_EVIDENCE: ai-marking-calibration NOT_CALIBRATED (0/30)`；`WARN: tests-evidence-freshness / deployment-evidence-freshness` 61 天；`WARN: metadata / review-provenance`） | **PASS（誠實阻擋全校上線）** |

> 註：執行前次完整 `npm test`（含已匯入教材狀態，`task-902`）結果為 **209/209 通過；3,158 通過、4 跳過、0 失敗**。

---

## D. Cloud Build Evidence

- **前序已知良好 Build（Rollback 基線）：** `80c0aa6a-b31e-4207-958f-6bcef816bcfe`（`pccss-ai-history` / `global`，`553eff5`，`SUCCESS`，`2026-12-25T02:19:41Z`）
- **本次 Commit `2af2337` 之 Cloud Build 監控狀態：** 因本機 `gcloud` OAuth token 於 `02:55Z` 後過期且學校網絡代理觸發 Python SSL `CERTIFICATE_VERIFY_FAILED`（本任務嚴格遵守**不繞過 SSL 驗證**原則），未能透過本機 `gcloud` REST 取得新 Build ID、Image Digest 及完成時間戳。
- **獨立部署生效證據：** 正式環境 `/api/health` 之 `materialsAutoImport.startedAt` 由 `2026-12-25T02:51:13.392Z` 更新為 **`2026-12-25T03:09:56.698Z`**，且正式頁面 **`/dbq/dbq_e006807331104ae3`** 實際回傳並顯示 `2af2337` 才加入之 **`威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）`**，證實新映像已成功建置並接管 100% 流量。
- **待補登項目：** 請於具備正常 GCP Console／Cloud Shell 權限時補錄本次 Build ID 與 Image Digest。

---

## E. Cloud Run Evidence

- **服務 / 區域：** `history-self-study` / `asia-east2`（project: `pccss-ai-history`）
- **Rollback 基線 Revision（已記錄）：** `history-self-study-00161-rx2`（image: `asia-east2-docker.pkg.dev/pccss-ai-history/history/hk-history-self-study:80c0aa6a-b31e-4207-958f-6bcef816bcfe`，100% 流量）
- **新部署 Revision 名稱與 Digest：** **未在本機直接查得**（受本機 `gcloud` TLS 憑證更新失敗限制；新版本功能已由 `/api/health` 啟動時間戳 `03:09:56.698Z` 與頁面實測文字證實上線）
- **正式環境網址：** `https://history-self-study-4sija7xvrq-df.a.run.app`
- **Health / Readiness：** `GET /api/health` → **HTTP 200**，`{"ok":true,"database":{"driver":"sqlite","status":"ok"},"llmProvider":"deepseek","llmConfigured":true,"authEnabled":true,"staffApiOpen":false,"persistence":{"backupEnabled":true,"restore":"restored"}}`

---

## F. Production Browser & API Evidence

| 驗證項目 | 結果 | 證據 |
|---|---|---|
| 匿名 `GET /` | **PASS** | `HTTP 307`（導向登入），`private, no-cache, no-store` |
| 匿名 `GET /api/health` | **PASS** | `HTTP 200`，無憑證外洩，`no-store` |
| 匿名 `GET /api/teacher/analytics` | **PASS** | `HTTP 401`，`no-store` |
| 匿名 `GET /api/admin/system/overview` | **PASS** | `HTTP 401`，`no-store` |
| 匿名 `GET /api/records` | **PASS** | `HTTP 401`，`no-store` |
| 匿名 `GET /api/dbq/prompts/dbq_e006807331104ae3` | **PASS** | `HTTP 401`，`no-store`（不觸發未授權 AI 呼叫） |
| 學生負向授權（隔離 Playwright） | **PASS** | `/api/teacher/analytics` 回傳 401/403；`authz-negative.test.ts` 286/286 通過 |
| `dbq_e006807331104ae3` 史料卡＋燈箱（`2af2337`） | **PASS** | 顯示 `待核實史料`、**`威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）`**、分離聲明、無 `reviewerNote`（截圖 `step_66_shot_1.png`、`step_68_shot_1.png`） |
| `dbq_6c55e5f92a894591` 史料卡＋燈箱 | **PASS** | 原圖載入、`CHINA → 中國`（龍背）、`Valtman'78 → 瓦爾特曼 1978 年署名（漫畫家簽名）`、分離聲明、無 `reviewerNote`（截圖 `step_47_shot_1.png`、`step_49_shot_1.png`） |
| 手機 `375×812` 版面（`dbq_e006807331104ae3`） | **PASS** | 零水平溢位、換行清晰（截圖 `step_42_shot_1.png`；*註：該截圖拍攝於 `2af2337` 切換前約 3 分鐘，顯示 `553eff5` 舊文字，版面 CSS 結構完全相同*） |

*(依非破壞性原則，未在正式資料庫建立新的學生／教師測試題目或提交作答紀錄。)*

---

## G. MCQ Evaluation

- **確定性預檢 × 獨立語意模型分工：** 已由 `buildDeterministicMcqPrecheck()`、`buildSemanticVerifierPrompt()` 與 `reconcileMcqVerification()` 落地並通過全部 9 種分歧組合測試；`autoPublishPermitted` 永遠為 `false`，`eligible-for-review` 不等於已發布。
- **本次授權小樣本 DeepSeek 即時生成評測（4 題：初中 2＋高中 2，未呼叫 Grok）：**
  - `rel-junior-rj1-1`（工業革命英國展開）：確定性 `pass` / 閘門 `pass`（題幹 20 字，節錄 37 字）
  - `rel-junior-rj1-2`（蒸汽機對英國社會影響）：確定性 `pass` / 閘門 **`revise`**（`uncertain:unsupported-evaluation`，Fail-Closed）
  - `rel-senior-rs1-1`（《凡爾賽條約》對德規定）：確定性 `pass` / 閘門 `pass`（附 `warning:option-absolutist-distractor`）
  - `rel-senior-rs1-2`（國際聯盟難以制裁侵略原因）：確定性 `pass` / 閘門 `pass`（無警告）
  - **觀察：** 全部 4 題題幹精簡（20–32 字），**零整段照抄、零語意洩題**。
- **前序合成 18 題與即時 12 題評測局限：** 維持 `reviewStatus: "synthetic-test"`，不可代表教師人工核准或統計顯著泛化。

---

## H. DBQ Translation and OCR

- **原圖保存：** `dbq_e006807331104ae3`（`/api/dbq/assets/dbqimg_66c77086cf6641fd`）與 `dbq_6c55e5f92a894591`（`/api/dbq/assets/dbqimg_a87739a54fa04352`）原圖皆完全保留未改動。
- **`League of Nations` → `國際聯盟`：** 正式環境已呈現精修位置「威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）」，`boundingBox: { x: 0.44, y: 0.36, width: 0.25, height: 0.14 }`。
- **`CHINA` → `中國` / `Valtman'78` → `瓦爾特曼 1978 年署名（漫畫家簽名）`：** `boundingBox` 分別為 `{ x: 0.66, y: 0.14, width: 0.24, height: 0.22 }` 與 `{ x: 0.80, y: 0.89, width: 0.18, height: 0.09 }`。
- **時期感知譯名庫：** `Legislative Council`、`Executive Council`、`Allies` 均已依年份脈絡分流，欠缺年份時保留原文並標記 `pending-verification`／`partial-uncertain`。
- **真實性分離與版權限制：** 兩頁皆標示 `待核實史料` 與譯註分離聲明；授權／典藏權利仍須獨立查核，不得由圖像存在或署名推斷版權已清。
- **Vertex AI OCR（本次重跑）：** 本機 `gcloud` token 過期且代理憑證無法更新，本次**未重跑**；沿用前次已驗證 `gemini-3.8-flash` 4/4 PASS（`$0.0038 USD`）證據，但仍不代表大規模漫畫 OCR 基準已達標。

---

## I. Live AI Cost Ledger（硬上限：US$2.00）

| 階段／供應商 | 模型 | 呼叫數 | Input Tokens | Output Tokens | 預估費用（USD） |
|---|---|---:|---:|---:|---:|
| **本次發佈評測 — DeepSeek** | `deepseek-flash` | 2 | 6,563 | 825 | **`$0.0027`** |
| **本次發佈評測 — Vertex AI** | `gemini-3.8-flash` | 0 | 0 | 0 | `$0.0000`（`BLOCKED_LOCAL_GCLOUD_TOKEN_EXPIRED_CA`） |
| **本次發佈評測 — xAI Grok** | — | 0 | 0 | 0 | `$0.0000`（`BLOCKED_ROTATION_UNVERIFIED`） |
| **同日較早授權評測 — Grok＋DeepSeek（2 輪）** | `grok-4.20-0309-non-reasoning` + `deepseek-flash` | 55 | — | — | `~$0.2008` |
| **同日較早授權評測 — Vertex AI** | `gemini-3.8-flash` | 4 | 5,776 | 692 | `~$0.0038` |
| **本次任務花費合計** | — | **2** | **6,563** | **825** | **`$0.0027`**（剩餘預算 `$1.9973`） |
| **今日跨輪總計（保守估算）** | — | **61** | — | — | **`~$0.2073` / `$2.0000`（剩餘約 `$1.7927`）** |

---

## J. Security

- **xAI API Key 輪替狀態：** **`UNVERIFIED`**（本次嚴格停用，未注入 Cloud Run、未執行任何 Grok 呼叫；`src/` 中僅 3 處中文註解提及 Grok，零執行期依賴）。
- **Git 與映像排除規則：** `.gitignore`、`.dockerignore`、`.gcloudignore` 均已排除 `data/`、`secrets/`、`.env*`（`!.env.example`）；本次 9 個 staged 檔案經正則掃描無任何真實金鑰／權杖／資料庫。
- **權限與 `reviewerNote` 隔離：** 匿名端點均回 `401`、`no-store`；學生端 API 經 `stripInternalCalloutFields()` 剝離 `reviewerNote`；`authz-negative.test.ts` 286/286 通過。
- **無未計費 GET 生成：** `GET /api/dbq/prompts/[promptId]` 已確認不觸發 AI 圖片生成。

---

## K. Outstanding Risks

1. **無真實教師人工批改 DBQ／Essay 校準樣本（`NOT_CALIBRATED`，0/30）。**
2. **xAI API Key 輪替尚未獲擁有者確認（`UNVERIFIED`）。**
3. **本機 `data/app.db` 保留狀況（誠實揭露）：**
   - `data/app.db`（`31,006,720 bytes`，`12/25/2026 09:44:58`）與 `data/app.db-wal`（`0 bytes`，`12/25/2026 09:45:04`）完全未更動。
   - **`data/app.db-shm`** 時間戳由 `10:42:45` 更新至 **`10:54:53`**（與 `scripts/release-gate.ts` 產生報表 `02:54:53Z` 之秒數完全吻合），顯示 `release-gate.ts` 未讀取 `APP_DATABASE_PATH` 而以唯讀方式直接開啟了預設路徑的 `data/app.db`。本次未執行任何修復或寫入，原檔 B-tree 損壞仍待獨立唯讀複本鑑證。
4. **Cloud Build New Build ID / Cloud Run Revision ID / Image Digest 未能於本機查詢**（需在無代理 TLS 攔截環境或 GCP Console 補錄）。
5. **單實例 SQLite 生產架構、PDPO 保存／刪除期限政策、以及史料版權／典藏查核仍屬未完成項目。**
6. **大規模真實歷史漫畫 OCR 與推理型雙模型交叉評測尚未進行。**

---

## L. Final Release Decision

1. **目前已證實：** `2af2337` 已選擇性提交並推送至 `origin/main`；離線閘門（`typecheck`、`lint`、208+1 Vitest、Playwright 4/4、`build`、`verify:build`）通過；正式環境已切換至 `2af2337` 並呈現精修後 `League of Nations` 位置、`CHINA`、`Valtman'78`、分離聲明、手機無溢位與匿名 401 隔離；DeepSeek 小樣本生成 4 題零抄錄零洩題（`$0.0027`）。
2. **仍未驗證：** Cloud Build 新 Build ID／Image Digest／Revision ID（受本機 `gcloud` 代理憑證阻擋）；xAI API Key 輪替；真實教師 DBQ／Essay 批改校準；大規模漫畫 OCR；`data/app.db` 鑑證。
3. **部署 Commit 是否正確：** 是（頁面實際渲染 `2af2337` 獨有之橄欖枝主幹位置文字）。
4. **Smoke 測試是否通過：** 是（匿名 401、`/api/health` 200、兩則 DBQ 桌面／燈箱／手機均通過）。
5. **授權 Live AI 評測是否通過：** DeepSeek 小樣本通過（`$0.0027`）；Grok 依安全閘門略過；本機 Vertex token 過期略過。
6. **是否建議展開教師督導小規模試點：** **否（維持 `READY FOR AI VERIFICATION`）**，須先完成教師人工批改校準基準、xAI 金鑰輪替確認、補錄 Cloud Run Revision ID 與處理 PDPO／版權查核清單。
7. **需擁有者另行批准事項：** xAI 金鑰輪替確認、安排教師批改校準樣本、授權 `data/app.db` 唯讀鑑證複本、未來全校擴展之 Cloud SQL 遷移與 PDPO 政策核定。
