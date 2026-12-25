# AI History Platform — 部署與付費真實 AI 評測報告（2026-12-25）

**部署 Commit：** `553eff5afce1d9e0e7716fb0868ee75418f1748e`（已推送至 `origin/main`）  
**Cloud Build：** `80c0aa6a-b31e-4207-958f-6bcef816bcfe`（`pccss-ai-history` / `global`）— **`SUCCESS`**（`quality-gate`、`sync-materials`、`build-image`、`push-image`、`deploy-cloud-run` 全數通過，完成時間 `2026-12-25T02:19:41Z`）  
**正式環境網址：** `https://history-self-study-4sija7xvrq-df.a.run.app`  
**安全性聲明：** 本報告與儲存庫均不含任何 API Key 或權杖。

---

## 1. 費用總結（上限：USD 2.00）

| 項目 | 模型／供應商 | 呼叫數／Token | 預估費用（USD） |
|---|---|---|---|
| Grok + DeepSeek 第 1 輪（Part A 完成，Part B 因預設 1600 token 截斷中止） | `grok-4.20-0309-non-reasoning` + `deepseek-flash` | 19 次呼叫 | `$0.0734` |
| Grok + DeepSeek 第 2 輪（完整 Part A + Part B，設 `thinking: disabled`、`max_tokens: 4096`） | `grok-4.20-0309-non-reasoning` + `deepseek-flash` | 36 次呼叫（xAI 28,529/2,232；DeepSeek 19,768/2,584） | `$0.1274` |
| Vertex AI Vision OCR 評測（4 張正式環境漫畫截圖） | `gemini-3.8-flash`（`pccss-ai-history` / `global`） | 4 次呼叫（5,776/692） | `$0.0038` |
| **合計（保守上限估算）** | — | **59 次呼叫** | **`~$0.2046`（佔 USD 2.00 預算 ~10.2%）** |

> 註：透過 Node.js 24 內建系統根憑證（`NODE_USE_SYSTEM_CA=1`）通過完整 TLS 驗證，無停用任何 SSL 檢查。

---

## 2. 正式環境部署後 DBQ 唯讀核實（PASS）

已透過瀏覽器子代理（唯讀，無任何編輯／提交）及人工檢視截圖，確認兩則 DBQ 的史料卡與放大燈箱均正常顯示：

| DBQ | 標題 | 真實性標籤 | 原圖載入 | 史料卡中譯框 | 放大燈箱中譯框 | 關鍵譯註與位置 | 結果 |
|---|---|---|---|---|---|---|---|
| `dbq_e006807331104ae3` | 巴黎和會與集體安全（1919–1939） | `待核實史料`（A/B/C） | 是（原圖未修改） | 是 | 是 | `League of Nations` → `國際聯盟`（`物件標籤`；漫畫中樹幹上的英文標籤） | **PASS** |
| `dbq_6c55e5f92a894591` | 冷戰：超級大國的對抗與緩和（史料評估題組） | `待核實史料`（A/B/C） | 是（原圖未修改） | 是 | 是 | `CHINA` → `中國`（`物件標籤`；漫畫右側噴火龍背上的英文標籤）；`Valtman'78` → `瓦爾特曼 1978 年署名（漫畫家簽名）`（`圖說／註釋`；漫畫右下角署名方框） | **PASS** |

兩頁皆顯示分離聲明：`註：譯註僅協助閱讀原圖外文，不改變原圖內容，亦不代表史料真實性或出處已獲核實。`，且頁面與燈箱內皆無任何內部 `reviewerNote`。

> 註：先前在舊版部署（`a7595a5`）下發現 `Valtman'78` 署名缺註，已於本次部署 commit `553eff5` 中一併補齊。

---

## 3. Google Vertex AI Vision OCR 實測（4/4 PASS）

使用與正式環境一致的 `gemini-3.8-flash`（`pccss-ai-history` / `global`）對 4 張正式環境漫畫截圖（2 張燈箱＋2 張史料卡）執行結構化 OCR 與香港繁體中文翻譯：

