/**
 * 課題知識梳理中心（事件脈絡卡 ＋ 雙語核心詞彙表）。
 *
 * 設計原則：
 *   - 僅提供原創、結構化的自學提綱與名詞定義，絕不展示或複製版權課本全文。
 *   - 完全離線可查，學生查閱詞彙與事件脈絡不會扣減 AI 學伴每日提問額度。
 */

export interface StudyEventCard {
  id: string;
  topicId: string;
  topicTitle: string;
  stage: "junior" | "senior";
  title: string;
  period: string;
  background: string[];
  directCauses: string[];
  underlyingCauses: string[];
  turningPointsAndResults: string[];
  historicalSignificance: string[];
  sampleQuestion: {
    question: string;
    marks: number;
    markingGuide: string[];
  };
}

export interface BilingualGlossaryItem {
  id: string;
  zhTerm: string;
  enTerm: string;
  zhDefinition: string;
  enDefinition: string;
  historicalContext: string;
  topicId: string;
  topicTitle: string;
  stage: "junior" | "senior";
}

export const STUDY_EVENT_CARDS: readonly StudyEventCard[] = [
  {
    id: "evt-nile-civilisation",
    topicId: "topic-1",
    topicTitle: "課題1：人類的需要：古與今",
    stage: "junior",
    title: "尼羅河流域與古埃及文明興起",
    period: "約公元前 3100–前 30 年",
    background: [
      "新石器時代晚期人類掌握農耕與定居生活，人口聚集於水源充足的大河流域。",
      "尼羅河每年定期泛濫，退水後留下肥沃淤泥，為農業提供天然條件。",
    ],
    directCauses: [
      "上下埃及統一後建立中央集權王國，由法老統籌全國水利與農耕。",
    ],
    underlyingCauses: [
      "農業剩餘糧食養活祭司、工匠與官員，促成社會分工與城市誕生。",
      "沙漠與大海形成天然屏障，減少外族頻繁入侵，利於文明穩定延續。",
    ],
    turningPointsAndResults: [
      "發明象形文字與紙莎草紙記錄稅收與宗教典籍。",
      "制定太陽曆預測尼羅河汛期，並建造金字塔展示王權與工程技術。",
    ],
    historicalSignificance: [
      "展現自然環境如何塑造早期農業文明的政治、宗教與科技成就。",
    ],
    sampleQuestion: {
      question: "試簡述尼羅河對古埃及文明發展的兩項重要作用。",
      marks: 4,
      markingGuide: [
        "農業與經濟：尼羅河定期泛濫提供肥沃淤泥與灌溉水源，促進糧食生產與人口增長（2 分）。",
        "交通與科技：提供南北航運通道加強統一管治；為預測泛濫而推動天文曆法（太陽曆）及數學測量發展（2 分）。",
      ],
    },
  },
  {
    id: "evt-renaissance",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
    title: "文藝復興（Renaissance）",
    period: "14 至 17 世紀",
    background: [
      "中世紀歐洲受天主教會與封建制度主導，重視來世救贖多於現世生活。",
      "十字軍東征後東西方貿易復興，意大利城邦（如佛羅倫斯）累積龐大財富。",
    ],
    directCauses: [
      "1453 年東羅馬帝國滅亡後，大批學者攜帶古希臘羅馬典籍西遷意大利。",
    ],
    underlyingCauses: [
      "意大利富裕商人（如美第奇家族）熱衷贊助藝術與學術。",
      "活字印刷術普及加速新思想在歐洲各國傳播。",
    ],
    turningPointsAndResults: [
      "人文主義興起，肯定人的尊嚴、理智與現世價值（「從神本走向人本」）。",
      "達文西、米開朗基羅、莎士比亞等在藝術與文學留下大量寫實與人性作品。",
    ],
    historicalSignificance: [
      "解放歐洲人的思想束縛，為接踵而來的宗教改革、科學革命與啟蒙運動奠下基礎。",
    ],
    sampleQuestion: {
      question: "為甚麼文藝復興首先在意大利興起？試列出兩項原因。",
      marks: 4,
      markingGuide: [
        "保留大量古羅馬文化遺產，並接收來自東羅馬的古籍與學者（2 分）。",
        "意大利商業城市繁榮，富裕商紳與教宗積極贊助藝術創作及學術研究（2 分）。",
      ],
    },
  },
  {
    id: "evt-industrial-rev",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
    title: "工業革命的開端與轉變",
    period: "18 世紀中葉至 19 世紀",
    background: [
      "傳統歐洲以家庭手工業及人畜力為主，產量有限，難以應付海外市場增長。",
    ],
    directCauses: [
      "珍妮紡紗機與瓦特改良蒸汽機等連串技術突破，開啟機械化生產。",
    ],
    underlyingCauses: [
      "英國圈地運動釋放大量農業勞動力流入城市。",
      "英國擁有豐富煤鐵礦藏、龐大海外殖民地市場及穩定的君主立憲環境。",
    ],
    turningPointsAndResults: [
      "工廠制度取代家庭作坊，出現鐵路、輪船等交通革命，加速都市化。",
      "形成資產階級與工人階級兩大階層，同時帶來童工、環境污染與貧富懸殊問題。",
    ],
    historicalSignificance: [
      "徹底改變人類生產與生活方式，推動社會主義思潮興起及歐洲列強海外擴張。",
    ],
    sampleQuestion: {
      question: "工業革命如何改變十九世紀歐洲工人的生活模式？試正反各舉一例。",
      marks: 4,
      markingGuide: [
        "正面／物質轉變：商品廉價普及、交通及城市建設提升長期生活條件（2 分）。",
        "負面挑戰：工時極長、廠房安全欠佳、童工普遍及居住環境擠迫惡劣，促使勞工運動與改革法案出現（2 分）。",
      ],
    },
  },
  {
    id: "evt-french-rev",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
    title: "法國大革命爆發",
    period: "1789–1799 年",
    background: [
      "波旁王朝推行專制統治，社會劃分為三個等級，第三等級承擔重稅卻無政治權利。",
    ],
    directCauses: [
      "1789 年路易十六召開三級會議解決財政破產危機，第三等級另立國民議會，7 月 14 日巴黎民眾攻佔巴士底獄。",
    ],
    underlyingCauses: [
      "啟蒙思想（天賦人權、三權分立）動搖君權神授觀念。",
      "長連年戰爭與 1788 年嚴重饑荒令物價飛漲，民怨沸騰。",
    ],
    turningPointsAndResults: [
      "頒布《人權宣言》，廢除封建特權，其後建立法蘭西第一共和國。",
      "拿破崙上台後頒布《拿破崙法典》，並透過征戰把革命原則傳至歐洲各地。",
    ],
    historicalSignificance: [
      "自由主義與民族主義成為十九世紀歐洲政治改革與統一運動的核心動力。",
    ],
    sampleQuestion: {
      question: "試說明啟蒙思想與法國大革命爆發之間的關係。",
      marks: 4,
      markingGuide: [
        "提供理論武器：盧梭「主權在民」、孟德斯鳩「三權分立」等批評專制與等級不公（2 分）。",
        "轉化為革命綱領：直接啟發《人權宣言》提出自由、平等與法治原則（2 分）。",
      ],
    },
  },
  {
    id: "evt-wwi-outbreak",
    topicId: "topic-9",
    topicTitle: "課題9：二十世紀的國際紛爭及危機 (I)",
    stage: "junior",
    title: "第一次世界大戰爆發",
    period: "1914–1918 年",
    background: [
      "1871 年德國統一後歐洲均勢改變，列強積極爭奪海外殖民地與巴爾幹半島影響力。",
    ],
    directCauses: [
      "1914 年 6 月奧匈皇儲於薩拉熱窩遇刺，奧匈對塞爾維亞宣戰並觸發同盟連鎖反應。",
    ],
    underlyingCauses: [
      "兩大軍事同盟對立（三國同盟 vs 三國協約）使局部衝突升級為全面戰爭。",
      "海軍軍備競賽（如英德無畏艦競爭）、極端民族主義與殖民地爭奪加劇敵意。",
    ],
    turningPointsAndResults: [
      "演變為長期消耗戰（壕溝戰），四大帝國（德、奧匈、俄、奧斯曼）瓦解。",
      "1919 年簽訂《凡爾賽條約》並成立國際聯盟。",
    ],
    historicalSignificance: [
      "標誌歐洲全球霸權衰落，並因條約苛刻條件埋下二戰危機。",
    ],
    sampleQuestion: {
      question: "解釋同盟體系如何令 1914 年薩拉熱窩事件演變成歐洲大戰。",
      marks: 4,
      markingGuide: [
        "集團牽制：奧匈獲德國「空白支票」支持，俄國為保塞爾維亞進行總動員（2 分）。",
        "連鎖宣戰：德國依「施里芬計劃」同時對俄法宣戰並入侵比利時，引致英國參戰（2 分）。",
      ],
    },
  },
  {
    id: "evt-cold-war-start",
    topicId: "topic-10",
    topicTitle: "課題10：二十世紀的國際紛爭及危機 (II)",
    stage: "junior",
    title: "美蘇冷戰開端（1945–1949）",
    period: "1945–1949 年",
    background: [
      "二戰結束後共同敵人納粹德國消失，美蘇失去戰時合作基礎，各自成為超級大國。",
    ],
    directCauses: [
      "蘇聯在東歐建立共產衛星國（「鐵幕」），美國於 1947 年提出杜魯門主義與馬歇爾計劃。",
    ],
    underlyingCauses: [
      "資本主義民主制度與共產主義一黨專政在意識形態上的根本對立。",
      "雅爾塔與波茨坦會議未能就德國及波蘭前途達成持久共識。",
    ],
    turningPointsAndResults: [
      "1948–49 年柏林封鎖與空運危機，加速德國分裂為東德與西德。",
      "1949 年北約成立，1955 年華沙公約組織成立，兩大軍事集團正式對峙。",
    ],
    historicalSignificance: [
      "塑造往後四十多年國際格局，使地方衝突（韓戰、越戰）捲入美蘇角力。",
    ],
    sampleQuestion: {
      question: "馬歇爾計劃如何體現美國對蘇聯的「圍堵政策」？",
      marks: 4,
      markingGuide: [
        "經濟援助西歐戰後復興，穩定民生以削弱當地共產黨擴張的土壤（2 分）。",
        "蘇聯拒絕參與並禁止東歐衛星國接受援助，加深歐洲東西經濟與政治分裂（2 分）。",
      ],
    },
  },
  {
    id: "evt-hk-postwar-economy",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
    title: "戰後香港經濟轉型：轉口港 → 工業城市 → 國際金融中心",
    period: "1945–1997 年",
    background: [
      "戰前香港以自由港轉口貿易為主，依賴中國內地與東南亞貨運往來。",
    ],
    directCauses: [
      "1951 年韓戰期間聯合國對華實施禁運，香港轉口貿易額驟跌，被迫尋求經濟出路。",
    ],
    underlyingCauses: [
      "1945–50 年代大量上海企業家及內地勞工帶同資金、機械與技術南來。",
      "港府維持低稅率、自由港政策與完善法治基建，並興建公屋間接穩定勞工成本。",
    ],
    turningPointsAndResults: [
      "1950–60 年代紡織、成衣、塑膠、電子等輕工業起飛（「香港製造」）。",
      "1970 年代起面臨周邊地區競爭及地價上升，配合 1978 年中國改革開放，工廠北移並轉型為國際金融、航運及專業服務中心。",
    ],
    historicalSignificance: [
      "展現香港靈活應對地緣衝擊的韌性，以及「背靠內地、面向世界」的結構定位。",
    ],
    sampleQuestion: {
      question: "評估「外來因素」與「港府政策」何者對 1950–70 年代香港工業化更為重要。",
      marks: 4,
      markingGuide: [
        "外來因素（推動契機與資源）：韓戰禁運逼使轉型、內地資金技術勞力湧入、歐美開放市場（2 分）。",
        "港府政策（穩定環境）：低稅自由港、公屋與教育配套降低工資壓力與提升素質，兩者相輔相成（2 分）。",
      ],
    },
  },
  {
    id: "evt-hk-politics",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
    title: "戰後香港政制演變與代議政制發展",
    period: "1946–1997 年",
    background: [
      "戰前香港依《英皇制誥》與《皇室訓令》實行港督主導的行政主導及委任制度。",
    ],
    directCauses: [
      "1946 年楊慕琦提出設立民選市議會的政改方案，但至 1952 年正式擱置。",
      "1966–67 年騷動後，麥理浩政府推行民政主任計劃與一系列社會改革以拉近官民距離。",
    ],
    underlyingCauses: [
      "冷戰及中國政局顧慮令英方避免過早全面直選。",
      "1980 年代中英談判香港前途，《中英聯合聲明》與《基本法》確立循序漸進發展政制。",
    ],
    turningPointsAndResults: [
      "1982 年設立區議會、1985 年立法局首次引入間選議席、1991 年引入直選議席。",
      "同時推行公務員本地化及中文成為法定語文（1974 年），逐步建構現代管治架構。",
    ],
    historicalSignificance: [
      "揭示香港政制發展長期受「內部民生需要」與「中英外交框架」雙重制約。",
    ],
    sampleQuestion: {
      question: "比較 1950 年代「楊慕琦計劃被擱置」與 1980 年代「代議政制白皮書」背後因素的差異。",
      marks: 4,
      markingGuide: [
        "1950 年代：冷戰初起及難民潮下優先顧及穩定與經濟復甦，市民政治訴求未強（2 分）。",
        "1980 年代：中產與受高等教育一代崛起，加上九七回歸臨近，需建立具認受性的過渡政制（2 分）。",
      ],
    },
  },
  {
    id: "evt-china-reform",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
    title: "改革開放與中國現代化飛躍",
    period: "1978 年至 2000 年代初",
    background: [
      "文化大革命結束後，人民公社與高度集中的計劃經濟令生產積極性低落，國民經濟瀕臨邊緣。",
    ],
    directCauses: [
      "1978 年 12 月中共十一屆三中全會確立「把工作重心轉移到社會主義現代化建設」及改革開放方針。",
    ],
    underlyingCauses: [
      "鄧小平提出「實踐是檢驗真理的唯一標準」，打破思想僵化。",
      "中美建交與亞太區經濟騰飛（如四小龍）為中國引進外資與技術創造外部機遇。",
    ],
    turningPointsAndResults: [
      "農村推行家庭聯產承包責任制大幅提高糧產；城市設四大經濟特區並推動國企放權。",
      "1992 年鄧小平南巡重申深化改革，確立「社會主義市場經濟體制」，2001 年加入世貿組織。",
    ],
    historicalSignificance: [
      "使中國躍升為世界主要經濟體並大幅改善民生，同時帶來城鄉差距、環保與貪腐等治理考驗。",
    ],
    sampleQuestion: {
      question: "為甚麼「家庭聯產承包責任制」能迅速改變中國農村面貌？",
      marks: 4,
      markingGuide: [
        "打破人民公社「大鍋飯」平均主義，把土地承包與農民個人收入直接掛鉤（2 分）。",
        "農民獲得生產自主權，提高勞動積極性與糧食產量，並釋放剩餘勞力促進鄉鎮企業發展（2 分）。",
      ],
    },
  },
  {
    id: "evt-japan-postwar",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本及東南亞的現代化與蛻變",
    stage: "senior",
    title: "戰後日本重建與經濟奇蹟",
    period: "1945–1973 年",
    background: [
      "1945 年日本戰敗投降，城市與工業設施嚴重受創，並由盟軍最高司令部（GHQ）佔領。",
    ],
    directCauses: [
      "1947 年頒布《和平憲法》確立非軍事化與民主化；1950 年韓戰爆發帶來美國大量軍需訂單（「特需景氣」）。",
    ],
    underlyingCauses: [
      "土地改革、解散財閥（初期）與教育普及為經濟復甦鋪路。",
      "通產省（MITI）產業指導、終身僱傭制與高儲蓄率促進科技引進與出口導向工業。",
    ],
    turningPointsAndResults: [
      "1960 年代池田勇人推動「國民所得倍增計劃」，1964 年東京奧運與新幹線象徵復興。",
      "1968 年日本躍升為資本主義世界第二大經濟體，但 1973 年石油危機後轉向高附加值低耗能產業。",
    ],
    historicalSignificance: [
      "展示戰敗國透過專注經濟建設、教育投資與國際機遇實現高速現代化的路徑。",
    ],
    sampleQuestion: {
      question: "韓戰爆發如何改變美國對日本的佔領政策及日本經濟前景？",
      marks: 4,
      markingGuide: [
        "美國從削弱日本轉為把日本扶植為亞洲反共前哨站，提供安全保障（2 分）。",
        "美軍向日本採購軍備與物資的「特需景氣」注入外匯，帶動汽車、機械與製造業復甦（2 分）。",
      ],
    },
  },
  {
    id: "evt-appeasement-wwii",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
    title: "1930 年代綏靖政策與二戰爆發",
    period: "1931–1939 年",
    background: [
      "1929 年經濟大蕭條重創歐美民主國家，同時助長德、意、日極權與軍國主義擴張。",
    ],
    directCauses: [
      "1938 年 9 月《慕尼黑協定》允許德國吞併捷克蘇台德區；1939 年 9 月德軍入侵波蘭，英法對德宣戰。",
    ],
    underlyingCauses: [
      "英法民眾厭戰情緒濃厚，軍備重建尚未完成，且部分政治人物同情德國受《凡爾賽條約》過度懲罰。",
      "西方國家希望以德國牽制蘇聯，而 1939 年 8 月《蘇德互不侵犯條約》則打破英法算盤。",
    ],
    turningPointsAndResults: [
      "綏靖政策連番退讓（重整軍備、萊茵非軍事區、吞併奧地利）反而助長希特勒野心。",
      "歐亞兩大戰場逐步合流，最終爆發人類歷史上死傷最慘重的第二次世界大戰。",
    ],
    historicalSignificance: [
      "成為現代國際關係的重要反面教材：面對侵略者無原則退讓往往會加快大戰來臨。",
    ],
    sampleQuestion: {
      question: "「沒有 1929 年經濟大蕭條，綏靖政策便不會出現，二戰亦不會爆發。」試評析此論點。",
      marks: 4,
      markingGuide: [
        "經濟大蕭條確實削弱英法軍費能力及助長納粹上台，為關鍵催化劑（2 分）。",
        "但尚有《凡爾賽條約》遺留民族矛盾、國際聯盟無力及英法反戰／反蘇思維等獨立因素，單歸因於大蕭條並不全面（2 分）。",
      ],
    },
  },
  {
    id: "evt-eu-integration",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
    title: "戰後歐洲一體化歷程",
    period: "1951 年至今",
    background: [
      "兩次世界大戰皆源於歐洲法德宿怨與極端民族主義，戰後歐洲亟需重建並避免重演戰爭。",
    ],
    directCauses: [
      "1950 年《舒曼計劃》建議把法德煤鋼資源置於共同機構監督，促成 1951 年歐洲煤鋼共同體。",
    ],
    underlyingCauses: [
      "戰後西歐國力下降，必須聯合抗衡美蘇兩極格局並爭取經濟規模效益。",
      "法德政治領袖（舒曼、莫內、阿登納）展現和解決心。",
    ],
    turningPointsAndResults: [
      "1957 年《羅馬條約》成立歐洲經濟共同體；1993 年《馬斯特里赫特條約》正式成立歐盟並鋪路引入歐元。",
      "2004 年後大規模東擴，涵蓋大批前東歐共產國家。",
    ],
    historicalSignificance: [
      "以超國家經濟與政治協作取代傳統強權對抗，促成西歐逾七十年持久和平，惟亦面對主權讓渡與脫歐等挑戰。",
    ],
    sampleQuestion: {
      question: "為甚麼歐洲一體化選擇由「煤與鋼」而非「軍事或政治」起步？",
      marks: 4,
      markingGuide: [
        "煤與鋼是重工業與軍工基礎，共同監管能從根源消除法德再度開戰的物質條件（2 分）。",
        "經濟功能性合作阻力較直接讓渡國防外交主權低，較易建立互信再逐步深化（2 分）。",
      ],
    },
  },
];

