# AI History Platform — 部署後證據對帳與 MCQ／DBQ 驗證校準報告

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**已部署 Commit（`HEAD` / `origin/main`）：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`  
**Cloud Build：** `80c0aa6a-b31e-4207-958f-6bcef816bcfe`（`pccss-ai-history` / `global` — `SUCCESS`，完成於 `2026-12-25T02:19:41Z`）  
**發佈判決：** **`READY FOR AI VERIFICATION`**  
**邊界聲明：** 本次 Sprint 未執行 commit、push、部署、正式資料庫存取、持久資料庫 migration、付費 AI 呼叫，亦未再次開啟 `data/app.db` 或輸出任何 API Key／權杖。

---

## 1. Git 與部署證據對帳（逐檔表格）

以唯讀 `git show --name-status 553eff5afce1d9e0e7716fb0868ee75418f1748e`、`git rev-parse HEAD origin/main` 及 `git status --short` 完成對帳：

| 報告聲明變更 | 預期檔案 | 是否存在於 `553eff5` | 證據 | 狀態 |
|---|---|---|---|---|
| MCQ 12 維確定性驗證器 | `src/server/llm/mcq-verifier.ts` | 是（`A` 新增） | `git show --name-status 553eff5` | **INCLUDED** |
| MCQ 品質閘門與時序洩漏規則 | `src/server/llm/question-quality.ts`、`src/server/llm/chronology-stem.ts` | 是（`M` 修改；註：防抄錄 45 字及子句洩題補強屬本次未提交本機修改） | `git show` 與 `git status --short` | **PARTIAL（部署後有未提交補強）** |
| MCQ 合成評測資料集（18 題） | `tests/fixtures/mcq-quality-dataset.ts`、`tests/mcq-quality-verification.test.ts` | 是（`A` 新增；註：B3/B4/B5 新增回歸斷言屬未提交本機修改） | `git show` 與 `git status --short` | **INCLUDED（後續有本機測試補強）** |
| DBQ 譯名庫與標註資料契約 | `src/lib/dbq-image-terminology.ts`、`src/lib/dbq-types.ts` | 是（`A`/`M`；註：時期感知譯名庫升級屬本次未提交本機修改） | `git show` 與 `git status --short` | **INCLUDED（後續有本機校準補強）** |
| `League of Nations`、`CHINA` 與 `Valtman'78` 譯註 | `src/lib/dbq-source-display.ts` | 是（`M` 修改；註：`boundingBox` 與橄欖枝主幹位置精修屬本次未提交本機修改） | `git show` 與部署後正式頁截圖 `step_24`/`step_28` | **INCLUDED（後續有本機空間精修）** |
| DBQ 學生端史料卡／燈箱與真實性分離 | `src/components/DbqWorkbenchView.tsx`、`src/app/api/dbq/prompts/[promptId]/route.ts` | 是（`M` 修改） | `git show` 與正式頁實況 | **INCLUDED** |
| P0/P1 稽核修復報告與 Sprint 報告 | `docs/audit-2026-12-25-pedagogical-production-audit.md`、`docs/audit-remediation-2026-12-25-report.md`、`docs/sprint-mcq-stem-dbq-translation-2026-12-25.md` | 是（`A` 新增） | `git show` | **INCLUDED** |
| 付費評測與部署報告 | `docs/live-eval-and-deploy-2026-12-25.md` | 否（`??` 未追蹤） | `git status --short` | **LOCAL ONLY** |
| 本次校準報告 | `docs/sprint-post-deploy-reconciliation-calibration-2026-12-25.md` | 否（`??` 未追蹤） | `git status --short` | **LOCAL ONLY** |

