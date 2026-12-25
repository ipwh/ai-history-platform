# AI History Platform — Sprint 報告：MCQ 題幹品質強化與 DBQ 圖像繁體中文譯註優化

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**發佈判決：** **`READY FOR AI VERIFICATION`**（未升級至 `READY FOR LIMITED PILOT`）  
**聲明：** 本次 Sprint 未執行 commit、push、部署、正式環境資料庫存取或付費 AI 模型呼叫。所有自動化測試均於本機離線／Mock 供應商（`LLM_PROVIDER=mock`、`VISION_LLM_PROVIDER=mock`）環境執行。

---

## 1. 基線 Git 狀態

- **目前分支：** `main`（追蹤 `origin/main`，同步無領先或落後）
- **基線／目前 HEAD：** `a7595a50c5597370897eea82a6f992c9a1d4784c`（`fix(dbq,essay): harden grading, chart ticks, and mandate image text translation`）
- **保留之其他本機分支：**
  - `copilot/next-security-upgrade`（`14aaf91`）
  - `work/tutor-query-clarification`（`8894066`）
- **前序工作樹狀態：** 延續 2026-12-25 稽核及修復 Sprint 尚未提交之變更，全部予以保留，無執行 `git reset`、`git clean` 或強制覆寫。
- **既有報告完整保留：**
  - `docs/audit-2026-12-25-pedagogical-production-audit.md`（98,338 bytes，未更動）
  - `docs/audit-remediation-2026-12-25-report.md`（33,688 bytes，未更動）
  - `docs/quality/golden-eval-2026-10-19.json`／`.md`（未更動）

---

## 2. 檢視檔案清單

- 規則與設定：`AGENTS.md`、`src/server/config.ts`、`src/server/db/connection.ts`、`src/server/db/migrations.ts`、`src/server/seed/index.ts`、`src/server/seed/hkdse-public-domain-files.ts`
- Workstream A（MCQ）：`src/server/llm/chronology-stem.ts`、`src/server/llm/prompt.ts`、`src/server/llm/question-quality.ts`、`src/server/llm/validation.ts`、`src/server/services/essay-similarity.ts`、`tests/pilot-deepseek-findings.test.ts`、`tests/question-quality-limits.test.ts`、`tests/question-quality.test.ts`
- Workstream B（DBQ）：`src/lib/dbq-types.ts`、`src/lib/dbq-source-display.ts`、`src/server/services/dbq-generator.ts`、`src/app/api/dbq/prompts/[promptId]/route.ts`、`src/components/DbqWorkbenchView.tsx`、`tests/ui/remediation-journeys.spec.ts`

---

## 3. 修改與新增檔案及原因

### 新增檔案（5 份）

| 檔案 | 用途 |
|---|---|
| `src/server/llm/mcq-verifier.ts` | 獨立 12 維 MCQ 確定性品質驗證器（Fail-Closed：`pass` / `pending-verification` / `rejected`） |
| `src/lib/dbq-image-terminology.ts` | 香港中學歷史科英譯繁體中文標準譯名庫、大陸／簡體用語正規化、標註驗證與 `reviewerNote` 過濾工具 |
| `tests/fixtures/mcq-quality-dataset.ts` | 版本化合成 MCQ 品質評測資料集（`2026-12-25.1`，18 題，全數標註 `synthetic-test`） |
| `tests/mcq-quality-verification.test.ts` | 涵蓋 18 題資料集、題幹括號年份洩漏、選項年份洩漏及系統提示詞規則的單元測試 |
| `tests/dbq-image-translation-quality.test.ts` | 涵蓋 DBQ 圖像文字辨識、香港繁中譯名、重複標籤、低置信度、原圖保留及真實性分離之 11 項單元測試 |

### 修改檔案（10 份）

