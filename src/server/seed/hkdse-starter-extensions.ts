/**
 * 原創校本 HKDSE 高階題型擴充包（涵蓋 hs-topic-1 至 hs-topic-5）：
 *   1. `HKDSE_DBQ_EXTENSION_PROMPTS`：5 題原創高中 DBQ（3+4+8＝15 分），每題結合
 *      `HKDSE_VERIFIED_HISTORICAL_STATS` 經驗證數據表／圖表與原創改寫文字史料，示範
 *      數據趨勢、用語及論據、本質 vs 特徵、態度與目的、以及雙命題 8 分評估，並附完整
 *      `structuredMarkingPoints`、`levelRubric` 與 `commonPitfalls`。
 *   2. `HKDSE_ESSAY_EXTENSION_PROMPTS`：5 題原創高中論述題（趨勢題、隱藏式雙問題、
 *      相對重要性單主項、隱藏式比較、雙命題東西歐比較），附完整校準藍圖。
 *   3. `HKDSE_DBQ_STRUCTURAL_REFERENCES`：5 筆原創校本 DBQ 結構參考模式，供 AI 出題參考
 *      配分與問法層級，不含任何第三方版權內容。
 */
import type { StarterDbqPromptSeed } from "./dbq-starter-prompts";
import type { StarterEssayPromptSeed } from "./essay-starter-prompts";
import { HKDSE_VERIFIED_HISTORICAL_STATS } from "./hkdse-historical-stats";
import { getDb, newId, nowIso } from "../db/connection";
import type { UpsertDbqReferenceInput } from "../repositories/dbq";

function requireStat(id: string) {
  const found = HKDSE_VERIFIED_HISTORICAL_STATS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`找不到經驗證統計數據集：${id}`);
  }
  return found;
}

const statHkReexports = requireStat("stat-hk-reexports-share-1978-1996");
const statCnGrain = requireStat("stat-cn-grain-output-1952-1984");
const statJpUrban = requireStat("stat-jp-urbanization-1920-1980");
const statWw2Germany = requireStat("stat-ww2-germany-unemployment-nazi-votes-1928-1933");
const statCoopUnPeace = requireStat("stat-coop-un-peacekeeping-1948-1995");

/* ------------------------------------------------------------------ */
/* 1. 5 題原創高中 DBQ 示範題組（3+4+8＝15 分）                        */
/* ------------------------------------------------------------------ */