- **Cloud Build 對應性：** 前次 REST 查詢紀錄顯示 Build `80c0aa6a-b31e-4207-958f-6bcef816bcfe` 的 `sourceResolved.gitSource.revision`／`COMMIT_SHA` 與 `553eff5afce1d9e0e7716fb0868ee75418f1748e` 一致，且部署後正式環境已實際呈現 `553eff5` 才新增之真實性標籤、`Valtman'78` 譯註與分離聲明。
- **Cloud Run Revision 編號限制：** 因本機未再連線查詢正式環境控制面（遵守本次唯讀本機邊界），未直接取得 Cloud Run 最新 Revision 字串名稱；建議後續獲授權時以 `gcloud run services describe` 補錄 Revision ID。
- **目前工作樹未提交項目（皆未 commit／push／deploy）：**
  - `M src/lib/dbq-image-terminology.ts`
  - `M src/lib/dbq-source-display.ts`
  - `M src/server/llm/mcq-verifier.ts`
  - `M src/server/llm/question-quality.ts`
  - `M tests/dbq-image-translation-quality.test.ts`
  - `M tests/mcq-quality-verification.test.ts`
  - `M tests/remediation-p0-p1.test.ts`
  - `?? docs/live-eval-and-deploy-2026-12-25.md`
  - `?? docs/sprint-post-deploy-reconciliation-calibration-2026-12-25.md`

---

## 2. MCQ 確定性與獨立語意模型職責矩陣及分歧處理

已於 `src/server/llm/mcq-verifier.ts` 新增並匯出：

- `buildDeterministicMcqPrecheck(candidate, context)`（`DeterministicMcqPrecheckSummary`）
- `buildSemanticVerifierPrompt(candidate, precheck, context)`
- `reconcileMcqVerification(deterministic, semantic)`（Fail-Closed 分歧決策矩陣）

### 職責分工矩陣

| 檢查項目 | 唯一權威負責層 | 備註 |
|---|---|---|
| 中文字數／節錄長度（≥ 10 字） | 確定性程式 | `[...text].length` 精確計算；禁止 LLM 重算 |
| 年份／日期與時序排序題判定 | 確定性程式 | `isChronologyOrderingQuestion`、`chronologyGivenAwayReason`、`chronologyOptionsLeakReason` |
| 已知歷史別名等價／重複選項／無正確答案 | 確定性程式 | `historyAnswersMatch()` |
| 精確文字重疊／長段照抄（≥ 45 字、≥ 55%） | 確定性程式 | `longestContiguousOverlap()` |
| 必修／排除單元課程邊界 | 確定性程式 | `detectExcludedSeniorScope()` |
| 語意洩題與因果答案提示 | 獨立第二語意模型（輔以核心子句規則） | 不可推翻確定性阻擋 |
| 多個歷史上皆可辯護的答案／前提合理性 | 獨立第二語意模型 | 需結合史學語境判讀 |
| 干擾項教學合理性與學習目標對齊 | 獨立第二語意模型 | 不得照抄生成者解釋 |

### 分歧處理決策矩陣（`reconcileMcqVerification`）

| 確定性結果 | 獨立語意模型結果 | 最終處置 (`finalStatus`) | `autoPublishPermitted` | `disagreement` |
|---|---|---|---|---|
| `rejected` | 任意（含 `pass`） | **`rejected`**（不可推翻確定性阻擋） | `false` | `semantic === "pass"` |
| `pass` / `pending-verification` | `rejected` | **`rejected`** | `false` | `deterministic === "pass"` |
| `pending-verification` | `pass` / `pending-verification` | **`pending-verification`** | `false` | 依是否相同 |
| `pass` | `pending-verification` | **`pending-verification`** | `false` | `true` |
| `pass` | `pass` | **`eligible-for-review`**（不自行自動發布） | `false` | `false` |

---

## 3. Grok 誤報分析與回歸防護（`mcq-q-04`、`mcq-q-17`）

實測顯示 `grok-4.20-0309-non-reasoning` 對兩題合法高中選擇題誤報「節錄僅 9 字，未達 10 字要求」及「題幹印出年份違反時序題規定」。經確定性程式精確核算：

| 案例 ID | `sourceExcerpt` 實際字數（`[...trim()].length`） | `excerptMeetsMinLength` | `isChronologyOrderingQuestion` | `containsHistoricalYears` | 確定性判定 |
|---|---|---|---|---|---|
| `mcq-q-04-senior-institution-valid` | **25 字**（`"1997年以前香港殖民地時期由立法局負責審議法例。"`） | `true` | `false` | `true` | `pass` |
| `mcq-q-17-senior-comparison-valid` | **33 字**（`"1789年法國大革命期間通過《人權宣言》，主張主權在民與天賦人權。"`） | `true` | `false` | `true` | `pass` |

