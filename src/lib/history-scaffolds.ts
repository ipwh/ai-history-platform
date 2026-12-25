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
  "vague-attitude-word": {
    key: "vague-attitude-word",
    title: "🎯 微攻略：態度／觀點題切忌空泛寫「正面／負面」",
    commonMistake: "只寫「作者持正面態度」或「負面看法」，沒有點出具體語氣及針對對象。",
    fixFormula: "【精準態度詞（如諷刺／憂慮／懷疑／讚頌／敵視／戒備）】＋【針對對象】＋「根據資料……（具體字眼或畫面細節）」。",
    badExample: "漫畫家對同盟制度持負面態度。",
    goodExample: "漫畫家對同盟制度持諷刺及憂慮態度，把各國描繪成互相威脅牽制的連鎖陣營，暗示同盟機制會把局部爭端擴展為全面戰爭。",
  },
  "purpose-missing-direction": {
    key: "purpose-missing-direction",
    title: "📣 微攻略：目的題須交代「意圖方向＋對象背景」",
    commonMistake: "只複述海報或演說內容，忘記說明作者「想說服誰、達到甚麼政治效果」。",
    fixFormula: "【意圖方向（美化己方／醜化對手／呼籲支持／為政策辯護）】＋【受眾或時代背景】＋【資料線索】。",
    badExample: "這張海報是想說明協約國很團結。",
    goodExample: "這張 1914 年協約國海報旨在鼓舞國內軍民士氣並鞏固盟友信心，透過描繪英法俄三國並肩而立的形象，呼籲民眾支持戰時動員。",
  },
  "out-of-time-bound": {
    key: "out-of-time-bound",
    title: "⏳ 微攻略：嚴守題目時間界線與世紀定義",
    commonMistake: "誤把超時限事件寫作主要論據（例如「截至 1930 年代」誤引 1945 年事件，或混淆「興起」與「戰後發展」）。",
    fixFormula: "審題先寫出起訖年份：「20 世紀」＝1900–1999；「截至 1930 年代」＝≤1939；「二十世紀前半葉」＝1900–1949；舉例前逐一核對年份。",
    badExample: "論述 1920–30 年代日本軍國主義興起時，主要引用 1945 年廣島原子彈事件。",
    goodExample: "嚴格圍繞 1920 年代末至 1930 年代事件，如 1929 年經濟大蕭條、1931 年九一八事變及 1936 年二二六事件說明軍部掌權。",
  },
  "sk-imbalance": {
    key: "sk-imbalance",
    title: "⚖️ 微攻略：「資料＋個人所知」宜分段且約五五均衡",
    commonMistake: "整篇只堆砌資料引文（缺少所知史實），或只顧背誦課本而忽略資料線索，兩部分混雜難辨。",
    fixFormula: "先獨立成段整合「資料 A／B 線索」，再另起段落以「就我所知，……」補入課本年份、條約、政策與人物；每項論點遵循「1 線索／史實 ＋ 1 推論」。",
    badExample: "一大段混合抄錄資料原文，文末只輕輕補一句「此外當時經濟也很差」。",
    goodExample: "第一部分引述資料 A、B 呈現之政策立場與數據趨勢；第二部分另段以「就我所知」補充 1947 年杜魯門主義與 1948 年柏林危機，並於結尾平衡評價。",
  },
  "cartoon-missing-analogy": {
    key: "cartoon-missing-analogy",
    title: "🧩 微攻略：政治漫畫題須完成「類比翻譯」",
    commonMistake: "只停留在描寫畫面人物與道具，沒有向閱卷員交代每個符號、動作或物件在歷史現實中代表甚麼。",
    fixFormula: "【4Ws 定位（作者／時間／地點／目的）】→【主題句點明主要訊息】→【仔細描述畫面與文字】→【逐一類比翻譯（符號＝現實國家／政策／條約）＋ 歷史背景扣連】。",
    badExample: "圖中有一隻戴著標誌的大鳥踩碎一張紙，嘴裡卻叼著葉子，反映作者覺得很矛盾。",
    goodExample: "漫畫家諷刺德國言行不一。圖中武裝的動物象徵 1930 年代重整軍備的納粹德國，腳下被撕毀的紙張代表 1925 年《羅迦諾公約》，口銜橄欖葉則比喻其宣揚和平的口號，藉此揭露擴軍違約與外交宣傳的落差。",
  },
  "view-vs-attitude-confusion": {
    key: "view-vs-attitude-confusion",
    title: "🗣️ 微攻略：區分「態度（形容詞）」與「看法／主要信息（完整句）」",
    commonMistake: "回答「看法／主要信息」時只填單一形容詞（如「負面」），或回答「態度」時沒有點出具體情感語氣。",
    fixFormula: "態度題＝【精準情感／立場形容詞】＋【針對對象】；看法／主要信息題＝【主語＋動詞＋賓語的完整觀點句】，再補資料線索推論。",
    badExample: "問「作者對國聯的看法是甚麼？」只答：「作者持負面看法。」",
    goodExample: "作者認為國際聯盟缺乏實質制裁力，未能阻止大國的侵略擴張；根據資料中……的線索，可見其對集體安全機制感到失望。",
  },
  "language-vs-argument-confusion": {
    key: "language-vs-argument-confusion",
    title: "🔎 微攻略：「用語」與「論據」須分開作答（各佔 50%）",
    commonMistake: "把情緒化字詞與客觀理由混寫在同一句，或整題只引用形容詞而遺漏作者背後的論據邏輯。",
    fixFormula: "用語部分：摘錄帶情感色彩的字詞／片語＋點明其褒貶語氣；論據部分：以自己文字歸納作者提出的事實或推理（完整句子）。兩部分分段標明。",
    badExample: "作者用「淒涼、破碎」形容局勢，所以他不支持該項協議。（漏了論據歸納）",
    goodExample: "用語方面，作者選用「淒涼」「離棄」「破碎」等帶悲觀色彩的詞語，流露憂慮與批判情緒。論據方面，作者主張單靠妥協對話無法遏止侵略，必須配合集體威懾才能維持和平。",
  },
  "nature-vs-feature-confusion": {
    key: "nature-vs-feature-confusion",
    title: "🧬 微攻略：區分「本質／性質（內在理念）」與「特徵（外在行為）」",
    commonMistake: "問政權或運動的「性質／本質」時只照抄政策清單，未能向上抽象歸納其核心意識形態或管治哲學。",
    fixFormula: "本質／性質＝抽象形容詞／名詞（如極權主義、改革性、民族主義、民主化）；特徵＝具象可見的政策、制度與行動。須先引資料特徵，再推論背後本質。",
    badExample: "問「該政權的管治性質是甚麼？」只答：「它取消了秘密警察控制並放寬媒體。」",
    goodExample: "該政權的管治性質屬開明及改革導向；資料指出當局放寬對媒體與異見者的壓制，反映其核心管治哲學已轉向容許政治自由化與多元表達。",
  },
  "source-eval-balance": {
    key: "source-eval-balance",
    title: "🔍 微攻略：有用性與局限性須「正反並論＋交代出處背景」",
    commonMistake: "只讚揚資料有用或全盤否定資料，忽略從「內容覆蓋」與「出處背景（作者身分、成文年份、受眾與目的）」兩面作平衡評估。",
    fixFormula: "【立場判斷（頗為有用／具一定局限）】→【有用之處（資料具體提供了甚麼史實／觀點）】→【局限之處（時間／空間／面向遺漏，或作者立場與宣傳目的導致的偏頗）】→【以個人所知史實補充缺口】。",
    badExample: "資料 C 很全面，完全沒有局限，可以讓我們充分理解改革開放。",
    goodExample: "資料 C 具一定用處，因它概括了改革開放後的經濟增長模式；但亦有明顯局限，它屬 2009 年英國媒體人回顧評論，既受事後視角影響，亦未涵蓋農村改革初期及城鄉差距等面向，須結合個人所知補足。",
  },
};

