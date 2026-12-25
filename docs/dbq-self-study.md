# 資料回應題（DBQ）自學工作坊與雙軌參考架構說明

本模組為中一至中六學生提供校本歷史資料回應題（Data-Based Questions, DBQ）互動自學訓練，涵蓋初階資料線索提取、多則史料對照推論，以及高階結合「個人所知史實」的綜合評析，並在資料庫與 API 層實施嚴格的**出版社材料伺服器端隔離**。

---

## 一、核心設計與課程規格

| 項目 | 規格 | 對應程式 |
| --- | --- | --- |
| 課程階段 | 初中（課題 1–12）／ 高中（`hs-topic-1` 至 `hs-topic-5`） | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 擬卷規格（`examFormat`） | `junior-quick`（初中快練 6 分：`(a)2 + (b)4`，1–2 則資料）、`junior-exam`（初中標準三階 12 分：`2+4+6`，1–2 則資料，比較題 2 則；60 題內建題組與既有資料庫自動冪等升級）、`senior-dse`（高中 DSE 卷一 15 分：`3+4+8`，2–3 則資料）、`inquiry-multi`（多史料探究 15 分：`2+3+4+6`，必須 4 則不同類型資料及 4 步 `inquirySteps`）；內建題庫共 **121 題組**（高中 58 題：55 題 `senior-dse` ＋ 3 題 `inquiry-multi`；初中 63 題：60 題 `junior-exam` ＋ 3 題 `junior-quick`） | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 核心技能（`DBQ_SKILLS`） | `clue-inference`、`compare-sources`、`source-evaluation`、`source-and-knowledge` | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 細分能力標籤（`DBQ_SUB_SKILLS`） | 共 **8 項**：`cartoon-reading`、`data-trend`、`multi-perspective`、`empathy-scenario`、`usefulness-limitation`、`change-continuity`（變遷與延續）、`language-argument`（用語與論據）、`author-purpose`（作者目的與意圖）；內建題庫及 AI 生成分題均會自動標註並持久化 | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 資料類型及長度 | 9 類：`text`、`cartoon`、`poster`、`table`、`speech`、`map`、`photo`、`chart`、`dialogue`；生成提示詞列明各類 `content`／`imageAlt` 建議長度，`listDbqSourceLengthWarnings` 檢查過短／過長史料並**觸發自動重試** | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 結構化出處 | `provenanceMeta`：`author`、`year`、`publisher`、`audience`、`purpose`；生成時自動推斷已知年份，史料評估題提示詞要求提供年份及作者／機構等脈絡 | [src/lib/dbq-types.ts](../src/lib/dbq-types.ts) |
| 高中範圍過濾 | 嚴格排除「0 引言」、「3.2 東南亞的現代化與蛻變」、「4.3.2 其他主要衝突」 | [src/server/services/essay-similarity.ts](../src/server/services/essay-similarity.ts) |

---

## 二、學生工作坊互動功能（`/dbq` 與 `/dbq/[promptId]`）

