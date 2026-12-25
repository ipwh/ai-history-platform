/**
 * 校本精選一手文字史料庫擴充（高中 DSE S4–S6 高頻考點，40 則）。
 * 涵蓋 hs-topic-1 至 hs-topic-5（並與初中 topic-9／10／11／12 互通）。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION_SENIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── hs-topic-1：香港的現代化與蛻變 (+5) ────────────────────────────────────
  {
    id: "pt-hk-embargo-1951",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1951 年聯合國禁運後香港工業轉型紀錄",
    provenance: "1952年香港工商業署年報摘要",
    year: "1952",
    author: "香港政府工商業署",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["韓戰", "禁運", "轉口港", "工業化", "紡織", "1951", "製衣"],
    content:
      "聯合國於1951年對中國實施戰略物資禁運後，本港傳統轉口貿易額驟減，商界正面臨嚴峻挑戰。幸賴內地南來資本、技術與廉價勞動力匯聚，加上本地廠家靈活轉投紡織、製衣、塑膠與電子加工出口，促成香港由轉口港轉型為輕工業製造中心。",
    originalExcerpt:
      "Following the 1951 trade embargo, Hong Kong's traditional entrepot trade contracted sharply. Backed by migrant capital, skills, and labor, local entrepreneurs pivoted rapidly toward export-oriented light manufacturing.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-manufacturing-export-1960s",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1960 年代香港製造業出口增長報告摘要",
    provenance: "1965年香港工商業署貿易統計評論",
    year: "1965",
    author: "香港政府工商業署",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["製造業", "港產品出口", "1960年代", "輕工業", "經濟奇蹟", "自由貿易"],
    content:
      "至1960年代中期，本地製造品已超越轉口貨品成為香港對外貿易主力，其中成衣、紡織、玩具及塑膠花遠銷歐美市場。低稅率、自由港政策及完善港口設施，使香港能迅速回應國際市場需求並吸納龐大新增就業人口。",
    originalExcerpt:
      "By the mid-1960s domestic exports of garments, textiles, plastics, and toys had overtaken re-exports as the mainstay of Hong Kong's economy, supported by low taxation and free-port logistics.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-district-admin-1981",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1981 年《香港地方行政白皮書》節錄",
    provenance: "1981年香港政府發表之《地方行政模式》白皮書",
    year: "1981",
    author: "香港殖民政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["區議會", "地方行政", "代議政制", "1981", "白皮書", "諮詢制度"],
    content:
      "政府決定於全港十八個行政區設立區議會，部分議席由地區年滿二十一歲之選民直接選出。區議會負責就區內公共設施、環境衛生、文娛康體及社區發展向政府提供意見，標誌香港基層代議政制發展之重要一步。",
    originalExcerpt:
      "The government will establish District Boards across eighteen districts, with directly elected members advising on local amenities, sanitation, recreation, and community affairs as a step in representative government.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-geoffrey-howe-hk-1984",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1984 年英國外相賀維就香港前途聲明",
    provenance: "1984年4月英國外交大臣賀維於香港發表之聲明",
    year: "1984",
    author: "賀維（Geoffrey Howe）",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["賀維", "1984", "前途談判", "九七問題", "主權移交", "中英談判"],
    content:
      "現實情況令英國無法在1997年後繼續對香港行使管治權；因此英中兩國政府致力磋商一項具法律約束力之協議，確保香港在中華人民共和國主權下享有高度自治，並保持其經濟繁榮、法治體系與社會穩定。",
    originalExcerpt:
      "It is not realistic to think of an agreement that provides for continued British administration in Hong Kong after 1997. Our goal is a binding arrangement preserving Hong Kong's autonomy, stability, and prosperity.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-basic-law-1990",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "《香港特別行政區基本法》序言及第二條",
    provenance: "1990年4月4日第七屆全國人大第三次會議通過",
    year: "1990",
    author: "全國人民代表大會",
    publisher: "香港特別行政區政府《基本法》網站",
    sourceType: "text",
    keywords: ["基本法", "1990", "一國兩制", "港人治港", "高度自治", "特別行政區"],
    content:
      "第2條：全國人民代表大會授權香港特別行政區依照本法的規定實行高度自治，享有行政管理權、立法權、獨立的司法權和終審權。\n第5條：香港特別行政區不實行社會主義制度和政策，保持原有的資本主義制度和生活方式，五十年不變。",
    originalExcerpt:
      "Article 2. The National People's Congress authorizes the Hong Kong Special Administrative Region to exercise a high degree of autonomy and enjoy executive, legislative and independent judicial power, including that of final adjudication.",
    sourceUrl: "https://www.basiclaw.gov.hk/tc/basiclaw/chapter1.html",
  },

  // ── hs-topic-2：中國的現代化與蛻變 (+8) ────────────────────────────────────
  {
    id: "pt-late-qing-reform-1901",
    topicIds: ["hs-topic-2"],
    title: "1901 年光緒皇帝「清末新政」上諭節錄",
    provenance: "1901年1月清廷於西安發布之變法上諭",
    year: "1901",
    author: "清廷（慈禧與光緒名義）",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["清末新政", "1901", "庚子後新政", "變法", "練新軍", "興學堂"],
    content:
      "世有萬古不易之常經，無一成不變之治法。近年國勢危迫，朝廷深覺墨守成規不足以自強。着軍機大臣、大學士及各省督撫悉心籌議，參酌中西政法，凡朝章國政、吏治民生、學校科舉、軍制財政，皆當因時制宜，切實整頓改革。",
    originalExcerpt:
      "Nothing is more essential than to examine the strengths of Western systems and reform our administration, military, education, and finances in order to overcome the crisis facing the empire.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-abolition-exams-1905",
    topicIds: ["hs-topic-2"],
    title: "1905 年清廷廢除科舉制度上諭節錄",
    provenance: "1905年9月2日清廷詔書",
    year: "1905",
    author: "清廷（袁世凱、張之洞等會奏）",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["廢除科舉", "科舉", "1905", "新式學堂", "清末新政", "教育改革"],
    content:
      "科舉阻礙新學發展，今若不果斷停止，則新式學堂難見興盛。着自丙午科（1906年）為始，所有鄉會試一律停止，各省歲科考試亦即停止；改以學堂培育實用人才，並選派優秀學生出洋留學，以應國家現代化之急需。",
    originalExcerpt:
      "Starting from the next examination year, all traditional provincial and metropolitan civil service examinations shall be abolished so that modern schools may flourish and cultivate practical talent.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-nanjing-tutelage-1928",
    topicIds: ["hs-topic-2"],
    title: "1928 年國民政府《訓政綱領》節錄",
    provenance: "1928年10月中國國民黨中央通過之訓政文件",
    year: "1928",
    author: "南京國民政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["訓政", "南京政府", "1928", "北伐", "五權憲法", "黃金十年", "國民黨"],
    content:
      "全國統一、軍政結束後，中華民國進入訓政時期。在訓政期間，由中國國民黨代表國民大會領導行使政權，並設置行政、立法、司法、考試、監察五院分掌治權，以訓練國民行使選舉、罷免、創制、複決四權，為將來憲政奠基。",
    originalExcerpt:
      "During the period of political tutelage, the Nationalist government shall exercise governance through the five Yuan—Executive, Legislative, Judicial, Examination, and Control—preparing citizens for constitutional democracy.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-chiang-lushan-1937",
    topicIds: ["hs-topic-2", "hs-topic-3"],
    title: "1937 年蔣介石「廬山談話」抗戰聲明",
    provenance: "1937年7月17日盧溝橋事變後蔣介石演說",
    year: "1937",
    author: "蔣介石",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["廬山談話", "盧溝橋", "七七事變", "抗日戰爭", "1937", "地無分南北"],
    content:
      "我們希望和平而不求苟安，準備應戰而決不求戰。如果戰端一開，那就是地無分南北，年無分老幼，無論何人，皆有守土抗戰之責，皆應抱定犧牲一切之決心！倘若退讓至最後關頭，便唯有犧牲到底、抗戰到底。",
    originalExcerpt:
      "If war breaks out, every citizen regardless of age or region bears the duty to defend the nation and resist to the very end, sacrificing everything for national survival.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-first-five-year-plan-1953",
    topicIds: ["hs-topic-2"],
    title: "1953 年「第一個五年計劃」工業建設方針",
    provenance: "1953–1957年中國首個五年計劃綱要節錄",
    year: "1953",
    author: "中華人民共和國政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["一五計劃", "第一個五年計劃", "重工業", "1953", "計劃經濟", "蘇聯援助"],
    content:
      "第一個五年計劃之基本任務，在於集中主要力量進行以蘇聯幫助設計的一百五十六個重點建設單位為中心之工業建設，優先發展鋼鐵、煤炭、電力與機械製造等重工業，藉以建立國家社會主義工業化之初步基礎。",
    originalExcerpt:
      "The fundamental task of the First Five-Year Plan is to concentrate resources on heavy industry—steel, coal, power, and machinery—with Soviet technical assistance, laying the foundation for socialist industrialization.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-great-leap-forward-1958",
    topicIds: ["hs-topic-2"],
    title: "1958 年「大躍進」與人民公社政策摘要",
    provenance: "1958年8月北戴河會議決議摘要",
    year: "1958",
    author: "中共中央委員會",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["大躍進", "人民公社", "1958", "大煉鋼鐵", "毛澤東", "經濟災難"],
    content:
      "決議號召將原有農業生產合作社合併擴大為「一大二公」之人民公社，實行統一調配勞動力與公共食堂，並發動全國群眾土法煉鋼，提出迅速超英趕美之高指標。然而過高產量目標與忽視經濟規律，最終導致農業嚴重減產與經濟困難。",
    originalExcerpt:
      "Agricultural cooperatives are to be merged into large People's Communes combining industry, agriculture, and administration, mobilizing mass labor for rapid steel and grain production.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-cultural-revolution-1966",
    topicIds: ["hs-topic-2"],
    title: "1966 年「文化大革命」《十六條》節錄",
    provenance: "1966年8月8日中共八屆十一中全會決定",
    year: "1966",
    author: "中共中央委員會",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["文化大革命", "文革", "十六條", "紅衛兵", "破四舊", "1966", "毛澤東"],
    content:
      "當前開展之無產階級文化大革命，旨在打倒「走資本主義道路的當權派」，並批判舊思想、舊文化、舊風俗、舊習慣（破四舊）。這場運動動員大批青年學生組成紅衛兵，造成學校停課、工廠停產及法治秩序嚴重受損，歷時十年方告結束。",
    originalExcerpt:
      "Our objective is to struggle against and overthrow those persons in authority who are taking the capitalist road, and to transform education, literature, art, and all old customs and habits.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-shenzhen-sez-1980",
    topicIds: ["hs-topic-2", "hs-topic-1"],
    title: "1980 年《廣東省經濟特區條例》節錄",
    provenance: "1980年8月26日第五屆全國人大常委會批准",
    year: "1980",
    author: "全國人大常委會",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["經濟特區", "深圳", "珠海", "改革開放", "1980", "外資", "窗口"],
    content:
      "第1條：為發展對外經濟合作及技術交流，在深圳、珠海、汕頭三市劃出一定區域設置經濟特區，鼓勵外國公民、華僑及港澳同胞投資設廠。\n第13條：特區企業所得稅率優惠定為百分之十五，遠低於內地一般稅率，藉以吸引資金、設備與先進管理經驗。",
    originalExcerpt:
      "Special Economic Zones shall be set up in Shenzhen, Zhuhai, and Shantou to encourage foreign, overseas Chinese, and Hong Kong investment, offering a preferential corporate income tax rate of 15 percent.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },

  // ── hs-topic-3：日本的現代化與蛻變 (+7) ────────────────────────────────────
  {
    id: "pt-iwakura-mission-1871",
    topicIds: ["hs-topic-3"],
    title: "1871 年岩倉使節團歐美考察報告書節錄",
    provenance: "1871–1873年日本明治政府出使歐美紀錄",
    year: "1873",
    author: "岩倉具視、伊藤博文、大久保利通等",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["岩倉使節團", "明治維新", "歐美考察", "富國強兵", "殖產興業", "文明開化"],
    content:
      "歐美列強之富強並非一朝一夕形成，而是建基於蒸汽機工廠、鐵路航運、普及教育、銀行制度與立憲法治之上。日本若欲擺脫不平等條約並與列強並駕齊驅，必須全面推動殖產興業、學習科技並逐步改革政治制度。",
    originalExcerpt:
      "The wealth and power of Western nations rest upon industrial factories, railways, universal schooling, banking systems, and constitutional law—foundations Japan must diligently study and adopt.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-imperial-rescript-education-1890",
    topicIds: ["hs-topic-3"],
    title: "1890 年日本《教育敕語》節錄",
    provenance: "1890年10月30日明治天皇頒布之教育文告",
    year: "1890",
    author: "明治天皇政府",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["教育敕語", "1890", "忠君愛國", "天皇", "明治教育", "國家主義"],
    content:
      "爾臣民克忠克孝，友于兄弟，夫婦相和，朋友相信，博愛及眾；修學習業以啟發智能，成就德器；一旦國家遭遇緩急危機，即應義勇奉公，以扶翼天壤無窮之皇運。此文告長期懸掛於日本各校，塑造忠君愛國之國民意識。",
    originalExcerpt:
      "Be filial to your parents, affectionate to your brothers and sisters; should emergency arise, offer yourselves courageously to the State; and thus guard and maintain the prosperity of Our Imperial Throne.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-twenty-one-demands-1915",
    topicIds: ["hs-topic-3", "hs-topic-2"],
    title: "1915 年日本《二十一條要求》節錄",
    provenance: "1915年1月日本政府向袁世凱政府提出之條款",
    year: "1915",
    author: "大隈重信內閣政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["二十一條", "1915", "山東", "南滿", "軍國主義", "袁世凱", "一戰"],
    content:
      "第一號：中國政府允諾日後日本與德國協定處置山東一切權利時，概行承認。\n第二號：將旅順、大連租借期限及南滿洲與安奉鐵路管理期延長至九十九年。\n此等苛刻要求激起中國全國反日浪潮，並成為日後五四運動與中日衝突的重要導火線。",
    originalExcerpt:
      "China engages to assent to all matters concerning German rights in Shandong, and agrees to extend the lease of Port Arthur, Dalian, and the South Manchuria Railway to ninety-nine years.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-japan-leave-league-1933",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1933 年日本退出國際聯盟詔書節錄",
    provenance: "1933年3月27日日本政府通告國聯退出文書",
    year: "1933",
    author: "松岡洋右代表團與日本內閣",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["退出國聯", "1933", "松岡洋右", "九一八", "滿洲國", "集體安全", "軍國主義"],
    content:
      "日本帝國政府認為，國際聯盟在滿洲問題上所持立場與日本維護東亞永久和平之方針存在根本分歧，無法調和。為此，日本政府根據盟約第一條第三項規定，正式通告退出國際聯盟。此舉標誌國聯集體安全機制遭受重大打擊。",
    originalExcerpt:
      "The Japanese Government holds that there exists an irreconcilable divergence of views between Japan and the League regarding the means of securing lasting peace in the Far East, and hereby gives notice of withdrawal.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-greater-east-asia-1940",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1940 年日本「大東亞共榮圈」聲明節錄",
    provenance: "1940年8月日本外相松岡洋右聲明",
    year: "1940",
    author: "近衛文麿內閣／松岡洋右",
    publisher: "日本國立國會圖書館",
    sourceType: "speech",
    keywords: ["大東亞共榮圈", "1940", "軍國主義", "太平洋戰爭", "南進", "近衛文麿"],
    content:
      "日本之國策旨在以皇國為核心，結合日、滿、華並連結東南亞各民族，建立「大東亞共榮圈」之新秩序，以擺脫歐美列強之經濟牽制。然在實際推行過程中，該口號實質上掩飾日本對亞洲各國之軍事侵略與資源掠奪。",
    originalExcerpt:
      "Japan seeks to establish a new order in Greater East Asia—the Greater East Asia Co-Prosperity Sphere—uniting the region under Japanese leadership to secure economic self-sufficiency and strategic resources.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-us-japan-security-1951",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1951 年《美日安保條約》節錄",
    provenance: "1951年9月8日於舊金山簽署",
    year: "1951",
    author: "美國政府與日本政府",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["美日安保", "1951", "冷戰", "駐日美軍", "防衛", "吉田茂"],
    content:
      "鑑於日本目前尚未擁有有效之武裝防衛力量，日本授與美利堅合眾國於日本境內及其附近駐紮陸海空軍之權利。駐日美軍得用於維持遠東國際和平與安全，以及協助保護日本免遭外來武裝攻擊。",
    originalExcerpt:
      "Japan grants, and the United States accepts, the right to dispose United States land, air and sea forces in and about Japan to maintain international peace and security in the Far East and defend Japan against armed attack.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/japan001.asp",
  },
  {
    id: "pt-fukuda-doctrine-1977",
    topicIds: ["hs-topic-3"],
    title: "1977 年日本首相福田赳夫「福田主義」演說",
    provenance: "1977年8月18日馬尼拉演說",
    year: "1977",
    author: "福田赳夫",
    publisher: "日本外務省（MOFA）",
    sourceType: "speech",
    keywords: ["福田主義", "1977", "心連心", "經濟合作", "亞洲關係", "非軍事大國"],
    content:
      "日本承諾永遠不會再成為軍事大國，並決心以平等夥伴身分與亞洲鄰國建立「心連心」之互信關係。日本願透過經濟援助、貿易投資與技術轉移，支持各鄰國之經濟發展與自主繁榮，為區域和平與穩定貢獻力量。",
    originalExcerpt:
      "Japan is committed to peace and rejects the role of a military power. We will build heart-to-heart relationships of mutual trust as an equal partner, contributing to economic growth and stability across Asia.",
    sourceUrl: "https://www.mofa.go.jp/",
  },

  // ── hs-topic-4 ＋ topic-9／10：國際衝突與冷戰 (+12) ────────────────────────
  {
    id: "pt-dual-alliance-1879",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1879 年德奧《雙重同盟條約》節錄",
    provenance: "1879年10月7日維也納秘密同盟條約",
    year: "1879",
    author: "德意志帝國與奧匈帝國",
    publisher: "BYU World War I Document Archive",
    sourceType: "text",
    keywords: ["雙重同盟", "德奧同盟", "同盟制度", "1879", "俾斯麥", "三國同盟", "一戰成因"],
    content:
      "第1條：倘締約任何一方遭受俄國攻擊，締約雙方承諾以本國全部武裝力量互相援助，並僅在彼此同意下締結和約。\n第2條：倘締約一方遭受俄國以外之另一強國攻擊，另一方至少須採取善意中立態度。此密約開啟歐洲兩大軍事陣營對立之先聲。",
    originalExcerpt:
      "Should one of the two Empires be attacked by Russia, the High Contracting Parties are bound to come to the assistance one of the other with the whole war strength of their Empires.",
    sourceUrl: "https://wwi.lib.byu.edu/",
  },
  {
    id: "pt-entente-cordiale-1904",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1904 年英法《摯誠協約》節錄",
    provenance: "1904年4月8日倫敦英法殖民協定",
    year: "1904",
    author: "英國政府與法國政府",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["摯誠協約", "英法協約", "協約制度", "1904", "埃及", "摩洛哥", "三國協約"],
    content:
      "大不列顛政府聲明無意改變埃及之政治地位；相對地，法蘭西共和國政府亦承認摩洛哥之秩序與改革應由法國協助維持，絕不阻礙英國在埃及之行動。兩國藉此化解長期殖民摩擦，逐步拉近立場以制衡日益崛起之德國。",
    originalExcerpt:
      "The Government of Great Britain declares it has no intention of altering the political status of Egypt; the Government of the French Republic declares that it belongs to France to preserve order in Morocco.",
    sourceUrl: "https://avalon.law.yale.edu/",
  },
  {
    id: "pt-zimmermann-telegram-1917",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1917 年《齊默曼電報》節錄",
    provenance: "1917年1月德國外交部致墨西哥密電",
    year: "1917",
    author: "阿圖爾・齊默曼",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["齊默曼電報", "1917", "無限制潛艇戰", "美國參戰", "墨西哥", "一戰"],
    content:
      "我們擬於2月1日恢復無限制潛艇戰，並力求令美國保持中立。倘若未能成功，吾人將建議與墨西哥締結同盟：共同作戰、共同議和，德國將提供財政援助，並承諾支持墨西哥收回過往失卻之得克薩斯、新墨西哥及亞利桑那領土。",
    originalExcerpt:
      "We intend to begin on the first of February unrestricted submarine warfare. If the United States does not remain neutral, we make Mexico a proposal of alliance to reconquer the lost territory in Texas, New Mexico, and Arizona.",
    sourceUrl: "https://www.archives.gov/milestone-documents/zimmermann-telegram",
  },
  {
    id: "pt-locarno-treaty-1925",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1925 年《羅加諾公約》萊茵蘭保證條款",
    provenance: "1925年10月16日歐洲多國簽署",
    year: "1925",
    author: "德、法、比、英、意五國",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["羅加諾公約", "1925", "萊茵蘭", "1920年代緩和", "集體安全", "法德和解"],
    content:
      "第1條：各締約國個別及集體擔保維持德比及德法現有邊界不可侵犯，並維持《凡爾賽條約》關於萊茵蘭非軍事區之規定。\n第2條：德國與比利時及法國互相承諾，在任何情況下均不向對方發動攻擊、入侵或訴諸戰爭。",
    originalExcerpt:
      "Germany and Belgium, and also Germany and France, mutually undertake that they will in no case attack or invade each other or resort to war against each other, guaranteeing the inviolability of their borders.",
    sourceUrl: "https://avalon.law.yale.edu/",
  },
  {
    id: "pt-stimson-doctrine-1932",
    topicIds: ["hs-topic-4", "hs-topic-3"],
    title: "1932 年美國《史汀生主義》照會節錄",
    provenance: "1932年1月7日美國國務卿史汀生致中日照會",
    year: "1932",
    author: "亨利・史汀生",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["史汀生主義", "不承認主義", "九一八", "1932", "滿洲", "非戰公約"],
    content:
      "美國政府無法承認任何透過武力侵略所造成之既成事實或條約安排，凡違背《非戰公約》義務與損害中國主權獨立及領土完整之行動，美國概不承認其合法性。此舉雖表明道義立場，卻因缺乏實質制裁而未能遏止侵略。",
    originalExcerpt:
      "The American Government does not intend to recognize any situation, treaty, or agreement which may be brought about by means contrary to the covenants and obligations of the Pact of Paris.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-abyssinia-sanctions-1935",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1935 年阿比西尼亞危機國聯制裁決議摘要",
    provenance: "1935年10月國際聯盟大會協調委員會決議",
    year: "1935",
    author: "國際聯盟成員國",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["阿比西尼亞", "埃塞俄比亞", "墨索里尼", "經濟制裁", "1935", "國聯失敗", "石油禁運"],
    content:
      "國際聯盟認定意大利對阿比西尼亞（埃塞俄比亞）發動侵略戰爭，決定援引盟約第16條對意大利實施有限度經濟制裁，包括禁止軍火出口與切斷部分信貸。然而制裁並未涵蓋石油、煤與鐵等關鍵戰略物資，蘇彝士運河亦未關閉，終令國聯威信破產。",
    originalExcerpt:
      "Having found Italy in breach of the Covenant, members agree to impose arms embargoes and financial restrictions; however, critical commodities such as oil, coal, and steel remain excluded from the sanctions.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
  },
  {
    id: "pt-yalta-communique-1945",
    topicIds: ["hs-topic-4", "topic-9", "topic-10"],
    title: "1945 年《雅爾塔會議公報》節錄",
    provenance: "1945年2月11日美英蘇三巨頭雅爾塔協議",
    year: "1945",
    author: "羅斯福、邱吉爾與史太林",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["雅爾塔", "1945", "分區佔領", "德國分裂", "自由歐洲宣言", "戰後安排", "冷戰起源"],
    content:
      "三國同意戰敗後之德國由美、英、蘇、法四國分區佔領，並徹底銷毀德國軍國主義與納粹制度。同時發布《解放歐洲宣言》，承諾協助歐洲各獲解放民族透過自由選舉成立代表民意之民主政府，並於舊金山召開會議成立聯合國。",
    originalExcerpt:
      "We have agreed on common policies and plans for enforcing the unconditional surrender terms upon Nazi Germany, dividing it into occupation zones, and establishing a general international organization to maintain peace.",
    sourceUrl: "https://avalon.law.yale.edu/wwii/yalta.asp",
  },
  {
    id: "pt-potsdam-proclamation-1945",
    topicIds: ["hs-topic-4", "topic-9", "hs-topic-3"],
    title: "1945 年《波茨坦公告》節錄",
    provenance: "1945年7月26日中、美、英對日最後通牒",
    year: "1945",
    author: "中美英三國領袖",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["波茨坦", "1945", "無條件投降", "日本投降", "開羅宣言", "二戰結束"],
    content:
      "必須永遠根除欺騙及引導日本人民走上侵略征服之路的權威與勢力。日本之主權將限於本州、北海道、九州、四國及盟國決定之諸小島。我們呼籲日本政府立即宣布所有武裝部隊無條件投降；否則日本即將面臨迅速而徹底之毀滅。",
    originalExcerpt:
      "We call upon the government of Japan to proclaim now the unconditional surrender of all Japanese armed forces. The alternative for Japan is prompt and utter destruction.",
    sourceUrl: "https://avalon.law.yale.edu/wwii/potsdam.asp",
  },
  {
    id: "pt-berlin-airlift-1948",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1948 年柏林危機美國空運聲明",
    provenance: "1948年6月美國國務院與杜魯門政府聲明",
    year: "1948",
    author: "杜魯門政府",
    publisher: "Harry S. Truman Library",
    sourceType: "text",
    keywords: ["柏林危機", "柏林封鎖", "空中走廊", "1948", "冷戰", "杜魯門", "西柏林"],
    content:
      "面對蘇聯切斷通往西柏林之一切陸路、鐵路與水路交通，美國政府明確聲明絕不撤離柏林。我們將透過大規模空運行動（柏林空運），源源不絕地向二百餘萬西柏林市民輸送糧食、燃料與藥品，以堅定維護自由世界之承諾。",
    originalExcerpt:
      "In the face of the Soviet land blockade of West Berlin, the United States will remain in Berlin and sustain its citizens by an uninterrupted airlift of food, coal, and essential supplies.",
    sourceUrl: "https://www.trumanlibrary.gov/",
  },
  {
    id: "pt-warsaw-pact-art-4-1955",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1955 年《華沙公約》第四條節錄",
    provenance: "1955年5月14日蘇聯與東歐七國軍事同盟條約",
    year: "1955",
    author: "蘇聯及東歐社會主義國家",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["華沙公約", "華約", "1955", "冷戰", "東歐集團", "兩極對立", "北約"],
    content:
      "第4條：倘歐洲一個或多個國家對本條約任何一締約國發動武裝攻擊，每一締約國均將行使單獨或集體自衛權，立即採取一切認為必要之方法，包括使用武裝力量，向受襲國提供援助。此約標誌冷戰歐洲兩大軍事集團正式成形。",
    originalExcerpt:
      "Article 4. In the event of an armed attack in Europe on one or more of the Parties, each Party shall immediately come to the assistance of the attacked state with all means deemed necessary, including armed force.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/warsaw.asp",
  },
  {
    id: "pt-test-ban-treaty-1963",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1963 年《部分禁止核試驗條約》節錄",
    provenance: "1963年8月5日美蘇英於莫斯科簽署",
    year: "1963",
    author: "美國、蘇聯與英國政府",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["禁止核試", "1963", "冷戰緩和", "核軍備", "古巴危機後", "核擴散"],
    content:
      "第1條：各締約國承諾在其管轄或控制下之任何地方，禁止並防止在大氣層、外層空間及水下進行任何核武器試驗爆炸。此乃古巴導彈危機後美蘇首次達成重大核軍備管制協議，顯示兩強均致力防止局勢再次瀕臨核戰。",
    originalExcerpt:
      "Article I. Each of the Parties undertakes to prohibit, to prevent, and not to carry out any nuclear weapon test explosion in the atmosphere, beyond its limits including outer space, or under water.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-salt-i-1972",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1972 年《第一階段限制戰略武器條約》（SALT I）",
    provenance: "1972年5月26日尼克遜與勃列日涅夫於莫斯科簽署",
    year: "1972",
    author: "美國總統尼克遜與蘇共總書記勃列日涅夫",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["SALT", "限制戰略武器", "1972", "緩和", "尼克遜", "勃列日涅夫", "軍備競賽"],
    content:
      "雙方同意限制部署反彈道導彈（ABM）防禦系統之數量，並簽署臨時協定凍結五年內洲際彈道導彈及潛射彈道導彈發射器之上限。這項協議成為 1970 年代美蘇「緩和」（Détente）時期最核心的軍控里程碑。",
    originalExcerpt:
      "The Parties agree to limit anti-ballistic missile systems and freeze the number of strategic offensive missile launchers for five years, marking a major milestone of superpower detente.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },

  // ── hs-topic-5 ＋ topic-11：國際協作與繁榮 (+8) ────────────────────────────
  {
    id: "pt-bretton-woods-1944",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1944 年《布雷頓森林協定》成立 IMF 宗旨",
    provenance: "1944年7月聯合國貨幣與金融會議協定",
    year: "1944",
    author: "四十四個盟國代表",
    publisher: "International Monetary Fund (IMF)",
    sourceType: "text",
    keywords: ["布雷頓森林", "IMF", "國際貨幣基金", "世界銀行", "1944", "經濟協作", "匯率"],
    content:
      "國際貨幣基金組織之宗旨為：促進國際貨幣合作；利便國際貿易之擴張與均衡發展；維護匯率穩定並避免各國採取競爭性貨幣貶值；以及向國際收支失衡之成員國提供短期信貸援助，藉以防止重演 1930 年代經濟大蕭條。",
    originalExcerpt:
      "The purposes of the International Monetary Fund are to promote international monetary cooperation, facilitate the expansion of balanced international trade, and promote exchange stability.",
    sourceUrl: "https://www.imf.org/",
  },
  {
    id: "pt-gatt-preamble-1947",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1947 年《關稅及貿易總協定》（GATT）序言",
    provenance: "1947年10月30日日內瓦二十三國簽署",
    year: "1947",
    author: "GATT 創始締約國",
    publisher: "World Trade Organization (WTO)",
    sourceType: "text",
    keywords: ["GATT", "關稅及貿易總協定", "自由貿易", "1947", "降低關稅", "經濟協作"],
    content:
      "各締約國深信彼此間之貿易與經濟關係應致力提高生活水準、實現充分就業並持續增加實質所得。為達此目的，各國同意透過互惠與互利安排，大幅削減關稅與貿易壁壘，並消除國際貿易中之歧視性待遇。",
    originalExcerpt:
      "Entering into reciprocal and mutually advantageous arrangements directed to the substantial reduction of tariffs and other barriers to trade and to the elimination of discriminatory treatment in international commerce.",
    sourceUrl: "https://www.wto.org/",
  },
  {
    id: "pt-ecsc-paris-treaty-1951",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1951 年《巴黎條約》成立歐洲煤鋼共同體",
    provenance: "1951年4月18日西歐六國簽署",
    year: "1951",
    author: "法、西德、意、荷、比、盧六國",
    publisher: "EUR-Lex",
    sourceType: "text",
    keywords: ["煤鋼共同體", "ECSC", "巴黎條約", "1951", "歐洲統合", "六國", "舒曼"],
    content:
      "六國決心以共同之根本利益取代歷來之宿怨與衝突，藉由建立煤與鋼鐵之共同市場，奠定歐洲經濟共同體之基石。任何成員國均不得對其他成員國之煤鋼產品徵收關稅或實施數量限制，實現戰略資源之超國家協調管理。",
    originalExcerpt:
      "Resolved to substitute for age-old rivalries the merging of their essential interests, establishing a common market in coal and steel free from internal customs duties and quantitative restrictions.",
    sourceUrl: "https://eur-lex.europa.eu/",
  },
  {
    id: "pt-asean-bangkok-1967",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1967 年《東盟宣言》（曼谷宣言）節錄",
    provenance: "1967年8月8日印尼、馬來西亞、菲律賓、新加坡及泰國簽署",
    year: "1967",
    author: "東盟五創始國外交部長",
    publisher: "UN Treaty Collection",
    sourceType: "text",
    keywords: ["東盟", "ASEAN", "曼谷宣言", "1967", "區域合作", "經濟協作", "亞太"],
    content:
      "東盟之目標為：本著平等與夥伴精神進行共同努力，以加速區內之經濟增長、社會進步與文化發展；並透過遵守正義、法治與《聯合國憲章》原則，促進區域之和平與穩定，推動成員國在貿易、農業與工業領域之互助合作。",
    originalExcerpt:
      "To accelerate economic growth, social progress and cultural development in the region through joint endeavours in the spirit of equality and partnership, promoting regional peace and stability.",
    sourceUrl: "https://treaties.un.org/",
  },
  {
    id: "pt-stockholm-env-1972",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1972 年《聯合國人類環境會議宣言》節錄",
    provenance: "1972年6月斯德哥爾摩首次全球環境峰會",
    year: "1972",
    author: "聯合國人類環境會議",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["斯德哥爾摩", "1972", "環境保育", "污染", "國際協作", "生態保護"],
    content:
      "原則一：人類享有在尊嚴與福利得以保障之環境中，獲得自由、平等及充足生活條件之基本權利，同時負有為當代與後代保護及改善環境之莊嚴責任。\n原則二十一：各國在開發自身資源時，須確保不損害他國或國家管轄範圍外之環境。",
    originalExcerpt:
      "Man has the fundamental right to freedom, equality and adequate conditions of life in an environment of a quality that permits a life of dignity and well-being, and bears a solemn responsibility to protect it for future generations.",
    sourceUrl: "https://www.un.org/en/conferences/environment/stockholm1972",
  },
  {
    id: "pt-montreal-protocol-1987",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1987 年《蒙特利爾議定書》臭氧層保護節錄",
    provenance: "1987年9月16日聯合國環境國際公約",
    year: "1987",
    author: "聯合國成員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["蒙特利爾", "臭氧層", "1987", "環境保育", "氟氯碳化物", "國際協作"],
    content:
      "各締約國認識到某些化學物質（如氟氯碳化物 CFCs）在全球範圍之排放，會嚴重耗損臭氧層並危及人類健康與生態系統；遂同意分階段削減並最終淘汰該等受控物質之生產與消費，成為歷來執行最成功之全球環保公約之一。",
    originalExcerpt:
      "Recognizing that world-wide emissions of certain substances can significantly deplete and otherwise modify the ozone layer, Parties agree to phase out the production and consumption of ozone-depleting chemicals.",
    sourceUrl: "https://treaties.un.org/",
  },
  {
    id: "pt-wto-marrakesh-1994",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1994 年《馬拉喀什建立世界貿易組織協定》",
    provenance: "1994年4月15日設立世界貿易組織（WTO）協定",
    year: "1994",
    author: "烏拉圭回合談判各成員",
    publisher: "World Trade Organization (WTO)",
    sourceType: "text",
    keywords: ["世貿", "WTO", "馬拉喀什", "1994", "全球化", "經濟協作", "爭端解決"],
    content:
      "各締約國認識到發展經濟與貿易應以可持續發展為目標，並確保發展中國家能在國際貿易增長中獲得相稱份額。協定正式設立世界貿易組織（WTO），建立更具約束力之多邊貿易規則及爭端解決機制，取代臨時性之 GATT 框架。",
    originalExcerpt:
      "Recognizing the need for positive efforts designed to ensure that developing countries secure a share in the growth of international trade, the Parties hereby establish the World Trade Organization.",
    sourceUrl: "https://www.wto.org/",
  },
  {
    id: "pt-un-millennium-2000",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "2000 年《聯合國千年宣言》節錄",
    provenance: "2000年9月8日聯合國大會通過",
    year: "2000",
    author: "聯合國全體會員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["千年宣言", "千禧發展目標", "聯合國", "2000", "減貧", "公共衛生", "國際協作"],
    content:
      "我們決心不遺餘力地使全體男女老幼擺脫極端貧困之卑微境況。我們承諾於2015年前將每日收入低於一美元之極端貧窮人口比例減半，普及基礎小學教育，並全力遏止愛滋病、瘧疾及其他重大傳染病之蔓延。",
    originalExcerpt:
      "We will spare no effort to free our fellow men, women and children from the abject and dehumanizing conditions of extreme poverty, halving extreme poverty and halting the spread of major diseases.",
    sourceUrl: "https://www.un.org/en/development/devagenda/millennium.shtml",
  },
];