/** 態度與觀點題精準雙語詞庫（取代空泛「正面／負面」） */
export const HKDSE_ATTITUDE_VOCAB_BANK: Readonly<Record<string, readonly string[]>> = {
  critical: ["諷刺 (ironic/satirical)", "批判 (critical)", "抨擊 (condemning)", "敵視 (hostile)", "輕蔑 (contemptuous)", "不滿 (dissatisfied)"],
  cautious: ["憂慮 (anxious/concerned)", "懷疑 (skeptical)", "戒備 (wary)", "保留 (reserved)", "警告 (warning)", "悲觀 (pessimistic)"],
  supportive: ["讚頌 (praising)", "肯定 (affirmative)", "擁護 (supportive)", "樂觀 (optimistic)", "期盼 (hopeful)", "同情 (sympathetic)"],
  complex: ["無奈 (helpless/resigned)", "矛盾 (ambivalent)", "審慎樂觀 (cautiously optimistic)", "務實 (pragmatic)"],
};

/** 史料目的題四大意圖方向框架 */
export const HKDSE_PURPOSE_DIRECTIONS: readonly {
  key: string;
  label: string;
  explanation: string;
}[] = [
  { key: "glorify", label: "美化／讚頌", explanation: "突出己方成就、道義或團結形象，爭取認同與信心" },
  { key: "demonize", label: "醜化／抨擊", explanation: "誇大對手威脅、侵略性或虛偽，激發敵意與反對" },
  { key: "mobilize", label: "呼籲／動員", explanation: "號召國民或盟國支持特定政策、參與戰事或捐助合作" },
  { key: "justify", label: "辯護／合理化", explanation: "為政府決定、軍事行動、條約妥協或歷史過失開脫" },
];

