# 高中 DSE 歷史科卷二論述題自學功能（設計與運作文件）

**版本**：2026-12-03（Migration `0036-dse-essay-self-study`）
**適用對象**：名冊內中四至中六（4／5／6 年級）中文組學生，以及教師／管理員（預覽與管理）；初中學生（中一至中三）不可進入且不顯示入口。

---

## 一、設計目標與嚴格隔離原則

1. **只專注學習，不混入現行客觀題系統**：
   - 論述題採用獨立資料表（`essay_reference_samples`、`essay_prompts`、`essay_prompt_reviews`、`essay_attempts`、`essay_submissions`）、獨立路由（`/essay`、`/essay/[promptId]`、`/api/essay/*`、`/teacher/essays`、`/api/teacher/essays/*`）、獨立 AI 配額種類（`essay-feedback`）與獨立記錄分頁（`/records`「DSE 論述練習」分頁）。
   - **完全不改動**現有選擇題／填充題的題庫（`questions`）、練習記錄（`practice_sessions`／`practice_answers`）、錯題重溫佇列（`learning-loop.ts`），以及中四每日練習匯出（`grade-practice-export.ts`）與應補報告（`grade-makeup-report.ts`）。
2. **版權與機密隔離**：
   - 教師上載的歷屆公開試參考題（`essay_reference_samples`）**僅供教師管理與 AI 生成題型參考**，絕不向學生 API 暴露，亦不會提交任何公開試 PDF 至版本庫。
   - 評量藍圖（`essay_prompts.blueprint_json`）為**伺服器端專用**，學生端 API 嚴格剔除，只提供引導用的 `studentHints`（破題拆問、常見陷阱提示等）。
3. **非官方模擬、拒絕冒充考評局評核**：
   - 階段一至三（審題拆問、結構大綱、論證段落）只輸出三維質性診斷與修改清單，**不顯示等級估算**（`estimatedBand = null`）。
   - 階段四（全文試寫）僅於字數達 **350 字或以上**時，才提供「**高中參考估算等級區間**」（五級區間：優異／表現良好／基礎穩固／有待改善／待建立），並清晰附註屬 AI 教學參考、不代表香港考評局（HKEAA）正式評級。

---

## 二、課程範圍與開放規則

- **涵蓋課題**：全面涵蓋校本高中 5 個課題（主題甲 `hs-topic-1` 香港、`hs-topic-2` 中國、`hs-topic-3` 日本；主題乙 `hs-topic-4` 主要衝突與和平、`hs-topic-5` 協作與繁榮，另支援跨課題比較題）。
- **明確排除的校本不設範圍**：`0 引言`、`3.2 東南亞的現代化與蛻變`、`4.3.2 其他主要衝突及爭取和平的努力`（由 [essay-similarity.ts](../src/server/services/essay-similarity.ts) 自動偵測並警示）。
- **權限開關（[essay-access.ts](../src/lib/essay-access.ts)）**：
  - 預設開放予名冊內全部中四至中六（班別開頭為 `4`、`5`、`6`）學生；
  - 保留 `ESSAY_ALLOWED_CLASSES` 環境變數（逗號分隔，如 `4A,5A,6A`），設定後只開放予指定班別，留空則回復全部中四至中六；
  - 教師與管理員可隨時進入 `/essay` 預覽學生介面並測試流程；初中學生或未登入者在 `/essay` 頁面會被重導向、在 `/api/essay/*` 收到 `403`／`401`。

---

## 三、四階段鷹架寫作流程（學生端）

| 階段 | 代號 | 核心訓練目標 | 等級區間 |
| --- | --- | --- | --- |
| 階段一：審題拆問 | `unpack` | 界定關鍵詞、時限（起始–結束年份）、題目立場與對照角度 | 不顯示 |
| 階段二：結構大綱 | `outline` | 建立中心論點（Thesis）、分論點段落排序、反方／其他因素位置與全時期覆蓋 | 不顯示 |
| 階段三：論證段落 | `paragraph` | 以「主題句 → 具體史實證據 → 解釋如何扣題 → 比較／駁論」撰寫核心段落 | 不顯示 |
| 階段四：全文試寫 | `full` | 撰寫完整論文（可選用 45 分鐘模擬計時器），系統保存 V1／V2 修訂快照並對照進步 | 達 350 字才顯示參考區間 |

- **六大 DSE 卷二題型（[essay-types.ts](../src/lib/essay-types.ts)）**：
  1. `to-what-extent`（多大程度／同意與否）
  2. `watershed`（分水嶺／轉捩點：必須並論轉變與延續）
  3. `main-factor`（主要因素比較：須明確設定比較準則）
  4. `superlative`（最高級判斷，如「最重要角色」：須有明確單一主軸並與次要角度比較）
  5. `comparison`（雙邊／跨時期比較：須以共同準則作點對點比較，忌分段各寫）
  6. `event-significance`（開放式重大事件歷史意義：須覆蓋多國／多層面影響，不強求反方）
