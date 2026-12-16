/**
 * 校本歷史科解題攻略微卡、論述常用詞彙與句式工具箱，以及 DSE 試題趨勢導引。
 *
 * 內容整理自校本《歷史科答題攻略》、高中《論述題常用詞彙表》與 2012–2023 DSE 試題分析，
 * 僅提供方法論與用語提示，絕不洩露題目標準答案。
 */

export interface DbqStrategyMicroCard {
  key: string;
  title: string;
  commonMistake: string;
  fixFormula: string;
  badExample: string;
  goodExample: string;
}

export const DBQ_STRATEGY_MICRO_CARDS: Record<string, DbqStrategyMicroCard> = {
  "missing-source-clue": {
    key: "missing-source-clue",
    title: "📐 微攻略：有立場但無「資料線索」",
    commonMistake: "只寫「作者反對／認為有正面影響」，沒有指明出自哪則資料及具體引文／數據。",
    fixFormula: "【判斷立場／結論】＋「根據資料 A，……（引錄關鍵詞／具體數字）」＋【推論說明】。",
    badExample: "作者認為政策失敗，造成很多人失業。",
    goodExample: "作者對該政策持批判態度。根據資料 A，該文指「失業率在兩年間由 5% 急升至 18%」，可見其成效未如理想。",
  },
  "missing-personal-knowledge": {
    key: "missing-personal-knowledge",
    title: "📚 微攻略：有資料但缺「個人所知史實」",
    commonMistake: "只重述資料 A／B 內容，在 6–8 分綜合題未能補充課本／筆記史實（最高常被封頂於一半分數）。",
    fixFormula: "【資料線索（1–2 句）】→「就我所知，……」【補入年份／人物／條約／政策＋因果分析】。",
    badExample: "資料 I 提到香港工業北移與「前店後廠」，這有助香港發展多元經濟。",
    goodExample: "資料 II 顯示香港與珠三角形成「前店後廠」分工；就我所知，1978 年中國推行改革開放並設深圳經濟特區，港商藉此降低生產成本，並使香港在 1980–90 年代轉型為國際金融及轉口貿易中心。",
  },
  "missing-second-source": {
    key: "missing-second-source",
    title: "⚖️ 微攻略：雙資料題漏引另一則資料",
    commonMistake: "題目要求「參考資料 A 及資料 B」，但整題只引資料 A 而完全忽略資料 B。",
    fixFormula: "先列共通點／比較角度 → 清楚標示「資料 A 顯示……；相比之下，資料 B 指出……」。",
    badExample: "兩則資料都反映戰後改革（後段只重複資料 A）。",
    goodExample: "在管治轉型方面，資料 A 顯示 1950 年代港府以市政局及諮詢會吸納意見；相對地，資料 B 反映 1982 年設立包含直選議席的區議會。",
  },
  "cartoon-no-visual-clue": {
    key: "cartoon-no-visual-clue",
    title: "🎨 微攻略：政治漫畫題只背史實、沒寫畫面線索",
    commonMistake: "直接背誦「馬歇爾計劃／鐵幕／綏靖政策」，卻沒有描述漫畫中人物動作、道具、表情或文字標籤。",
    fixFormula: "【漫畫發表年份與立場】＋【畫面具體視覺線索（動作／物件／標題）】＋【象徵意義推論】。",
    badExample: "漫畫反映蘇聯反對馬歇爾計劃，認為美國想控制歐洲。",
    goodExample: "這幅 1948 年蘇聯漫畫把馬歇爾繪在右上角模糊處，並用寫有「馬歇爾計劃」的繩索套向歐洲，暗示蘇聯諷刺美國藉經濟援助操控西歐。",
  },
  "comparison-no-criterion": {
    key: "comparison-no-criterion",
    title: "🔀 微攻略：比較題切忌「各寫一半」",
    commonMistake: "上段只寫資料 A、下段只寫資料 B，沒有明確點出兩者在「哪個角度」相同或不同。",
    fixFormula: "每段開首點明比較準則（立場／對象／原因／時期變化）→ 同一段內並置「資料 A……；然而資料 B……」。",
    badExample: "資料 A 講法德和解。資料 B 講英國憂慮主權。",
    goodExample: "就對經濟統合的態度而言，資料 A 持積極支持立場，強調消弭法德宿怨；相反，資料 B 持保留懷疑立場，憂慮超國家機構削弱英國議會主權。",
  },
  "verbatim-copy": {
    key: "verbatim-copy",
    title: "✍️ 微攻略：切忌整句照抄資料原文",
    commonMistake: "直接大段抄錄資料句子作答，缺乏概念歸納、因果連接或自己的推論語言。",
    fixFormula: "將原文濃縮為關鍵短語（≤10 字），加上「這反映／由此可見／導致……」轉化為歷史推論。",
    badExample: "「從波羅的海的什切青到亞得里亞海的里雅斯特，一道鐵幕已經拉下……」（整段照抄）。",
    goodExample: "邱吉爾以「鐵幕」橫貫歐洲並指東歐受莫斯科「嚴密控制」，反映他認定蘇聯正封鎖東歐並呼籲英美以實力圍堵。",
  },
  "data-no-figure": {
    key: "data-no-figure",
    title: "📊 微攻略：數據表題須寫出「趨勢＋起訖數值」",
    commonMistake: "只空泛寫「上升／增加」，沒有引用表內年份與實際數字變化。",
    fixFormula: "【趨勢判斷（持續上升／先升後跌／急劇萎縮）】＋「由 ____ 年的 ____ 增／減至 ____ 年的 ____」。",
    badExample: "香港人口和工廠都在不斷上升。",
    goodExample: "1946 至 1950 年間香港人口與工業同步急升：人口由約 150 萬增至 250 萬，註冊工廠亦由 366 間大幅增至 1,525 間。",
  },
};