| 檔案 | 修改摘要 |
|---|---|
| `src/server/llm/chronology-stem.ts` | 擴充偵測事件後括號年份洩漏（`TRAILING_DATED_EVENT`），並新增 `chronologyOptionsLeakReason()` 偵測選項年份洩漏 |
| `src/server/llm/prompt.ts` | 強化 `buildSystemPrompt(stage)` 規則 11 與 14，禁止模糊指代、雙重否定、因果錯位、拼湊陳述及杜撰引言，並補齊初中淺白鷹架指引 |
| `src/server/llm/question-quality.ts` | 擴充 `QualityIssueCode`，新增可選參數 `options?: { stage?: QuestionStage }`，整合 `verifyMcqQuality()` 至 `checkQuestionQuality()` |
| `src/lib/dbq-types.ts` | 向後相容擴充 `dbqImageTextCalloutSchema`（`boundingBox`、`textRole`、`ocrConfidence`、`translationConfidence`、`translationSource`、`verificationStatus`、`reviewerNote`）及 `imageTextStatus`（**無須新增資料庫 migration**） |
| `src/lib/dbq-source-display.ts` | 補齊 `dbq_e006807331104ae3` 與 `dbq_6c55e5f92a894591` 完整中譯欄位，並對所有題組執行規範化、計算 `imageTextStatus` 及移除 `reviewerNote` |
| `src/server/services/dbq-generator.ts` | 升級規則 `3b` 與 `backfillMissingImageTextTranslations()` Vision prompt，涵蓋 11 類可見文字並相容舊版純字串與新版結構化 `callouts` 回應 |
| `src/components/DbqWorkbenchView.tsx` | 史料卡與燈箱統一渲染 `textRole`、自動換行、`原文模糊／譯註待覆核`、`missing-translation` 提示及「譯註與史料真實性分離」聲明，絕不顯示 `reviewerNote` |
| `tests/pilot-deepseek-findings.test.ts` | 配合嚴格化選項一致性驗證（Option A），為 2 項改寫測試補齊包含覆寫後 `correctAnswer` 的 `options` |
| `tests/question-quality-limits.test.ts` | 配合 Option A，將原先無法偵測的「康熙／清聖祖」及「工業革命／產業革命」兩項舊限制斷言更新為已能正確攔截 `multiple-defensible-options` |
| `tests/ui/remediation-journeys.spec.ts` | 新增手機 `375×812` 視窗測試：低置信度標籤警示、待譯註提示、真實性分離聲明、不顯示 `reviewerNote` 及無水平捲軸溢位 |

---

## 4. 重用的既有實作

本次 Sprint 嚴格避免重複建立平行架構，直接重用既有模組：

- `src/lib/history-lexicon.ts` 的 `historyAnswersMatch()`（已包含 `gradingExcludedAliases` 及 `requiresAny` 檢查）
- `src/server/services/essay-similarity.ts` 的 `detectExcludedSeniorScope()`（校本高中排除單元檢查）
- `src/lib/dbq-source-display.ts` 既有的 `CURATED_DBQ_IMAGE_TRANSLATIONS` 與 `applyCuratedDbqImageTranslations()`
- `src/app/api/dbq/prompts/[promptId]/route.ts` 既有非破壞性譯註套用流程
- `src/server/services/dbq-generator.ts` 既有的 `backfillMissingImageTextTranslations()`
- `src/components/DbqWorkbenchView.tsx` 既有的史料卡、放大燈箱及 `resolveDbqSourceAuthenticity()` 真實性標籤

---

## 5. MCQ 出題流程前後對照

### 完整可追溯架構圖

```text
Curriculum / Topic
  → Source Material (教材段落)
  → Generation Prompt (buildSystemPrompt(stage) + buildUserPrompt)
  → LLM Output (JSON)
  → Structural Validation (validation.ts)
  → Historical & Stem Verification (mcq-verifier.ts + chronology-stem.ts)
  → Quality Evaluation (question-quality.ts: checkQuestionQuality)
  → Review / Publish (Fail-Closed: AUTO_PUBLISH_VALIDATED_QUESTIONS 預設 false)
  → Student Display (不洩漏教師標記／內部欄位)
```

### 前後主要差異