*(備註：前次報告人工估算為 23／29 字，本次以確定性 Unicode 字元計數更正為 **25／33 字**，再度印證字數計算必須交由確定性程式。)*  
`buildSemanticVerifierPrompt()` 已強制注入 `deterministicPrecheck`，並明示「嚴禁自行重新計算中文字數」及「僅在 `isChronologyOrderingQuestion === true` 時才套用時序年份規則」。

---

## 4. 語意洩題回歸證據（`live-junior-j3-1` 與對照題）

- **缺陷案例 `live-junior-j3-1`：** 題幹在問「哪一項最能解釋工廠制度在英國興起的原因？」之前，直接寫出「蒸汽機的改良與廣泛應用促使工廠制度興起」，且正確選項含獨有 11 字核心子句「蒸汽機的改良與廣泛應用」。
  - 既有實測結果：確定性 `verifyMcqQuality()` 當時放行，Grok 成功攔截為 `rejected`。
  - 本次已由 `question-quality.ts` 的 `answerLeakReason()` 核心子句規則直接攔截為 blocking `answer-in-stem`（`outcome === "reject"`），並寫入回歸測試 `tests/mcq-quality-verification.test.ts`。
- **同學習目標無洩題對照題：** 「十八世紀中葉英國工業革命期間，哪一項技術突破直接推動工廠制度興起？」（四選項並列不同技術突破，題幹不含答案）→ 實測 `answer-in-stem = false`、`excessive-verbatim = false`、`outcome === "pass"`。
- **限制提醒：** 若模型完全改寫同義詞（例如題幹寫「以蒸汽動力驅動機器」，答案寫「蒸汽機普及」）而不共用字面 ≥ 8 字子句，仍需依賴獨立第二語意模型攔截。

---

## 5. MCQ 評測指標與小樣本統計局限

由既有實測輸出 `live-mcq-grok-eval-results.json` 以程式重新計算（無新增付費呼叫）：

### Part A — 18 題合成評測資料集（`reviewStatus: "synthetic-test"`，**非教師核准樣本**）

| 指標 | 數值 | 說明 |
|---|---|---|
| TP / TN / FP / FN | 13 / 3 / 2 / 0 | 以非 `pass`（缺陷／待核實）為正類 |
| Precision | **0.8667**（13/15） | 受 Grok 2 題字數／時序誤報影響 |
| Recall | **1.0000**（13/13） | 無漏網缺陷（0 FN） |
| Specificity | **0.6000**（3/5） | 合法題目放行比例偏保守 |
| False-Positive Rate (FPR) | **0.4000**（2/5） | 2/5 合法題目遭誤報 |
| Grok Pending Rate | **0.0000**（0/18） | Grok 傾向直接判 `rejected` 而非 `pending-verification` |
| Deterministic Pending Rate | **0.2222**（4/18） | 與資料集設計一致 |
| Binary Inter-Model Agreement | **0.8889**（16/18） | 與確定性二元一致率 |
| 3-Class Exact Agreement | **0.6667**（12/18） | Grok 將 4 題 `pending-verification` 全數升級為 `rejected` |

### Part B — 12 題 DeepSeek 即時生成題（初中 6＋高中 6，與合成資料集分開呈報）

- 確定性 `verifyMcqQuality()`（單體）：12 pass / 0 pending / 0 rejected
- `checkQuestionQuality()`（修正前實測紀錄）：8 pass / 3 revise / 1 reject
- Grok（`grok-4.20-0309-non-reasoning`）：4 pass / 0 pending / 8 rejected（其中 3 題含「僅 9 字」字數誤算幻覺）
- 確定性 vs Grok 二元一致率：**0.3333**（4/12）

> **統計局限聲明：** 18 題合成案例與 12 題即時生成題均屬**極小規模工程回歸與診斷樣本**，不可作為統計顯著性或全學科泛化能力之證明，亦不可替代香港中學歷史科教師人工標註校準。

---

## 6. `League of Nations` 空間位置歧異調查

比對兩份報告描述差異：
- 舊版 UI 標註：「漫畫中樹幹上的英文標籤」
- Vertex AI Vision OCR：「男子（威爾遜）手中遞向和平鴿的橄欖枝上」

經人工直接檢視高解析度已保存截圖 `step_24_shot_1.png`（`1024×640`）並對照儲存庫種子檔 `src/server/seed/hkdse-historical-visuals-expansion2.ts:3856`（`vis-file-exp2-league-punch-overweighted-1919` — *Punch* 1919 年 3 月《過重的橄欖枝》）：