export interface VocabToolboxGroup {
  id: string;
  category: string;
  connectors: string[];
  historyTermsHint: string;
}

export const ESSAY_VOCAB_TOOLBOX: readonly VocabToolboxGroup[] = [
  {
    id: "stance",
    category: "立論與界定",
    connectors: [
      "就題旨而言，……可界定為……",
      "縱觀指定時期，我在很大程度上同意此說",
      "雖然……確實發揮了作用，但相較之下，……更屬關鍵",
      "若以制度轉型與影響時長為量尺衡量",
    ],
    historyTermsHint: "常用指令概念：轉捩點／分水嶺、必要條件、催化劑、結構性根源、行政主導",
  },
  {
    id: "cause",
    category: "因果與深化推論",
    connectors: [
      "此舉直接導致……，進而迫使……",
      "在……的結構限制下，……難以發揮實質效力",
      "這不僅改變了……，更為日後……埋下伏線",
      "表面上……，實質上卻反映……",
    ],
    historyTermsHint: "常用因果概念：權力真空、安全困境、體制僵化、經濟誘因、外交孤立",
  },
  {
    id: "comparison",
    category: "權衡與相對重要性比較",
    connectors: [
      "相比之下，因素 A 屬於「先決條件」，若缺乏 A……",
      "就影響時長與涵蓋廣度而言，……貫穿整個時期",
      "換言之，……僅屬「錦上添花」的輔助條件",
      "在「……」這一共同準則下，甲與乙的關鍵差異在於……",
    ],
    historyTermsHint: "比較維度：影響深度 vs 廣度、短期催化 vs 長期根源、主動推進 vs 被動應對",
  },
  {
    id: "continuity",
    category: "轉變與延續（分水嶺題專用）",
    connectors: [
      "誠然，……在戰後／該年出現了根本性質變",
      "然而，若從深層結構觀察，……其實延續了前期……",
      "因此，該事件只能視為局部轉折，而非全面分水嶺",
      "轉變主要體現在……，但……的核心本質未有動搖",
    ],
    historyTermsHint: "對照概念：質變 vs 延續、表層調整 vs 制度承襲、局部突破 vs 長期局限",
  },
  {
    id: "conclusion",
    category: "駁論與首尾呼應總結",
    connectors: [
      "誠然，有論者指出……；然而此論忽略了……",
      "即使承認……的影響，亦未能動搖……的主導地位",
      "綜上所述，經多維度權衡後，……無疑更具決定性",
    ],
    historyTermsHint: "避雷提醒：最高級題結語切忌同時稱兩項因素「同樣最重要」",
  },
];

export interface TopicHotspotTip {
  topicId: string;
  frequentAngles: string[];
  overlookedAngles: string[];
}

/** 源自 2012–2023 HKDSE 卷一／卷二出題趨勢分析的複習盲點提醒 */
export const DSE_HOTSPOT_GUIDE: Record<string, TopicHotspotTip> = {
  "hs-topic-1": {
    topicId: "hs-topic-1",
    frequentAngles: ["戰後政制改革與中國／英國因素權衡", "戰後工業化與改革開放「前店後廠」"],
    overlookedAngles: ["經濟發展與都市化（新市鎮、公屋、基建）的雙向互促", "中外文化共存與本土身分認同、二十世紀上半葉華人地位"],
  },
  "hs-topic-2": {
    topicId: "hs-topic-2",
    frequentAngles: ["辛亥革命／五四運動比較", "毛澤東時代功過與 1978 改革開放分水嶺"],
    overlookedAngles: ["清末新政與南京十年改革成效對比", "1978 年後中國外交與對亞洲國家關係的演變"],
  },
  "hs-topic-3": {
    topicId: "hs-topic-3",
    frequentAngles: ["1930 年代軍國主義崛起主因", "戰後日本經濟奇蹟與美國佔領改革"],
    overlookedAngles: ["1945 年在政治、經濟及社會層面的轉變與延續", "戰後日本政治保守穩定與文化傳統延續"],
  },
  "hs-topic-4": {
    topicId: "hs-topic-4",
    frequentAngles: ["巴黎和會與兩戰間危機", "二戰爆發主因與冷戰起落（柏林／古巴／緩和）"],
    overlookedAngles: ["1900–1914 巴爾幹危機與同盟心理恐懼", "冷戰在歐洲與亞洲（韓戰／越戰／中美蘇三角）的異同"],
  },
  "hs-topic-5": {
    topicId: "hs-topic-5",
    frequentAngles: ["西歐經濟統合動力與成果", "聯合國維和成就與安理會局限"],
    overlookedAngles: ["二十世紀下半葉國際協作在醫學、科技、人口及環保面臨的障礙（如《京都議定書》爭議）", "戰後東歐經互會的統合嘗試與失敗"],
  },
};
