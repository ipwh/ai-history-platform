/**
 * 校本原創高中 DSE 歷史科論述題初始題庫（涵蓋全部 5 個高中課題及 6 種常考題型）。
 *
 * 原則：
 *   1. 全屬依教育局高中課程重點及校本 10 份筆記設計的原創校本論述題，
 *      絕不照抄任何考評局受版權保護的歷屆試題。
 *   2. 嚴格遵守校本範圍（不含 0 引言、3.2 東南亞、4.3.2 其他主要衝突）。
 *   3. 每題皆內建經 2026-DSE 14 份實測樣卷校準的結構化藍圖（時期邊界、必答雙焦點、
 *      因素歸類邊界與比較開關），讓高中生一上線即可練習全課程五個課題，教師亦可隨時
 *      在 `/teacher/essays` 編修、停用或參照公開試風格生成新題。
 */
import type {
  EssayBlueprint,
  EssayPromptOrigin,
  EssayStudentHints,
  EssayThemeScope,
  EssayType,
} from "@/lib/essay-types";

export interface StarterEssayPromptSeed {
  id: string;
  title: string;
  promptText: string;
  curriculumTheme: EssayThemeScope;
  topicIds: string[];
  sectionIds: string[];
  essayType: EssayType;
  timeSpan: string;
  studentHints: EssayStudentHints;
  blueprint: EssayBlueprint;
  origin: EssayPromptOrigin;
}