- **實際圖像證據：** 威爾遜彎身雙手捧著一根**粗壯如樹幹、末端長有橄欖葉的枝幹**遞向底座上的和平鴿，英文大寫 **`LEAGUE OF NATIONS`** 沿著該粗大枝幹橫向印製。
- **結論：** 兩者其實指向同一物件——從植物象徵而言是**橄欖枝**，從視覺粗細比例而言呈**樹幹狀枝幹**。
- **已更新標註（`src/lib/dbq-source-display.ts`）：**
  - `objectLocation`: `"威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）"`
  - `translationLine`: `"League of Nations：國際聯盟（標示於威爾遜遞向和平鴿的粗大橄欖枝主幹／樹幹狀枝幹）"`
  - `boundingBox`（正規化 0–1 座標，對齊漫畫圖框範圍）: `{ x: 0.44, y: 0.36, width: 0.25, height: 0.14 }`
  - `textRole`: `"object-label"`；`ocrConfidence`: `"high"`；`translationConfidence`: `"high"`。

---

## 7. `Valtman '78` 署名與年份考證

檢視高解析度已保存截圖 `step_28_shot_1.png`（`1015×938`）：

- **圖像實見：** 漫畫右下角方框內有清楚草書簽名及年份縮寫 **`Valtman'78`**。
- **頁面出處互證：** 該則史料標題列已載明 **`1978年美國政治漫畫家瓦爾特曼作品`**（與 Edmund Valtman 1978 年政治漫畫慣常署名形式 `'78` 相符）。
- **結論：** 譯註「`Valtman'78` → `瓦爾特曼 1978 年署名（漫畫家簽名）`」具備圖像與出處文字雙重支持，屬合理可辯護之香港繁體中文音譯。已補齊正規化座標：`boundingBox: { x: 0.80, y: 0.89, width: 0.18, height: 0.09 }`；`CHINA` 標籤同步補齊 `boundingBox: { x: 0.66, y: 0.14, width: 0.24, height: 0.22 }`。

> **限制：** 因本次未存取正式資料庫或原檔權限頁面，尚未獨立查核版權授權／典藏館藏編號（`待核實史料` 標籤應予維持）。

---

## 8. 歷史時期感知譯名庫發現與實作

審查 `src/lib/dbq-image-terminology.ts` 後發現原版將 `Legislative Council`、`Executive Council`、`Allies` 無條件全域對應單一時期譯名，若遇到跨時期或無年份史料會導致時代錯置（例如把 2005 年香港 `Legislative Council` 誤譯為「立法局」，或把一戰 `Allies` 誤譯為「同盟國」）。

已將該 3 項移至 `ERA_DEPENDENT_TERMINOLOGY`（依 `DbqTerminologyContext.year` 或 `provenance`/`title` 推斷年份）：

| 英文詞條 | 時期條件 | 香港繁體譯名 | 欠缺年份脈絡時處理 |
|---|---|---|---|
| `Legislative Council` | `< 1997` → `立法局`；`≥ 1997` → `立法會` | 依年份自動分流 | 保留原文 `Legislative Council`，標記 `pending-verification`、`translationConfidence: "low"` |
| `Executive Council` | `< 1997` → `行政局`；`≥ 1997` → `行政會議` | 依年份自動分流 | 保留原文，標記 `pending-verification`、`translationConfidence: "low"` |
| `Allies` | `1914–1919` → `協約國`；`1939–1945` → `同盟國` | 依年份自動分流 | 保留原文，標記 `pending-verification`、`translationConfidence: "low"` |

同時修正 `effectiveTranslationSource` 邏輯：只有真正由標準譯名庫填入（`!hasExplicitTranslation && curated !== null`）且確定年份無歧義者，才自動標記 `translationSource: "curated"` 與 `verificationStatus: "verified-translation"`。`computeImageTextStatus()` 亦已將 `pending-verification` 納入 `"partial-uncertain"`。

---

## 9. DBQ UI、標註一致性與安全隔離測試結果