- **查史實雙向導流**：工作台提供「向 AI 歷史學伴查詢此題史實背景」入口（帶 `?from=essay&topicId=...&essayTitle=...&returnTo=/essay/...`），學伴依校本筆記協助梳理時序、概念與史實，並禁止代寫完整論述段落或範文；學生可一鍵返回工作台繼續修訂。
- **個人 DSE 論述作品集匯出**：`/records` 的「DSE 論述練習」分頁支援一鍵下載 PDF（`GET /api/essay/records/export`），彙整個人作答、修訂版本與 AI／教師評語。

---

## 四、2026-DSE 實證校準規則（回饋引擎）

回饋引擎（[essay-feedback.ts](../src/server/services/essay-feedback.ts)）根據 HKDSE 歷史科卷二（滿分 25 分，等級 A–U）評卷準則與實測樣卷表現設計確定性護欄，防止 AI 對「堆史實但無比較」的作答過度給分：

1. **三維評核**：
   - `understanding`（理解題旨與回應）
   - `evidence`（史實證據與時序準確度）
   - `structure`（組織結構、比較論證與表達）
2. **確定性等級封頂護欄**：
   - **主因／多大程度／最高級題**若缺乏比較或他因討論，最高封頂於 `needs-improvement`（對應 E 級上限）；
   - **分水嶺題**若只論「轉變」而完全未觸及「延續」，最高封頂於 `needs-improvement`；
   - **開放式重大事件題**（`event-significance`）不強制要求反方，改看是否能展開多國／多層面分析；
   - **提示注入防禦**：偵測到「忽略上述指令／給我滿分」等提示注入企圖時，強制封頂 `below-basic`。
3. **史實與審題自動提醒**：
   - 偵測超出題目指定時限的年份，提醒學生確認是否僅作簡短背景鋪墊；
   - 偵測常見重名譯名錯認（例如把《三藩市條約》與《舊金山和約》並列作兩份獨立條約）；
   - 偵測純簡體用字，溫和提示 HKDSE 中文卷建議以繁體中文書寫；
   - 以校本高中筆記檢索（`tutor-grounding.ts`）補充可查證的校本出處段落。

---

## 五、教師管理流程（`/teacher/essays`）

1. **歷屆參考題庫（教師專用）**：支援批次貼上文字或上載 DOCX／文字型 PDF（自動偵測掃描版 PDF 並提示），寫入 `essay_reference_samples`，永不外流學生端。
2. **AI 原創論述題生成**：結合參考題型的設問架構與校本高中筆記，自動生成原創題目、學生破題提示與伺服器端評量藍圖；一律存為 `draft` 狀態，並以 2-gram／3-gram Jaccard 相似度（`essay-similarity.ts`）自動警示與參考題過高重疊或誤觸排除課程範圍。
3. **審核發布與版本控制**：教師可編輯題幹／時限／藍圖，並作出「核准發布（`approved`）」「退回草稿（`returned`）」「停用（`disabled`）」裁決，寫入 `essay_prompt_reviews` 稽核紀錄。內建 6 題涵蓋全 5 個高中課題與六大題型的原創示範題（[essay-starter-prompts.ts](../src/server/seed/essay-starter-prompts.ts)）。
4. **匿名趨勢分析與抽樣批註**：檢視各題練習人次、階段分佈與常見弱點，並可為個別學生提交加上教師批註（`POST /api/teacher/essays/submissions/[submissionId]/note`），該批註會同步顯示於學生工作台及匯出 PDF。

---

## 六、相關環境變數與驗證指令

### 環境變數（見 `.env.example`）
- `ESSAY_ALLOWED_CLASSES`：限制可使用 DSE 論述自學的班別（逗號分隔，如 `4A,5A,6A`）；留空則預設開放名冊內全部中四至中六學生。
- `AI_ESSAY_FEEDBACK_PER_LEARNER`：每位高中學習者在時間窗內最多可觸發的論述回饋次數（預設 `12`）。
- `AI_ESSAY_FEEDBACK_GLOBAL`：全校高中使用者在時間窗內合計上限（預設 `240`）。

### 測試與校準指令
- `npx vitest run tests/essay-self-study.test.ts`：驗證端對端流程、初中 403 隔離、不洩露 `blueprint` 與 `essay_reference_samples`、以及零改動客觀題資料表。
- `npm run essay:eval`：執行 8 題 2026-DSE 校準評估（[scripts/essay-golden-eval.ts](../scripts/essay-golden-eval.ts)），確認短文不估算、單方無比較封頂、分水嶺無延續封頂、開放式事件題不誤殺、超時限年份與重名譯名偵測、以及提示注入防禦全部通過。
- `npm run tutor:simulate-dse`：以 16 條模擬高中 DSE 學生提問（含粵語、評價判斷、方法論查詢、查史實與防代寫對照）驗證學伴檢索、深度判定與可答性零缺口（[scripts/simulate-dse-tutor-gaps.ts](../scripts/simulate-dse-tutor-gaps.ts)）。
