# AI 歷史科自學平台 — 版權、史料授權與私隱聲明政策

**適用機構：** 天主教培聖中學／本校歷史科自學平台（*依實際辦學團體填寫*）  
**最後更新：** 2026-12-25  
**適用法例：** 香港特別行政區《版權條例》（第 528 章）及《個人資料（私隱）條例》（第 486 章）

> **重要免責聲明：** 本文件屬平台內部治理與合規操作指引，**不構成正式法律意見**。平台投入大規模全校使用、對外公開或商業發布前，須由校方管理層、法團校董會或合資格法律顧問正式審閱並批准。

---

## 1. 法律框架摘要

1. **《版權條例》（第 528 章）第 41A 條（為教學或接受教學而作的公平處理）：**  
   在非牟利教育機構內，為教學或學習目的在合理範圍內使用已發表作品，並附上足夠出處鳴謝，可主張公平處理抗辯；惟**不等於可將整本受版權保護的課本原文對外公開分發**。
2. **《版權條例》（第 528 章）第 45 條（為進行考試而作的公平處理）：**  
   為設定試題或作答考試而作的合理處理，受條例保障。
3. **《個人資料（私隱）條例》（第 486 章，PDPO）：**  
   學生電郵、班別、學號、練習記錄、DBQ／論述作答及 AI 對話均屬個人資料，必須按最小收集、明確用途、嚴格權限隔離及期限清理原則處理。

---

## 2. 七類平台內容之版權與來源分級矩陣

| 內容類別 | 來源狀態標記（`sourceAuthenticity`／欄位） | 版權與使用邊界 | 學生端可見性與防護 |
|---|---|---|---|
| **1. 公有領域檔案館圖像**（如美國國會圖書館 `loc.gov`、Wikimedia Commons 公有領域漫畫／照片） | `verified-archival-source` | 僅收錄明確標註公有領域或開放教育授權之館藏；匯入後落盤至平台儲存層並記錄 `sourceUrl` 與館藏出處。 | 可對學生開放，禁止直接熱連第三方網站；須保留原始來源連結。 |
| **2. 白名單官方檔案館一手文字摘錄與翻譯**（110 個機構域名：Yale Avalon、Fordham Sourcebooks、FRUS `history.state.gov`、Wilson Center Digital Archive、CVCE、GWU National Security Archive、Miller Center、UCSB American Presidency Project、FDR / Truman / Eisenhower / JFK / LBJ / Nixon / Ford / Carter / Reagan / Bush 41 / Clinton 總統圖書館（已核實可解析者）、Founders Online、Our Documents、Teaching American History、National Constitution Center、USHistory.org、Chronicling America、American Memory、Hanover Historical Texts、EuroDocs、NATO、EU Portal `europa.eu`、EUI Historical Archives、UK National Archives、UK Parliament & Hansard、US NARA & DocsTeach、LOC、BYU WWI、GHDI、Bundesarchiv 德國聯邦檔案館、Gallica BnF & `bnf.fr`、BNE 西班牙國家圖書館、KB 荷蘭國家圖書館、NB 挪威國家圖書館、KB 瑞典國家圖書館、BSB 巴伐利亞邦立圖書館、ÖNB 奧地利國家圖書館、NLI 以色列國家圖書館、Europeana、DPLA、HathiTrust、Project Gutenberg、Internet Archive、Cambridge Digital Library、Michigan Digital Collections `quod.lib.umich.edu`、UNC Documenting the American South、Hoover Digital Collections、OAC、Calisphere、UCLA Digital Library、Wellcome Collection、NLS、SLV、Rijksmuseum、Trove & `nla.gov.au`、NAA 澳洲國家檔案館、Papers Past & `natlib.govt.nz`、Archives New Zealand、Queensland State Archives、Public Record Office Victoria、National Archives of Ireland、LAC 加拿大圖書館及檔案館、NAS 新加坡國家檔案館、UN & Treaties Collection、UNESCO、ICRC、ICJ 國際法院、WHO、WTO、ILO、UNHCR、UNICEF、OECD、World Bank、IMF、SIPRI、CFR、Chatham House、Constitute Project、NDL 日本國會圖書館、JACAR、日本外務省 MOFA、British Library、Online Library of Liberty、IWM、USHMM、Yad Vashem、Anne Frank House、香港大學數碼館藏、香港中文大學典藏庫、香港公共圖書館、香港政府檔案處、香港記憶、基本法官網、電子法例 `elegislation.gov.hk`、立法會 `legco.gov.hk`、香港歷史博物館） | `verified-published-source` | 僅摘錄必要短段（≤ 900 字）作教育評析，附上官方 HTTPS 連結，並保留外文 `originalExcerpt` 與香港繁中譯文對照。 | 學生可展開核對外文原文與點擊官方出處；嚴禁去除出處或宣稱為「校本原創」。 |
| **3. 校本自製教材／筆記／自擬試題** | `school-upload` / `verified-textbook-adaptation` | 版權屬本校／撰稿教師；須先由管理員確認版權歸屬後才可開放給學生檢索。 | 按 `studentVisible`／`distributable` 旗標嚴格控制。 |
| **4. 第三方出版社課本／授權教學素材** | `distributable = false`（預設） | 受出版社版權保護，**嚴禁未經授權全文上載至公開網路或開放予學生大量下載**；不可把合成測試夾具標為真實授權教材。 | 未確認權利之檔案不得對學生分發；自動化測試中相關 DOCX 解析測試維持 `BLOCKED` 隔離。 |
| **5. 公開試（HKDSE／HKCEE／HKALE）試題原文** | 禁止照抄 | 受香港考試及評核局（HKEAA）版權保護；平台所有題目生成提示均**嚴禁照抄公開試原文**，僅參照課程大綱及評分能力要求。 | 平台不得內建或散播未獲授權之考評局真題原文。 |
| **6. AI 輔助創作之歷史教學情境**（演說改寫、示意數據表、教學情境對話等） | `ai-reconstruction` | 須清楚標示「`AI 創作歷史情境（非真實史料）`」及黃色警語；**嚴禁杜撰館藏編號、出版年份或虛構數據集版本號**（如 `sanitizeAiReconstructionProvenance()`）。 | 不可用於考核史料真偽、原作者意圖或一手歷史輿論；不得靜默混入已核實史料庫。 |
| **7. 學生個人習作、成績與帳戶資料** | 受工作階段隔離 | 屬學生個人資料；嚴禁跨學生查閱、嚴禁將學生作答原文送作未授權公開訓練集。 | 所有相關 API 須驗證登入身分並回傳 `Cache-Control: no-store`；快照匯出預設匿名化。 |