- 史料卡與放大燈箱共用同一組 `imageTextCallouts` 陣列，原圖 `imageUrl` 未被任何譯註步驟改寫。
- `stripInternalCalloutFields()` 在所有題組回傳前移除 `reviewerNote`（已由單元測試與 Playwright `INTERNAL-TEACHER-ONLY-NOTE` 斷言驗證為 `0`）。
- 譯註與 `sourceAuthenticity` 維持獨立：AI 重構漫畫即使譯註通過核對，仍保持 `isAiReconstruction: true` 與 `isVerified: false`。
- **注意：** 本次更新後的 `objectLocation`（橄欖枝主幹）及 `boundingBox` 尚屬**本機未部署狀態**；正式環境仍呈現 `553eff5` 的舊位置字串「漫畫中樹幹上的英文標籤」，需待下次獲授權部署後更新。

---

## 10. 本機 `data/app.db` 誤開事件評估

本次 Sprint **完全沒有開啟或寫入 `data/app.db`**，僅透過 `Get-Item` 讀取檔案中繼資料：

- **已知事前損壞：** 前序稽核（2026-12-25）曾於暫存複本執行 `PRAGMA quick_check` 發現 `Tree 24 page 24 cell 0: 2nd reference to page 7335`（屬事前已存在之 B-tree 損壞）。
- **目前檔案中繼資料（僅讀 metadata）：**
  - `data/app.db`：`31,006,720 bytes`，`LastWriteTime: 12/25/2026 09:44:58`
  - `data/app.db-wal`：`0 bytes`，`LastWriteTime: 12/25/2026 09:45:04`
  - `data/app.db-shm`：`32,768 bytes`，`LastWriteTime: 12/25/2026 10:29:45` *(註：SHM 時間戳曾於較早 `npm test` 執行期間更新，需於後續鑑證確認是否有測試觸發預設連線或背景讀取)*
- **涉事指令：** 2026-12-25 09:44 左右準備 Playwright 隔離 DB 時誤設 `DATABASE_PATH`（實際設定變數為 `APP_DATABASE_PATH`），導致 `getDb()` 開啟預設 `data/app.db` 並呼叫 `runMigrations()` 與 `seedCurriculum()`。
- **潛在影響分析（不宣稱未受影響）：**
  - `runMigrations()` 屬冪等；先前唯讀檢查顯示 `0043-ai-verification-and-dbq-enhancements` 已於 `2026-12-25T00:16:25.588Z` 套用，早於 09:44 誤開。但 SQLite 以讀寫模式開啟及檢查 WAL 仍可能改動檔頭／頁面時間。
  - `seedCurriculum()` 會對課題與分節執行 upsert（可能新增或更新種子結構記錄，但不會刪除學生作答）。
- **現有獨立舊備份（位於 `data/backups/`，均為 2026-10 月舊快照，不含 11–12 月變更）：**
  - `app-2026-10-19T08-42-25-596Z.db`（14,270,464 bytes）
  - `production-next-pre-answer-fixes.db`（13,565,952 bytes）
  - `app-2026-10-22T07-32-12-563Z.db`（16,785,408 bytes）
  - `local-app-before-sync-20261023T0340.db`（16,875,520 bytes）
  - `local-app-before-platform-sync-20261024T1132.db`（15,564,800 bytes）
  - `data/recovery/questions-from-conflict-copy-2026-10-23.json`（20,423 bytes）
- **後續唯讀鑑證建議步驟（須另行授權執行，切勿直接對原檔修復）：**
  1. 先於磁碟複製 `data/app.db`（含 `-wal`/`-shm`）為獨立鑑證複本並計算 SHA-256。
  2. 對**複本**執行 `sqlite3` `PRAGMA integrity_check;`、`PRAGMA quick_check;`，以及比對各主要資料表筆數與 `updated_at >= '2026-12-25T01:44:00Z'` 的記錄。
  3. 排查是否有任何測試檔在未設 `APP_DATABASE_PATH` 時呼叫 `getDb()`，避免再次碰觸 `app.db-shm`。

---

## 11. xAI API Key 曝光安全補救清單

**輪替狀態：`UNVERIFIED`**（尚未收到擁有者撤銷與重發之證明）

