# 資料回應題（DBQ）自學工作坊與雙軌參考架構說明

本模組為中一至中六學生提供校本歷史資料回應題（Data-Based Questions, DBQ）互動自學訓練，涵蓋初階資料線索提取、多則史料對照推論，以及高階結合「個人所知史實」的綜合評析，並在資料庫與 API 層實施嚴格的**出版社材料伺服器端隔離**。

---

## 一、核心設計與課程規格

| 項目 | 規格 | 對應程式 |
| --- | --- | --- |
| 課程階段 | 初中（課題 1–12）／ 高中（`hs-topic-1` 至 `hs-topic-5`） | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 擬卷規格（`examFormat`） | `junior-quick`（初中 12 分：`(a)2 + (b)4 + (c)6`，含基於資料的開放式雙向延伸討論 (c) 題；60 題內建題組與既有資料庫自動冪等升級）、`junior-exam`（10–12 分）、`senior-dse`（15 分：3+4+8）、`inquiry-multi`（多史料探究） | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 核心技能（`DBQ_SKILLS`） | `clue-inference`、`compare-sources`、`source-evaluation`、`source-and-knowledge` | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 細分能力標籤（`DBQ_SUB_SKILLS`） | `cartoon-reading`、`data-trend`、`multi-perspective`、`empathy-scenario`、`usefulness-limitation` | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 高中範圍過濾 | 嚴格排除「0 引言」、「3.2 東南亞的現代化與蛻變」、「4.3.2 其他主要衝突」 | [src/server/services/essay-similarity.ts](../src/server/services/essay-similarity.ts) |

---

## 二、學生工作坊互動功能（`/dbq` 與 `/dbq/[promptId]`）