export const HKDSE_DBQ_EXTENSION_PROMPTS: readonly StarterDbqPromptSeed[] = [
  {
    id: "dbq-hkdse-ext-hs1-reexports-nature",
    title: "改革開放後香港轉口貿易與經濟轉型（數據趨勢＋本質與雙命題）",
    stage: "senior",
    topicId: "hs-topic-1",
    sectionIds: ["hs-topic-1-economy", "hs-topic-1-culture"],
    skillType: "source-and-knowledge",
    sources: [
      {
        label: "資料 A",
        title: statHkReexports.title,
        provenance: statHkReexports.provenance,
        sourceType: "chart",
        content: statHkReexports.historicalContextNote,
        tableData: statHkReexports.tableData,
        chartData: statHkReexports.chartData,
      },
      {
        label: "資料 B",
        title: "1990 年代初香港商界代表關於珠三角分工的演說節錄",
        provenance: "原創校本改寫自 1990 年代香港經濟轉型評述",
        sourceType: "speech",
        content:
          "「隨著內地設特區並開放沿海口岸，本地廠商將工序遷移至珠江三角洲，留守香港的總部則專注設計、融資、品質管理及國際市場銷售。轉口貿易不再是單純的中轉倉庫，而是由現代銀行、航運及法律服務支撐的高增值樞紐網絡。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，描述 1978 至 1996 年間香港轉口貿易佔總出口比重的變化趨勢，並引用起訖數值說明。",
        marks: 3,
        skillHint: "先點出整體持續急升趨勢，再寫明 1978 年與 1996 年具體百分比及升幅最顯著時期。",
        markingPoints: [
          "明確指出轉口貿易佔總出口比重持續顯著上升",
          "引用起訖數值：由 1978 年的 24% 升至 1996 年的 85%（上升 61 個百分點）",
          "點出關鍵加速期：如 1986–1990 年由 44% 急升至 65%（或 1990–1996 年再升至 85%）",
        ],
        structuredMarkingPoints: [
          { point: "概括持續上升趨勢", maxMarks: 1, basis: "source", requiredSourceLabels: ["資料 A"] },
          { point: "準確引用 1978（24%）、1996（85%）及加速階段數值", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A"] },
        ],
        commonPitfalls: ["只空泛寫「不斷上升」而未引用年份與百分比數值"],
      },
      {
        id: "q2",
        label: "(b)",
        question: "從資料 B 推斷 1990 年代初香港經濟模式的性質，並引用一項資料線索解釋。",
        marks: 4,
        skillHint: "「性質」須抽象概括為概念（如「高增值服務導向」或「跨區域分工樞紐」），再引述資料 B 具體經營特徵加以推論。",
        markingPoints: [
          "準確概括經濟性質：服務業／高增值導向、區域協作型國際樞紐（抽象概念）",
          "引用資料 B 線索：廠商北移工序，香港總部專注設計、融資、品質管理及國際銷售，並獲銀行、航運及法律服務支撐",
          "解釋如何由具體分工特徵推論出超越傳統中轉倉庫的高增值服務性質",
        ],
        structuredMarkingPoints: [
          { point: "提煉經濟模式的抽象性質而非照抄業務清單", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
          { point: "引用資料 B 線索並完成「特徵→性質」推論", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
        ],
        commonPitfalls: ["混淆「性質」與「特徵」，只抄錄「設計、融資、航運」清單而欠抽象歸納"],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「1980 至 1997 年間，香港經濟轉型導致本地製造業衰落，卻成功奠定其國際金融中心地位。」你是否同意此說？試參考資料 A 及資料 B，並就你所知，解釋你的答案。",
        marks: 8,
        skillHint: "屬雙命題評價題：先拆為「命題一：製造業衰落」與「命題二：國際金融中心地位」，決定同意／部分同意／不同意，並分段結合雙資料與個人所知史實（約五五均衡）。",
        markingPoints: [
          "立場清晰並回應雙命題（皆同意＝同意；只同意一項＝部分同意；皆不同意＝不同意）",
          "資料線索：資料 A 見轉口比重由 1982 年 35% 升至 1996 年 85%；資料 B 顯示工序北移及香港轉向融資、設計、航運與法律服務",
          "個人史實（命題一）：1978 年改革開放與深圳等經濟特區低成本優勢吸引工廠北移，「前店後廠」令本地製造業佔 GDP 及就業比重急降",
          "個人史實（命題二）：自由港低稅制、穩健法治與銀行監管、1983 年聯繫匯率制度、1986 年聯交所成立及基建擴建鞏固國際金融中心地位",
        ],
        structuredMarkingPoints: [
          { point: "妥善整合資料 A 與資料 B 線索回應雙命題", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "補入 1980–97 年改革開放、聯匯及金融基建等個人史實", maxMarks: 3, basis: "knowledge" },
          { point: "雙命題立場一致且邏輯嚴密之結論", maxMarks: 1, basis: "synthesis" },
        ],
        levelRubric: [
          { level: "L1", maxMarks: 2, criteria: "僅重述資料或空泛表達立場，欠缺數據與個人史實。" },
          { level: "L2", maxMarks: 5, criteria: "能回應部分命題或偏重單邊（只引資料或只背史實），雙命題處理未算均衡。" },
          { level: "L3", maxMarks: 8, criteria: "明確回應雙命題，並用雙資料與準確個人史實，論證條理清晰、首尾呼應。" },
        ],
        commonPitfalls: ["漏答雙命題其中一半（只談製造業衰落而忽略金融中心）", "缺乏 1978–1997 年具體政策與制度史實"],
      },
    ],
    rubricNotes: "雙命題立場矩陣：命題一（製造業衰落）× 命題二（奠定金融中心）；皆是＝同意，僅一項＝部分同意，皆否＝不同意。討論下限為 1980–1997 年，勿大量引用回歸後事件。",
  },
  {
    id: "dbq-hkdse-ext-hs2-grain-policy",
    title: "毛澤東至改革開放時期中國農業政策轉折（數據趨勢＋用語及論據）",
    stage: "senior",
    topicId: "hs-topic-2",
    sectionIds: ["hs-topic-2-mao", "hs-topic-2-reform"],
    skillType: "source-and-knowledge",
    sources: [
      {
        label: "資料 A",
        title: statCnGrain.title,
        provenance: statCnGrain.provenance,
        sourceType: "chart",
        content: statCnGrain.historicalContextNote,
        tableData: statCnGrain.tableData,
        chartData: statCnGrain.chartData,
      },
      {
        label: "資料 B",
        title: "1980 年代初關於農村責任制的報社評論節錄",
        provenance: "原創校本改寫自 1980 年代初中國農村經濟評述",
        sourceType: "text",
        content:
          "「昔日平均主義的僵化大鍋飯束縛了億萬農民的生產熱情，令辛勤耕作難以換來相稱收穫。今天推行包產到戶，讓勞動成果與個人收入直接掛鈎，實為喚醒鄉村活力、扭轉糧食短缺困境的務實突破。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，指出 1952 至 1984 年間中國糧食總產量的兩次重大轉折時期，並分別引用數值說明。",
        marks: 3,
        skillHint: "準確挑出「1957–1960 年急跌」與「1978–1984 年大幅躍升」兩個轉折點並附具體億噸數字。",
        markingPoints: [
          "轉折一（下降）：1957 年 1.95 億噸急跌至 1960 年 1.44 億噸（下跌逾兩成五）",
          "轉折二（急升）：1978 年 3.05 億噸激增至 1984 年 4.07 億噸（增幅約三分之一）",
        ],
        structuredMarkingPoints: [
          { point: "辨識兩次關鍵轉折時期", maxMarks: 1, basis: "source", requiredSourceLabels: ["資料 A"] },
          { point: "準確引用兩次轉折之起訖數值", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A"] },
        ],
        commonPitfalls: ["忽略 1960 年低谷或未引用具體數值"],
      },
      {
        id: "q2",
        label: "(b)",
        question: "資料 B 的作者是否支持推行「包產到戶」？試參考資料 B 的用語和論據，解釋你的答案。",
        marks: 4,
        skillHint: "「用語」與「論據」須分開兩段作答，各佔約 50%（2+2 分）：用語摘錄帶情緒色彩的字詞；論據用自己文字概括客觀理由。",
        markingPoints: [
          "立場明確：支持推行「包產到戶」",
          "用語（2 分）：摘錄褒貶鮮明詞語，如貶抑舊制的「僵化」「束縛」，以及讚揚新制的「喚醒」「務實突破」",
          "論據（2 分）：歸納作者理由——舊制平均主義打擊生產積極性；新制把勞動成果與個人收入直接掛鈎，有效紓緩糧食短缺",
        ],
        structuredMarkingPoints: [
          { point: "用語分析（摘錄情感字詞並解釋褒貶語氣）", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
          { point: "論據分析（以自己文字歸納支持新制之邏輯理由）", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
        ],
        commonPitfalls: ["用語與論據混為一談", "只引形容詞而未概括經濟激勵機制論據"],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「1953 至 1984 年間，制度安排是決定中國農業產量成敗的關鍵因素。」參考資料 A 及資料 B，並就你所知，評析此說法。",
        marks: 8,
        skillHint: "兼顧資料線索與個人所知史實（人民公社、大躍進、劉少奇／鄧小平調整、家庭聯產承包責任制），並作平衡討論（兼提自然災害或中蘇關係等非制度因素）。",
        markingPoints: [
          "資料線索：資料 A 見 1960 年低谷及 1978–84 年飆升；資料 B 指出平均主義「大鍋飯」抑壓生產力而包產到戶釋放活力",
          "個人史實（支持制度決定）：1958 年大躍進與人民公社推行「一平二調」挫傷農民積極性；1961–65 年「調整、鞏固、充實、提高」及自留地恢復使糧產回升；1978 年後十一屆三中全會與安徽小崗村示範促成家庭聯產承包責任制",
          "平衡討論／其他因素：1959–1961 年嚴重自然災害、蘇聯撤走專家、化肥農藥技術與農田水利投入亦影響產量波動",
        ],
        structuredMarkingPoints: [
          { point: "整合資料 A 與資料 B 線索支持論點", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "補充 1953–1984 年農業制度變革與非制度因素史實", maxMarks: 3, basis: "knowledge" },
          { point: "清晰權衡並得出平衡結論", maxMarks: 1, basis: "synthesis" },
        ],
        levelRubric: [
          { level: "L1", maxMarks: 2, criteria: "單純複述數據或未切入農業制度變革。" },
          { level: "L2", maxMarks: 5, criteria: "能結合部分資料或史實，但缺乏 1958–65 與 1978–84 跨期比較或平衡視角。" },
          { level: "L3", maxMarks: 8, criteria: "雙資料與跨期史實均衡，能辨析制度安排為主因並兼論自然災害／科技等條件。" },
        ],
        commonPitfalls: ["討論超出 1984 年下限（誤引 1990 年代市場化政策）", "忽略 1961–1965 年調整時期恢復"],
      },
    ],
    rubricNotes: "注意 (b) 題為「用語＋論據」2+2 分制，兩項須分開評分；(c) 題須嚴守 1953–1984 年時限。",
  },
  {
    id: "dbq-hkdse-ext-hs3-jp-urban-society",
    title: "戰後日本高速都市化與社會變遷（數據趨勢＋史料評估）",
    stage: "senior",
    topicId: "hs-topic-3",
    sectionIds: ["hs-topic-3-recovery", "hs-topic-3-society"],
    skillType: "source-evaluation",
    sources: [
      {
        label: "資料 A",
        title: statJpUrban.title,
        provenance: statJpUrban.provenance,
        sourceType: "chart",
        content: statJpUrban.historicalContextNote,
        tableData: statJpUrban.tableData,
        chartData: statJpUrban.chartData,
      },
      {
        label: "資料 B",
        title: "1970 年日本經濟企劃廳對都市生活的樂觀宣導摘錄",
        provenance: "原創校本改寫自 1970 年代初日本官方白皮書視角",
        sourceType: "text",
        content:
          "「隨著全國鐵路幹線與工業帶迅速擴展，越來越多青年遷入東京與大阪等大都會，享受現代家電、穩定終身僱用及日益普及的高等教育。城市化的迅速推進無疑為國民帶來前所未有的富裕生活與均等機會。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，比較日本在 1920–1950 年與 1950–1980 年兩段時期都市化速度的差異，並引用數據支持。",
        marks: 3,
        skillHint: "必須分別計算兩段時期的百分點增幅再比較快慢。",
        markingPoints: [
          "明確指出 1950–1980 年都市化速度明顯快於 1920–1950 年",
          "數據支持：1920–1950 年由 18% 升至 37%（增 19 個百分點）；1950–1980 年由 37% 升至 76%（增 39 個百分點，尤以 1950–1960 年激增 26 個百分點最突出）",
        ],
        structuredMarkingPoints: [
          { point: "明確比較兩段時期速度差異", maxMarks: 1, basis: "source", requiredSourceLabels: ["資料 A"] },
          { point: "準確引用起訖數值及增幅差", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A"] },
        ],
        commonPitfalls: ["分開抄寫數字而沒有明確指出「後段增幅逾前段兩倍」"],
      },
      {
        id: "q2",
        label: "(b)",
        question: "在研究 1960 至 1970 年代日本都市化影響時，資料 B 有何有用性與局限性？試配合所知解釋。",
        marks: 4,
        skillHint: "須同時寫出「有用性」（反映官方敘事及物質改善面向）與「局限性」（官方宣導傾向美化、忽略公害病／住屋擠迫／城鄉失衡）。",
        markingPoints: [
          "有用性：屬當時官方視角，呈現新幹線、工業帶、家電普及、終身僱用及高等教育擴展等真實社會成果",
          "局限性：具官方宣傳立場、偏向報喜不報憂；未提及工業污染與四大公害病（如水俣病）、城市住屋擁擠、通勤壓力及鄉村人口老化空洞化等問題",
        ],
        structuredMarkingPoints: [
          { point: "指出官方視角與正面經濟社會線索之有用性", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
          { point: "運用個人所知指出官方立場偏頗及遺漏之負面社會代價", maxMarks: 2, basis: "knowledge" },
        ],
        commonPitfalls: ["只談局限性而忘記寫出史料有用性", "泛泛說「官方資料不可信」而欠具體史實佐證"],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「1950 至 1980 年間的經濟奇蹟為日本社會帶來利多於弊的轉變。」參考資料 A 及資料 B，並就你所知，評析此說法。",
        marks: 8,
        skillHint: "「利多於弊（more than）」容許弊端存在但須證實孰輕孰重，宜清楚運用比較準則（受惠廣度、影響持續性、補救能力）作權衡。",
        markingPoints: [
          "資料線索：資料 A 反映高度都市化（37%→76%）；資料 B 突出終身僱用、家電與高等教育等生活水準提升",
          "個人史實（利）：國民所得倍增計劃、中產社會成形、壽命延長、女性教育與就業機會改善、基建現代化",
          "個人史實（弊）：水俣病及四日市哮喘等嚴重公害、傳統大家庭解體與孤立化、「過勞」文化、城鄉發展失衡",
          "比較準則權衡：例如從「國民整體福祉與制度自我修正能力（1970 年代設立環境廳立法減污）」判斷利大於弊，或相反角度嚴密論證",
        ],
        structuredMarkingPoints: [
          { point: "整合資料 A 與資料 B 線索展開論證", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "補入戰後日本社會正面成就與公害等弊端史實", maxMarks: 3, basis: "knowledge" },
          { point: "以清晰比較準則權衡「利多於弊」", maxMarks: 1, basis: "synthesis" },
        ],
        levelRubric: [
          { level: "L1", maxMarks: 2, criteria: "只寫單邊（純讚美或純批評）且缺乏具體史實。" },
          { level: "L2", maxMarks: 5, criteria: "能兼顧正反兩面，但缺乏資料結合或明確比較準則。" },
          { level: "L3", maxMarks: 8, criteria: "雙資料與史實並重，以明確準則（廣度／持續性／修正力）證成「利多於弊」或反向立場。" },
        ],
        commonPitfalls: ["忽略「多於」不等於「全無弊端」", "誤引 1990 年代泡沫爆破後事件作為 1950–1980 年代例證"],
      },
    ],
    rubricNotes: "嚴守 1950–1980 年時限；(c) 題不論取「同意利多於弊」或「不同意」，只要準則清晰且雙向均衡均可獲 L3 高分。",
  },
  {
    id: "dbq-hkdse-ext-hs4-weimar-nazi",
    title: "經濟危機與威瑪德國政局劇變（數據關聯＋態度與目的）",
    stage: "senior",
    topicId: "hs-topic-4",
    sectionIds: ["hs-topic-4-world-war-two"],
    skillType: "source-and-knowledge",
    sources: [
      {
        label: "資料 A",
        title: statWw2Germany.title,
        provenance: statWw2Germany.provenance,
        sourceType: "table",
        content: statWw2Germany.historicalContextNote,
        tableData: statWw2Germany.tableData,
      },
      {
        label: "資料 B",
        title: "1932 年德國極右翼選舉宣傳單張節錄",
        provenance: "原創校本改寫自 1932 年威瑪時期德國極端主義宣傳視角",
        sourceType: "text",
        content:
          "「舊式政黨在國會內無休止爭吵，把五百多萬勤勞同胞拋入失業深淵，還卑躬屈膝履行巴黎的屈辱鎖鏈。唯有徹底掃除軟弱無能的共和體制，重建強大而團結的民族國家，德意志方能重獲麵包、工作與尊嚴。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，指出 1928 至 1933 年間德國失業人數與納粹黨國會得票率的關聯趨勢，並引用數值說明。",
        marks: 3,
        skillHint: "須明確點出「正相關／同步急劇上升」，再同時引用失業人數與得票率起訖數字。",
        markingPoints: [
          "點明正相關／同步大幅飆升關係",
          "失業人數：1928 年 140 萬（1.4 百萬）升至 1933 年 3 月 560 萬（5.6 百萬）",
          "納粹黨得票率：同期由 2.6% 急升至 43.9%（其中 1928–1930 年由 2.6% 躍升至 18.3%）",
        ],
        structuredMarkingPoints: [
          { point: "清楚界定兩項指標之正向關聯", maxMarks: 1, basis: "source", requiredSourceLabels: ["資料 A"] },
          { point: "準確引用失業人數與得票率起訖數值", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A"] },
        ],
        commonPitfalls: ["只抄錄單一指標而未交代兩者同步上升關係"],
      },
      {
        id: "q2",
        label: "(b)",
        question: "資料 B 的作者對威瑪共和體制抱持甚麼態度？該宣傳單張的發表目的是甚麼？試各引一項線索解釋。",
        marks: 4,
        skillHint: "屬兩小問：態度須用精準形容詞（如輕蔑、敵視、抨擊，忌空泛「負面」）；目的須以動詞起首並交代受眾與背景（如動員失業選民、爭取支持推翻威瑪政體）。",
        markingPoints: [
          "態度（2 分）：精準指出敵視／抨擊／輕蔑態度，並引述「無休止爭吵」「卑躬屈膝」「軟弱無能的共和體制」等線索",
          "目的（2 分）：以動詞表述——旨在煽動並動員陷入失業困苦的選民，爭取其轉投極右翼政黨以推翻共和體制",
        ],
        structuredMarkingPoints: [
          { point: "精準態度詞＋資料 B 線索", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
          { point: "動詞起首之意圖方向＋受眾背景線索", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 B"] },
        ],
        commonPitfalls: ["態度只寫空泛「負面」", "目的漏寫對象（失業選民）與政治效果"],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「1929 年經濟大蕭條是納粹黨於 1933 年在德國上台的最重要原因。」參考資料 A 及資料 B，並就你所知，評析此說法。",
        marks: 8,
        skillHint: "須兼顧大蕭條（資料 A、B 佐證＋美國撤資史實）與其他原因（《凡爾賽條約》不滿、威瑪憲法弱點、希特拉宣傳與傳統精英妥協），並以明確準則（觸發時機／先決條件）權衡。",
        markingPoints: [
          "資料線索：資料 A 顯示失業急升與納粹選票同步暴增；資料 B 顯示宣傳同時利用「失業麵包問題」及「巴黎的屈辱鎖鏈」",
          "個人史實（大蕭條）：1929 華爾街股災後美國撤回《道威斯計劃》貸款，德國銀行倒閉、中產破產，令溫和政黨失去支持",
          "個人史實（其他因素）：《凡爾賽條約》賠款與戰爭罪責怨氣、威瑪憲法第 48 條與比例代表制不穩、反共情緒、興登堡與保守派錯判以為能駕馭希特拉",
          "平衡權衡：指出大蕭條為關鍵「催化劑／決定性轉折」，而條約怨氣與憲政缺陷則為「結構性土壤」",
        ],
        structuredMarkingPoints: [
          { point: "整合資料 A 與資料 B 線索支持論證", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "補充大蕭條及其他政經體制因素之準確史實", maxMarks: 3, basis: "knowledge" },
          { point: "以清晰因果層次權衡「最重要原因」", maxMarks: 1, basis: "synthesis" },
        ],
        levelRubric: [
          { level: "L1", maxMarks: 2, criteria: "僅重述失業率與選票數字，未納入其他因素。" },
          { level: "L2", maxMarks: 5, criteria: "列出大蕭條與其他因素，但欠資料並用或缺乏主次權衡準則。" },
          { level: "L3", maxMarks: 8, criteria: "雙資料與多元史實均衡，能區分結構性土壤與關鍵催化劑並作出有力權衡。" },
        ],
        commonPitfalls: ["忽略資料 B 亦反映《凡爾賽條約》怨氣", "誤將 1933 年上台後之猶太迫害或二戰擴張寫作上台原因"],
      },
    ],
    rubricNotes: "注意 (b) 題為「態度＋目的」各 2 分；評核時須把空泛「負面」與精準態度詞區分。",
  },
  {
    id: "dbq-hkdse-ext-hs5-un-peacekeeping",
    title: "冷戰終結前後聯合國維和角色轉變（數據比較＋雙資料視角）",
    stage: "senior",
    topicId: "hs-topic-5",
    sectionIds: ["hs-topic-5-health-tech"],
    skillType: "compare-sources",
    sources: [
      {
        label: "資料 A",
        title: statCoopUnPeace.title,
        provenance: statCoopUnPeace.provenance,
        sourceType: "chart",
        content: statCoopUnPeace.historicalContextNote,
        tableData: statCoopUnPeace.tableData,
        chartData: statCoopUnPeace.chartData,
      },
      {
        label: "資料 B",
        title: "1994 年國際事務學者關於聯合國維和挑戰的評論節錄",
        provenance: "原創校本改寫自 1990 年代中期聯合國改革討論",
        sourceType: "text",
        content:
          "「大國否決權不再頻繁癱瘓安理會，確令聯合國得以向世界各地派出更多觀察團與維和部隊。然而，成員國的資金拖欠、授權目標過於模糊，以及冷戰後族群衝突的複雜性，正令這個龐大機構疲於奔命，屢屢陷入進退失據之境。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，比較冷戰期間（1948–1988）與冷戰後初期（1989–1995）聯合國新設維和行動次數的差異。",
        marks: 3,
        skillHint: "先把冷戰期間三個時段相加（5+8+2＝15 項），再與 1989–1995 年的 20 項直接對比。",
        markingPoints: [
          "冷戰期間（1948–1988）四十年間合計新設 15 項維和行動（尤以 1980–88 年僅 2 項最低）",
          "冷戰後初期（1989–1995）僅七年間即新設 20 項，總數與年均頻率均遠超冷戰時期",
        ],
        structuredMarkingPoints: [
          { point: "正確整合冷戰時期（15 項）與後冷戰時期（20 項）數據", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A"] },
          { point: "明確對比時間跨度與設立頻率差異", maxMarks: 1, basis: "source", requiredSourceLabels: ["資料 A"] },
        ],
        commonPitfalls: ["沒有將 1948–1988 三段相加，誤把單段與 1989–1995 直接對照"],
      },
      {
        id: "q2",
        label: "(b)",
        question: "資料 A 與資料 B 對冷戰後聯合國維和角色的看法有何共通與差異？試援引兩則資料解釋。",
        marks: 4,
        skillHint: "切忌上下各寫一半！在同一段內分別點明比較準則（共通：維和數量／空間均增加；差異：資料 A 只呈數量擴張的積極現象，資料 B 進一步揭示經費、授權與複雜衝突帶來的執行困境）。",
        markingPoints: [
          "共通處：兩者均顯示冷戰後聯合國維和活動與安理會行動空間明顯擴大（資料 A 急增至 20 項；資料 B 指否決權不再頻繁癱瘓安理會）",
          "差異／互補處：資料 A 僅呈現數量劇增的客觀現象；資料 B 抱持審慎批判態度，點出資金拖欠、授權模糊與族群衝突複雜性令維和難以有效落實",
        ],
        structuredMarkingPoints: [
          { point: "運用比較準則點出共通處並並引雙資料", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "運用比較準則點出視角／評估差異並並引雙資料", maxMarks: 2, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
        ],
        commonPitfalls: ["分段各自重述資料 A 與資料 B 而未作出橫向比較"],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「冷戰結束大幅提升了聯合國維護世界和平與推動國際合作的能力。」參考資料 A 及資料 B，並就你所知，評析此說法。",
        marks: 8,
        skillHint: "須同時兼顧「軍事／維和層面」（安理會運作改善與授權／經費局限）及「非軍事社會經濟文化合作」（如 WHO、UNESCO、UNICEF、環保會議），嚴守本港校本課程範圍（勿以南斯拉夫／盧旺達為唯一論據，宜均衡）。",
        markingPoints: [
          "資料線索：資料 A 顯示 1989–95 年新設維和達 20 項；資料 B 指出資金拖欠與授權模糊限制成效",
          "個人史實（提升面向）：冷戰結束減低美蘇否決權癱瘓、聯合國成員擴展至 185 國（1995）、1992 年里約熱內盧地球高峰會、世衛與教科文組織等跨國社會文化合作深化",
          "個人史實（局限面向）：大國利益分歧與缺乏常備軍隊、依賴成員國自願捐款、跨國貧富與公共衛生問題難單靠一機構解決",
        ],
        structuredMarkingPoints: [
          { point: "整合資料 A 與資料 B 線索論證正反面向", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "補充後冷戰聯合國代表性擴張、非軍事合作及制度局限之史實", maxMarks: 3, basis: "knowledge" },
          { point: "平衡評價並得出清晰結論", maxMarks: 1, basis: "synthesis" },
        ],
        levelRubric: [
          { level: "L1", maxMarks: 2, criteria: "僅重述維和行動數字或泛談聯合國成立目的。" },
          { level: "L2", maxMarks: 5, criteria: "能寫出正反例子，但偏重單邊或欠缺非軍事國際合作視野。" },
          { level: "L3", maxMarks: 8, criteria: "雙資料並用，兼顧維和與社經環保非軍事合作及制度局限，結論平衡有力。" },
        ],
        commonPitfalls: ["混淆國際聯盟與聯合國職能", "忽略題幹後半句「推動國際合作」的非軍事面向"],
      },
    ],
    rubricNotes: "嚴守校本課程範圍：以 1945–1990 年代末聯合國維和與社經合作框架為主，勿過度展開 4.3.2 排除衝突細節。",
  },
];

/* ------------------------------------------------------------------ */
/* 2. 5 題原創高中論述題（對齊趨勢、隱藏雙問、相對重要、隱性比較、雙命題）*/
/* ------------------------------------------------------------------ */

export const HKDSE_ESSAY_EXTENSION_PROMPTS: readonly StarterEssayPromptSeed[] = [
  {
    id: "essay-ext-hs1-trend-urbanization",
    title: "戰後香港經濟轉型與都市化發展的持續趨勢（趨勢題・主題分段）",
    promptText:
      "「在 1950 至 1997 年間，香港的國際城市特質持續深化。」你是否同意此說？參考有關時期的經濟、人口都市化及文化發展，解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-1"],
    sectionIds: ["hs-topic-1-economy", "hs-topic-1-urban", "hs-topic-1-culture"],
    essayType: "extent-evaluation",
    timeSpan: "1950–1997",
    studentHints: {
      timeSpanHint: "涵蓋 1950–1997 年，按「經濟角色、人口與都市化、中外文化共存」三大面向分段，每段內展現 1950s–60s → 1970s → 1980s–97 的持續演進。",
      keyConcepts: ["國際城市", "持續深化", "經濟多元轉型", "都市化與新市鎮", "中外文化交融"],
      thinkingAngles: [
        "切忌寫成純編年流水帳！宜以主題面向分段，在每段內呈現跨時期遞進趨勢",
        "經濟：1950s 出口輕工業 → 1970s 多元化與金融起步 → 1980s–97 國際金融與高增值轉口中心",
        "都市化與文化：人口由約 224 萬增至 644 萬、公屋與新市鎮擴展、英語與中文（1974 法定地位）及多元外籍社群共存",
      ],
      comparisonTip: "留意「持續」一詞須檢視各時期是否有短暫挫折（如 1967 騷動、1973 石油危機），並解釋長線整體趨勢為何仍向上。",
    },
    blueprint: {
      timeBounds: { startYear: 1950, endYear: 1997 },
      requiredPeriods: ["1950–1960年代（輕工業與人口急增）", "1970年代（多元經濟與新市鎮建設）", "1980–1997年（國際金融樞紐與文化都會）"],
      requiredDimensions: ["經濟發展", "人口與都市化", "中外文化共存與亞太角色"],
      factorCategories: {
        targetLabel: "國際城市特質持續深化之證據",
        targetExamples: ["製造業出口轉型至國際金融與服務業", "轉口比重 1978 年 24% 回升至 1996 年 85%", "新市鎮（荃灣、沙田、屯門等）與地鐵網絡", "雙語法治與流行文化影響亞太"],
        otherLabel: "短期衝擊與局限（平衡檢視）",
        otherExamples: ["1951 韓戰禁運重創傳統轉口", "1973 石油危機與 1980 年代初信心波動"],
        boundaryWarnings: ["嚴禁寫成純年份流水帳，也不要大量引用 1997 年後事件。"],
      },
      requiresOtherFactorsComparison: false,
      requiresContinuityCounter: true,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: ["長線整體上升趨勢 vs 短期周期波動", "三大主題面向之同步深化"],
      keyFactsChecklist: ["1953 石硤尾大火與徙置區", "1970 年代十年建屋計劃與地鐵", "1978 改革開放與前店後廠", "1983 聯繫匯率制度", "1974 中文成法定語文"],
      commonPitfalls: ["按年份流水帳鋪陳而無主題結構", "漏答文化或都市化其中一項面向"],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-ext-hs2-implicit-two-part-reform",
    title: "中國改革開放為何成功推動於 1978 年後而非 1958–1976 年間（隱藏式雙問題）",
    promptText:
      "為何中國的社會主義現代化在 1978 年後取得遠較 1958 至 1976 年間顯著的經濟突破，而非出現於此前時期？試提出理據，解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-2"],
    sectionIds: ["hs-topic-2-mao", "hs-topic-2-reform"],
    essayType: "comparison",
    timeSpan: "1958–1997",
    studentHints: {
      timeSpanHint: "屬「隱藏式雙問題」：必須均衡回答①為何 1958–1976 年條件未熟／受挫，以及②為何 1978 年後條件成熟並成功突破，兩部分篇幅宜接近五五。",
      keyConcepts: ["指導思想（階級鬥爭 vs 經濟建設）", "經濟體制（計劃與平均主義 vs 市場與責任制）", "對外環境（封鎖自力 vs 改革開放與中美建交）"],
      thinkingAngles: [
        "切忌整篇只批評大躍進和文革，也切忌只背誦鄧小平改革開放成就",
        "以對稱比較準則展開（政治路線、經濟激勵、國際環境、科教人才）",
      ],
      comparisonTip: "每一段對照「1958–1976 為何受阻」與「1978 年後為何突破」，因果對比便會極之清晰。",
    },
    blueprint: {
      timeBounds: { startYear: 1958, endYear: 1997 },
      requiredPeriods: ["1958–1976年（大躍進、調整期與文化大革命）", "1978–1997年（改革開放推進時期）"],
      requiredDimensions: ["政治路線與領導指導思想", "經濟管理與激勵制度", "對外開放與國際環境"],
      factorCategories: {
        targetLabel: "1958–1976 年受阻原因",
        targetExamples: ["大躍進與人民公社違反經濟規律", "文化大革命以階級鬥爭為綱破壞生產與教育", "中蘇交惡與西方長期封鎖"],
        otherLabel: "1978 年後突破條件",
        otherExamples: ["十一屆三中全會轉以經濟建設為中心", "家庭聯產承包責任制與國企改革", "設經濟特區並受惠 1979 中美建交及港澳台資本"],
        boundaryWarnings: ["兩時期篇幅必須均衡；勿忽略 1961–1965 年調整時期曾有短暫恢復。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: ["內在體制激勵差異", "外在資本與市場環境轉變", "政局穩定度與科教人力"],
      keyFactsChecklist: ["1958 大躍進與人民公社", "1966–76 文化大革命", "1978 十一屆三中全會", "1980 四個經濟特區", "1979 中美建交", "1992 南巡講話"],
      commonPitfalls: ["隱藏式雙問題只答後期改革而忽略分析前期為何失敗", "概念停留在空泛「領導人英明」而無制度與環境分析"],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-ext-hs3-relative-importance-us-japan",
    title: "戰後日本經濟高速增長中美國援助相對於其他因素之重要性（相對重要性單主項）",
    promptText:
      "「在 1945 至 1973 年間，美國的政策與援助是推動日本經濟復甦及高速增長的最主要因素。」你是否同意此說？試提出理據，解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-3"],
    sectionIds: ["hs-topic-3-recovery"],
    essayType: "factor-weighing",
    timeSpan: "1945–1973",
    studentHints: {
      timeSpanHint: "涵蓋 1945 年戰敗至 1973 年第一次石油危機前夕。屬「相對重要性單主項題」：主項（美國政策與援助）必須佔約一半篇幅，再與日本自身因素對照。",
      keyConcepts: ["道奇路線", "韓戰特需", "通產省產業政策", "高儲蓄率與教育素質", "終身僱用與企業管理"],
      thinkingAngles: [
        "立場建議採「同意／不同意」（避免寫成「在多大程度上是主要原因」的矛盾句式）",
        "主項（美國因素）：逆轉方針、道奇路線控通脹、1950–53 韓戰特需訂單、開放美國市場與技術保護傘（低軍費）",
        "他項（日本自身因素）：政府通產省引導、所得倍增計劃、國民高儲蓄與高教育質素、勞資協調與技術改良能力",
      ],
      comparisonTip: "運用「外在啟動條件（先決條件）vs 內在持續動能（影響時長至 1973）」作為比較量尺！",
    },
    blueprint: {
      timeBounds: { startYear: 1945, endYear: 1973 },
      requiredPeriods: ["1945–1952年（佔領重建與韓戰特需）", "1953–1973年（獨立後高速增長時期）"],
      requiredDimensions: ["美國政策與援助（主項）", "日本政府與社會自身因素（他項）"],
      factorCategories: {
        targetLabel: "美國政策與援助",
        targetExamples: ["佔領改革與道奇路線穩定金融", "韓戰特需（約數十億美元軍需訂單）", "安保條約令日本維持低軍費並享美國市場"],
        otherLabel: "日本自身因素",
        otherExamples: ["通產省重點扶植鋼鐵電子汽車", "1960 所得倍增計劃", "終身僱用、年功序列、高儲蓄率與高教育水平"],
        boundaryWarnings: ["主項篇幅須達約 45%–50%；切忌超過 1973 年大量談及 1985 廣場協議與泡沫經濟。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: true,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: ["啟動之先決條件（美國）vs 持續深化至 1973 之決定力（日本自身）", "外生紅利 vs 內生制度轉化能力"],
      keyFactsChecklist: ["1949 道奇路線", "1950–53 韓戰特需", "1951 舊金山和約與美日安保條約", "通產省（MITI）", "1960 池田勇人所得倍增計劃"],
      commonPitfalls: ["混用「同意／不同意」與「多大程度上是主要原因」句式", "將美國因素篇幅壓縮得太少或完全遺漏日本自身因素"],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-ext-hs4-implicit-comparison-crisis",
    title: "一戰前與二戰前外交危機對大戰爆發之破壞性比較（隱藏式比較題）",
    promptText:
      "「1930 年代的國際危機較 1905 至 1914 年間的歐洲危機更能動搖國際和平機制。」試評論此說能否成立。",
    curriculumTheme: "B",
    topicIds: ["hs-topic-4"],
    sectionIds: ["hs-topic-4-international-relations", "hs-topic-4-world-war-two"],
    essayType: "comparison",
    timeSpan: "1905–1939",
    studentHints: {
      timeSpanHint: "「較」字顯示屬隱藏式比較題：必須設 2–3 項清晰比較準則，把 1905–1914 與 1930–1939 並置對比，而非分開寫兩篇獨立危機史。",
      keyConcepts: ["集體安全機制（國際聯盟 vs 舊式均勢外交）", "侵略規模與違約性質", "危機引發之後果與不可逆性"],
      thinkingAngles: [
        "比較準則建議：①對正式國際組織／條約的破壞程度；②涉及地區與全球連動廣度；③列強以妥協換和平的失敗代價",
        "勿只背誦危機名稱（摩洛哥、波斯尼亞、阿比西尼亞、慕尼黑），要扣緊「動搖國際和平機制」比較",
      ],
      comparisonTip: "「評論此說能否成立」屬單一判斷，須清楚表明成立或不成立（並以反例段處理另一時期之破壞力以示駁論）。",
    },
    blueprint: {
      timeBounds: { startYear: 1905, endYear: 1939 },
      requiredPeriods: ["1905–1914年（一戰前歐洲危機）", "1931–1939年（1930年代軸心國危機）"],
      requiredDimensions: ["對國際法與條約機制的衝擊", "地理波及範圍（歐洲局部 vs 亞非歐三洲）", "和平補救機制失靈程度"],
      factorCategories: {
        targetLabel: "1930年代危機較具破壞力之論據",
        targetExamples: ["九一八事變、阿比西尼亞危機、萊茵河再武裝與慕尼黑協定直接瓦解國際聯盟及集體安全", "德意日相繼退聯並跨亞非歐結成軸心擴張", "綏靖政策徹底喪失道德與戰略威懾"],
        otherLabel: "1905–1914年危機之破壞力（駁論對照）",
        otherExamples: ["兩次摩洛哥危機、波斯尼亞危機與巴爾幹戰爭加深兩大陣營敵意", "七月危機在數週內經同盟鏈條迅速觸發全面歐戰"],
        boundaryWarnings: ["不可寫成單純比較「希特拉為何上台」；須緊扣和平機制受損程度。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: true,
      comparisonCriteriaHints: ["制度性摧毀（正式國聯瓦解 vs 非正式會議破裂）", "危機跨度與多洲聯動", "對後續戰爭性質的影響"],
      keyFactsChecklist: ["1905/1911 摩洛哥危機", "1908 波斯尼亞危機", "1931 九一八事變", "1935 阿比西尼亞危機", "1936 萊茵河非軍事區", "1938 慕尼黑協定"],
      commonPitfalls: ["上下半篇完全分開各寫一個時期，缺乏橫向比較準則", "忽略 1905–1914 年七月危機與舊式協調機制失靈之駁論"],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-ext-hs5-east-west-europe-coop",
    title: "戰後歐洲經濟合作能否擺脫超級大國主導（雙向東西歐視角）",
    promptText:
      "「在 1945 至 1995 年間，歐洲的經濟合作既有助重建戰後繁榮，也逐步擺脫了超級大國的主導。」你是否同意此說？參考西歐及東歐的發展，解釋你的看法。",
    curriculumTheme: "B",
    topicIds: ["hs-topic-5"],
    sectionIds: ["hs-topic-5-economic"],
    essayType: "extent-evaluation",
    timeSpan: "1945–1995",
    studentHints: {
      timeSpanHint: "涵蓋 1945–1995 年，注意題目明確要求「參考西歐及東歐」且含雙命題（「有助重建繁榮」＋「擺脫超級大國主導」），切忌只寫西歐歐共體而忽略東歐經互會！",
      keyConcepts: ["馬歇爾計劃", "歐洲煤鋼共同體／歐共體／歐盟", "經濟互助委員會（經互會）", "超級大國影響"],
      thinkingAngles: [
        "西歐：初期依賴馬歇爾計劃（1948–52）→ 1951 煤鋼共、1957 羅馬條約、1993 歐盟日益獨立自主並促進繁榮",
        "東歐：1949 年起受蘇聯透過經互會主導分工，難以擺脫控制且效率低落，直至 1989–1991 年冷戰結束解體後才轉向歐洲統合",
      ],
      comparisonTip: "同時運用「同意（西歐自主與繁榮）＋ 不同意（東歐長期受蘇聯支配至冷戰結束）」得出精準「部分同意」或區分東西歐階段的立場！",
    },
    blueprint: {
      timeBounds: { startYear: 1945, endYear: 1995 },
      requiredPeriods: ["1945–1950年代末（美蘇援助與陣營經濟組織成立）", "1960–1980年代（西歐深化與東歐停滯）", "1989–1995年（冷戰結束、經互會解散與歐盟成形）"],
      requiredDimensions: ["西歐經濟合作與自主性", "東歐經濟合作與蘇聯主導", "對戰後繁榮的實質影響"],
      factorCategories: {
        targetLabel: "促成繁榮且日益擺脫超強主導（主要為西歐及 1991 後）",
        targetExamples: ["馬歇爾計劃啟動西歐復甦", "1951 煤鋼共同體、1957 歐洲經濟共同體擴張至 1995 年十五國", "1993《馬斯特里赫特條約》建立單一市場與歐盟"],
        otherLabel: "仍受超級大國主導／成效有限（尤其冷戰期東歐）",
        otherExamples: ["1949 經濟互助委員會（經互會）服務蘇聯計劃經濟與集團利益", "布拉格之春等改革遭蘇聯鎮壓", "東歐經濟長期停滯直至 1991 經互會解散"],
        boundaryWarnings: ["必須兼顧西歐與東歐雙方；不可只談西歐歐盟擴張而漏寫東歐經互會。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: true,
      comparisonCriteriaHints: ["西歐 vs 東歐之自主度對比", "冷戰初期依賴 vs 冷戰結束後自主", "經濟效率與民生改善差距"],
      keyFactsChecklist: ["1948 馬歇爾計劃", "1949 經互會（COMECON）", "1951 歐洲煤鋼共同體", "1957 羅馬條約", "1991 經互會解散", "1993 歐盟成立與 1995 擴張"],
      commonPitfalls: ["完全忽略東歐經互會，導致無法全面回應「歐洲」範圍", "漏答「重建繁榮」或「擺脫主導」其中一個命題"],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
];

/* ------------------------------------------------------------------ */
/* 3. 5 筆原創校本 DBQ 結構參考模式（存入 dbq_reference_samples）       */
/* ------------------------------------------------------------------ */

export const HKDSE_DBQ_STRUCTURAL_REFERENCES: readonly UpsertDbqReferenceInput[] = [
  {
    stage: "senior",
    topicId: "hs-topic-1",
    sectionIds: ["hs-topic-1-economy"],
    skillType: "source-and-knowledge",
    subSkills: ["data-trend"],
    sourceTypes: ["chart", "speech"],
    markPattern: "3+4+8",
    title: "【校本結構範式】數據趨勢＋性質推論＋雙命題評價",
    sampleSummary: "圖表呈跨期結構轉型，配合商界／政策演說，考驗起訖數據描述、特徵推論性質與雙命題立場矩陣。",
    structureNotes: "(a) 3 分：趨勢判斷＋起訖數值與加速期；(b) 4 分：由具體特徵抽象歸納性質；(c) 8 分：雙命題拆解（皆同意＝同意／單項＝部分同意），雙資料與個人史實五五均衡。",
    promptFingerprint: "school-struct-hs1-data-nature-double",
    originType: "school-authored",
    sourceFile: "hkdse-starter-extensions.ts",
  },
  {
    stage: "senior",
    topicId: "hs-topic-2",
    sectionIds: ["hs-topic-2-mao", "hs-topic-2-reform"],
    skillType: "source-and-knowledge",
    subSkills: ["data-trend"],
    sourceTypes: ["chart", "text"],
    markPattern: "3+4+8",
    title: "【校本結構範式】折線轉折＋用語與論據分拆（2+2）",
    sampleSummary: "以產量折線呈現政策轉折，搭配評論文本訓練區分情感用語與客觀論據。",
    structureNotes: "(a) 3 分：識別關鍵低谷與高峰數值；(b) 4 分：用語（情感詞 2 分）與論據（邏輯句 2 分）分開作答；(c) 8 分：制度因素為主軸兼論非制度條件，嚴守年代下限。",
    promptFingerprint: "school-struct-hs2-turn-lang-arg",
    originType: "school-authored",
    sourceFile: "hkdse-starter-extensions.ts",
  },
  {
    stage: "senior",
    topicId: "hs-topic-3",
    sectionIds: ["hs-topic-3-recovery", "hs-topic-3-society"],
    skillType: "source-evaluation",
    subSkills: ["usefulness-limitation", "data-trend"],
    sourceTypes: ["chart", "text"],
    markPattern: "3+4+8",
    title: "【校本結構範式】兩階段速率比較＋官方史料有用性與局限",
    sampleSummary: "要求計算並比較前後期增幅差，再評估官方宣傳文件在社會史研究上的盲點。",
    structureNotes: "(a) 3 分：分別計算兩階段增幅再對照快慢；(b) 4 分：官方視角有用性 2 分＋遺漏負面社會代價之局限性 2 分；(c) 8 分：「利多於弊」須設明確比較準則。",
    promptFingerprint: "school-struct-hs3-rate-eval-balance",
    originType: "school-authored",
    sourceFile: "hkdse-starter-extensions.ts",
  },
  {
    stage: "senior",
    topicId: "hs-topic-4",
    sectionIds: ["hs-topic-4-world-war-two"],
    skillType: "clue-inference",
    subSkills: ["cartoon-reading", "data-trend"],
    sourceTypes: ["table", "cartoon"],
    markPattern: "3+4+8",
    title: "【校本結構範式】雙指標正相關＋漫畫類比／態度目的（4Ws）",
    sampleSummary: "統計表揭示經濟危機與政治極端化關聯，結合圖像／宣傳文本訓練精準態度詞、目的動詞及類比翻譯。",
    structureNotes: "(a) 3 分：雙指標關聯趨勢＋起訖數據；(b) 4 分：精準態度形容詞（忌空泛負面）與動詞起首之目的對象，若為漫畫須逐項類比翻譯；(c) 8 分：區分結構性土壤與催化劑。",
    promptFingerprint: "school-struct-hs4-corr-cartoon-attitude",
    originType: "school-authored",
    sourceFile: "hkdse-starter-extensions.ts",
  },
  {
    stage: "senior",
    topicId: "hs-topic-5",
    sectionIds: ["hs-topic-5-health-tech"],
    skillType: "compare-sources",
    subSkills: ["multi-perspective", "data-trend"],
    sourceTypes: ["chart", "text"],
    markPattern: "3+4+8",
    title: "【校本結構範式】跨期統計整合＋橫向雙資料比較＋非軍事視野",
    sampleSummary: "訓練將冷戰多階段數據相加後對比後冷戰時期，並以比較準則橫向對照數量現象與評論觀點。",
    structureNotes: "(a) 3 分：整合跨期總數與年均頻率；(b) 4 分：同段並置雙資料比較共通與視角差異；(c) 8 分：兼顧維和軍事面向及社經環保非軍事國際合作與制度局限。",
    promptFingerprint: "school-struct-hs5-aggregate-compare-un",
    originType: "school-authored",
    sourceFile: "hkdse-starter-extensions.ts",
  },
];

/**
 * 幂等寫入 5 筆原創校本 HKDSE DBQ 結構參考模式至 `dbq_reference_samples`。
 */
export function seedHkdseDbqStructuralReferences(): {
  inserted: number;
  skipped: number;
} {
  const db = getDb();
  const findStmt = db.prepare(
    "SELECT id FROM dbq_reference_samples WHERE prompt_fingerprint = ?",
  );
  const insertStmt = db.prepare(
    `INSERT INTO dbq_reference_samples
     (id, stage, topic_id, section_ids_json, skill_type, sub_skills_json, source_types_json,
      mark_pattern, title, sample_summary, structure_notes, prompt_fingerprint, origin_type,
      source_file, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  let inserted = 0;
  let skipped = 0;
  for (const ref of HKDSE_DBQ_STRUCTURAL_REFERENCES) {
    const existing = findStmt.get(ref.promptFingerprint);
    if (existing) {
      skipped += 1;
      continue;
    }
    insertStmt.run(
      newId("dbqref"),
      ref.stage,
      ref.topicId,
      JSON.stringify(ref.sectionIds ?? []),
      ref.skillType,
      JSON.stringify(ref.subSkills ?? []),
      JSON.stringify(ref.sourceTypes ?? []),
      (ref.markPattern ?? "").trim(),
      ref.title.trim(),
      (ref.sampleSummary ?? "").trim(),
      (ref.structureNotes ?? "").trim(),
      ref.promptFingerprint,
      ref.originType ?? "school-authored",
      (ref.sourceFile ?? "").trim(),
      ref.createdBy ?? null,
      nowIso(),
    );
    inserted += 1;
  }
  return { inserted, skipped };
}