1. **多模態史料呈現與純視覺顯示規則**（[DbqWorkbenchView.tsx](../src/components/DbqWorkbenchView.tsx)、[DbqSourceChart.tsx](../src/components/DbqSourceChart.tsx)、[dbq-source-display.ts](../src/lib/dbq-source-display.ts)）：
   - **純視覺／圖表史料不重複文字描述**：透過 `resolveDbqSourceDisplay` 及 `inferCartoonOrPosterSourceType` 統一判斷顯示方案；當漫畫、海報、照片或地圖已具備圖片時，學生作答頁隱藏 `content` 文字描述，漫畫並隱藏 `圖說`（且以 `source.title` 作為 `imageAltText` 避免洩漏畫面線索）；若舊題或 AI 生成題被誤標為 `"text"` 但實為政治漫畫／宣傳海報，讀取（`GET /api/dbq/prompts/[promptId]`）與批改時會自動修復類型並按需補繪圖片。
   - **圖像資料與燈箱放大**：支援政治漫畫（`cartoon`）、歷史海報（`poster`）、照片（`photo`）與地圖（`map`），點擊圖片即可於頁面內放大檢視細節。內建 5 張原創示範政治漫畫 SVG（[public/dbq-cartoons/](../public/dbq-cartoons/)），遇未配圖之漫畫題組時透過 [dbq-cartoon-generator.ts](../src/server/services/dbq-cartoon-generator.ts) 按需以 Vertex AI／Gemini 圖像生成自動補全，並以 `extractCartoonTextRequirements` 抽出必須保留的繁體中文標籤／底部文字，配合 Vision LLM 視覺核對及最多 1 次自動重繪；圖片資產串流（`GET /api/dbq/assets/[assetId]`）啟用 `Cache-Control: private, max-age=300`（未核實或草稿仍嚴格阻擋）。
   - **結構化數據表格與 5 款純 SVG 圖表**：除標準邊框數據表（`tableData`，19 則內建表格種子史料已於 `ensureStarterDbqPrompts` 冪等回填）外，支援 **5 款內建純 SVG 統計圖表**——**垂直棒形圖（`bar`）**、**橫向棒形圖（`horizontal-bar`）**、**堆疊棒形圖（`stacked-bar`，遇負值自動回退 `bar`）**、**折線圖（`line`）**與**圓餅圖（`pie`）**（`chartData`），支援將教師貼上的 CSV／TSV 數據自動轉換繪圖（[dbq-table-parser.ts](../src/lib/dbq-table-parser.ts)），並透過 [dbq-chart-inference.ts](../src/lib/dbq-chart-inference.ts) 自動從 `tableData`、全形管線表格或含數字時序描述文字推斷及正規化圖表；AI 生成圖表若在 `content` 提及未繪製的額外維度（例如「圖中另標示…」）亦會自動重試補全（[dbq-generator.ts](../src/server/services/dbq-generator.ts)），並於圖表／表格成功渲染時隱藏文字敘述。
   - **Vision 多模態出題與批改**（[chat-client.ts](../src/server/llm/chat-client.ts)）：使用 Gemini 或支援視覺的 OpenAI 相容引擎時，伺服器會直接把資料圖片編碼為多模態附件送入模型，實現「看圖出題」與「看圖核對畫面線索批改」（若引擎為純文字 DeepSeek 則自動降級文字模式並提醒）。
   - **精簡 AI 自訂出題介面**（[DbqHubView.tsx](../src/components/DbqHubView.tsx)）：學生按「✨ AI 自訂出題」展開可摺疊表單，內嵌課題與主訓技能選單，練習範圍改為**選填（預設「全部範圍」）**，選定課題即可一鍵出題；於「更多選項（規格・技能・數據・來源）」內設定 `examFormat`、8 項微技能、**數據呈現方式**（`preferredDataFormat`：自動或指定 5 款圖表／數據表之一）及兩個參考來源勾選框；自動配圖優先選用已核實政治漫畫與歷史海報（`pickVerifiedMediaForSubSkills`）。
   - **紙筆作答拍照 OCR 轉錄**（[HandwritingPhotoUploader.tsx](../src/components/HandwritingPhotoUploader.tsx)、`POST /api/handwriting/ocr`）：學生可於各分題作答框下方拍攝或上載 1–3 頁手寫答案（瀏覽器端壓縮、伺服器記憶體內即時轉錄、不寫入永久儲存），核對文字後提交批改。
   - **精簡史料出處與題庫主視覺**（[dbq-types.ts](../src/lib/dbq-types.ts)、[DbqHubView.tsx](../src/components/DbqHubView.tsx)、[DbqWorkbenchView.tsx](../src/components/DbqWorkbenchView.tsx)）：以 `formatSourceProvenanceLine` 去除重複作者／年份並濃縮為「取材自…／改寫自…」，切換題目時確保史料區預設展開，並於 `/advanced` 突出「📚 平台精選題庫」主視覺篩選與「全部／🏛️ 平台精選題庫／✨ 我的 AI 題目」標籤。