1. **多模態史料呈現與純視覺顯示規則**（[DbqWorkbenchView.tsx](../src/components/DbqWorkbenchView.tsx)、[DbqSourceChart.tsx](../src/components/DbqSourceChart.tsx)、[dbq-source-display.ts](../src/lib/dbq-source-display.ts)）：
   - **純視覺／圖表史料不重複文字描述**：透過 `resolveDbqSourceDisplay` 及 `inferCartoonOrPosterSourceType` 統一判斷顯示方案；當漫畫、海報、照片或地圖已具備圖片時，學生作答頁隱藏 `content` 文字描述，漫畫並隱藏 `圖說`（且以 `source.title` 作為 `imageAltText` 避免洩漏畫面線索）；若舊題或 AI 生成題被誤標為 `"text"` 但實為政治漫畫／宣傳海報，讀取（`GET /api/dbq/prompts/[promptId]`）與批改時會自動修復類型並按需補繪圖片。
   - **圖像資料與燈箱放大**：支援政治漫畫（`cartoon`）、歷史海報（`poster`）、照片（`photo`）與地圖（`map`），點擊圖片即可於頁面內放大檢視細節。內建 5 張原創示範政治漫畫 SVG（[public/dbq-cartoons/](../public/dbq-cartoons/)），遇未配圖之漫畫題組時透過 [dbq-cartoon-generator.ts](../src/server/services/dbq-cartoon-generator.ts) 按需以 Vertex AI／Gemini 圖像生成自動補全，並以 `extractCartoonTextRequirements` 抽出必須保留的繁體中文標籤／底部文字，配合 Vision LLM 視覺核對及最多 1 次自動重繪；圖片資產串流（`GET /api/dbq/assets/[assetId]`）啟用 `Cache-Control: private, max-age=300`（未核實或草稿仍嚴格阻擋）。
   - **結構化數據表格與 5 款純 SVG 圖表**：除標準邊框數據表（`tableData`，19 則內建表格種子史料已於 `ensureStarterDbqPrompts` 冪等回填）外，支援 **5 款內建純 SVG 統計圖表**——**垂直棒形圖（`bar`）**、**橫向棒形圖（`horizontal-bar`）**、**堆疊棒形圖（`stacked-bar`，遇負值自動回退 `bar`）**、**折線圖（`line`）**與**圓餅圖（`pie`）**（`chartData`），支援將教師貼上的 CSV／TSV 數據自動轉換繪圖（[dbq-table-parser.ts](../src/lib/dbq-table-parser.ts)），並透過 [dbq-chart-inference.ts](../src/lib/dbq-chart-inference.ts) 自動從 `tableData`、全形管線表格或含數字時序描述文字推斷及正規化圖表；AI 生成圖表若在 `content` 提及未繪製的額外維度（例如「圖中另標示…」）亦會自動重試補全（[dbq-generator.ts](../src/server/services/dbq-generator.ts)），並於圖表／表格成功渲染時隱藏文字敘述。
   - **Vision 多模態出題與批改**（[chat-client.ts](../src/server/llm/chat-client.ts)）：使用 Gemini 或支援視覺的 OpenAI 相容引擎時，伺服器會直接把資料圖片編碼為多模態附件送入模型，實現「看圖出題」與「看圖核對畫面線索批改」（若引擎為純文字 DeepSeek 則自動降級文字模式並提醒）。
   - **AI 自訂出題介面順序與數據格式自選**（[DbqHubView.tsx](../src/components/DbqHubView.tsx)）：學生可於選填表單依次設定自訂焦點、題型、微技能、**數據呈現方式**（`preferredDataFormat`：自動或指定 5 款圖表／數據表之一）及兩個參考來源勾選框後，再按置於表單下方的「✨ 立即 AI 生成新題」按鈕；介面同步顯示目前課題已核實史料數與外網參考開關狀態（`aiCapabilities`），生成後亦標記配對／參考結果（`meta`）。
   - **紙筆作答拍照 OCR 轉錄**（[HandwritingPhotoUploader.tsx](../src/components/HandwritingPhotoUploader.tsx)、`POST /api/handwriting/ocr`）：學生可於各分題作答框下方拍攝或上載 1–3 頁手寫答案（瀏覽器端壓縮、伺服器記憶體內即時轉錄、不寫入永久儲存），核對文字後提交批改。
   - **精簡史料出處與題庫主視覺**（[dbq-types.ts](../src/lib/dbq-types.ts)、[DbqHubView.tsx](../src/components/DbqHubView.tsx)）：以 `formatConciseProvenance` 將冗長來源註記濃縮為「取材自…／改寫自…」，並於 `/advanced` 突出「📚 平台精選題庫」主視覺篩選與「全部／🏛️ 平台精選題庫／✨ 我的 AI 題目」標籤。
2. **校本非文字史料庫與權威官網參考**：
   - **校本非文字史料庫（`dbq_media_library`）**：教師可於 `/teacher/dbq` 單張上載圖片、貼上 CSV／TSV 數據、檢索美國國會圖書館（`loc.gov`）公有領域歷史圖像（經伺服器防 SSRF 檢查下載落盤），或使用**「📂 本機資料夾批次上載（HIST）」**一次掃描本機教學資料夾，自動分流校本圖片／地圖（含 `高中\地圖`）、CSV／TSV、校本 `.docx` 內嵌圖片與數據表（附帶文件文字脈絡），以及出版社題庫（嚴格隔離寫入 `dbq_reference_samples`），並自動排除學生名單 `.xlsx` 與佳作（**全部新增史料預設待核實 `verified_for_students = 0`**）。教師可於上載後自動或手動執行**「🤖 AI 讀圖自動核實」**（[dbq-media-ai-review.ts](../src/server/services/dbq-media-ai-review.ts)），由視覺模型同時讀圖與文件脈絡判定是否合格、自動精準重命名與修正課題、排除答案頁／不教單元／純裝飾圖示／學生私隱並核實開放（或一鍵手動核實／移除淘汰項目）。只有經核實開放後，學生端 AI 出題才能透過 `collectNonTextDirectives` 配對真實圖片與數據素材；若該課題尚未有任何已核實入庫圖片，AI 會回退至生成示範漫畫或統計圖表。`GET /api/dbq/prompts` 會按課題回傳已核實史料數量（`aiCapabilities.verifiedMediaCountsByTopic`）。
   - **白名單官網文字參考**（[dbq-web-sources.ts](../src/server/services/dbq-web-sources.ts)）：在啟用 `TUTOR_WEB_SUPPLEMENT_ENABLED` 及搜尋供應商（主要／後備 `Brave → DeepSeek`）就緒時，教師與學生端 AI 生成 DBQ 可參考白名單權威官網的**文字摘錄**並標註 `sourceUrl` 出處（**僅限文字補充，不會直接抓取外部網站圖片**）。透過 [tutor-web-supplement.ts](../src/server/services/tutor-web-supplement.ts) 新增之可選 `maxBudgetMs` 參數，DBQ 出題採用獨立的 **5,000 ms** 搜尋與抓取預算（學伴即時對話維持 2,000 ms 上限），並於 `GET /api/dbq/prompts` 回報 `aiCapabilities.webSourcesEnabled`。