---

## 3. 翻譯、圖像標註與「不得誤標真實性」原則

1. **翻譯與真實性分離：** 圖像或外文文獻之「中譯已核對」（`verificationStatus: "verified-translation"`）**不等同**「史料真偽與版權已核實」（`sourceAuthenticity`）。前端必須維持獨立免責註腳。
2. **禁止含 AI 生成水印之圖片冒充真實史料：** 任何帶有 Gemini、Midjourney 或其他 AI 生成水印的插畫，**一律不得**標記為 `verified-archival-source` 或用於「真實歷史漫畫」評析；一旦發現應立即從校本史料庫移除並停用相關題組。
3. **一手文字翻譯守則：** 平台之一手文字史料翻譯管線（`dbq-primary-text-pipeline.ts`）必須忠實直譯，嚴禁增補原文沒有的歷史判斷，並強制保留 `originalExcerpt` 供師生交叉核對。
4. **公有領域／合理引用署名：** 凡引用外部檔案館圖片或文獻，頁面須保留明確出處說明（作者／機構、年份、網址）。

---

## 4. 上載審查、侵權／水印下架與資產清理流程

1. **上載與匯入把關：** 教師於 `/teacher/dbq` 上載之圖片經檔案魔術位元組檢查（PNG／JPG／WebP／GIF，≤ 5 MB），預設為未核實狀態，須經核實後才可供學生與 AI 出題選用。
2. **即時下架（Notice & Takedown）：** 若接獲版權持有人異議、教師舉報或發現誤植之 AI 水印圖片／受限教材：
   - **步驟 1：** 立即由 `/teacher/dbq` 移除對應校本史料項目（阻止日後 AI 再度選用）；
   - **步驟 2：** 將仍引用該資產的題組設為 `status: "disabled"` 並清除對該資產之引用；
   - **步驟 3：** 確認無引用後，透過 `deleteDbqMediaItemWithAssetCleanup()` 或定期孤兒資產清理排程，永久刪除資料庫紀錄與儲存層檔案。
3. **定期維護紀錄：** 系統定期執行 AI 用量保留期清理與 DBQ 孤兒資產清理，並於 `/api/health` 回報執行狀態。

---

## 5. 待校方／擁有者正式拍板之治理項目

以下項目不可由工程端自行宣稱合規，須待校方正式確認：

- [ ] 確認校本匯入之第三方教科書筆記／DOCX（含目前標示 `distributable` 之 22 份文件）已取得校內使用與學生派發授權或符合第 41A 條範圍。
- [ ] 指定校內版權與 PDPO 聯絡窗口（電郵／職稱），用於處理權利人通知、下架要求與家長／學生查閱資料請求。
- [ ] 核定學生練習記錄、論述作答與 AI 對話之正式保存年限與學年結束清除政策。
- [ ] 審閱並批准本政策正式版本及對學生／家長公開之簡明私隱通知。