/** 政治漫畫解讀框架（4Ws ＋ 視覺線索檢查點 ＋ 常見歷史符號類比表） */
export const HKDSE_CARTOON_DECODING_GUIDE = {
  fourWs: [
    "何人（Who）：漫畫家或刊物立場與國籍",
    "何時（When）：發表年份及對應之歷史事件階段",
    "何地（Where）：出版國家／地區與當時國際陣營",
    "為何（Why）：發表目的、目標受眾與欲塑造的輿論",
  ],
  visualCheckpoints: [
    "漫畫標題、對話框及物件上的標籤文字",
    "人物衣著、軍裝、道具與外貌特徵（辨識國家／階層）",
    "人物面部表情與肢體動作（辨識作者態度）",
    "人物／物件比例大小（比較綜合國力、影響力或威脅感）",
  ],
  commonSymbols: [
    { symbol: "老鷹／山姆大叔", meaning: "美國" },
    { symbol: "北極熊／熊", meaning: "俄國／蘇聯" },
    { symbol: "武士／旭日意象", meaning: "日本" },
    { symbol: "尖頂頭盔（Pickelhaube）", meaning: "一戰時期德國／普魯士軍國勢力" },
    { symbol: "橄欖枝／白鴿", meaning: "和平、停戰或外交姿態" },
    { symbol: "鎖鏈／鐵球／枷鎖", meaning: "條約束縛、負擔或自由受限" },
  ],
} as const;

