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
  {
    id: "evt-hs1-hk-urbanisation",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
    title: "戰後香港都市化、公屋政策與中外文化共存",
    period: "1945–1997 年",
    background: [
      "戰後大批內地移民湧入令香港人口由 1945 年約 60 萬急增至 1961 年逾 310 萬，住屋、食水與教育需求急劇膨脹。",
    ],
    directCauses: [
      "1953 年石硤尾大火導致逾五萬人無家可歸，促使港府興建徙置大廈並啟動公共房屋計劃。",
    ],
    underlyingCauses: [
      "1966 及 1967 年社會騷動促使港府擴大社會福利、推行十年建屋計劃（1973）與新市鎮（沙田、屯門、荃灣）開發。",
      "中西教育、廣東傳統習俗與西方現代商業文化長期並存，孕育獨特的多元城市身份。",
    ],
    turningPointsAndResults: [
      "大規模填海工程、地下鐵路及赤鱲角新機場重塑城市空間。",
      "1978 年實施九年免費教育，加上廉政公署肅貪，帶動中產階級與本土粵語流行文化蓬勃發展。",
    ],
    historicalSignificance: [
      "香港由擠迫的殖民地轉口港轉型為高度規劃的現代化國際大都會，並成為中西文化交流的重要窗口。",
    ],
    sampleQuestion: {
      question: "1953 年石硤尾大火如何標誌著香港房屋及都市規劃政策的轉捩點？",
      marks: 4,
      markingGuide: [
        "之前港府對華人住屋採取有限干預與放任態度，大火後開始興建七層徙置大廈並成立屋宇建設委員會（2 分）。",
        "其後逐步發展成 1973 年十年建屋計劃及新市鎮建設，確立政府長期承擔公共房屋的角色（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs2-late-qing-may-fourth",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
    title: "清末新政、辛亥革命與五四運動",
    period: "1901–1927 年",
    background: [
      "義和團運動與《辛丑條約》（1901）暴露清廷積弱與主權危機，朝野均認知須推動制度變革。",
    ],
    directCauses: [
      "1911 年「皇族內閣」令立憲派失望與保路運動爆發，觸發武昌起義；1919 年巴黎和會山東外交受挫引爆五四運動。",
    ],
    underlyingCauses: [
      "1905 年廢除科舉與興辦新式學堂及新軍，培育了大批接觸西方民主科學思想的新式知識分子與軍人。",
      "新文化運動提倡「民主」與「科學」及白話文，衝擊傳統儒家禮教。",
    ],
    turningPointsAndResults: [
      "1911 年辛亥革命推翻二千餘年帝制建立中華民國，惟隨即陷入袁世凱專權與軍閥割據。",
      "1919 年五四運動動員學生、工人與商界「外爭主權，內除國賊」，並加速馬克思主義與民族救亡思潮傳播。",
    ],
    historicalSignificance: [
      "奠定中國走向共和政治與思想解放的歷史轉折，為 1920 年代國共革命與南京十年建設鋪路。",
    ],
    sampleQuestion: {
      question: "為甚麼「清末新政」原本旨在挽救清廷，最終卻加速了清朝的覆亡？",
      marks: 4,
      markingGuide: [
        "新政編練的新軍（如湖北新軍）與新式學堂學生反而成為革命派動員與發動武昌起義的主力（2 分）。",
        "預備立憲推出「皇族內閣」暴露滿清權貴私心，令原本支持改良的立憲派倒戈支持革命（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs2-mao-era-modernisation",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
    title: "毛澤東時代的社會主義現代化（1949–1976 年）",
    period: "1949–1976 年",
    background: [
      "1949 年中華人民共和國成立時，中國歷經長期戰亂，工業基礎薄弱且通脹嚴重，急需重建國家秩序與經濟。",
    ],
    directCauses: [
      "參照蘇聯計劃經濟模式，1953 年推行「第一個五年計劃」，優先集中資源發展重工業與基建。",
    ],
    underlyingCauses: [
      "土地改革與三大改造（農業、手工業及工商業社會主義改造）確立生產資料公有制。",
      "1958 年毛澤東發動「大躍進」與人民公社化運動，冀以群眾動員實現超英趕美，惟忽視客觀經濟規律。",
    ],
    turningPointsAndResults: [
      "一五計劃建立起鋼鐵、機械與交通工業骨幹，並推行掃盲教育及改善基層醫療（赤腳醫生）。",
      "然而大躍進引發嚴重經濟困難，1966–1976 年文化大革命更令教育科研停滯、社會動盪。",
    ],
    historicalSignificance: [
      "雖為中國建立獨立工業體系與統一國力奠定基礎，但計劃體制僵化與政治運動代價沉重，直接促成 1978 年改革開放轉向。",
    ],
    sampleQuestion: {
      question: "評價「第一個五年計劃」與「大躍進」在經濟策略及結果上的主要分別。",
      marks: 4,
      markingGuide: [
        "一五計劃（1953–57）依賴蘇聯技術與有序計劃投資重工業，成功超額完成主要工業指標（2 分）。",
        "大躍進（1958）追求脫離現實的高指標與人民公社平均主義，導致資源浪費與農業減產（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs3-japan-militarism",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本的現代化與蛻變",
    stage: "senior",
    title: "1930 年代日本軍國主義崛起與對外擴張",
    period: "1929–1945 年",
    background: [
      "1920 年代日本曾短暫出現「大正民主」政黨內閣，但《明治憲法》下軍部「統帥權獨立」且政黨受貪腐困擾。",
    ],
    directCauses: [
      "1929 年經濟大蕭條重創日本生絲出口與農村生計，1931 年關東軍發動九一八事變侵佔中國東北。",
    ],
    underlyingCauses: [
      "華盛頓會議與倫敦海軍條約限制日本海軍噸位，激發軍部對「軟弱政黨外交」的強烈敵意。",
      "極端民族主義者主張以武力開拓「生命線」解決人口過剩與資源匱乏。",
    ],
    turningPointsAndResults: [
      "1932 年「五一五事件」刺殺首相犬養毅終結政黨內閣，1933 年日本退出國際聯盟。",
      "1936 年「二二六事件」後軍部全面主導內閣，1937 年發動全面侵華，並於 1941 年偷襲珍珠港引爆太平洋戰爭。",
    ],
    historicalSignificance: [
      "軍國主義把日本推向毀滅性世界大戰，直至 1945 年戰敗投降及盟軍佔領方徹底瓦解。",
    ],
    sampleQuestion: {
      question: "《明治憲法》的哪一項體制設計助長了 1930 年代日本軍部擺脫文人政府控制？",
      marks: 4,
      markingGuide: [
        "「統帥權獨立」原則使海陸軍直接向天皇負責而不受國會與內閣監督（2 分）。",
        "海陸軍大臣須由現役將領出任的規定，使軍部可藉拒絕派員逼使內閣倒台（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs4-wwi-paris-lon",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
    title: "1900–1914 國際危機、巴黎和會與國際聯盟",
    period: "1900–1939 年",
    background: [
      "1900–1914 年間歐洲列強因殖民競逐（摩洛哥危機）、軍備競賽（英德無畏艦）與巴爾幹問題分裂為三國同盟與三國協約。",
    ],
    directCauses: [
      "1914 年塞拉耶佛暗殺事件引爆一戰；戰後 1919 年巴黎和會簽訂《凡爾賽條約》並於 1920 年成立國際聯盟。",
    ],
    underlyingCauses: [
      "《凡爾賽條約》的巨額賠款、戰爭罪責與領土劃分引發德國復仇情緒，意大利亦因「殘缺勝利」不滿。",
      "國聯欠缺美國加入及常備軍隊，且理事會「一致通過」原則難以約束強權。",
    ],
    turningPointsAndResults: [
      "1920 年代透過《洛迦諾公約》出現短暫緩和，國聯亦成功調解部分小國紛爭及開展人道救援。",
      "1929 年經濟大蕭條後，國聯無力阻止 1931 年九一八事變與 1935 年意大利侵阿比西尼亞，集體安全徹底破產。",
    ],
    historicalSignificance: [
      "兩次大戰間失敗的和平安排與集體安全實踐，直接促使盟國在 1945 年創立權力更明確的聯合國。",
    ],
    sampleQuestion: {
      question: "比較 1920 年代與 1930 年代國際聯盟在維持世界和平表現上的差異。",
      marks: 4,
      markingGuide: [
        "1920 年代國聯曾成功調停如奧蘭群島等中小國爭端並推動衛生難民協作（2 分）。",
        "1930 年代面對日本、意大利及德國等大國蓄意侵略時，國聯制裁乏力且無法阻止退聯，集體安全崩潰（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs4-cold-war-evolution",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
    title: "美蘇冷戰的起伏：對抗、緩和與終結",
    period: "1945–1991 年",
    background: [
      "二戰結束後美蘇失去共同敵人，戰後東歐與德國安排及資本主義與共產主義意識形態矛盾迅速浮現。",
    ],
    directCauses: [
      "1946 年邱吉爾「鐵幕」演說與 1947 年美國「杜魯門主義／馬歇爾計劃」標誌圍堵政策展開，雙方形成北約與華約軍事對峙。",
    ],
    underlyingCauses: [
      "1948–1949 年柏林封鎖、1950–1953 年韓戰、1961 年柏林圍牆與 1962 年古巴導彈危機多次把世界推向核戰邊緣。",
      "1970 年代受核均勢、軍費負擔與中蘇交惡影響出現緩和（SALT I、1975 赫爾辛基協定），惟 1979 年蘇軍入侵阿富汗令緊張再現。",
    ],
    turningPointsAndResults: [
      "1985 年戈爾巴喬夫上台推動「經濟改革」（Perestroika）與「公開性」（Glasnost），放棄「勃列日涅夫主義」對東歐干預。",
      "1989 年東歐劇變與柏林圍牆倒塌，1991 年蘇聯正式解體，冷戰告終。",
    ],
    historicalSignificance: [
      "終結逾四十年的兩極軍事意識形態對抗，開啟美國單極主導與區域多邊重組的新格局。",
    ],
    sampleQuestion: {
      question: "為甚麼 1962 年古巴導彈危機反而成為美蘇日後設立「熱線」與限制核試驗的契機？",
      marks: 4,
      markingGuide: [
        "危機期間美蘇一度瀕臨核戰邊緣，雙方領袖深切體認誤判將帶來相互核毀滅（2 分）。",
        "危機和平落幕後，雙方於 1963 年設立直通熱線及簽署《部分禁止核試驗條約》，展開管控危機與軍控對話（2 分）。",
      ],
    },
  },
  {
    id: "evt-hs5-social-cultural-coop",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
    title: "二十世紀後半葉的國際社會、環保與科醫協作",
    period: "1945–2000 年",
    background: [
      "戰後全球人口急增、工業污染越境擴散與傳染病跨境傳播，遠超單一民族國家政府所能獨立應對。",
    ],
    directCauses: [
      "聯合國及其專門機構（WHO、FAO、UNEP、UNESCO）建立起常設的國際科學、衛生與環境協作平台。",
    ],
    underlyingCauses: [
      "人口爆炸與資源消耗促使國際社會關注糧食供應（「綠色革命」）與可持續發展理念。",
      "發達與發展中國家在減排責任、環保資金及藥品科技專利上存在持續張力。",
    ],
    turningPointsAndResults: [
      "醫療合作方面，WHO 於 1980 年宣布全球根除天花；環保方面，1987 年《蒙特利爾議定書》成功修復臭氧層，1992 年里約地球峰會與 1997 年《京都議定書》推動減排共識。",
      "互聯網與人類基因組計劃展現科研無國界合作，但數碼與專利鴻溝仍待克服。",
    ],
    historicalSignificance: [
      "確立「全球治理」與可持續發展概念，展現人類面對共同非傳統安全威脅時的協作潛力與南北利益局限。",
    ],
    sampleQuestion: {
      question: "舉出兩項例子，說明聯合國專門機構如何透過跨國協作改善戰後發展中國家的民生。",
      marks: 4,
      markingGuide: [
        "世界衛生組織（WHO）統籌全球疫苗接種與專家支援，於 1980 年徹底根除天花並防治傳染病（2 分）。",
        "聯合國糧農組織（FAO）推廣「綠色革命」高產穀物技術與農業援助，緩解部分發展中地區飢荒問題（2 分）。",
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
  {
    id: "gl-late-qing-reform",
    zhTerm: "清末新政",
    enTerm: "Late Qing Reform",
    zhDefinition: "1901 至 1911 年間清廷為挽救統治危機而推行的政治、軍事、教育及經濟改革，包括廢除科舉與預備立憲。",
    enDefinition: "A series of political, military, educational, and economic reforms launched by the Qing court (1901–1911) to preserve its rule.",
    historicalContext: "「皇族內閣」令立憲派大失所望，新軍亦成為 1911 年辛亥革命的主力。",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-may-fourth",
    zhTerm: "五四運動",
    enTerm: "May Fourth Movement",
    zhDefinition: "1919 年 5 月因巴黎和會山東外交失敗引發的全國愛國與思想文化運動，高舉「外爭主權，內除國賊」及民主科學旗幟。",
    enDefinition: "The 1919 anti-imperialist patriotic and cultural movement in China sparked by the Versailles settlement on Shandong.",
    historicalContext: "推動白話文普及、新思想覺醒並深刻影響中國近代政治格局。",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-first-five-year-plan",
    zhTerm: "第一個五年計劃",
    enTerm: "First Five-Year Plan",
    zhDefinition: "1953 至 1957 年中國借鑑蘇聯計劃經濟模式，集中國家資源優先發展重工業與基建的經濟規劃。",
    enDefinition: "China's 1953–1957 Soviet-style state economic plan prioritizing heavy industry and infrastructure development.",
    historicalContext: "初步建立中國現代工業骨幹，但亦強化了高度集中的計劃經濟體制。",
    topicId: "hs-topic-2",
    topicTitle: "高中課題2：中國的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-taisho-democracy",
    zhTerm: "大正民主",
    enTerm: "Taisho Democracy",
    zhDefinition: "約 1912 至 1926 年日本出現政黨政治興起、普及男性選舉權及自由思潮活躍的時期。",
    enDefinition: "The liberal political trend in Japan (1912–1926) marked by party cabinets, universal male suffrage, and vibrant civic debate.",
    historicalContext: "受經濟危機與《明治憲法》軍部特權制約，1930 年代初被軍國主義取代。",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-income-doubling-plan",
    zhTerm: "國民收入倍增計劃",
    enTerm: "National Income Doubling Plan",
    zhDefinition: "1960 年日本首相池田勇人提出的經濟政策，透過基建投資、低息融資與出口導向工業目標十年內令國民收入倍增。",
    enDefinition: "The 1960 economic plan under Japanese PM Hayato Ikeda aiming to double national income within a decade through industrial investment and exports.",
    historicalContext: "計劃提前達成，推動日本於 1968 年躍居資本主義世界第二大經濟體。",
    topicId: "hs-topic-3",
    topicTitle: "高中課題3：日本的現代化與蛻變",
    stage: "senior",
  },
  {
    id: "gl-collective-security",
    zhTerm: "集體安全",
    enTerm: "Collective Security",
    zhDefinition: "所有成員國承諾共同抵禦任何侵略者的安全機制，為國際聯盟與聯合國維護和平的核心理念。",
    enDefinition: "An international system in which member states pledge to respond collectively against any aggressor.",
    historicalContext: "1930 年代國聯未能有效執行對日、意的集體制裁，導致機制在二戰前崩潰。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-triple-alliance-entente",
    zhTerm: "三國同盟與三國協約",
    enTerm: "Triple Alliance and Triple Entente",
    zhDefinition: "一戰前歐洲分裂成的兩大軍事同盟陣營：德奧意三國同盟與英法俄三國協約。",
    enDefinition: "The two rival European alliance blocs before WWI: Germany–Austria-Hungary–Italy vs. Britain–France–Russia.",
    historicalContext: "互相牽制的條約義務使 1914 年巴爾幹局部危機迅速演變為世界大戰。",
    topicId: "hs-topic-4",
    topicTitle: "高中課題4：主要衝突與和平的訴求",
    stage: "senior",
  },
  {
    id: "gl-schuman-plan",
    zhTerm: "舒曼計劃",
    enTerm: "Schuman Plan",
    zhDefinition: "1950 年法國外長舒曼倡議將法德煤鋼生產置於超國家共同機構管理，以經濟融合防止歐洲再戰。",
    enDefinition: "The 1950 proposal by French Foreign Minister Robert Schuman to pool French and German coal and steel under a supranational authority.",
    historicalContext: "直接促成 1951 年歐洲煤鋼共同體成立，為歐洲一體化起點。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
  {
    id: "gl-maastricht-treaty",
    zhTerm: "馬斯特里赫特條約",
    enTerm: "Maastricht Treaty",
    zhDefinition: "1992 年簽署、1993 年生效的歐洲整合條約，正式成立歐洲聯盟（EU）並制定單一貨幣「歐元」時間表。",
    enDefinition: "The 1992 treaty (effective 1993) establishing the European Union and setting the framework for the Euro and deeper political cooperation.",
    historicalContext: "標誌西歐由經濟共同市場邁向貨幣與政治協作的新階段。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
  {
    id: "gl-who",
    zhTerm: "世界衛生組織",
    enTerm: "World Health Organization (WHO)",
    zhDefinition: "1948 年成立的聯合國專門機構，統籌全球公共衛生標準、疫苗推廣及跨國傳染病防控。",
    enDefinition: "The UN specialized agency founded in 1948 to coordinate international public health, disease eradication, and medical standards.",
    historicalContext: "1980 年透過全球疫苗協作徹底根除天花，為國際醫療合作里程碑。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
  {
    id: "gl-sustainable-development",
    zhTerm: "可持續發展",
    enTerm: "Sustainable Development",
    zhDefinition: "既滿足當代人經濟與民生需要，同時不損害後代滿足其需求及地球生態承載力的發展模式。",
    enDefinition: "Development that meets present human needs without compromising the ability of future generations and ecosystems to meet theirs.",
    historicalContext: "1992 年里約熱內盧「地球峰會」將其確立為全球環境與發展政策核心原則。",
    topicId: "hs-topic-5",
    topicTitle: "高中課題5：協作與繁榮",
    stage: "senior",
  },
  {
    id: "gl-new-towns",
    zhTerm: "新市鎮",
    enTerm: "New Towns",
    zhDefinition: "1970 年代起港府在新界（如沙田、屯門、荃灣）規劃建設、結合公私營房屋與交通社區設施的自給衛星城市。",
    enDefinition: "Planned satellite urban communities built in Hong Kong's New Territories from the 1970s (e.g., Sha Tin, Tuen Mun) to relieve urban overcrowding.",
    historicalContext: "配合十年建屋計劃與鐵路電氣化，重塑香港人口分佈與都市化格局。",
    topicId: "hs-topic-1",
    topicTitle: "高中課題1：香港的現代化與蛻變",
    stage: "senior",
  },
];