3. **初中 BD 答題鷹架（`scaffold`）**：
   - 初中分題可配摺疊「🪜 開啟答題鷹架」，提供思考步驟（`stepQuestions`）、二選一立場引導（`binaryChoicePrompt`）及一鍵插入作答框的句式骨架（`sentenceStarters`），絕不洩露標準答案。
4. **高中逐步史料摘錄筆記（`inquirySteps`）**：
   - 多史料題組提供可摺疊「🧭 逐步史料摘錄筆記」，協助學生在動筆前先逐則歸納線索與立場。
5. **錯誤觸發微攻略卡與教材溯源**（[history-scaffolds.ts](../src/lib/history-scaffolds.ts)）：
   - 批改後按分題診斷自動配發 7 款微攻略卡（例如 `missing-source-clue`、`missing-personal-knowledge`、`missing-second-source`、`cartoon-no-visual-clue`、`comparison-no-criterion`、`verbatim-copy`、`data-no-figure`）。
   - 顯示 `capReasons`（校準限制標籤）、`verbatimCopyWarning`（過度照抄提示）及「📚 批改參照之校本教材」（`groundingSources`，每段節錄上限 60 字）。

---

## 三、確定性評核校準與護欄（[dbq-feedback.ts](../src/server/services/dbq-feedback.ts)）

`applyDbqSubCalibratedGuardrail` 及 `detectVerbatimSourceCopy` 於 AI 模型批改與離線後備批改時一律套用，並結合 `inferCartoonOrPosterSourceType` 涵蓋被誤標類型的漫畫／海報史料（批改提示詞亦明確標明學生端僅見圖像／圖表／表格，不重複呈現隱藏的文字描述），對齊香港考評局及校本評卷標準：

1. **高分綜合題（≥ 6 分）雙軌檢查**：未見結合「個人所知史實」或欠缺資料引證時，該分題得分上限封頂於 **50%**，並配發對應微攻略卡。
2. **雙資料／多資料比較檢查**：題幹要求並用「資料 A 及資料 B」但作答漏引其一，得分上限調整為 **75%**（`missing-second-source`）。
3. **漫畫／立場題無視覺或資料線索**：≥ 3 分之立場／漫畫推論題只寫態度結論而欠具體線索，僅獲立場基礎分（上限 **1 分**）。
4. **整句照抄原文防呆**：5-gram 重疊率高於門檻時標記 `verbatimCopyWarning = true`，得分封頂於 **50%**（`verbatim-copy`）。
5. **同義譯名歸一與知識點溯源**：內建課本與歷屆試卷常見譯名同義詞組（如杜魯門主義／杜魯門宣言、薩拉熱窩／塞拉耶佛等）及 `collectDbqGroundingSources` 教材檢索。

---

## 四、雙軌隔離架構：出版社材料僅存伺服器端

### 資料庫結構（Migrations `0039` & `0040`，[migrations.ts](../src/server/db/migrations.ts)）