/** HKDSE DBQ 五大高頻提問字眼（Q-word）作答矩陣 */
export const HKDSE_DBQ_QWORD_MATRIX: readonly {
  key: string;
  label: string;
  answerForm: string;
  coreRequirement: string;
}[] = [
  {
    key: "attitude-vs-view",
    label: "態度 vs 看法／主要信息",
    answerForm: "態度用精準形容詞；看法／主要信息用完整主謂賓句子",
    coreRequirement: "緊扣情緒語氣或核心論點，再引資料線索作推論說明。",
  },
  {
    key: "nature-vs-feature",
    label: "本質／性質 vs 特徵",
    answerForm: "本質／性質用抽象概念名詞或形容詞；特徵可用政策／行動描述",
    coreRequirement: "由資料可見的具體行為（特徵）向上推論其內在理念（本質）。",
  },
  {
    key: "language-vs-argument",
    label: "用語及論據",
    answerForm: "用語摘錄情感字詞／片語；論據用自己文字概括完整句子",
    coreRequirement: "必須分開兩段回應，各佔該題分數約 50%，切忌混寫或漏答。",
  },
  {
    key: "purpose-verb",
    label: "推斷作者目的",
    answerForm: "以動詞起首（例如：動員、呼籲、抨擊、警醒、辯護）",
    coreRequirement: "結合文字／圖像線索與時代背景，指出欲說服之受眾及預期效果。",
  },
  {
    key: "double-barreled-stance",
    label: "雙命題（雙問題）評價",
    answerForm: "明確拆為命題一與命題二（皆同意＝同意；只一項＝部分同意；皆不同意＝不同意）",
    coreRequirement: "兩個命題均須兼顧資料引證及個人所知史實，避免漏答後半句。",
  },
];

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

/**
 * 依題目指定時期／關鍵字收斂 DSE 命題趨勢盲點提醒，避免 1919–1939 題目
 * 同時顯示 1900–1914 巴爾幹或冷戰等無關角度而誤導學生。
 */
export function getScopedDseHotspotTip(
  topicId: string,
  contextText = "",
): TopicHotspotTip | null {
  const base = DSE_HOTSPOT_GUIDE[topicId];
  if (!base) return null;
  if (topicId !== "hs-topic-4") return base;

  const text = contextText.trim();
  const isInterwar =
    /1919\s*[–\-—至到]\s*1939|兩次大戰間|兩戰間|國際聯盟|國聯|綏靖政策|巴黎和會|凡爾賽|慕尼黑協定/.test(
      text,
    );
  const isPreWwi =
    /1900\s*[–\-—至到]\s*1914|第一次世界大戰|一戰爆發|巴爾幹危機|同盟體系|薩拉熱窩|塞拉耶佛/.test(
      text,
    );
  const isColdWar =
    /冷戰|柏林危機|柏林圍牆|古巴導彈|緩和|蘇聯解體|東歐劇變|韓戰|越戰|1945\s*[–\-—至到]\s*1991/.test(
      text,
    );

  const matchCount = [isInterwar, isPreWwi, isColdWar].filter(Boolean).length;
  if (matchCount !== 1) return base;

  if (isInterwar) {
    return {
      topicId,
      frequentAngles: ["巴黎和會與集體安全機制（國聯結構缺陷）", "1930 年代綏靖政策與二戰爆發主因權衡"],
      overlookedAngles: [
        "1920 年代短暫緩和（《洛迦諾公約》／《凱洛格—白里安公約》）與 1929 年經濟大衰退的轉折",
        "美蘇缺席或遲加入對國聯執行力的結構制約",
      ],
    };
  }
  if (isPreWwi) {
    return {
      topicId,
      frequentAngles: ["1900–1914 同盟體系、軍備競賽與極端民族主義權衡", "巴爾幹危機與摩洛哥危機的升級作用"],
      overlookedAngles: ["列強對被包圍的心理恐懼與秘密外交", "戰前和平會議（海牙和平會議）的局限"],
    };
  }
  return {
    topicId,
    frequentAngles: ["冷戰起源責任與美蘇意識形態／安全利益權衡", "危機與緩和交替（柏林／古巴／緩和政策）"],
    overlookedAngles: [
      "冷戰在歐洲與亞洲（韓戰／越戰／中美蘇三角）的異同",
      "1980 年代蘇聯內部改革與東歐劇變的互動",
    ],
  };
}