export const STARTER_ESSAY_PROMPTS: readonly StarterEssayPromptSeed[] = [
  {
    id: "essay-hs1-hk-political-change",
    title: "香港戰後至 1997 年政治與行政轉變的主要動力",
    promptText:
      "「由 1946 年至 1997 年，香港政治及行政制度的轉變主要是由本地社會訴求推動的。」你是否同意此說？參考有關時期的歷史發展，解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-1"],
    sectionIds: ["hs-topic-1-post-war"],
    essayType: "factor-weighing",
    timeSpan: "1946–1997",
    studentHints: {
      timeSpanHint: "涵蓋 1946 年戰後重光至 1997 年回歸，宜兼顧 1940s–60s、1970s 麥理浩時期及 1980s–97 過渡期。",
      keyConcepts: ["政治及行政轉變", "本地社會訴求", "代議政制", "公務員本地化", "中英談判"],
      thinkingAngles: [
        "本地因素：六七暴動後的社會訴求、中產及新生代興起、爭取中文成為法定語文、政團發展",
        "其他因素：英國非殖民地化政策、港督改革（楊慕琦計劃、葛量洪、麥理浩、彭定康）、中國因素與《中英聯合聲明》／《基本法》",
      ],
      comparisonTip: "不要只列舉兩邊史實，記得提出比較準則（例如：觸發變革的直接推力 vs. 決定制度框架的先決條件／影響時長）。",
    },
    blueprint: {
      timeBounds: { startYear: 1946, endYear: 1997 },
      requiredPeriods: ["1946–1960年代（戰後初探與局部諮詢）", "1970年代（麥理浩改革與行政吸納）", "1980年代–1997（代議政制發展與回歸過渡）"],
      requiredDimensions: ["本地社會訴求", "其他因素（英國／港府政策及中國因素）"],
      factorCategories: {
        targetLabel: "本地社會訴求",
        targetExamples: ["戰後本地華人參政意識", "六七暴動後的民意與社會矛盾", "中文運動（1974中文成法定語文）", "中產階級興起與民選訴求"],
        otherLabel: "其他因素（英國與港府因素、中國因素）",
        otherExamples: ["英國非殖民地化與楊慕琦計劃", "葛量洪保守管治與麥理浩行政改革（民政主任、廉政公署）", "1984《中英聯合聲明》與《基本法》", "1980–90年代代議政制綠皮書／白皮書及直選安排"],
        boundaryWarnings: ["切勿把「英國政府非殖民地化政策」或「中英談判」誤歸為本地社會訴求。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: [
        "直接推力 vs. 制度決定權（港英與中英協議決定政制上限）",
        "影響時長（1946–97 全程主導 vs. 特定時期爆發的社會訴求）",
        "先決條件（若無外在主權安排或宗主國授權，本地訴求難以單獨落實制度變革）",
      ],
      keyFactsChecklist: [
        "楊慕琦計劃（1946）與葛量洪擱置改革",
        "公務員本地化、市政局職能擴大",
        "1966／1967年騷動後設民政主任計劃與諮詢委員會",
        "1974年中文成為法定語文、廉政公署成立",
        "1982年區議會、1984年《中英聯合聲明》、1985年立法局間接選舉、1991年直選與《基本法》",
      ],
      commonPitfalls: [
        "只寫 1980–90 年代回歸談判，完全遺漏 1946–1970 年代。",
        "將港府主動改革與市民自下而上的社會訴求混為一談。",
        "有列舉本地及外在因素，但未提出準則比較相對重要性。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-hs2-china-1978-watershed",
    title: "1978 年作為二十世紀後半葉中國現代化分水嶺的程度",
    promptText:
      "在多大程度上，1978 年是中華人民共和國現代化發展的分水嶺？參考 1949 至 2000 年間的史實，解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-2"],
    sectionIds: ["hs-topic-2-state", "hs-topic-2-mao", "hs-topic-2-reform"],
    essayType: "watershed",
    timeSpan: "1949–2000",
    studentHints: {
      timeSpanHint: "必須同時涵蓋 1978 年前（1949–1976 毛澤東時代）與 1978 年後（1978–2000 改革開放時期）。",
      keyConcepts: ["分水嶺", "轉變與延續", "計劃經濟與市場經濟", "改革開放", "政治體制"],
      thinkingAngles: [
        "轉變面（為何是分水嶺）：由以階級鬥爭為綱轉向以經濟建設為中心、農業承包制、經濟特區、對外開放與生活水平躍升",
        "延續面（為何不完全是分水嶺）：中國共產黨一黨領導與社會主義基本政治體制延續、國有企業基礎與一五計劃工業根基延續、發展不均等挑戰",
      ],
      comparisonTip: "分水嶺題切忌只寫「1978 年前後的轉變」；必須同時分析「前後期的延續」並反駁比較「轉變是否大於延續」。",
    },
    blueprint: {
      timeBounds: { startYear: 1949, endYear: 2000 },
      requiredPeriods: ["1949–1976（建國初期、一五計劃、大躍進與文革）", "1978–2000（十一屆三中全會、經濟特區、南巡與九十年代市場經濟）"],
      requiredDimensions: ["經濟與社會現代化（轉變）", "政治體制與制度根基（延續）"],
      factorCategories: {
        targetLabel: "1978 年前後的顯著轉變（支持分水嶺）",
        targetExamples: ["治國路線由階級鬥爭轉為經濟建設", "由人民公社轉為家庭聯產承包責任制", "由計劃經濟轉向社會主義市場經濟", "設經濟特區與沿海開放城市引入外資"],
        otherLabel: "1978 年前後的延續（限制分水嶺程度）",
        otherExamples: ["中共領導地位與人民代表大會政治體制維持", "堅持社會主義公有制為主體", "一五計劃（1953–57）與調整時期已為工業化奠定基礎", "城鄉差距與官僚問題延續"],
        boundaryWarnings: ["不可只寫 1978 年後的成就而忽略 1949–76 年；亦不可只寫轉變而完全不提政治／制度延續。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: true,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: [
        "結構性質變 vs. 表層調整（經濟體制與民生屬根本質變）",
        "量尺法：分別以經濟開放、民生水平、政治體制三把量尺評估轉變程度",
      ],
      keyFactsChecklist: [
        "1953–57 第一個五年計劃、1958 大躍進與人民公社、1966–76 文化大革命",
        "1978 中共十一屆三中全會、鄧小平改革開放",
        "家庭聯產承包責任制、鄉鎮企業、1980 深圳等四個經濟特區",
        "1992 鄧小平南巡與「社會主義市場經濟」目標、四項基本原則",
      ],
      commonPitfalls: [
        "只寫經濟轉變，完全忽略政治體制的延續，導致缺少反方延續對照。",
        "引用 2000 年之後的史實（如 2001 加入世貿作為主體論據，超出 1949–2000 時限）。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-hs3-japan-postwar-miracle",
    title: "戰後日本經濟高速增長中美國因素的相對重要性",
    promptText:
      "在多大程度上，1945 至 1973 年間日本經濟的復甦與高速增長是由美國因素促成的？解釋你的看法。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-3"],
    sectionIds: ["hs-topic-3-recovery", "hs-topic-3-society"],
    essayType: "extent-evaluation",
    timeSpan: "1945–1973",
    studentHints: {
      timeSpanHint: "涵蓋 1945–1952 盟軍佔領重建期，以及 1953–1973 戰後高速增長期。",
      keyConcepts: ["盟軍佔領改革", "道奇計劃", "韓戰特需", "通產省", "終身僱傭制與教育投資"],
      thinkingAngles: [
        "美國因素：盟軍解散財閥與土地改革、道奇計劃遏止通脹、韓戰及越戰軍需採購、美日安保減輕國防開支、開放美國市場與技術引進",
        "日本自身因素：政府（通產省）產業規劃與國民收入倍增計劃、戰前工業技術底蘊與高儲蓄率、教育普及與高素質勞動力、企業管理文化",
      ],
      comparisonTip: "題目問「多大程度」，切忌只寫美國援助而不比較日本自身因素！可從「啟動復甦的先決條件 vs. 維持二十年高速增長的內在動力」切入比較。",
    },
    blueprint: {
      timeBounds: { startYear: 1945, endYear: 1973 },
      requiredPeriods: ["1945–1952（盟軍佔領與重建）", "1953–1973（高速增長期至第一次石油危機前）"],
      requiredDimensions: ["美國因素", "日本自身因素（政府、社會與經濟基礎）"],
      factorCategories: {
        targetLabel: "美國因素",
        targetExamples: ["SCAP 解散財閥與農地改革", "道奇計劃（1949）與固定匯率", "韓戰（1950–53）及越戰軍需採購", "《美日安保條約》降低軍費開支", "開放美國市場與技術轉移"],
        otherLabel: "日本自身因素",
        otherExamples: ["通產省（MITI）工業引導與低息貸款", "池田勇人「國民收入倍增計劃」（1960）", "高教育水平與戰前工業人才基礎", "高儲蓄率、終身僱傭與和諧勞資關係"],
        boundaryWarnings: ["切勿把日本政府「國民收入倍增計劃」或通產省政策歸入美國因素；亦勿將 1980–90 年代泡沫經濟納入 1945–73 範圍。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: [
        "先決條件（1945–52 啟動復甦靠美國）vs. 持續引擎（1955–73 高速增長靠日本內政與社會條件）",
        "影響時長與根基深度",
      ],
      keyFactsChecklist: [
        "1945–52 盟軍佔領（SCAP）、解散財閥、土地改革",
        "1949 道奇計劃、1950–53 韓戰特需",
        "1951《三藩市條約》與《美日安全保障條約》",
        "1960 國民收入倍增計劃、通產省技術引進、1964 東京奧運、1968 躍居世界第二大經濟體",
      ],
      commonPitfalls: [
        "只寫 1945–52 佔領改革，完全漏掉 1955–73 高速增長期。",
        "混淆 1973 石油危機後或 1990 年代泡沫爆破（超出 1945–73 時限）。",
        "完全未比較日本自身因素（只寫美國即封頂 E 級）。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-hs4-ww1-paris-peace-significance",
    title: "巴黎和會及戰後和約對兩戰之間歐洲發展的重要性",
    promptText:
      "討論巴黎和會及其所訂立的和約對兩次世界大戰之間（1919–1939 年）歐洲發展的重要性。",
    curriculumTheme: "B",
    topicIds: ["hs-topic-4"],
    sectionIds: ["hs-topic-4-paris"],
    essayType: "event-significance",
    timeSpan: "1919–1939",
    studentHints: {
      timeSpanHint: "涵蓋 1919 年巴黎和會後至 1939 年二戰爆發前整個二十年，兼顧 1920 年代與 1930 年代。",
      keyConcepts: ["巴黎和會", "凡爾賽條約", "民族自決", "集體安全", "極權主義興起"],
      thinkingAngles: [
        "政治與版圖：傳統帝國瓦解與中東歐新獨立國家誕生、德國威瑪共和國政局不穩與極權主義溫床",
        "經濟：巨額賠款與魯爾佔領引發惡性通脹、各國經濟復甦脆弱",
        "國際關係與外交：國際聯盟成立與集體安全嘗試、德國與意大利的怨恨及復仇主義、1930 年代修約擴張與綏靖政策",
        "軍事與安全：裁軍條款失衡，最終導致德國重整軍備與 1939 年二戰爆發",
      ],
      comparisonTip: "此為「重大事件對地區發展的重要性」題型，重點在於從「多面向（政治／經濟／外交／軍事）」及「歐洲多國（德、意、英法、中東歐新國）」全面展現深遠影響，切忌只反覆講德國一個國家。",
    },
    blueprint: {
      timeBounds: { startYear: 1919, endYear: 1939 },
      requiredPeriods: ["1919–1929（戰後重整、魯爾危機與局部緩和）", "1930–1939（經濟危機催化修約擴張與二戰爆發）"],
      requiredDimensions: ["政治與版圖", "經濟", "外交與集體安全", "軍事與戰爭爆發"],
      factorCategories: {
        targetLabel: "巴黎和會與戰後和約的影響",
        targetExamples: ["《凡爾賽條約》領土／賠款／戰爭罪責條款", "中東歐民族自決與波蘭／捷克／南斯拉夫建國", "建立國際聯盟", "意大利「殘缺的勝利」不滿"],
        otherLabel: "",
        otherExamples: [],
        boundaryWarnings: ["須涵蓋歐洲多個國家（德、意、英、法及中東歐新興國家），切忌全篇只寫德國單一國家。"],
      },
      requiresOtherFactorsComparison: false,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: true,
      comparisonCriteriaHints: [
        "多維度分析（政治、經濟、外交、軍事）",
        "長遠與短期影響結合（1920s 隱患如何於 1930s 全面爆發）",
      ],
      keyFactsChecklist: [
        "1919《凡爾賽條約》（戰爭罪責、66 億鎊賠款、割地與非軍事區）",
        "奧匈／鄂圖曼瓦解與波蘭、捷克斯洛伐克、南斯拉夫等新國成立",
        "1920 國際聯盟成立及其結構局限",
        "1923 魯爾危機、意大利法西斯因未獲承諾領土而興起",
        "1933 德國退聯、1935 重行徵兵、1936 重軍事化萊茵河、1938 吞併奧地利與蘇台德區、1939 入侵波蘭",
      ],
      commonPitfalls: [
        "只重複講德國賠款與希特拉上台，忽略意大利、英法及中東歐新興國家的發展。",
        "純粹背誦和約條文而未解釋該條文對 1919–39 歐洲發展的實際後果。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-hs5-europe-integration-role",
    title: "二十世紀後半葉推動西歐經濟統合的最重要力量",
    promptText:
      "討論在 1945 至 1995 年間，推動西歐經濟統合的最重要因素。",
    curriculumTheme: "B",
    topicIds: ["hs-topic-5"],
    sectionIds: ["hs-topic-5-economic"],
    essayType: "role-weighing",
    timeSpan: "1945–1995",
    studentHints: {
      timeSpanHint: "涵蓋 1945 戰後重建（馬歇爾計劃、OEEC）、1950s–70s（煤鋼共同體、歐洲經濟共同體）至 1990s（《馬斯特里赫特條約》／歐盟成立）。",
      keyConcepts: ["歐洲經濟統合", "馬歇爾計劃", "法德和解", "冷戰威脅", "共同市場與歐盟"],
      thinkingAngles: [
        "可能的最重要核心因素（必須擇一作主軸）：例如「經濟自強與避免再戰的西歐內部意願（法德和解／舒曼計劃）」、「美國推動與冷戰壓力（馬歇爾計劃／抗衡蘇聯）」或「經濟合作成效帶動的滾雪球效應」",
        "其餘因素作為對照，須逐一比較為何重要性不及你選定的核心因素",
      ],
      comparisonTip: "題目問「最重要（單數）」！切忌同時把兩個因素都稱為最重要而互不比較；必須鎖定單一核心因素，再與其他 1–2 個因素權衡。",
    },
    blueprint: {
      timeBounds: { startYear: 1945, endYear: 1995 },
      requiredPeriods: ["1945–1957（戰後重建、OEEC、歐洲煤鋼共同體與羅馬條約）", "1958–1995（共同市場擴大、單一歐洲法案與歐盟成立）"],
      requiredDimensions: ["核心主導因素（唯一）", "其他對照因素（至少 1–2 項）"],
      factorCategories: {
        targetLabel: "學生鎖定之唯一最重要因素（如西歐內部經濟與和平意願／美國冷戰推動）",
        targetExamples: ["法德和解與舒曼計劃（1950）", "經濟重建與共同市場利益（ECSC、EEC）", "馬歇爾計劃（1947）與美國鼓勵西歐合作"],
        otherLabel: "其他推動因素（須作相對重要性比較）",
        otherExamples: ["冷戰下抗衡蘇聯與經互會（COMECON）", "歐洲領袖推動（莫內、舒曼、阿登納）", "全球經濟競爭與單一市場需求"],
        boundaryWarnings: ["必須鎖定「單一」最重要因素，不可並舉兩個均稱「最重要」而互不比較。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: true,
      requiresMultiCountryRegionalScope: false,
      comparisonCriteriaHints: [
        "影響時長（美國馬歇爾計劃集中在戰後初期 vs. 西歐自身經濟與和平意願貫穿 1950–1995）",
        "先決條件 vs. 持續動力",
      ],
      keyFactsChecklist: [
        "1947 馬歇爾計劃與 1948 歐洲經濟合作組織（OEEC）",
        "1950 舒曼計劃、1951 歐洲煤鋼共同體（ECSC）",
        "1957《羅馬條約》成立歐洲經濟共同體（EEC）與歐洲原子能共同體",
        "1967 歐洲共同體（EC）、1973 英國等加入、1986 單一歐洲法案、1992/1993《馬斯特里赫特條約》成立歐洲聯盟（EU）",
      ],
      commonPitfalls: [
        "並舉兩個因素皆稱「最重要」而沒有比較主次。",
        "只寫 1947–1957 初期統合，完全忽略 1960s–1990s（英國加入、歐盟成立）。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
  {
    id: "essay-hs2-hs3-china-japan-modernisation-compare",
    title: "跨課題比較：二十世紀前半葉中國與日本的現代化歷程",
    promptText:
      "比較 1900 至 1937 年間中國與日本在推動現代化方面的異同，並解釋造成兩國成效差異的主要原因。",
    curriculumTheme: "A",
    topicIds: ["hs-topic-2", "hs-topic-3"],
    sectionIds: ["hs-topic-2-late-qing", "hs-topic-2-may-fourth", "hs-topic-3-early", "hs-topic-3-militarism"],
    essayType: "comparison",
    timeSpan: "1900–1937",
    studentHints: {
      timeSpanHint: "涵蓋 1900 至 1937 年（清末新政、民初與南京政府十年建設 vs. 明治末年、大正時期與昭和初期日本）。",
      keyConcepts: ["現代化比較", "比較準則", "政治穩定", "工業化與教育", "外力干預"],
      thinkingAngles: [
        "相同之處：同樣面對西方衝擊而學習西方科技／教育／法制、同樣出現傳統與現代價值的張力",
        "相異之處：政治穩定與中央集權程度、工業化與基礎建設廣度、外來侵略干擾程度（日本擺脫不平等條約並對外擴張 vs. 中國內憂外患）",
      ],
      comparisonTip: "比較題切忌「前半篇全寫中國、後半篇全寫日本」的並列式寫法！每一段必須以清晰「比較準則」（如政治統一、財政能力、外力干擾）將中、日放在同一段內逐點對照。",
    },
    blueprint: {
      timeBounds: { startYear: 1900, endYear: 1937 },
      requiredPeriods: ["1900–1919（晚清／民初 vs. 明治末年至大正初期）", "1920–1937（南京政府時期 vs. 大正民主與軍國主義興起）"],
      requiredDimensions: ["相同之處與相異之處", "成效差異的主要原因"],
      factorCategories: {
        targetLabel: "中國現代化（1900–1937）",
        targetExamples: ["清末新政與廢科舉", "辛亥革命與五四運動", "南京政府十年建設（幣制、交通、收回關稅自主）", "軍閥割據、國共衝突與日本侵略干擾"],
        otherLabel: "日本現代化（1900–1937）",
        otherExamples: ["明治憲法與政黨政治（大正民主）", "財閥推動重工業與鐵路網", "普及教育與西化文化", "擺脫不平等條約（日英同盟、日俄戰爭）及三十年代軍國主義轉向"],
        boundaryWarnings: ["必須逐點並置比較中、日兩國，不可單寫一國或分成兩篇互不呼應的短文；勿把 1945 年後戰後日本或 1949 後新中國寫入 1900–37 範圍。"],
      },
      requiresOtherFactorsComparison: true,
      requiresContinuityCounter: false,
      requiresSingleSuperlative: false,
      requiresMultiCountryRegionalScope: true,
      comparisonCriteriaHints: [
        "逐點比較（按政治穩定度、財政與工業基礎、外力干預程度分段並置）",
        "明確分辨「相同處」與「相異處」，再點出差異的關鍵根源",
      ],
      keyFactsChecklist: [
        "中國：清末新政（1901–11）、辛亥革命（1911）、五四運動（1919）、南京政府黃金十年（1927–37）",
        "日本：明治憲法體制、日英同盟（1902）、日俄戰爭（1904–05）、大正民主、財閥工業化、1930s 軍國主義抬頭",
      ],
      commonPitfalls: [
        "採「並列式分述」（先寫三段中國、再寫三段日本），缺乏逐點比較。",
        "只談相異不談相同，或漏答「解釋成效差異的原因」。",
      ],
      anchorBlockIds: [],
    },
    origin: "school-starter",
  },
];