| 測試圖像 | 預期關鍵詞 | 辨識結果（摘錄） | 狀態 |
|---|---|---|---|
| `dbq_e006807331104ae3` 燈箱 | `LEAGUE OF NATIONS` → `國際聯盟` | `object-label`，男子（威爾遜）手中遞向和平鴿的橄欖枝上，`high` 置信度 | **PASS** |
| `dbq_e006807331104ae3` 史料卡 | `LEAGUE OF NATIONS` → `國際聯盟` | 忽略瀏覽器 UI，精準提取橄欖枝主幹上英文標籤，`high` 置信度 | **PASS** |
| `dbq_6c55e5f92a894591` 燈箱 | `CHINA` → `中國`、`Valtman` → `瓦爾特曼` | `CHINA`（右方巨龍身軀上，`entity-name`）與 `Valtman '78`（右下角，`caption`），皆 `high` 置信度 | **PASS** |
| `dbq_6c55e5f92a894591` 史料卡 | `CHINA` → `中國` | 忽略瀏覽器 UI，同時提取 `CHINA` 與 `Valtman '78` | **PASS** |

---

## 4. MCQ 雙模型交叉查核（DeepSeek + Grok xAI）

### Part A — 18 題合成評測資料集（`2026-12-25.1`）

- **缺陷召回率（Binary Recall）：** **100%（13/13，0 FN）**
- **二元一致率（Pass vs Non-Pass）：** **88.9%（16/18；TP=13, TN=3, FP=2, FN=0）**
- **三分類精確一致率：** **66.7%（12/18）** — Grok 偏好將 `pending-verification` 判為更嚴格的 `rejected`。
- **2 個誤報（FP）分析：** `mcq-q-04`（23 字節錄）與 `mcq-q-17`（29 字節錄）中，`grok-4.20-0309-non-reasoning` **誤算中文字數**（幻覺稱「僅9字，未達至少10字」），並將非時序排序題中的「1997年」「1789年」誤套「時序題禁印年份」規則。

### Part B — 12 題 DeepSeek 即時生成題（初中 6＋高中 6）

- 確定性 `verifyMcqQuality()` 放行 12/12；既有關卡 `checkQuestionQuality()` 攔截了 4 題（`j1-1` `revise`、`j1-2` `reject`、`j2-2` `revise`、`s2-2` `revise`）；Grok 放行 **4/12**、退回 **8/12**（二元一致率 33.3%）。
- **關鍵正向捕獲：**
  - `live-junior-j1-1`／`j1-2`：DeepSeek 把整段教材照抄進題幹，被 `checkQuestionQuality()` 與 Grok 同步攔截。
  - `live-junior-j3-1`：DeepSeek 在詢問工廠制度興起原因前，直接於題幹印出「蒸汽機的改良與廣泛應用促使工廠制度興起」（語意洩題），確定性規則未捕獲，**由 Grok 獨立攔截成功**！
- **關鍵架構啟示：** Grok（non-reasoning）在 `s1-1`、`s1-2`、`s3-2` 重複出現「僅9字」的字數誤算幻覺。因此必須維持 **「確定性程式負責字數／年份／等價別名等精確規則 ＋ 獨立第二模型負責語意洩題／歷史辯護力查核」** 的混合架構，不宜將字數計算交由非推理 LLM 判斷。

---

## 5. 更新後建議與後續事項

1. **請立即輪替本次在對話中提供之 xAI API Key**：對話紀錄含明文金鑰，建議於 xAI Console 停用並重新發行，日後改以 `.env.local` 或 Secret Manager 注入。
2. **維持目前發佈判決：`READY FOR AI VERIFICATION`**（已補齊正式環境兩則 DBQ 實況驗證與付費真實 AI 小樣本交叉評測；但仍缺少**真實教師人工批改 DBQ／Essay 樣本**以完成評分校準，以及較大規模的真實歷史漫畫集 OCR 評測）。
3. **後續優化建議：**
   - 將 DeepSeek + Grok 雙模型查核改用推理／明確提示「勿自行計算字數，字數已由系統驗證」後，可大幅降低 Grok 誤報率。
   - 若需進一步縮短 `live-junior-j1-*`／`j3-1` 的題幹照抄教材問題，可強化 `question-quality.ts` 的「題幹與教材連續重疊比率」攔截門檻。