| 資料表 | 用途 | 誰可讀取 |
| --- | --- | --- |
| `dbq_reference_samples` | 存放出版社題庫（`NJCDN`／`HNC`／`Hist_QB`／齡記／雅集／模擬卷）及歷屆試題的**結構摘要、題型欄位與題幹指紋**（`origin_type`、`prompt_fingerprint`） | **僅伺服器端 AI 生成／教師管理 API**；學生端永不讀取 |
| `dbq_prompts` | 存放校本自編題組與 AI 原創原題（經教師審核發布）；教師用欄位 `markingPoints`、`structuredMarkingPoints`、`levelRubric`、`commonPitfalls` 於學生端讀取時完全剝除 | 已發布題目對學生公開；草稿與教師評分點僅教師可見 |
| `dbq_assets` | 存放校本工作紙、教師上載或 `loc.gov` 匯入之圖片儲存定位（`storage_locator`、`mime_type`、`prompt_id`）；啟用 `BACKUP_BUCKET` 時經 [dbq-asset-gcs-mirror.ts](../src/server/storage/dbq-asset-gcs-mirror.ts) 自動鏡像至 GCS 並在冷啟動時還原 | 透過 `GET /api/dbq/assets/[assetId]` 串流，**草稿／停用／未綁定／未核實圖片嚴格限教師／管理員**，已發布題目或已核實史料庫項目始容許學生讀取 |
| `dbq_media_library` | 存放校本非文字史料（漫畫、海報、照片、地圖、CSV／TSV 表格與 SVG 圖表），支援教師核實開關（`verified_for_students`） | 教師完整管理；學生 AI 出題僅可抽取 `verified_for_students = 1` 項目 |
| `grading_calibration_samples` | 存放校本範文評級與教師評語（`kind`、`target_band_or_score`、`teacher_commentary`），僅供批改服務端參考校準 | **僅伺服器端批改與教師介面** |

### 相關 API 與權限

- `GET / POST /api/teacher/dbq/references` & `DELETE /api/teacher/dbq/references/[sampleId]`：教師專用 DBQ 參考樣本庫管理（支援上載 `.docx`／`.txt` 自動抽離結構摘要，並支援傳入 `relativePath` 推斷年級與課題及自動去重回報）。
- `POST /api/teacher/dbq/assets`：教師圖片資產上載端點（魔術位元驗證 PNG／JPG／WebP／GIF，≤ 5 MB）。
- `GET / POST /api/teacher/dbq/media` & `PATCH / DELETE /api/teacher/dbq/media/[mediaId]`：教師專用校本非文字史料庫管理（`GET` 上限 400 筆、`POST` 支援 `deduplicate` 去重）及核實狀態切換。
- `POST /api/teacher/dbq/media/import-docx`：由校本 `.docx` 自動擷取內嵌圖像（附帶文件脈絡、過濾小圖示並去重）與 HTML 表格（自動產生折線／棒形圖）寫入 `dbq_assets` 與 `dbq_media_library`。
- `POST /api/teacher/dbq/media/batch-verify`：教師一鍵批量切換待核實史料的 `verifiedForStudents` 開放狀態。
- `POST /api/teacher/dbq/media/ai-review`：透過 `visionLlm`（Vertex AI Gemini 3.8 Flash）同時讀圖及文件脈絡判定史料是否適合學生、自動修正課題與繁體中文標題並核實開放（每次最多 10 筆，帶確定性安全與不教範圍護欄）。
- `GET / POST /api/teacher/dbq/web-images`：教師專用美國國會圖書館（`loc.gov`）公有領域歷史圖像檢索與防 SSRF 下載匯入（預設待核實）。
- `GET /api/dbq/prompts` & `GET /api/dbq/prompts/[promptId]`：列出或讀取已發布／本人 AI 生成之 DBQ 題組；`prompts` 端點同時回傳 `aiCapabilities`（各課題已核實非文字史料數 `verifiedMediaCountsByTopic` 及 `webSourcesEnabled`），單題端點並自動修復誤標漫畫類型與回填 `tableData`／`chartData`。
- `GET /api/dbq/assets/[assetId]`：圖片資產權限守門與串流端點（`Cache-Control: private, max-age=300`）。
- `POST /api/handwriting/ocr`：學生與教職員紙筆拍照手寫 OCR 轉錄端點（優先使用 `visionLlm` 多模態視覺副引擎——Cloud Run 正式環境為 `VISION_LLM_PROVIDER=vertex` + `gemini-3.8-flash` 經 ADC 認證，亦支援 `GEMINI_API_KEY` 或 `OCR_API_KEY` Google Cloud Vision 後備；計入 AI 配額，相片不寫入永久儲存）。
- `POST /api/teacher/dbq/generate` & `POST /api/dbq/generate`：支援可選 `examFormat`、`subSkills`、`preferredDataFormat`（指定 5 款純 SVG 圖表或 `table`）、`useWebSources`、`preferNonTextFromLibrary`（教師端另支援 `attachedMediaIds`、`inlineAssets`、`pastedTableData`）並回傳生成統計 `meta`；生成器（[dbq-generator.ts](../src/server/services/dbq-generator.ts)）優先透過 `findTutorGrounding` 檢索校本教材、參照 `listDbqReferenceSamples` 的配分結構（不複製原文），純文字請求續用 DeepSeek 低成本主引擎，附帶非文字圖像時自動路由至 `visionLlm`（Vertex AI Gemini 3.8 Flash）讀圖命題與批改，並執行 `checkDbqAnswerability` 與相似度檢核。