export const BILINGUAL_GLOSSARY: readonly BilingualGlossaryItem[] = [
  {
    id: "gl-humanism",
    zhTerm: "人文主義",
    enTerm: "Humanism",
    zhDefinition: "文藝復興的核心思想，強調以人為本，重視人類的理智、創造力與現世生活價值。",
    enDefinition: "A Renaissance intellectual movement emphasizing human potential, reason, dignity, and worldly life rather than purely religious concerns.",
    historicalContext: "14–16 世紀由意大利學者透過研讀古希臘與羅馬經典重新發揚。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-reformation",
    zhTerm: "宗教改革",
    enTerm: "The Reformation",
    zhDefinition: "十六世紀歐洲反對羅馬天主教會腐敗與教義壟斷的宗教革新運動，促成基督新教誕生。",
    enDefinition: "A 16th-century religious movement challenging the authority and abuses of the Roman Catholic Church, leading to Protestantism.",
    historicalContext: "1517 年馬丁·路德發表《九十五條論綱》為標誌事件。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-enlightenment",
    zhTerm: "啟蒙運動",
    enTerm: "The Enlightenment",
    zhDefinition: "十七至十八世紀提倡以理性思考檢視政治、社會與宗教制度的思想運動。",
    enDefinition: "A 17th–18th century European movement advocating reason, science, individual liberty, and constitutional government.",
    historicalContext: "孟德斯鳩、伏爾泰與盧梭等思想家深刻影響美國獨立與法國大革命。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-separation-powers",
    zhTerm: "三權分立",
    enTerm: "Separation of Powers",
    zhDefinition: "將國家權力劃分為立法、行政與司法三個獨立部門互相制衡，以防止專制獨裁。",
    enDefinition: "A constitutional principle dividing government power into legislative, executive, and judicial branches to prevent tyranny.",
    historicalContext: "由啟蒙思想家孟德斯鳩提出，並體現於 1787 年《美國憲法》。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-industrial-revolution",
    zhTerm: "工業革命",
    enTerm: "Industrial Revolution",
    zhDefinition: "由機器與工廠生產取代傳統手工勞動與家庭作坊的重大技術及經濟變革。",
    enDefinition: "The transition from hand production methods to steam-powered machines and factory manufacturing starting in 18th-century Britain.",
    historicalContext: "推動都市化、鐵路交通與資本主義擴張，亦催生勞工改革與社會主義。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-capitalism",
    zhTerm: "資本主義",
    enTerm: "Capitalism",
    zhDefinition: "以生產資料私有制及自由市場競爭為基礎，追求利潤與資本累積的經濟制度。",
    enDefinition: "An economic system based on private ownership of production, free markets, and profit-driven investment.",
    historicalContext: "工業革命後在歐美迅速成熟，與二十世紀社會主義／共產主義形成意識形態對峙。",
    topicId: "topic-5",
    topicTitle: "課題5：近代歐洲的興起",
    stage: "junior",
  },
  {
    id: "gl-nationalism",
    zhTerm: "民族主義",
    enTerm: "Nationalism",
    zhDefinition: "強調擁有共同文化、語言或歷史的族群應團結建立獨立主權國家的思想與運動。",
    enDefinition: "An ideology asserting that a people sharing common culture or heritage should form an independent sovereign nation-state.",
    historicalContext: "既推動 19 世紀德國與意大利統一，其極端形式亦成為兩次世界大戰的重要根源。",
    topicId: "topic-9",
    topicTitle: "課題9：二十世紀的國際紛爭及危機 (I)",
    stage: "junior",
  },
  {
    id: "gl-imperialism",
    zhTerm: "帝國主義",
    enTerm: "Imperialism",
    zhDefinition: "強國透過軍事征服、政治控制或經濟滲透，向外擴張殖民地與勢力範圍的政策。",
    enDefinition: "A policy of extending a nation's power and dominion over other territories through colonization, military force, or economic control.",
    historicalContext: "19 世紀末列強瓜分非洲與亞洲，激化彼此衝突。",
    topicId: "topic-6",
    topicTitle: "課題6：歐洲國家的殖民擴張",
    stage: "junior",
  },
  {
    id: "gl-alliance-system",
    zhTerm: "同盟體系",
    enTerm: "Alliance System",
    zhDefinition: "一戰前歐洲列強因互相防範而締結軍事同盟，形成三國同盟與三國協約兩大對立陣營。",
    enDefinition: "The network of rival military treaties dividing pre-1914 Europe into the Triple Alliance and the Triple Entente.",
    historicalContext: "使 1914 年巴爾幹局部危機迅速連鎖擴大為全歐大戰。",
    topicId: "topic-9",
    topicTitle: "課題9：二十世紀的國際紛爭及危機 (I)",
    stage: "junior",
  },
  {
    id: "gl-versailles",
    zhTerm: "凡爾賽條約",
    enTerm: "Treaty of Versailles",
    zhDefinition: "1919 年協約國與戰敗德國簽訂的和約，強迫德國承擔戰爭罪責、割地、裁軍及巨額賠款。",
    enDefinition: "The 1919 peace treaty ending WWI between the Allies and Germany, imposing war guilt, territorial loss, disarmament, and reparations.",
    historicalContext: "被德國人視為「強加的和約」，為納粹黨日後崛起提供宣傳口實。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-league-of-nations",
    zhTerm: "國際聯盟",
    enTerm: "League of Nations",
    zhDefinition: "1920 年依巴黎和會建立的全球性維和組織，旨在透過集體安全阻止侵略，但缺乏武力執法權。",
    enDefinition: "The international organization founded in 1920 to maintain world peace through collective security, weakened by lacking an armed force and US membership.",
    historicalContext: "在 1930 年代未能阻止日本侵華與意大利侵略阿比西尼亞，最終名存實亡。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-great-depression",
    zhTerm: "經濟大蕭條",
    enTerm: "The Great Depression",
    zhDefinition: "1929 年由美國華爾街股災引發、席捲全球的嚴重經濟衰退，造成大量失業與貿易萎縮。",
    enDefinition: "The severe worldwide economic downturn beginning with the 1929 Wall Street crash, causing mass unemployment and political instability.",
    historicalContext: "打擊威瑪共和國經濟，使失業民眾轉而支持希特勒，同時加劇英法對外擴軍的掣肘。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-appeasement",
    zhTerm: "綏靖政策",
    enTerm: "Appeasement Policy",
    zhDefinition: "1930 年代英法對法西斯侵略採取讓步與姑息，冀以滿足局部要求來換取和平的外交政策。",
    enDefinition: "The 1930s British and French policy of making concessions to fascist aggressors in hopes of avoiding another major war.",
    historicalContext: "以 1938 年《慕尼黑協定》為頂峰，最終未能阻止希特勒於 1939 年入侵波蘭。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-totalitarianism",
    zhTerm: "極權主義",
    enTerm: "Totalitarianism",
    zhDefinition: "國家政權全面控制政治、經濟、教育、媒體以至個人思想與日常生活的政治體制。",
    enDefinition: "A political system in which a single-party state exercises total control over public and private life through propaganda and terror.",
    historicalContext: "戰間期蘇聯斯大林體制、意大利法西斯與德國納粹政權均具極權特徵。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-cold-war",
    zhTerm: "冷戰",
    enTerm: "Cold War",
    zhDefinition: "1945 至 1991 年間美國與蘇聯兩大陣營在意識形態、軍備、外交及太空等領域的長期對峙，但未爆發直接全面熱戰。",
    enDefinition: "The 1945–1991 ideological, geopolitical, and arms rivalry between the US-led capitalist bloc and the USSR-led communist bloc without direct military war between them.",
    historicalContext: "透過代理戰爭（如韓戰、越戰）及柏林危機、古巴導彈危機呈現。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-iron-curtain",
    zhTerm: "鐵幕",
    enTerm: "Iron Curtain",
    zhDefinition: "1946 年邱吉爾用來形容蘇聯把中歐及東歐與西方民主世界隔絕開來的無形政治屏障。",
    enDefinition: "A term popularized by Winston Churchill in 1946 describing the political and ideological barrier dividing Soviet-controlled Eastern Europe from the West.",
    historicalContext: "象徵歐洲正式分裂為資本主義與共產主義兩大陣營。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-containment",
    zhTerm: "圍堵政策",
    enTerm: "Containment Policy",
    zhDefinition: "冷戰初期美國透過政治、經濟與軍事聯盟防止蘇聯及共產主義進一步向外擴張的戰略。",
    enDefinition: "The US Cold War strategy aimed at preventing the spread of communism beyond its existing borders through economic aid and alliances.",
    historicalContext: "具體體現包括 1947 年杜魯門主義、馬歇爾計劃及 1949 年北約。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-marshall-plan",
    zhTerm: "馬歇爾計劃",
    enTerm: "Marshall Plan",
    zhDefinition: "1947 年美國推出「歐洲復興計劃」，向戰後西歐提供鉅額經濟援助以穩定民生並遏制共產主義。",
    enDefinition: "The 1947 US-funded European Recovery Program providing billions in economic aid to rebuild Western Europe and curb communist influence.",
    historicalContext: "蘇聯拒絕參與並成立「經濟互助委員會」（Comecon）抗衡。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-detente",
    zhTerm: "緩和政策",
    enTerm: "Détente",
    zhDefinition: "1970 年代美蘇為減低核戰風險與龐大軍費壓力而展開對話、限制戰略武器及改善關係的時期。",
    enDefinition: "The easing of Cold War tensions between the US and USSR in the 1970s, marked by arms limitation treaties like SALT I.",
    historicalContext: "隨 1979 年蘇聯入侵阿富汗而告終。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-decolonisation",
    zhTerm: "非殖民地化",
    enTerm: "Decolonisation",
    zhDefinition: "二戰後歐洲殖民帝國衰落，亞非各地殖民地透過談判或獨立戰爭脫離宗主國成為主權國家的過程。",
    enDefinition: "The post-WWII process by which European colonial empires dismantled and Asian and African territories achieved political independence.",
    historicalContext: "英國撤出亞洲大部分殖民地，並改變了香港戰後的政制考量。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-executive-led",
    zhTerm: "行政主導",
    enTerm: "Executive-led System",
    zhDefinition: "由行政首長（戰前至回歸前為港督）及行政機關掌握決策與立法倡議主導權的管治模式。",
    enDefinition: "A governance model in Hong Kong where primary policy-making and legislative initiative rest with the executive branch led by the Governor/Chief Executive.",
    historicalContext: "源自《英皇制誥》與《皇室訓令》，其後延續至《基本法》政治體制設計。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-representative-gov",
    zhTerm: "代議政制",
    enTerm: "Representative Government",
    zhDefinition: "由市民透過直接或間接選舉選出議員進入議會，代表民意參與立法及監察政府的制度。",
    enDefinition: "A political system in which citizens elect representatives to a legislature to make laws and oversee the administration.",
    historicalContext: "香港於 1982 年設區議會、1985 年立法局引入間選、1991 年首次設立法局直選。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-entrepot-trade",
    zhTerm: "轉口貿易",
    enTerm: "Entrepôt Trade",
    zhDefinition: "把進口貨物經轉運或簡單加工後再出口往其他地區的貿易模式，是戰前香港的經濟命脈。",
    enDefinition: "Trade involving importing goods and re-exporting them to other destinations, forming Hong Kong's core pre-war economy.",
    historicalContext: "1951 年韓戰禁運重創香港轉口貿易，間接迫使香港工業化。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-positive-non-intervention",
    zhTerm: "積極不干預政策",
    enTerm: "Positive Non-interventionism",
    zhDefinition: "1970 年代港府財政司夏鼎基提出的經濟哲學：政府盡量不干預市場運作，只提供基建、法治及低稅環境。",
    enDefinition: "An economic policy in 1970s Hong Kong emphasizing minimal government market intervention while maintaining rule of law, low taxes, and infrastructure.",
    historicalContext: "常被討論與外資信心及香港金融業崛起之間的關係。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-household-contract",
    zhTerm: "家庭聯產承包責任制",
    enTerm: "Household Responsibility System",
    zhDefinition: "1978 年後中國農村以農戶為單位承包集體土地、完成上繳任務後盈餘歸農民所有的經濟改革。",
    enDefinition: "An agricultural reform introduced in post-1978 China allowing peasant households to contract land and keep surplus output above state quotas.",
    historicalContext: "取代人民公社制度，顯著提升中國農民收入與糧食產量。",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-sez",
    zhTerm: "經濟特區",
    enTerm: "Special Economic Zones (SEZs)",
    zhDefinition: "中國改革開放初期劃定的特定區域（如深圳、珠海），以稅務與政策優惠吸引外資及先進技術。",
    enDefinition: "Designated areas in China (e.g., Shenzhen, Zhuhai) created from 1980 with flexible market policies and tax incentives to attract foreign investment.",
    historicalContext: "成為中國試驗市場經濟與對外開放的窗口，並帶動粵港「前店後廠」合作。",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-zaibatsu",
    zhTerm: "財閥",
    enTerm: "Zaibatsu",
    zhDefinition: "明治維新後在日本崛起、由家族控股並橫跨銀行、商貿與重工業的大型壟斷企業集團。",
    enDefinition: "Large family-controlled industrial and financial conglomerates that dominated the pre-1945 Japanese economy.",
    historicalContext: "戰後美軍佔領當局推行財閥解體以消除軍國主義經濟基礎。",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本及東南亞的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-special-procurement",
    zhTerm: "特需景氣",
    enTerm: "Korean War Special Procurement Boom",
    zhDefinition: "1950 年韓戰爆發後，駐日美軍向日本大量採購軍需物資與維修服務而帶來的經濟復甦浪潮。",
    enDefinition: "The massive economic boost to post-war Japan generated by US military supply and repair orders during the 1950–53 Korean War.",
    historicalContext: "為日本戰後工業重建注入關鍵外匯與技術訂單。",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本及東南亞的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-regional-cooperation",
    zhTerm: "區域協作",
    enTerm: "Regional Cooperation",
    zhDefinition: "地理鄰近的國家透過簽訂條約消除關稅壁壘、促進貨物與人員流通及共同協調政策的合作機制。",
    enDefinition: "Institutionalized economic or political collaboration among neighboring countries, such as the European Union or ASEAN.",
    historicalContext: "戰後歐洲一體化（煤鋼共同體→歐盟）是當代區域協作最深入的例子。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
  {
    id: "gl-un",
    zhTerm: "聯合國",
    enTerm: "United Nations (UN)",
    zhDefinition: "1945 年二戰結束後成立的全球性政府間組織，旨在維護國際和平安全、促進人權及國際合作。",
    enDefinition: "The intergovernmental organization established in 1945 to maintain international peace, promote human rights, and foster global cooperation.",
    historicalContext: "設安全理事會、聯合國大會及專門機構（如世界衛生組織、教科文組織）。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
];