| 環節 | 改善前 | 改善後 |
|---|---|---|
| 時序洩漏檢查 | 只檢查題幹「年份在前」（`1946年…`） | 同步檢查題幹「事件後括號年份」（`…（1946年）`）及選項內年份洩漏 |
| 系統提示詞 | 未明列禁止模糊指代與雙重否定，初中指引留空 | 規則 11／14 明確禁止模糊指代、雙重否定、因果錯位、拼湊陳述及杜撰引言；補齊初中時空鷹架指引 |
| 獨立驗證層 | 無統一 12 維 MCQ 驗證器 | 新增 `verifyMcqQuality()`，涵蓋 12 項品質維度與 Fail-Closed 狀態分級 |
| 選項唯一性與等價別名 | 「康熙／清聖祖」、「工業革命／產業革命」屬已知無法偵測限制 | **Option A 決策**：直接接入 `checkQuestionQuality()`，攔截為 blocking `multiple-defensible-options` 及 `no-correct-answer` |

---

## 6. MCQ 12 維品質契約

`MCQ_QUALITY_DIMENSIONS` 定義如下 12 項維度，每一項輸出 `pass`、`pending-verification` 或 `fail`：

1. `historical-accuracy`（史實與年份教材依據）
2. `curriculum-alignment`（課程範圍對齊）
3. `stage-alignment`（初中／高中學段適配，攔截高中排除單元及初中誤用 HKDSE 術語）
4. `stem-clarity`（禁止雙重否定與繞口句式）
5. `historical-context`（禁止無時空錨點的模糊指代，如「當時」「這件事」）
6. `assessment-objective`（提問焦點與選項因果類型一致性）
7. `answer-uniqueness`（必須有且只有一個可辯護正確答案）
8. `distractor-plausibility`（干擾項結構合理性，配合既有 `option-quality.ts`）
9. `no-option-overlap`（選項字面高度重疊檢查，門檻 `shorter / longer >= 0.5`）
10. `no-answer-leakage`（題幹定義洩題及時序選項年份洩漏檢查）
11. `explanation-consistency`（解釋不得否定標準答案或指稱錯誤選項為答案）
12. `source-traceability`（至少 10 字逐字教材節錄）

**Fail-Closed 判定：** 任何 `blocking` → `rejected`；任何 `uncertain` → `pending-verification`（在 `checkQuestionQuality()` 中轉為 `revise`，暫緩自動發布）；全部通過 → `pass`。

---

## 7. 新增回歸評測資料集與測試案例

- 檔案：`tests/fixtures/mcq-quality-dataset.ts`（版本 `2026-12-25.1`）
- 題數：**18 題繁體中文合成測試題**，涵蓋中一至中三（junior）與中四至中六（senior）。
- **審核狀態聲明：** 18 題全部明確標註 `reviewStatus: "synthetic-test"`，**沒有任何題目冒充 `teacher-approved`**。
- 涵蓋類型：史實辨認、相近時期區分、條約／機構辨析、模糊指代題幹、雙重否定、多個等價答案、無正確答案、因果錯位、時序選項洩漏、未支持年份、解釋與答案矛盾、題幹洩題、選項重疊、高中超範圍單元、初中誤用 HKDSE 術語、人權宣言比較、節錄過短。
- **Option A 決策紀錄：** 將 `verifyMcqQuality()` 嚴格規則直接納入 `checkQuestionQuality()` 後，發現 `tests/question-quality-limits.test.ts` 中 2 條「舊已知限制」測試（`康熙`／`清聖祖`、`工業革命`／`產業革命`）及 `tests/pilot-deepseek-findings.test.ts` 中 2 條未同步覆寫 `options` 的改寫測試受到影響。經核准採 Option A 保留嚴格防護並更新該 2 份測試斷言，完整關閉已知的等價選項漏網缺陷。

---

## 8. DBQ 圖像文字辨識（OCR）與繁體中文譯註流程前後對照

| 環節 | 改善前 | 改善後 |
|---|---|---|
| 資料契約 | `{ originalText, translation, objectLocation, confidence }` | 向後相容擴充 `boundingBox`、`textRole`（12 類）、`ocrConfidence`、`translationConfidence`、`translationSource`、`verificationStatus`、`reviewerNote`（學生端剝離）及 `imageTextStatus` |
| Vision Prompt 與回填 | 僅涵蓋一般標題與小字，回傳純字串 `{"translation": "..."}` | 明確列舉 11 類可見文字（主標題、副標與圖說、物件標籤、對話氣泡、人名地名機構、日期年份、地圖標註、圖表標題與軸標、數值單位、註腳、口號標語），支援結構化 `callouts` 並向下相容舊版字串與 `NONE` → `no-foreign-text` |
| 譯名一致性 | 依賴模型輸出 | 統一經 `verifyAndNormalizeImageTextCallouts()` 正規化香港歷史科繁體中文譯名 |
| 不確定與缺漏揭露 | 僅檢查 `confidence === "low"` | 凡 `ocrConfidence`、`translationConfidence` 或 `confidence` 為 `low`，強制設為 `uncertain`，UI 顯示「原文模糊／譯註待覆核」；缺漏時顯示「部分圖像文字尚未完成中譯核對，請先以原圖為準」 |
| 原圖保護 | 保留原圖 | 維持原圖 URL 完全不變（非破壞性），不生成偽造替代圖 |