---

## 五、批次 DOCX 雙軌匯入與校準指令

1. **雙軌匯入工具（[import-history-docx-assets.ts](../scripts/import-history-docx-assets.ts)）**：
   - `npm run import:history-docx -- --junior-dir "<初中路徑>" --senior-dir "<高中路徑>" --dry-run`（預覽解析結果，預設不寫入資料庫）
   - 改為 `--apply` 才正式寫入（校本題組預設為 `draft` 待教師審批；出版社檔案強制僅寫入 `*_reference_samples`）。
   - 自動略過 Mac AppleDouble 檔（`._*`）、暫存檔（`~$*`）、默書，以及高中不設單元（`0 引言`、`3.2 東南亞`、`4.3.2 其他主要衝突`），並過濾跨課題錯貼段落。
2. **HIST 資料夾自動掃描與批次上載 CLI（[scan-upload-hist-dbq.ts](../scripts/scan-upload-hist-dbq.ts)）**：
   - `npm run dbq:scan-hist -- --dry-run`（預設預覽本機 `HIST` 資料夾分類結果）
   - 支援 `--apply-local`（寫入本機資料庫與圖片儲存）及 `--remote <網址>`（配合 `--admin-token` 或 `--cookie` 上載至遠端伺服器）
3. **DBQ 校準與批次上載測試**：
   - `npm run dbq:eval`（[scripts/dbq-golden-eval.ts](../scripts/dbq-golden-eval.ts)）：於隔離暫存資料庫執行 8 項確定性校準案例。
   - `npx vitest run tests/dbq-workshop.test.ts tests/dbq-import-and-calibration.test.ts tests/dbq-multimodal-and-web.test.ts tests/dbq-junior-three-subquestions.test.ts tests/dbq-cartoon-generation.test.ts tests/dbq-chart-inference.test.ts tests/dbq-hist-batch-import.test.ts tests/dbq-media-ai-review.test.ts`：驗證雙軌路徑分類、管線格式與校本圖片／表格解析、草稿／未核實圖片存取守門、純視覺史料顯示規則、漫畫文字 Vision 核對重繪與示範 SVG 回填、5 款純 SVG 圖表推斷轉換與漏繪維度重試、`aiCapabilities`／`preferredDataFormat`／`meta`、初中 60 題 `(a)(b)(c)` 12 分擴充、Vision 訊息序列化、美國國會圖書館匯入防 SSRF 檢查、`HIST` 批次掃描與 DOCX 擷取、GCS 鏡像還原及 AI 讀圖與文件脈絡自動核實。