2. **校本非文字史料庫與權威官網參考**：
   - **歷史統計擴充**：共有 27 組出自 Maddison Project Database 2023、由 Our World in Data 整理的歷史人均 GDP 估算，涵蓋五個高中課題。數據以 2011 年國際元計算，已調整購買力及物價，並非名義收入；亦不能單獨反映收入分配或證明因果。來源和方法見 [數據頁](https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database)。未指定焦點時會輪換統計資料；指定焦點仍按相關度排序。
   - **戰後初期經濟**：另增七組同來源估算，細分二戰前後及重建初期；戰時國界和估算方法可能變動，不能單憑數字判定援助或政策成效。
   - **兩次大戰戰死數**：新增 [Project Mars 戰爭數據](https://ourworldindata.org/grapher/deaths-in-wars-by-war-1800-2011-bar-chart)的一、二戰比較；數字是戰鬥人員因戰鬥死亡的低估計，不包括平民死亡，也不是總傷亡。
   - **社會、經濟與環境數據**：新增 24 組涵蓋五個高中課題的歷史數據表，取自 [聯合國預期壽命估算](https://ourworldindata.org/grapher/life-expectancy)、[聯合國都市人口比例](https://ourworldindata.org/grapher/share-of-population-urban)、[CEPII 貨物出口比率](https://ourworldindata.org/grapher/merchandise-exports-gdp-cepii)、[Global Carbon Budget 人均排放估算](https://ourworldindata.org/grapher/co-emissions-per-capita)及 [WHO 天花呈報數字](https://ourworldindata.org/grapher/global-smallpox-cases)，均經 Our World in Data 整理。數據按來源四捨五入，城市定義、出口總值與境內排放等統計口徑和通報局限詳列於資料備註；不能憑趨勢直接推論因果。時序資料不會轉成圓餅圖或堆疊圖。
   - **人口、教育與軍費數據**：另有 27 組採自 Our World in Data 整理的[聯合國生育率](https://ourworldindata.org/grapher/children-per-woman-un)、[人口](https://ourworldindata.org/grapher/population)、[兒童死亡率](https://ourworldindata.org/grapher/child-mortality)、[UNESCO 及歷史教育研究資料](https://ourworldindata.org/grapher/primary-enrollment-selected-countries)及 [SIPRI 軍費佔 GDP 比率](https://ourworldindata.org/grapher/military-spending-as-a-share-of-gdp-sipri)。估算方法、來源差異及跨國比較的限制附於數據註釋；歷史資料可能隨來源修訂。
   - **二十世紀上半葉數據**：再增加 23 組，涵蓋戰前人口與教育、日本經濟、一戰與大蕭條期間貿易，以及戰時軍費模型估算。資料由 Our World in Data 整理，軍費採用 [Global Military Spending Dataset](https://ourworldindata.org/grapher/military-spending-as-a-share-of-gdp-gmsd) 的點估計，存在預測區間與來源不確定性，不能視為精確的原始預算記錄。
   - **衞生與環境數據**：新增 20 組，包括聯合國[嬰兒死亡率估算](https://ourworldindata.org/grapher/infant-mortality-rates)、WHO／UNICEF [疫苗接種率估算](https://ourworldindata.org/grapher/global-vaccination-coverage)及聯合國環境規劃署[受管制臭氧消耗物質消耗指數](https://ourworldindata.org/grapher/ozone-depleting-substances-index)，均由 Our World in Data 整理。指數以各地 1986 年為基數，不可比較絕對消耗規模；接種率與死亡率亦不能單獨證明因果。
   - **食物、人口與軍事人員數據**：另增 20 組，採自 Our World in Data 整理的 [FAOSTAT 人均食物熱量供應](https://ourworldindata.org/grapher/daily-per-capita-caloric-supply)、[聯合國年齡組別人口估計](https://ourworldindata.org/grapher/population-young-working-old)及 [Correlates of War 軍事人員資料](https://ourworldindata.org/grapher/military-personnel)。供應量不等於實際攝取量；老年人口人數不等於人口比例；軍事資料是每年 1 月 1 日現役人員估計，不包括部分部隊及短期動員，均不能單憑趨勢推論因果。
   - **工業、通訊、教育與公共衞生**：再增 20 組，採用 Our World in Data 整理的[煤炭產量能源含量估計](https://ourworldindata.org/grapher/coal-production-by-country)、[互聯網使用比例](https://ourworldindata.org/grapher/share-of-individuals-using-the-internet)、[成人基本識字率](https://ourworldindata.org/grapher/literacy-rate-adults)及 [WHO 地區天花呈報數字](https://ourworldindata.org/grapher/reported-number-of-smallpox-infections-by-world-region)。能源含量不等於煤炭重量或消耗量；識字定義及通報能力各有局限；天花呈報零宗不一定代表沒有病例。
   - **固定電話及世界貿易量**：另增 10 組，採用[國際電信聯盟固定電話訂用數](https://ourworldindata.org/grapher/landline-phone-subscriptions)及[世界貨物貿易量指數](https://ourworldindata.org/grapher/growth-of-global-trade)，由 Our World in Data 整理。訂用數不等於使用人數；貿易量指數以 1800 年為 1，1939–1949 年缺值，前後來源及方法不同。
   - **工業、能源與旅遊**：再增 18 組，採用 Our World in Data 整理的[粗鋼產量](https://ourworldindata.org/grapher/minerals?measure=absolute&metric=production&mineral=steel&type=processing__crude)、[發電量](https://ourworldindata.org/grapher/electricity-mix?frequency=annual&metric=generation&source=total)及[境外過夜旅客入境人次](https://ourworldindata.org/grapher/international-tourist-trips)。粗鋼產量不等於消耗量；發電量不等於用電量，世界早期數字為歷史重建估計；旅客人次並非獨立旅客數，香港和中國的數字不可直接相加。這些數據不能單獨證明某項政策或國際合作的成效。
   - **1990 年代能源及旅遊**：再增 14 組，按上述發電及旅客人次來源比較中、日、美、法、德及英國等地，並保留統計口徑和跨地比較限制。
   - **香港官方普查**：新增 1971 年[製造業機構普查初步結果](https://www.censtatd.gov.hk/en/data/stat_report/product/FA100168/att/B77310FA1973XXXXE0100.pdf)及 1981、1991 年[主要地區居住人口](https://www.censtatd.gov.hk/en/data/stat_report/product/B1120106/att/B11200731991XXXXE0100.pdf)。製造業只列選定行業，地區人口不包括水上人口；均不能單憑數據判定政策成效或人口遷移原因。
   - **機構規模、性別與住戶**：另用上述 1971 年製造業普查初步結果，增加選定機構規模的機構及就業比例、製造業男女就業人數；前者兩種比例的分母不同，亦不包括所有規模。另增[1986 年中期人口統計](https://www.censtatd.gov.hk/en/data/stat_report/product/B1129052/att/B11290521986XXXXE0100.pdf)中的 1981、1986 年選定住戶佔用形式；1986 年數字是樣本估計。
   - **戰時生產**：[教育局《軍事史》冊子](https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/pshe/references-and-resources/history/military_history/EDB_Military%20History%20CHI_%20FULL%20Booklet.pdf)列出的美德坦克及自行火砲產量為約數，兩國統計時段長度及終點不同，不能視為同時期產量。
   - **第二階段擴充統計（100 組）**：再增 100 組（累計 390 組），涵蓋五個高中課題，主要取自[世界銀行世界發展指標](https://data.worldbank.org/)、[Maddison Project Database](https://ourworldindata.org/grapher/gdp-maddison-project-database)、美國 FDIC／NASA 等官方統計、聯合國及國際組織公開資料，以及上述教育局《軍事史》冊子。內容包括香港日治時期人口與 1941 年香港保衛戰兵力估計、1960–1996 年香港／中國／日本及世界的年齡結構、生育與死亡、教育、經濟、專利及通訊指標、東亞跨地比較、一戰動員、美國大蕭條銀行停業與道瓊斯指數、二戰坦克及船舶產量、原子彈傷亡估計、核試次數、北約與華沙公約成員數目、國際聯盟／聯合國／歐洲議會／OECD 成員變化等。每組均附來源（如適用）、統計口徑及局限、歷史脈絡與出題角度；戰時人口、傷亡及核試等屬歷史估算或跨時段比較，不可視為精確數字或直接因果證據。
   - **第三階段擴充統計（113 組）**：再增 113 組（累計 503 組），涵蓋五個高中課題（`hs-topic-1` 29 組、`hs-topic-2` 24 組、`hs-topic-3` 23 組、`hs-topic-4` 4 組、`hs-topic-5` 33 組）。主要取自[世界銀行世界發展指標](https://data.worldbank.org/)，涵蓋 1960–1996 年香港、中國、日本及東亞跨地比較的農業用地、鄉村人口、穀物產量、通脹、貿易佔 GDP、失業、女性勞動參與、教育、醫療、互聯網使用與購買力平價人均 GDP；另加世界層面的環境、能源、衞生、貧窮與性別代表性指標。軍事史及國際合作數據包括二戰主要國家飛機產量、美國《租借法案》援助分配、[核彈頭存量估算（Our World in Data）](https://ourworldindata.org/grapher/nuclear-warhead-stockpiles-lines)、二戰主要國家死亡人數估計、馬歇爾計劃援助分配，以及中國 1957–1961 年糧食產量。每組附來源、統計口徑及局限、歷史脈絡與出題角度；戰時產量、傷亡、核彈頭與糧食產量等屬歷史估算或跨口徑比較，不能視為精確數字或直接因果證據。
   - **第四階段擴充統計（36 組）**：再增 36 組（累計 539 組），涵蓋五個高中課題（`hs-topic-1` 至 `hs-topic-3` 各 8 組、`hs-topic-4` 2 組、`hs-topic-5` 10 組）。資料取自[世界銀行世界發展指標](https://data.worldbank.org/)，包括 1960–1996 年東亞與主要經濟體的城鎮化、預期壽命、生育、人口增長、貿易、政府開支、軍事開支與航空客運量等。每組附指標來源、統計口徑、跨國比較限制及歷史出題角度；估算或分類口徑差異不能單獨證明歷史因果。
   - **第五階段擴充統計（3 組）**：再增 3 組（累計 542 組），補充 `hs-topic-4` 的冷戰軍事開支現價美元、軍費佔政府開支比率及現役軍事人員佔勞動力比率，數值可由世界銀行 WDI API 重現。現價美元未調整通脹或購買力；各地預算、軍人及勞動力統計口徑可能不同，不能單憑數據判斷軍力、戰爭風險或政策成效。
   - **初中重疊課題精準共用史料**：中三課題與高中課題實質重疊的部分會經 `isMaterialEligibleForCrossStageTopic`（[stage-overlap.ts](../src/server/seed/stage-overlap.ts)）自動按子範圍雙向共用已核實史料：`topic-12` ↔ `hs-topic-1`（20 世紀香港）；`topic-9` ↔ `hs-topic-4`（僅 1900–1945 兩次世界大戰）；`topic-10` ↔ `hs-topic-4`（僅 1945–1991 冷戰）；`topic-11` ↔ `hs-topic-5`（僅全球／聯合國協作，排除 5.1 歐洲經濟統合）。已移除 `topic-8`（中二 19 世紀末前香港）對 `hs-topic-1` 的全面共用，避免抽中 20 世紀戰後／日治史料。所有現有及往後新增之統計、圖像索引、`dbq_media_library` 項目及 `GET /api/dbq/prompts` 計數均統一套用此規則。
   - **既有數據限制**：以上新增資料以列明的來源核對；最初 80 組統計尚未全部逐點追溯至原始來源，使用時應另行核實。
   - **圖像目錄總數**：共 1,033 項，包括 115 個搜尋建議及 918 個具體 Commons 檔案索引；具體檔案尚未下載，開放學生使用前仍須教師核實內容與香港適用授權。
   - **圖像搜尋擴充**：新增 30 個高中課題搜尋建議，並非已下載或已核實的圖片。教師可選擇批次逐批匯入（每批最多六項）；匯入保留搜尋結果本身的標題、日期與描述，仍須逐張核對內容、來源及授權，才可開放給學生出題使用；搜尋結果不保證符合建議主題。
   - **具體圖像檔案**：另有 918 項對應高中課題、檔案頁標示公有領域或 CC0 的 Wikimedia Commons 具體檔案索引，包括香港保衛戰及日治時期照片與地圖、晚清與日俄戰爭政治漫畫、一戰政治漫畫、抗日戰爭與中共政治運動宣傳畫、凡爾賽條約政治漫畫、一二戰宣傳海報、戰時盟國及聯合國海報等；其中第二階段新增 193 項（政治漫畫 21 項、宣傳海報 99 項、歷史照片 66 項、地圖 6 項及圖表 1 項）；第三階段新增 274 項（政治漫畫 48 項、宣傳海報 65 項、歷史照片 135 項、地圖 26 項），重點為一戰及國際聯盟政治漫畫、二戰宣傳海報與照片、香港與中國內地政治運動宣傳畫、冷戰與去殖民化照片及歷史地圖；另有 60 項附圖中文字中文譯註。全部透過檔案名稱精確查找，並非已下載圖片。精確查找時會請求寬度 1,920 像素的版本；如該版本大於原檔，會改用原檔，避免放大造成誤解；部分既有索引的原檔解析度仍較低，匯入亦受檔案大小限制。Wikimedia 搜尋會略過標示非商業使用的授權。可用 `npm run import:pd-visuals -- --exact` 只批次匯入這些檔案，亦可加 `--topic hs-topic-4` 等限制課題；教師亦可為初中重疊課題匯入同一批索引。公有領域標示可能只適用於特定地區，來源授權在香港的適用性、內容及年份仍須於匯入後由教師逐項核實；只有核實開放的資料可供學生出題。未指定焦點時，系統會從已核實且符合技能的資料中隨機配對；每課題最多檢索最近 500 項。
   - **第四階段圖像擴充（170 項）**：新增 28 項政治漫畫、45 項宣傳海報、25 項歷史照片、71 項地圖及 1 項圖表，涵蓋一戰、二戰、國際聯盟與聯合國；全部為具體 Commons 檔案索引，已按檔案頁授權資訊及可用格式篩選，仍須教師核對香港適用授權、內容及年份。
   - **第五階段圖像擴充（60 項）**：新增中日甲午戰爭、日俄戰爭、抗日戰爭及國共內戰地圖，對應高中中國及日本相關課題；索引已按 Commons 檔案頁公有領域／CC0 標示及圖片格式篩選，教師仍須核實授權適用性、地圖內容與原始製圖年份。
   - **其他網站的權利狀態**：Chinese Posters 表明須自行處理圖像版權；Flickr Commons 的「無已知版權限制」亦不等於確定公有領域。香港圖片檔案及一般免費圖片網站可作線索，但免費瀏覽不代表圖像可自由再用；必須逐項核對原作者、來源及香港適用權利，不會自動匯入。
   - 第二至第五階段新增的 697 個檔案索引按公有領域／CC0 及可匯入格式（JPEG／PNG／GIF／WebP）篩選，未按長邊 1,600、短邊 900 像素門檻篩選，部分原檔解析度較低；第一階段新增的 24 個檔案索引則符合上述解析度門檻，既有索引尚未全部按此門檻核對，不能視為全數符合高解像度要求。
   - **英文圖片譯註與永久快取（Migration `0044`）**：部分具體檔案附有圖中文字的中文譯註，並支援 `findCuratedImageTextTranslation(sourceUrl, metadataText)` 出處／標題後備比對；`dbq_media_library` 已新增 `image_text_translation`、`image_text_callouts_json`、`image_text_status` 三欄（Migration `0044-dbq-media-image-text-cache`），於 Vision AI 審核入庫或 DBQ 生成補譯成功時自動快取並供後續出題優先複用（零重複呼叫），純中文歷史圖像（如 `dbqimg_e29c311b6cb44c1b`）標記為 `no-foreign-text` 以免誤掛 `missing-translation` 提示。啟用視覺模型（`usedVision === true`）時，規則 `3b` 強制要求以「`原文：繁體中文譯文`」逐項對照翻譯任何清楚可辨之英文／外文標題、對話或小字標籤，並於主生成未填寫時由 `backfillMissingImageTextTranslations()` 單獨補漏（文字降級模式絕不猜測）。學生端 [DbqWorkbenchView.tsx](../src/components/DbqWorkbenchView.tsx) 以藍色對照框（`🔤 圖中英文／外文標籤中譯對照：`）同時呈現於圖片下方與放大燈箱內，方便學生直接比對小字。二戰海報中的「聯合國家」指戰時盟國，並不一定指戰後成立的聯合國組織。
   - **校本非文字史料庫（`dbq_media_library`）**：教師可在 `/teacher/dbq` 選擇本機圖片、DOCX、CSV／TSV 或資料夾；普通檔案可指定階段及課題。所有單張與批次圖片上載於前端會自動壓縮超過 4 MB 之非 GIF 圖片（轉 JPEG、最長邊 2000px、品質 0.85），後端驗證上限為 5 MB。DOCX 上限 15 MB，按文件順序擷取最多 15 張合資格內嵌圖片（每張 4 KB–5 MB）及 8 個表格，不支援 PDF。出版社題庫及歷屆試題會按路徑、檔名及 DOCX 文字特徵攔截，不會透過一般圖像／表格匯入端點繞過隔離；請勿上載學生個人資料。圖片及相關脈絡會送往已設定的 AI 服務，初篩可指出適切性和可見疑點，但不能證明圖片真偽、來源、年份或授權。新流程不會自動開放或刪除，教師須核對後逐項或確認批次開放。當啟用 `fixGenericMetadata: true`（教師端預設）時，AI 讀圖會自動修復無意義校內出處標籤（如「校本教材」「校本考試卷」「DOCX」「Screenshots」）、異常或疑似試卷／上載年份（如 `date QS:`、`original upload date`、`2014–2029`）、未翻譯之純英文標題（`isUntranslatedEnglishTitle`），以及於高信心（`confidence === "high"`）下覆蓋與建議歷史年份明顯矛盾的繼承年份標籤（`hasTitleYearConflict`），同時保留真實具體歷史出處與已核實項目的學生開放狀態。視覺服務不可用、圖片無法讀取或大於 5 MB 時需人手覆核。只有開放後，學生端 AI 出題才能配對素材。
   - **校本精選一手文字史料庫（301 則，覆蓋全 17 課題）**（[hkdse-primary-texts.ts](../src/server/seed/hkdse-primary-texts.ts)）：收錄 301 則涵蓋 `topic-1`–`topic-12` 與 `hs-topic-1`–`hs-topic-5`（**每課題皆 ≥ 14 則**）之高頻考點一手文獻，全數附香港繁體中文譯文／原典、逐字 `originalExcerpt` 與官方 HTTPS `sourceUrl`，並經 `selectCuratedPrimaryTextsForTopic()` 按 `customFocus` 優先配對（減少即時爬蟲隨機性與延遲）。
   - **白名單官網一手文字史料管線**（[dbq-primary-text-pipeline.ts](../src/server/services/dbq-primary-text-pipeline.ts)、[dbq-web-sources.ts](../src/server/services/dbq-web-sources.ts)）：僅在精選史料庫無吻合項目時回落；在啟用 `TUTOR_WEB_SUPPLEMENT_ENABLED` 及搜尋供應商（主要／後備 `Brave → DeepSeek`）就緒時，從 **110 個**經 DNS 核實的官方檔案館域名搜尋、篩選並直譯一手文字摘錄（`maxCharsPerSource = 12,000`、`maxSources = 4`、摘錄上限 `900` 字、譯文下限 `80` 字）。新增 `selectMostRelevantExcerpt()` 按考點關鍵詞選段避開宗教序言；強化剝除 Yale Avalon 年代導覽列、`Main Menu Part I–XV` 多部分目錄、內嵌 `Art 1 Art 2 ...` 索引列、前導標點、CVCE 版權聲明、FRUS 檔號抬頭、NARA 按鈕外框與 Vue SPA 模板程式碼；翻譯 JSON 支援 `usable`／`rejectReason` 拒答機制與 1.4 倍長度防腦補檢查；`sanitizeAiReconstructionProvenance()` 會自動移除 `ai-reconstruction` 文字／演說／對話類資料的外部 `sourceUrl` 以防誤導。
   - **同一學生防重複輪替與跨時代媒體過濾**（[dbq.ts](../src/server/repositories/dbq.ts)、[dbq-generator.ts](../src/server/services/dbq-generator.ts)、[hkdse-historical-stats.ts](../src/server/seed/hkdse-historical-stats.ts)）：新增 `listRecentDbqHistoryForActor()`，出題時自動輪替該學生近期未使用過的一手史料、已核實圖像媒體及統計數據，並於提示詞排除重複題目與將溫度提升至 `0.55`；`pickVerifiedMediaForSubSkills()` 要求候選符合 `customFocus`（否則寧缺勿濫，防止跨時代錯配）；`dbq-generator.ts` `maxTokens` 上限調升至 `6144–8192`（視覺模式 `6144`）並對 JSON 截斷錯誤自動精簡重試一次。
   - **教師端史料庫表格預覽**：[TeacherDbqManager.tsx](../src/components/TeacherDbqManager.tsx) 為純 `tableData` 項目（無圖片／無圖表）補上 `visualSummary` 摘要及可捲動表格預覽（前 4 列＋完整表格展開），並僅在具 `assetId` 圖片時顯示 `🔍 AI 讀圖修正` 按鈕。截至 2026-12-25 線上史料庫累計 **1,438 筆**（本輪經 Wikimedia Commons 搜羅匯入並以 Vertex AI 通過核實開放 **21 項**新漫畫／海報／統計圖表）。
3. **初中 BD 答題鷹架（`scaffold`）**：
   - 初中分題可配摺疊「🪜 開啟答題鷹架」，提供思考步驟（`stepQuestions`）、二選一立場引導（`binaryChoicePrompt`）及一鍵插入作答框的句式骨架（`sentenceStarters`），絕不洩露標準答案。
4. **高中逐步史料摘錄筆記（`inquirySteps`）**：
   - 多史料題組提供可摺疊「🧭 逐步史料摘錄筆記」，協助學生在動筆前先逐則歸納線索與立場。
5. **錯誤觸發微攻略卡與教材溯源**（[history-scaffolds.ts](../src/lib/history-scaffolds.ts)）：
   - 批改後按分題診斷自動配發微攻略卡（含 `missing-source-clue`、`missing-personal-knowledge`、`missing-second-source`、`cartoon-no-visual-clue`、`comparison-no-criterion`、`verbatim-copy`、`data-no-figure`、`source-eval-balance` 等）；收緊正則避免「數目的／資料的性質」誤觸目的／本質微卡，並於 `collectDbqGroundingSources` 納入各則資料標題與 `extraTerms` 提升子主題教材檢索準確率。
   - 顯示 `capReasons`（校準限制標籤）、`verbatimCopyWarning`（過度照抄提示）及「📚 批改參照之校本教材」（`groundingSources`，每段節錄上限 60 字）。

---

## 三、確定性評核校準與護欄（[dbq-feedback.ts](../src/server/services/dbq-feedback.ts)）

`applyDbqSubCalibratedGuardrail` 及 `detectVerbatimSourceCopy` 於 AI 模型批改與離線後備批改時一律套用，並結合 `inferCartoonOrPosterSourceType` 涵蓋被誤標類型的漫畫／海報史料（批改提示詞亦明確標明學生端僅見圖像／圖表／表格，不重複呈現隱藏的文字描述），對齊香港考評局及校本評卷標準：

1. **高分綜合題（≥ 6 分）雙軌檢查**：未見結合「個人所知史實」或欠缺資料引證時，該分題得分上限封頂於 **50%**，並配發對應微攻略卡。
2. **雙資料／多資料比較檢查**：題幹要求並用「資料 A 及資料 B」但作答漏引其一，得分上限調整為 **75%**（`missing-second-source`）。針對 `sub.marks >= 6` 且具多源線索的綜合題（`requiredSources.length >= 2 && hasSourceCue`），不會因僅欠視覺線索而誤觸下方 1 分「只交代立場」上限，改由此 75% 多資料護欄統一校準。
3. **漫畫／立場題無視覺或資料線索與微攻略卡分流**：≥ 3 分之立場／漫畫推論題只寫態度結論而欠具體線索，僅獲立場基礎分（上限 **1 分**）。微攻略卡配發方面，數據趨勢題（涵蓋趨勢／變化／數據／比重／百分比／圖表／統計）會優先派發 `data-no-figure` 而非 `cartoon-missing-analogy`；史料評價題（涵蓋有用性／局限／可信／價值）則不回退至 `cartoon-missing-analogy`。
4. **整句照抄原文防呆**：5-gram 重疊率高於門檻時標記 `verbatimCopyWarning = true`，得分封頂於 **50%**（`verbatim-copy`）。
5. **同義譯名歸一與知識點溯源**：內建課本與歷屆試卷常見譯名同義詞組（如杜魯門主義／杜魯門宣言、薩拉熱窩／塞拉耶佛等）及 `collectDbqGroundingSources` 教材檢索。

---

## 四、雙軌隔離架構：出版社材料僅存伺服器端

### 資料庫結構（Migrations `0039`–`0044`，[migrations.ts](../src/server/db/migrations.ts)）

| 資料表 | 用途 | 誰可讀取 |
| --- | --- | --- |
| `dbq_reference_samples` | 存放出版社題庫（`NJCDN`／`HNC`／`Hist_QB`／齡記／雅集／模擬卷）及歷屆試題的**結構摘要、題型欄位與題幹指紋**（`origin_type`、`prompt_fingerprint`）；不保存原題摘錄或出版頁面圖片 | **僅伺服器端 AI 生成／教師管理 API**；學生端永不讀取 |
| `dbq_prompts` | 存放校本自編題組與 AI 原創原題（經教師審核發布）；教師用欄位 `markingPoints`、`structuredMarkingPoints`、`levelRubric`、`commonPitfalls` 於學生端讀取時完全剝除 | 已發布題目對學生公開；草稿與教師評分點僅教師可見 |
| `dbq_assets` | 存放校本工作紙、教師上載或公有領域匯入之圖片儲存定位（`storage_locator`、`mime_type`、`prompt_id`、`content_sha256` 跨檔去重索引）；啟用 `BACKUP_BUCKET` 時經 [dbq-asset-gcs-mirror.ts](../src/server/storage/dbq-asset-gcs-mirror.ts) 自動鏡像至 GCS（暫時錯誤重試 2 次，失敗則回滾本機檔並回傳 HTTP 502，fail-closed），冷啟動遺失時按需還原；本機 `/tmp` 快取受 `DBQ_ASSET_CACHE_MAX_BYTES`（預設 256 MiB）LRU 上限控管，刪除史料／批次撞鍵或啟動維護（`dbq-orphan-asset-cleanup`）時會回收未引用孤兒資產 | 透過 `GET /api/dbq/assets/[assetId]` 串流，**草稿／停用／未綁定／未核實圖片嚴格限教師／管理員**，已發布題目或已核實史料庫項目始容許學生讀取 |
| `dbq_media_library` | 存放校本非文字史料（漫畫、海報、照片、地圖、CSV／TSV 表格與 SVG 圖表），支援教師核實開關（`verified_for_students`）及 Vision AI 中譯快取欄位（`image_text_translation`、`image_text_callouts_json`、`image_text_status`；Migration `0044`） | 教師完整管理；學生 AI 出題僅可抽取 `verified_for_students = 1` 項目 |
| `grading_calibration_samples` | 存放校本範文評級與教師評語（`kind`、`target_band_or_score`、`teacher_commentary`），僅供批改服務端參考校準 | **僅伺服器端批改與教師介面** |

### 相關 API 與權限

- `GET / POST /api/teacher/dbq/references` & `DELETE /api/teacher/dbq/references/[sampleId]`：教師專用 DBQ 參考樣本庫管理（`GET` 支援 `limit`/`offset` 分頁，預設 50、上限 200，並回傳 `total`／`hasMore`；`POST` 支援上載 `.docx`／`.pdf`（須含可擷取文字層）／`.txt`／`.md` 自動抽離結構摘要，並支援傳入 `relativePath` 推斷年級與課題及自動去重回報）。
- `POST /api/teacher/dbq/assets`：教師圖片資產上載端點（魔術位元驗證 PNG／JPG／WebP／GIF，≤ 5 MB；前端單張及批次上載均會自動壓縮 > 4 MB 非 GIF 圖片；支援 SHA-256 跨檔去重並回傳 `deduplicated`）。
- `GET / POST /api/teacher/dbq/media` & `PATCH / DELETE /api/teacher/dbq/media/[mediaId]`：教師專用校本非文字史料庫管理（`GET` 支援 `limit`/`offset` 分頁，預設 100、上限 400，並回傳 `total`／`hasMore`，亦支援 `genericProvenanceOnly=true` 以 500 筆分塊掃描全庫待修正無意義出處或異常年份的史料；`POST` 支援 `deduplicate` 去重並自動回收撞鍵之新上載孤兒資產；`DELETE` 一併清除未被引用的 `dbq_assets` 與本機／GCS 圖檔）及核實狀態切換。
- `POST /api/teacher/dbq/media/import-docx`：由校本 `.docx` 自動擷取內嵌圖像（附帶文件脈絡、過濾小圖示並去重）與 HTML 表格（自動產生折線／棒形圖）寫入 `dbq_assets` 與 `dbq_media_library`；按路徑、檔名及文件文字攔截出版社題庫、模擬卷和歷屆試題。
- `POST /api/teacher/dbq/media/batch-verify`：教師一鍵批量切換待核實史料的 `verifiedForStudents` 開放狀態。
- `POST /api/teacher/dbq/media/ai-review`：透過已設定視覺模型審閱史料（每次最多 10 筆）；支援 `fixGenericMetadata`（端點預設 `true`、內部服務預設 `false`），搭配 [dbq-types.ts](../src/lib/dbq-types.ts) 之 `isUntranslatedEnglishTitle()`、`hasTitleYearConflict()` 與含 `original upload date` 檢查的 `isGenericOrMalformedYearLabel()`（統一納入 `needsMediaMetadataRepair()`），僅在原有出處屬無意義校內標籤、標題屬未翻譯英文、年份異常／屬疑似上載年份，或高信心（`confidence === "high"`）判定與建議年份矛盾時自動修復覆蓋；絕不覆蓋具體歷史出處，並保留已核實項目的學生開放狀態。教師頁明確傳入 `autoApprove: false`、`autoDeleteRejected: false` 及 `fixGenericMetadata: true`。
- `GET / POST /api/teacher/dbq/web-images`：教師專用美國國會圖書館（`loc.gov`）公有領域歷史圖像檢索與防 SSRF 下載匯入（預設待核實）。
- `GET /api/dbq/prompts` & `GET /api/dbq/prompts/[promptId]`：列出或讀取已發布／本人 AI 生成之 DBQ 題組；`prompts` 端點同時回傳 `aiCapabilities`（各課題已核實非文字史料數 `verifiedMediaCountsByTopic`，改以 SQL `GROUP BY` 搭配 `isMaterialEligibleForCrossStageTopic` 精準統計，不再受 200 筆上限截斷，以及 `webSourcesEnabled`），單題端點並自動修復誤標漫畫類型與回填 `tableData`／`chartData`。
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
   - `npx vitest run tests/dbq-workshop.test.ts tests/dbq-import-and-calibration.test.ts tests/dbq-multimodal-and-web.test.ts tests/dbq-junior-three-subquestions.test.ts tests/dbq-cartoon-generation.test.ts tests/dbq-chart-inference.test.ts tests/dbq-hist-batch-import.test.ts tests/dbq-media-ai-review.test.ts tests/dbq-storage-limits.test.ts tests/dbq-stage-overlap.test.ts tests/dbq-essay-format-coverage.test.ts`：驗證雙軌路徑分類、管線格式與校本圖片／表格解析、草稿／未核實圖片存取守門、純視覺史料顯示規則、漫畫文字 Vision 核對重繪與示範 SVG 回填、5 款純 SVG 圖表推斷轉換與漏繪維度重試、`aiCapabilities`／`preferredDataFormat`／`meta`、初中 60 題 `(a)(b)(c)` 12 分擴充與快練 2+4＝6 分、4 種 `examFormat`／5 個微技能／9 種資料類型覆蓋、資料長度自動重試、`provenanceMeta` 結構化出處、Vision 訊息序列化、美國國會圖書館匯入防 SSRF 檢查、`HIST` 批次掃描與 DOCX 擷取、GCS 鏡像重試／fail-closed 還原、SHA-256 去重與孤兒清理、LRU 快取上限、分頁與 SQL 統計、跨階段子範圍精準過濾，以及 AI 讀圖與文件脈絡自動核實。