---

## 9. 香港中學歷史科繁體中文譯名與正規化決策

`src/lib/dbq-image-terminology.ts` 收錄 72+ 條常用英譯中詞條及簡體／非香港譯名正規化規則，重點案例：

- `League of Nations` → **國際聯盟**（`dbq_e006807331104ae3`，標示位置：「漫畫中樹幹上的英文標籤」）
- `CHINA` → **中國**（`dbq_6c55e5f92a894591`）
- 人物：`Hitler` → **希特拉**（非「希特勒」）、`Stalin` → **史太林**（非「斯大林」）、`Churchill` → **邱吉爾**（非「丘吉尔」）
- 事件／計劃／條約：`Korean War` → **韓戰**（非「朝鮮戰爭」）、`Marshall Plan` → **馬歇爾計劃**（非「馬歇爾計畫」）、`Treaty of Versailles` → **《凡爾賽條約》**、`NATO` → **北大西洋公約組織**、`Legislative Council` → **立法局**、`Manchuria` → **滿洲**、`ITALY` → **意大利**（非「義大利」）
- 重複標籤處理：以 `(originalText, objectLocation)` 去重，保留出現於不同物件或人物位置的相同英文標籤。

---

## 10. 史料卡／放大燈箱與手機版面驗證證據

透過 Playwright（Chromium）於隔離暫存資料庫執行 `tests/ui/remediation-journeys.spec.ts`：

1. `dbq_e006807331104ae3`：史料卡與燈箱均正確顯示 `League of Nations` → `國際聯盟` 與「樹幹」位置標註，並同時區分「真實歷史史料（已核實）」與「AI 創作歷史情境（非真實史料）」。
2. `dbq_6c55e5f92a894591`：史料卡與燈箱均正確顯示 `CHINA：中國`。
3. 學生 `/records` 顯示「資料回應題」分頁及「歷史思維能力剖析（L1–L4）」，學生呼叫 `/api/teacher/analytics` 被拒絕（401／403）。
4. **手機 `375×812` 視窗驗證**：
   - 顯示 `原文模糊／譯註待覆核`
   - 顯示 `部分圖像文字尚未完成中譯核對，請先以原圖為準。`
   - 顯示 `註：譯註僅協助閱讀原圖外文，不改變原圖內容，亦不代表史料真實性或出處已獲核實。`
   - 顯示 `口號／諷刺標語` 角色標籤
   - `INTERNAL-TEACHER-ONLY-NOTE` 在學生 DOM 中計數為 `0`
   - `document.documentElement.scrollWidth - window.innerWidth <= 2`（無水平捲軸溢位）

---

## 11. 測試與驗證結果（依 6 層證據嚴格區分）