- **Git 歷史檢查（已完成）：** `git log --all -S"xai-" --oneline` → **0 筆命中**（未曾提交進 Git 歷史）。
- **目前報告與檔案檢查：** `docs/live-eval-and-deploy-2026-12-25.md` 與本報告皆不含任何金鑰或權杖。
- **請擁有者立即執行之清單：**
  1. [ ] 登入 xAI Console，**撤銷（Revoke）**曾於 2026-12-25 對話中以明文提供之 `xai-...` API Key。
  2. [ ] 如仍需使用 Grok，重新發行新金鑰並僅存入 `.env.local` 或 Google Secret Manager（切勿貼進對話框）。
  3. [ ] 檢查 xAI 帳單／用量日誌，確認除本次授權評測（約 55 次呼叫、`~$0.20`）外無異常呼叫。
  4. [ ] 檢查 CI／Cloud Build 日誌確認無任何金鑰印出。
  5. [ ] 若計劃於正式 Cloud Run 啟用 Grok 作為第二驗證模型，透過 Secret Manager 注入，不寫入 `cloudbuild.yaml` 明文環境變數。

---

## 12. 精確測試指令與結果計數

*(全程使用 `LLM_PROVIDER=mock`、`VISION_LLM_PROVIDER=mock`；未執行 `npm run golden:eval`；未開啟 `data/app.db`)*

| 指令／層級 | 精確結果 | 狀態 |
|---|---|---|
| `npm test`（最終驗證，`task-902`） | **209/209 測試檔通過；3,158 通過、4 跳過（`tests/materials-parsers.test.ts`）、0 失敗**（27.67s）；含 `mcq-quality-verification.test.ts`（28/28）、`dbq-image-translation-quality.test.ts`（12/12）、`remediation-p0-p1.test.ts`（27/27）、`authz-negative.test.ts`（286/286） | **PASS** |
| `npm run typecheck` | **0 錯誤** | **PASS** |
| `npm run lint` | **0 錯誤、1 既有警告**（`scripts/verify-questionbank-sync.ts:29:8`） | **PASS** |
| `npm run build` & `npm run verify:build` | `BUILD=0`、`VERIFY_BUILD=0`（無預渲染頁面；*註：執行於最後 5 行 `effectiveTranslationSource` 微調之前*） | **PASS（微調前）** |
| Playwright `tests/ui/remediation-journeys.spec.ts`（隔離暫存 SQLite `APP_DATABASE_PATH` / `UI_TEST_SOURCE_DB`） | **4/4 通過**（20.3s，含 `375×812` 手機版面驗證） | **PASS** |
| 付費真實 AI 呼叫（本次 Sprint） | 依規定未執行 | **NOT EXECUTED** |
| 教師人工標註評分校準 | 仍無真實教師批改樣本 | **BLOCKED** |
| 正式資料庫唯讀查詢與 Cloud Run Revision ID | 依規定未存取正式環境 | **BLOCKED** |

---

## 13. 遺留受阻項目

1. **真實教師人工標註樣本缺席：** DBQ／Essay 評分校準仍為 `NOT CALIBRATED`。
2. **xAI API Key 輪替未確認（`UNVERIFIED`）：** 須由擁有者於 xAI Console 撤銷並確認用量。
3. **本機 `data/app.db` 鑑證與 `app.db-shm` 來源排查：** 待獨立唯讀複本鑑證。
4. **大規模真實漫畫 OCR 與推理型第二模型交叉評測：** 目前僅有 4 張截圖（2 幅原作）與 12 題即時生成 MCQ 樣本。
5. **最新本機未提交校準變更尚未部署：** 包含防抄錄 45 字／核心子句洩題、`mcq-verifier` 分歧矩陣、`League of Nations` 橄欖枝主幹精修與 `boundingBox`、以及時期感知譯名庫。

---

## 14. 更新後發佈判決

**`READY FOR AI VERIFICATION`**

理由：本輪已釐清 `553eff5` 部署對帳差異、完成 MCQ 確定性與獨立語意模型職責分離及分歧決策矩陣、釐清 `League of Nations` 與 `Valtman'78` 圖像證據、將 `Legislative Council`／`Executive Council`／`Allies` 升級為時期感知譯名，並通過全部 209 個 Vitest 測試檔（3,158 項通過）、`typecheck`、`lint` 及隔離 Playwright 4/4 測試；惟因缺少教師人工校準樣本、xAI 金鑰輪替尚未驗證、本機 DB 損壞事件待唯讀鑑證，且本輪補強尚未部署，故維持 **`READY FOR AI VERIFICATION`**。