| 證據層級 | 執行項目 | 結果與精確計數 | 狀態 |
|---|---|---|---|
| 1. 確定性單元與整合測試 | `npm test`（`LLM_PROVIDER=mock`, `VISION_LLM_PROVIDER=mock`） | **209/209 測試檔通過；3,151 通過、4 跳過（`tests/materials-parsers.test.ts`）、0 失敗**（26.86s）；含 `mcq-quality-verification.test.ts`（22/22）、`dbq-image-translation-quality.test.ts`（11/11）、`authz-negative.test.ts`、`pilot-deepseek-findings.test.ts`（17/17）、`question-quality-limits.test.ts`（15/15） | PASS |
| 1. 靜態型別／規範／建置 | `npm run typecheck` / `npm run lint` / `npm run build` / `npm run verify:build` | `typecheck`: **0 錯誤**；`lint`: **0 錯誤、1 既有警告**（`scripts/verify-questionbank-sync.ts:29:8`）；`build`: exit 0；`verify:build`: exit 0（無預渲染頁面） | PASS |
| 2. Mock／確定性評估 | `npm run dbq:eval`、`npm run essay:eval`、`npm run tutor:simulate-dse` | DBQ 評估 **8/8 PASS**；Essay 評估 **8/8 PASS**；Tutor 模擬 **16/16 PASS** | PASS |
| 3. Playwright／UI 端對端測試 | `tests/ui/remediation-journeys.spec.ts`（隔離暫存 SQLite） | **4/4 通過**（6.6s，Chromium；含桌面與手機 `375×812`） | PASS |
| 4. 真實 AI 供應商評測 | 付費／即時 LLM 及 Vision OCR 實測 | 本次未獲授權且未設預算，**未執行** | **NOT VERIFIED** |
| 5. 教師人工驗證 | 真實教師批改 DBQ／Essay 樣本與 MCQ 專家審閱 | 本儲存庫仍無真實教師標註樣本，**未完成** | **BLOCKED** |
| 6. 正式環境驗證 | 雲端 DB 中 `dbq_e006807331104ae3` 與 `dbq_6c55e5f92a894591` 實機檢查 | 本次禁止存取正式資料庫，**未執行** | **BLOCKED** |

> 註：未重跑 `npm run golden:eval`，因該指令會覆寫歷史報表檔 `docs/quality/golden-eval-2026-10-19.*`。

---

## 12. 安全性、權限隔離與真實性分離檢查

- **負向授權回歸：** `tests/authz-negative.test.ts` 全數通過，學生存取教師／管理端 API 均於伺服器端被拒絕；Playwright 亦驗證 `/api/teacher/analytics` 回傳 401／403。
- **內部審核欄位隔離：** `reviewerNote` 由 `stripInternalCalloutFields()` 在 `applyCuratedDbqImageTranslations()` 中一律剝離（含非指定之自訂題組 ID），並由單元測試與 Playwright DOM 檢查確認不洩漏給學生。
- **譯註與真實性嚴格分離：** 單元測試確認即使 `sourceAuthenticity === "ai-reconstruction"` 的漫畫取得 `verificationStatus: "verified-translation"`，`resolveDbqSourceAuthenticity()` 仍維持 `isAiReconstruction: true` 與 `isVerified: false`，UI 並明示譯註不代表史料真實性或出處已獲核實。

---

## 13. 遺留限制與已知缺陷

1. **【重要透明揭露】本機 `data/app.db` 曾被誤開一次：** 準備 Playwright 隔離暫存 DB 時，第一次命令誤設環境變數 `DATABASE_PATH`（實際設定變數為 `APP_DATABASE_PATH`），導致 `getDb()` 曾開啟本機未追蹤的 `data/app.db`（31,006,720 bytes）並執行冪等的 `runMigrations()`／`seedCurriculum()`，使檔案 `LastWriteTime` 由 `23/12/2026` 變為 `25/12/2026 9:44:58`。隨即以唯讀連線確認 `schema_migrations` 顯示 `0043-ai-verification-and-dbq-enhancements` 早於 `2026-12-25T00:16:25.588Z` 已套用（非本次新增）；後續已改用正確的 `APP_DATABASE_PATH` 指向暫存目錄完成 Playwright 測試。
2. **正式環境兩則 DBQ 圖片實況尚未核實：** `dbq_e006807331104ae3` 與 `dbq_6c55e5f92a894591` 僅存在於正式雲端資料庫，本機僅以隔離測試資料與單元測試驗證渲染與譯註邏輯。
3. **MCQ 驗證器目前為確定性規則層：** 尚未接入獨立的第二套真實 LLM 交叉驗證（需預算與授權），對語義隱晦的「多個選項皆可在廣義史學上成立」仍須輔以即時模型交叉檢查或教師抽查。
4. **Vision OCR 未經真實多張歷史漫畫實測：** `backfillMissingImageTextTranslations()` 的結構化輸出契約已就緒，但真實圖片的座標準確度與模糊手寫字識別率尚未進行付費實測。
5. **AI 評分仍屬 `NOT CALIBRATED`：** 缺少真實教師批改 DBQ／Essay 基準資料前，不可宣稱 AI 評分等效於考評局或教師評分。
6. **既有本機 `data/app.db` B-tree 異常與單機 SQLite 限制：** 前序稽核記錄的 `data/app.db` 損壞及 Cloud Run 單實例 SQLite 限制依然存在，待另行規劃遷移。

---

## 14. 真實 AI 供應商評測要求

- 以已授權 API 預算對至少 30 題高中與初中新生成 MCQ 進行「生成模型 ≠ 獨立查核模型」雙模型交叉評測，量測 12 維契約攔截率與誤報率。
- 以真實政治漫畫、地圖與統計圖表至少 15 張執行 Vision OCR，核對 11 類文字覆蓋率、位置標註準確度、低置信度誠實標記率及香港繁中譯名符合率。

---

## 15. 教師人工驗證要求

- 由香港中學歷史科教師抽審 `tests/fixtures/mcq-quality-dataset.ts` 並補充至少 20–30 題真實題庫樣本，才可將相應條目由 `synthetic-test` 推進至 `pending-teacher-review`／`teacher-approved`。
- 收集真實教師批改之 DBQ 與 Essay 腳本（含初中與高中、六大論述題型），以計算 MAE、QWK 及史實錯誤偵測精準度／召回率。

---

## 16. 正式環境驗證要求

- 獲得授權後，以唯讀方式查詢 Cloud Run 正式資料庫確認 `dbq_e006807331104ae3` 與 `dbq_6c55e5f92a894591` 的實際 `sources` JSON、原圖 URL 及 `imageTextCallouts`，並於正式學生介面目測確認史料卡、放大燈箱及手機版面顯示。

---

## 17. 更新後發佈判決

**`READY FOR AI VERIFICATION`**

理由：本次 Sprint 已完成 MCQ 12 維確定性品質契約與 Fail-Closed 驗證、DBQ 圖像文字辨識與香港繁體中文標準譯名增強、手機版面與安全隔離測試，並取得全部 209 個 Vitest 測試檔（3,151 項通過）、`typecheck`、`lint`、`build`、`verify:build`、離線評估與 Playwright 4/4 通過之完整本機證據。但因真實 AI 供應商評測（`NOT VERIFIED`）、教師人工驗證（`BLOCKED`）及正式環境兩則 DBQ 驗證（`BLOCKED`）尚未完成，依發佈門檻**維持 `READY FOR AI VERIFICATION`，不升級至 `READY FOR LIMITED PILOT`**。

---

## 18. 下一階段獲授權驗證之精確指令

```powershell
# 1. 在具備已授權真實 AI 憑證與預算環境執行獨立評估（請先設定 API Key 及預算上限）
# npm run dbq:eval
# npm run essay:eval
# npm run tutor:simulate-dse

# 2. 使用全新隔離暫存資料庫執行 Playwright 測試（務必使用 APP_DATABASE_PATH，切勿指向 data/app.db）
$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("pw-iso-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmpDir | Out-Null
$srcDb = Join-Path $tmpDir "source.db"
$env:APP_DATABASE_PATH = $srcDb
$env:LLM_PROVIDER = "mock"
$env:VISION_LLM_PROVIDER = "mock"
npx tsx -e "import { getDb, closeDefaultDatabase } from './src/server/db/connection'; import { runMigrations } from './src/server/db/migrations'; import { seedCurriculum } from './src/server/seed/index'; const db = getDb(); runMigrations(db); seedCurriculum(); closeDefaultDatabase();"
$env:UI_TEST_SOURCE_DB = $srcDb
npx playwright test tests/ui/remediation-journeys.spec.ts --reporter=list
Remove-Item -Recurse -Force $tmpDir -ErrorAction SilentlyContinue

# 3. 獲正式環境唯讀授權後，核實兩則 DBQ 記錄是否含正確譯註欄位（唯讀，不寫入）
# SELECT id, json_extract(sources_json, '$[0].imageTextTranslation'), json_extract(sources_json, '$[0].imageTextCallouts')
# FROM dbq_prompts WHERE id IN ('dbq_e006807331104ae3', 'dbq_6c55e5f92a894591');
```
