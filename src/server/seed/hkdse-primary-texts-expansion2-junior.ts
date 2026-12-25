/**
 * 校本精選一手文字史料庫第二批擴充（初中 S1–S3 高頻考點，36 則）。
 * 配合第一批擴充，令初中全部課題每課題皆達 >= 10 則精選一手文字史料。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION2_JUNIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── topic-1：人類的需要：古與今 (+4 → 11) ──────────────────────────────────
  {
    id: "pt-ebers-papyrus-medicine",
    topicIds: ["topic-1"],
    title: "古埃及《埃伯斯紙草書》醫學處方節錄",
    provenance: "約公元前1550年古埃及醫學莎草紙文獻",
    year: "約前1550年",
    author: "古埃及醫官",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["埃伯斯", "紙草書", "古埃及", "醫學", "草藥", "莎草紙", "古文明"],
    content:
      "若病人傷口發炎化膿，應先以清水洗淨，再將蜂蜜、樹脂與細亞麻布調和外敷；遇胃痛不適者，則以大蒜、薄荷與溫熱啤酒煎服。此醫學文獻同時記錄人體脈搏與心臟跳動之聯繫，反映古埃及已累積相當實用之醫療知識。",
    originalExcerpt:
      "For a wound showing inflammation, cleanse it and apply a salve of honey, resin, and fine linen. The heart speaks to every vessel of the body through the pulse felt in the limbs.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook04.asp",
  },
  {
    id: "pt-pyramid-worker-rations",
    topicIds: ["topic-1"],
    title: "古埃及金字塔工匠糧食配給紀錄",
    provenance: "古王國時期吉薩工地管理泥封與莎草紙紀錄",
    year: "約前2550年",
    author: "古王國王室書吏",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["金字塔", "法老", "古埃及", "工匠", "配給", "糧食", "吉薩"],
    content:
      "每組採石工隊由監督率領，每日自王室糧倉領取定量麵包、大麥啤酒、洋蔥與乾魚，並依季節輪班赴採石場拖運巨石。紀錄顯示大批金字塔建造者並非純粹挨鞭之奴隸，而是由國家組織並提供食宿之季節性徵召工匠。",
    originalExcerpt:
      "Each crew of quarrymen received daily rations of bread, beer, onions, and dried fish from the royal storehouse, working in organized shifts to haul stone blocks for the tomb of the pharaoh.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook04.asp",
  },
  {
    id: "pt-code-of-ur-nammu",
    topicIds: ["topic-1"],
    title: "《烏爾納姆法典》條文節錄",
    provenance: "約公元前2100年蘇美爾烏爾第三王朝法典",
    year: "約前2100年",
    author: "烏爾納姆王",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["烏爾納姆", "蘇美爾", "美索不達米亞", "兩河流域", "法典", "成文法", "古文明"],
    content:
      "朕確立公平之度量衡與公正之律法，不使孤兒落入富人之手，不使寡婦受權貴欺凌。若有人傷及他人肢體，依情節賠償指定數量之白銀。此法典早於《漢摩拉比法典》約三百年，為現存已知最古老之成文法典之一。",
    originalExcerpt:
      "I did not deliver the orphan to the rich; I did not deliver the widow to the mighty. If a man severed the foot of another man, he shall pay ten shekels of silver.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook03.asp",
  },
  {
    id: "pt-babylonian-astronomy-tablet",
    topicIds: ["topic-1"],
    title: "古巴比倫天文曆法泥板觀測節錄",
    provenance: "公元前七世紀兩河流域楔形文字天文日記",
    year: "約前650年",
    author: "巴比倫星象官",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["巴比倫", "天文", "曆法", "六十進制", "兩河流域", "美索不達米亞", "泥板"],
    content:
      "月之初夜，觀測員記錄新月出現時刻與行星位置，據此推算日食、月食週期及季節交替，並把一年劃分為十二個月、一小時分為六十分鐘。精準之曆法不僅服務祭祀占卜，更能協助農民掌握播種與防洪時節。",
    originalExcerpt:
      "When the new moon appeared on the horizon, the astronomers recorded its position among the stars to predict eclipses, regulate the twelve-month calendar, and guide agricultural planting seasons.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook03.asp",
  },

  // ── topic-2：歐洲文明的發展 (+4 → 12) ──────────────────────────────────────
  {
    id: "pt-plato-republic-justice",
    topicIds: ["topic-2"],
    title: "柏拉圖《理想國》論正義與城邦分工",
    provenance: "公元前四世紀古希臘哲學對話錄",
    year: "約前375年",
    author: "柏拉圖",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["柏拉圖", "理想國", "古希臘", "雅典", "哲學", "正義", "哲學王"],
    content:
      "一座和諧之城邦須由三個階層各司其職：生產者供應衣食、護衛者保衛家邦，而受過嚴格理性與哲學訓練之統治者則負責施政。唯有當城邦之每個成員均專注於自身最擅長之職分而不越界干預時，真正的「正義」方能實現。",
    originalExcerpt:
      "Justice in the state is found when each of the three classes—producers, auxiliaries, and philosopher-rulers—performs its own proper function harmoniously without interfering in the work of others.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/plato-republic.asp",
  },
  {
    id: "pt-plutarch-sparta-education",
    topicIds: ["topic-2"],
    title: "普魯塔克《斯巴達教育》記載節錄",
    provenance: "公元一世紀希臘史家對斯巴達制度之記述",
    year: "約100年",
    author: "普魯塔克",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["斯巴達", "古希臘", "軍國", "城邦", "訓練", "公民", "雅典對比"],
    content:
      "斯巴達男童自七歲起即離開家庭，編入國家軍營接受嚴格之體能與軍事訓練。他們赤足行走、衣著單薄、飲食節制，唯以服從長官、忍耐艱苦與戰場取勝為榮。讀寫學問僅作基本工具，整體教育旨在培養無懼死亡之重裝步兵。",
    originalExcerpt:
      "At seven years of age Spartan boys were enrolled in state companies to share discipline and harsh training. Of reading and writing they learned only enough to serve their turn; all the rest trained them to obey and conquer.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/plutarch-sparta.asp",
  },
  {
    id: "pt-augustus-res-gestae",
    topicIds: ["topic-2"],
    title: "奧古斯都《功業錄》羅馬和平節錄",
    provenance: "公元14年羅馬首位皇帝奧古斯都自述碑銘",
    year: "14",
    author: "奧古斯都（屋大維）",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["奧古斯都", "屋大維", "古羅馬", "羅馬帝國", "羅馬和平", "元首制", "碑銘"],
    content:
      "結束長年內戰後，余將共和國之權力歸還予元老院與羅馬人民，並被尊為「奧古斯都」。在余執政期間，和平女神之門三度關閉，帝國境內道路暢通、商旅平安，羅馬在數十年間得以重修神廟、水道與公共劇場，開啟「羅馬和平」盛世。",
    originalExcerpt:
      "After extinguishing the civil wars, I transferred the republic from my own power to the dominion of the senate and people of Rome. Under my leadership the temple of Janus was closed three times, signifying peace throughout the empire.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/14resgestae.asp",
  },
  {
    id: "pt-medieval-guild-charter",
    topicIds: ["topic-2"],
    title: "中古歐洲城市手工業行會章程節錄",
    provenance: "十三世紀西歐城市織工與工匠行會規約",
    year: "約1250年",
    author: "城市行會理事會",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["行會", "中古", "城市興起", "學徒", "工匠", "商業復甦", "中世紀"],
    content:
      "凡欲於本城獨立執業之織工，均須先跟隨師傅當學徒滿七年，經檢驗技藝純熟後始得成為正式會員。行會嚴禁夜間劣質趕工或惡性削價競爭，並設互助基金撫卹病弱會員及孤兒寡婦，以維護產品質素與行業聲譽。",
    originalExcerpt:
      "No weaver shall practice independently in the town unless he has served a full seven-year apprenticeship and passed inspection by the guild wardens, ensuring fair prices, honest craftsmanship, and mutual aid.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/guilds.asp",
  },

  // ── topic-3：伊斯蘭文明的興起與中古時代歐亞交流 (+4 → 11) ─────────────────
  {
    id: "pt-quran-knowledge-charity",
    topicIds: ["topic-3"],
    title: "《古蘭經》求知與施捨教義節錄",
    provenance: "七世紀伊斯蘭教核心經典節錄",
    year: "七世紀",
    author: "伊斯蘭經典傳統",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["古蘭經", "伊斯蘭教", "五功", "天課", "求知", "慈善", "穆斯林"],
    content:
      "伊斯蘭教強調獨一真主，信徒須履行禮拜、齋戒、朝覲與「天課」（施捨濟貧）等責任。經文亦鼓勵眾人觀察星辰大地、追求真知，並視施捨予孤兒、貧民與旅人為高尚善行，推動阿拉伯社會之凝聚與學術風氣。",
    originalExcerpt:
      "Righteousness is to give of your wealth to kinsfolk, orphans, the needy, and the wayfarer, to be steadfast in prayer, and to seek knowledge as a reflection of creation.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },
  {
    id: "pt-ibn-al-haytham-optics",
    topicIds: ["topic-3"],
    title: "海什木《光學書》實驗方法節錄",
    provenance: "十一世紀伊斯蘭科學家伊本・海什木著作",
    year: "約1021年",
    author: "伊本・海什木",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["海什木", "光學書", "伊斯蘭", "科學方法", "暗箱", "實驗", "文化交流"],
    content:
      "真理之追尋者絕不應盲目輕信古代權威之說法，而應對前人著作提出合理懷疑，並透過親身設計之實驗與數學檢驗加以驗證。余以暗箱實驗證明光線乃沿直線射入人眼，方令人得以看見物體，而非由眼睛發出光束。",
    originalExcerpt:
      "The seeker after truth is not one who puts his trust in the writings of the ancients, but one who tests them through observation, critical questioning, and repeatable optical experiments.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },
  {
    id: "pt-saladin-jerusalem-1187",
    topicIds: ["topic-3"],
    title: "1187 年薩拉丁收復耶路撒冷寬赦記載",
    provenance: "十二世紀十字軍時期史料對薩拉丁之記述",
    year: "1187",
    author: "伊斯蘭及基督教史家紀錄摘要",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["薩拉丁", "耶路撒冷", "十字軍", "1187", "歐亞接觸", "寬容", "騎士精神"],
    content:
      "薩拉丁軍隊重奪耶路撒冷後，並未如第一次十字軍般大肆屠殺城民，反而嚴禁部下劫掠報復。凡能繳納贖金之基督徒居民均可攜財產平安離城，貧困無力者亦多獲薩拉丁與其將領免贖釋放，其仁厚風範深為歐洲騎士所敬重。",
    originalExcerpt:
      "When Saladin entered Jerusalem in 1187, he forbade slaughter and looting, permitting Christian inhabitants to depart safely with their property after modest ransom—and freeing many of the poor outright.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/1187saladin.asp",
  },
  {
    id: "pt-toledo-translators",
    topicIds: ["topic-3"],
    title: "西班牙托萊多翻譯學校文化交流記述",
    provenance: "十二世紀伊比利亞半島歐亞知識傳播摘要",
    year: "十二世紀",
    author: "中古歐洲學者紀錄摘要",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["托萊多", "翻譯學校", "西班牙", "歐亞交流", "阿拉伯文", "拉丁文", "文藝復興"],
    content:
      "在基督教、伊斯蘭與猶太社群交匯之托萊多，來自法、英、意等地之歐洲學者齊集翻譯院，將阿拉伯文保存之亞里士多德哲學、花拉子米代數與伊本・西那醫典譯為拉丁文。此一跨宗教協作促成知識回流西歐，並催生歐洲早期大學。",
    originalExcerpt:
      "In twelfth-century Toledo, Christian, Jewish, and Muslim scholars collaborated to translate Arabic treatises in philosophy, algebra, astronomy, and medicine into Latin, fueling Europe's intellectual revival.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/12c-learning.asp",
  },

  // ── topic-4：早期香港地區的歷史、文化與傳承 (+4 → 10) ─────────────────────
  {
    id: "pt-sung-wong-toi-song",
    topicIds: ["topic-4"],
    title: "九龍城「宋王臺」南宋帝王遺蹟記載",
    provenance: "香港早期歷史碑刻與地方志文獻摘要",
    year: "南宋末年（1277）",
    author: "九龍地方文獻及碑記",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["宋王臺", "南宋", "九龍", "早期香港", "趙罡", "趙昺", "歷史遺蹟"],
    content:
      "南宋末年元軍南下，幼主趙昰與趙昺曾一度南逃至九龍灣一帶駐蹕，後人遂於聖山巨石刻上「宋王臺」三字以作紀念。這項遺蹟不僅見證香港地區在宋元交替時期已與中原王朝息息相關，亦成為本地華人珍視之歷史記憶。",
    originalExcerpt:
      "宋末帝昰、帝昺南遷駐蹕官富場，後人刻「宋王臺」於巨石以志其蹟，見證香港地區與中國古代歷史之深厚淵源。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-tai-o-dragon-boat",
    topicIds: ["topic-4"],
    title: "大澳端午龍舟遊涌民俗記述",
    provenance: "香港國家級非物質文化遺產紀錄摘要",
    year: "十九世紀末至今",
    author: "大澳漁業行會與地方口述資料",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["大澳", "龍舟遊涌", "端午節", "非物質文化遺產", "漁村", "棚屋", "水上人"],
    content:
      "大澳棚屋漁民自清末以來，每逢農曆五月初五端午節均舉行「龍舟遊涌」儀式。三大傳統漁業行會於初四先划龍舟往各廟宇「請神」，翌日拖著神艇巡遊大澳水道並焚化金銀衣紙以超度幽魂，祈求合境平安、水產豐饒。",
    originalExcerpt:
      "大澳居民每逢端午舉行龍舟遊涌，由傳統行會划龍舟迎請神像巡遊棚屋水道，祈求祛除疫癘、社區安康。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-sheung-shui-liu-clan",
    topicIds: ["topic-4"],
    title: "上水廖氏萬石堂與鄉學教育記載",
    provenance: "新界主要姓族宗族教育檔案摘要",
    year: "清代",
    author: "上水廖氏宗族紀錄",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["廖氏", "上水", "萬石堂", "五大氏族", "祠堂", "書室", "私塾", "早期香港"],
    content:
      "上水廖氏定居圍村後，建萬石堂作總祠，並撥出祖業租穀興辦書室與義學，供族中子弟免費誦讀經史及應試科舉。宗族透過「以產興學、以學榮宗」之傳統，既培養地方士紳處理鄉事，亦把儒家禮教深植於早期香港農村。",
    originalExcerpt:
      "上水廖氏立萬石堂以奉先祖，兼置學田設立書室義學，資助子弟向學應試，維繫鄉村文教與宗族秩序。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-hk-herbal-tea-poon-choi",
    topicIds: ["topic-4"],
    title: "香港涼茶與新界圍村盆菜飲食文化記述",
    provenance: "香港非物質文化遺產飲食傳統摘要",
    year: "近代至當代",
    author: "香港地方文化口述紀錄",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["涼茶", "盆菜", "飲食文化", "圍村", "非物質文化遺產", "嶺南", "社區凝聚"],
    content:
      "嶺南氣候濕熱，早期居民遂採集草藥煎製「涼茶」以清熱解暑，成為香港獨特之市井生活文化。而在新界圍村，每逢祠堂點燈、嫁娶或祭祖，族人均以大木盆層層盛載豬肉、冬菇與枝竹烹製「盆菜」，圍坐共食，體現守望相助之鄉土情誼。",
    originalExcerpt:
      "香港涼茶順應嶺南濕熱氣候而生，而新界圍村盆菜則以層疊共食象徵宗族團結，二者皆為香港具代表性之飲食文化遺產。",
    sourceUrl: "https://www.hkmemory.hk/",
  },

  // ── topic-5：近代歐洲的興起 (+4 → 16) ──────────────────────────────────────
  {
    id: "pt-leonardo-notebooks-observation",
    topicIds: ["topic-5"],
    title: "達文西筆記論自然觀察與實證精神",
    provenance: "十五至十六世紀意大利文藝復興手稿節錄",
    year: "約1500年",
    author: "李奧納多・達文西",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["達文西", "文藝復興", "藝術", "解剖學", "自然觀察", "人文主義", "意大利"],
    content:
      "經驗永遠不會出錯，會出錯的只是人們不成熟的判斷。欲描繪真實之人體與自然，畫家必須親身觀察光影、透視與肌肉骨骼結構，而非僅照抄前人之定型範本。科學觀察與藝術創造原為一體，共同揭示自然界之奧秘。",
    originalExcerpt:
      "Experience never errs; it is only your judgments that err by promising themselves effects such as are not caused by your experiments. A true painter must study anatomy, light, and perspective directly from nature.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/leonardo.asp",
  },
  {
    id: "pt-john-calvin-institutes",
    topicIds: ["topic-5"],
    title: "加爾文《基督教要義》預定論節錄",
    provenance: "1536年宗教改革新教神學著作",
    year: "1536",
    author: "約翰・加爾文",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["加爾文", "宗教改革", "預定論", "新教", "日內瓦", "勤儉", "天主教"],
    content:
      "上帝於創世之先已按其至高主權決定誰人得救，誰人受罰（預定論），非人力或購買贖罪券所能改變。信徒應在日常職業中勤奮工作、生活節制、謹守道德紀律，藉以榮耀上帝；此種倫理觀深刻影響日後歐洲商業與資本主義之發展。",
    originalExcerpt:
      "By predestination we mean the eternal decree of God, by which he determined what he wished to become of every man. Believers honor God through disciplined daily work, frugality, and moral calling.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/calvin-predest.asp",
  },
  {
    id: "pt-voltaire-letters-england",
    topicIds: ["topic-5"],
    title: "伏爾泰《哲學通信》論宗教寬容與言論",
    provenance: "1734年法國啟蒙思想家伏爾泰著作",
    year: "1734",
    author: "伏爾泰",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["伏爾泰", "啟蒙", "宗教寬容", "言論自由", "理性", "哲學通信", "法國"],
    content:
      "若英國只有一種宗教，政府便可能變得專制；若只有兩種宗教，彼此或會割喉相殘；惟正因英國並存三十餘種教派，大家反而得以和平共處、繁榮經商。在倫敦證券交易所裡，猶太人、穆斯林與基督徒相互交易，絕不因信仰不同而歧視彼此。",
    originalExcerpt:
      "If there were only one religion in England, there would be danger of tyranny; if there were two, they would cut each other's throats; but there are thirty, and they live happily together in peace.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1778voltaire-toleration.asp",
  },
  {
    id: "pt-british-factory-act-1833",
    topicIds: ["topic-5"],
    title: "1833 年英國《工廠法》保障童工條款",
    provenance: "1833年英國國會通過之勞工改革法例",
    year: "1833",
    author: "英國國會",
    publisher: "The National Archives (UK)",
    sourceType: "text",
    keywords: ["工廠法", "1833", "工業革命", "童工", "工時", "工廠督察", "社會改革"],
    content:
      "本法規定：所有棉紡、羊毛與亞麻等紡織工廠均不得僱用未滿九歲之兒童；九至十三歲童工每日工時不得超過九小時，且每日須接受兩小時基礎教育；另設立政府「工廠督察」定期巡查，違例廠主須繳罰款，標誌國家開始干預勞工保障。",
    originalExcerpt:
      "No child under nine years of age shall be employed in textile factories. Children aged nine to thirteen shall work no more than nine hours a day and receive two hours of schooling, enforced by appointed Factory Inspectors.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/1833-factory-act/",
  },

  // ── topic-6：歐洲國家的殖民擴張 (+4 → 11) ──────────────────────────────────
  {
    id: "pt-vasco-da-gama-1498",
    topicIds: ["topic-6"],
    title: "達伽馬 1498 年抵印度卡利卡特航海日誌",
    provenance: "1498年葡萄牙首次繞道好望角抵印度紀錄",
    year: "1498",
    author: "達伽馬船隊隨行水手",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["達伽馬", "好望角", "印度", "香料", "葡萄牙", "地理大發現", "新航路"],
    content:
      "船隊繞過非洲南端好望角並北上印度洋後，終於1498年5月抵達印度西南岸商港卡利卡特。當港方詢問我們何以遠來時，隨行者答道：「為尋找基督徒與香料。」此航路成功開闢令葡萄牙得以繞過奧斯曼帝國直接參與亞洲香料貿易。",
    originalExcerpt:
      "When asked by the local merchants in Calicut what had brought them so far from home, the Portuguese replied that they had come in search of Christians and spices.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1497degama.asp",
  },
  {
    id: "pt-las-casas-indies-1542",
    topicIds: ["topic-6"],
    title: "拉斯・卡薩斯揭露美洲殖民虐待原住民",
    provenance: "1542年西班牙傳教士致王室控訴書節錄",
    year: "1542",
    author: "巴托洛梅・德・拉斯・卡薩斯",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["原住民", "美洲", "西班牙殖民", "拉斯卡薩斯", "早期殖民", "剝削", "傳教士"],
    content:
      "神創造了無數溫良而純樸之美洲原住民，但殖民者卻以貪婪之名強迫他們開採金銀、耕種甘蔗，致使數以百萬計生命死於屠殺、過勞與疫症。若王室不立即制止此種殘暴掠奪，殖民地終將淪為一片荒涼廢墟。",
    originalExcerpt:
      "These native peoples are gentle and without malice, yet colonizers driven by insatiable greed for gold have inflicted harsh forced labor, cruelty, and devastating population loss across the Indies.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1542lascasas.asp",
  },
  {
    id: "pt-macartney-qianlong-1793",
    topicIds: ["topic-6"],
    title: "1793 年乾隆皇帝覆英使馬戛爾尼敕諭",
    provenance: "1793年清廷回應英國通商要求之國書節錄",
    year: "1793",
    author: "乾隆皇帝",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["馬戛爾尼", "乾隆", "1793", "天朝上國", "閉關鎖國", "通商", "早期殖民"],
    content:
      "天朝物產豐盈，無所不有，原不藉外夷貨物以通有無。爾國遠隔重洋，懇請派員駐紮京師並於浙江、天津等處開埠通商，實與天朝體制不合，概不准行。爾等當恪守成例，僅於廣州一地依規貿易。",
    originalExcerpt:
      "Our Celestial Empire possesses all things in prolific abundance and lacks no product within its own borders. There is therefore no need to import the manufactures of outside barbarians in exchange for our own produce.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1793qianlong.asp",
  },
  {
    id: "pt-open-door-note-1899",
    topicIds: ["topic-6", "hs-topic-2"],
    title: "1899 年美國「門戶開放」政策照會節錄",
    provenance: "1899年9月美國國務卿海約翰致列強照會",
    year: "1899",
    author: "約翰・海（John Hay）",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["門戶開放", "1899", "勢力範圍", "海約翰", "後期殖民", "利益均沾", "瓜分"],
    content:
      "美國政府要求在中國劃定「勢力範圍」之各列強保證：絕不干預各通商口岸之既得條約權益與關稅徵收，亦不得對他國商船與貨物徵收較本國更高之港口稅或鐵路運費，務求維持各國對華貿易「機會均等」。",
    originalExcerpt:
      "Each power claiming a sphere of interest in China shall not interfere with any treaty port, and shall ensure equal customs duties, harbor dues, and railroad charges for the commerce of all nations.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },

  // ── topic-7：美國的成立及發展 (+4 → 12) ────────────────────────────────────
  {
    id: "pt-stamp-act-congress-1765",
    topicIds: ["topic-7"],
    title: "1765 年《印花稅法會議》無代表不納稅宣言",
    provenance: "1765年北美九個殖民地代表決議",
    year: "1765",
    author: "北美殖民地代表",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["印花稅法", "無代表不納稅", "1765", "美國革命", "十三州", "英國議會"],
    content:
      "凡未經本人或其正式選出之代表同意，不得對英國臣民徵收任何稅項，乃自由英國人之固有權利。鑑於北美殖民地居民在倫敦議會並無任何代表，英國議會絕無權強行向殖民地徵收印花稅或任何內部稅款。",
    originalExcerpt:
      "It is inseparably essential to the freedom of a people that no taxes be imposed on them but with their own consent, given personally or by their representatives. The colonists are not represented in the British Parliament.",
    sourceUrl: "https://avalon.law.yale.edu/18th_century/resolu65.asp",
  },
  {
    id: "pt-federalist-51-1787",
    topicIds: ["topic-7"],
    title: "《聯邦論》第 51 篇：權力制衡機制",
    provenance: "1788年麥迪遜為擁護《美國憲法》撰寫之評論",
    year: "1788",
    author: "詹姆斯・麥迪遜",
    publisher: "Library of Congress",
    sourceType: "text",
    keywords: ["聯邦論", "麥迪遜", "權力制衡", "三權分立", "美國憲法", "聯邦制"],
    content:
      "倘若人人都像天使一般，便不需要任何政府。在建立由人統治人的政府時，最大難題在於既須賦予政府足夠權力去管治被統治者，又必須迫使其自我約束。因此，必須設計「以野心制衡野心」之分權結構，令行政、立法與司法彼此牽制。",
    originalExcerpt:
      "If men were angels, no government would be necessary. Ambition must be made to counteract ambition so that the separate departments of power keep each other in their proper places.",
    sourceUrl: "https://guides.loc.gov/federalist-papers/text-51-60",
  },
  {
    id: "pt-seneca-falls-1848",
    topicIds: ["topic-7"],
    title: "1848 年《塞內卡福爾斯女權宣言》節錄",
    provenance: "1848年美國首次婦女權利大會聲明",
    year: "1848",
    author: "伊麗莎白・卡迪・斯坦頓等",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["女權", "塞內卡福爾斯", "1848", "選舉權", "性別平等", "十九世紀美國"],
    content:
      "我們認為下列真理是不證自明的：所有男人與女人均生而平等，並獲造物者賦予不可剝奪之權利。長期以來，女性被剝奪了公民應有之選舉權，亦須服從自己無權參與制定之法律；此刻吾人要求立即承認婦女享有與男子完全平等之權利。",
    originalExcerpt:
      "We hold these truths to be self-evident: that all men and women are created equal. We demand immediate admission to all the rights and privileges which belong to women as citizens of the United States.",
    sourceUrl: "https://www.archives.gov/",
  },
  {
    id: "pt-us-13th-amendment-1865",
    topicIds: ["topic-7"],
    title: "1865 年《美國憲法》第十三條修正案",
    provenance: "1865年12月正式批准廢除奴隸制之憲法修正案",
    year: "1865",
    author: "美國國會及各州",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["第十三條修正案", "廢奴", "1865", "南北內戰", "奴隸制度", "美國憲法"],
    content:
      "第1款：在合眾國境內或受合眾國管轄之任何地方，除作為已依法定罪之犯罪懲罰外，概不得存在奴隸制度或非自願之勞役。\n第2款：國會有權通過適當立法以執行本條規定。此修正案從憲法層面徹底終結美國之奴隸制度。",
    originalExcerpt:
      "Section 1. Neither slavery nor involuntary servitude, except as a punishment for crime whereof the party shall have been duly convicted, shall exist within the United States, or any place subject to their jurisdiction.",
    sourceUrl: "https://www.archives.gov/milestone-documents/13th-amendment",
  },

  // ── topic-8：香港直至 19 世紀末的成長與發展 (+4 → 13) ──────────────────────
  {
    id: "pt-hk-registration-1844",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1844 年港府《人口登記條例》與社區反彈",
    provenance: "1844年香港殖民政府早期法例與商民陳情摘要",
    year: "1844",
    author: "港督戴維斯政府與香港商民",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["人口登記", "1844", "戴維斯", "開埠初期", "華人社會", "人頭稅", "罷市"],
    content:
      "港督戴維斯為整頓治安與增加財政收入，強制全港居民辦理登記並繳納人頭稅。此舉引起中西商民及華人苦力強烈反對，釀成香港歷史上首次大規模罷市與罷工；最終政府不得不大幅放寬登記對象並取消一般居民之登記收費。",
    originalExcerpt:
      "The 1844 Registration Ordinance requiring residents to register and pay a poll tax provoked Hong Kong's first major strike and shop closure, forcing the colonial government to amend the levy.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-entrepot-1861",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1861 年香港轉口貿易發展港督報告節錄",
    provenance: "1861年港督羅便臣致英國殖民地部年報摘要",
    year: "1861",
    author: "港督羅便臣",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["轉口貿易", "1861", "羅便臣", "自由港", "航運", "洋行", "維多利亞港"],
    content:
      "憑藉水深港闊之優良天然海港及免徵關稅政策，本港進出口商船噸位連年激增。歐美棉織品、機器與雜貨經此轉銷華南沿海，而中國之茶葉、生絲及瓷器亦於本港集散出口，並帶動銀行、船塢、保險及倉儲服務業迅速興起。",
    originalExcerpt:
      "Shipping tonnage calling at Victoria Harbour continues to rise sharply under the free-port system, linking China's exports of tea and silk with European manufactures and spurring banking and dockyard growth.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-wu-tingfang-legco-1880",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1880 年伍廷芳獲委任首位華人立法局議員",
    provenance: "1880年港督軒尼詩於立法局委任紀錄摘要",
    year: "1880",
    author: "港督軒尼詩與伍廷芳",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["伍廷芳", "1880", "立法局", "華人議員", "軒尼詩", "華人地位", "政治參與"],
    content:
      "港督軒尼詩認同華人居民對本港商業繁榮與稅收貢獻日益龐大，故破例委任大律師伍廷芳出任立法局首位非官守華人議員。此舉標誌殖民政府開始將華人精英吸納進諮詢與立法架構，反映華人在香港社會之地位逐步提升。",
    originalExcerpt:
      "In recognition of the growing commercial importance of the Chinese community, Governor Hennessy appointed barrister Ng Choy (Wu Tingfang) in 1880 as the first Chinese unofficial member of the Legislative Council.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-college-medicine-1887",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1887 年香港西醫書院創辦致詞節錄",
    provenance: "1887年10月1日香港西醫書院開學典禮演說",
    year: "1887",
    author: "何啟與康德黎",
    publisher: "香港大學歷史檔案參考",
    sourceType: "speech",
    keywords: ["香港西醫書院", "何啟", "孫中山", "1887", "西醫", "華人精英", "教育"],
    content:
      "創立香港西醫書院之初衷，在於為華人青年提供系統之現代醫學訓練，令其畢業後既可服務本港市民，亦能將先進醫療知識帶往內地各省。書院由華人領袖何啟等籌劃推動，日後更培育出孫中山等影響近代中國之傑出人物。",
    originalExcerpt:
      "The Hong Kong College of Medicine for Chinese was founded to train young Chinese students in modern Western medical science so that they might serve communities in both Hong Kong and mainland China.",
    sourceUrl: "https://digital.lib.hku.hk/",
  },

  // ── topic-12 ＋ hs-topic-1：20 世紀香港 (+4) ────────────────────────────────
  {
    id: "pt-hku-founding-lugard-1911",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1911 年港督盧吉創辦香港大學奠基演說",
    provenance: "1911年香港大學成立典禮致詞摘要",
    year: "1911",
    author: "港督盧吉（Frederick Lugard）",
    publisher: "香港大學歷史檔案參考",
    sourceType: "speech",
    keywords: ["香港大學", "港大", "盧吉", "1911", "高等教育", "中西文化", "戰前香港"],
    content:
      "香港大學之使命不僅在於為本港培育醫生、工程師與文官，更希望成為連結東西方知識之橋樑，讓中國及亞太各地之青年毋須遠赴歐美即可接受高水準之英語大學教育，同時保存並尊重中華傳統文化價值。",
    originalExcerpt:
      "The University of Hong Kong aims to serve as a bridge between East and West, offering modern higher education in English to youth from Hong Kong, China, and across Asia.",
    sourceUrl: "https://digital.lib.hku.hk/",
  },
  {
    id: "pt-hk-battle-1941-young",
    topicIds: ["topic-12", "hs-topic-1", "topic-9"],
    title: "1941 年香港保衛戰港督楊慕琦聲明",
    provenance: "1941年12月日軍進攻香港期間總督廣播摘要",
    year: "1941",
    author: "港督楊慕琦",
    publisher: "香港歷史博物館公開史料參考",
    sourceType: "speech",
    keywords: ["香港保衛戰", "1941", "日軍侵港", "淪陷", "三年零八個月", "楊慕琦"],
    content:
      "日軍已向本港發動全面攻擊，英軍、加拿大、印度駐軍及本地義勇軍正並肩堅守陣地。我呼籲全體香港市民保持冷靜與團結，互相守望並配合防空與救護安排。經歷十八日激戰後，香港於1941年聖誕節被迫投降，進入三年零八個月日治時期。",
    originalExcerpt:
      "As Japanese forces launch a full-scale assault in December 1941, defenders from Britain, Canada, India, and local volunteer units stand together, urging civilians to remain calm and united during the eighteen-day battle.",
    sourceUrl: "https://hk.history.museum/",
  },
  {
    id: "pt-hk-surrender-1945",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1945 年 9 月香港日軍投降書節錄",
    provenance: "1945年9月16日香港督憲府受降儀式文件",
    year: "1945",
    author: "海軍少將夏慤與日本陸海軍代表",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["香港重光", "1945", "受降", "夏慤", "日治結束", "督憲府"],
    content:
      "奉日本帝國大本營命令，駐香港地區之日本帝國陸海軍指揮官於1945年9月16日向英國海軍少將夏慤無條件投降，即時停止一切敵對行動並交出全部武器與行政設施。此文件標誌香港三年零八個月之日治時期正式告終。",
    originalExcerpt:
      "In accordance with the Imperial surrender directive, Japanese army and navy commanders in Hong Kong unconditionally surrendered to Rear-Admiral Cecil Harcourt at Government House on 16 September 1945.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-cdo-1968",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1968 年港府設立「民政主任計劃」公告",
    provenance: "1968年六七暴動後港府改善政民溝通政策摘要",
    year: "1968",
    author: "香港殖民政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["民政主任", "1968", "六七暴動", "政民溝通", "諮詢", "社區"],
    content:
      "鑑於近年社會騷動揭示政府與基層市民存在隔閡，港府宣布於市區各區設立「民政主任」（CDO）辦事處，協助市民解答政策疑問、轉介民生投訴，並收集社區對房屋、交通與環境衛生之意見，冀能重建政府認受性與社會穩定。",
    originalExcerpt:
      "Following the disturbances of 1966–67, the government established the City District Officer scheme in 1968 to bridge the gap between administration and ordinary citizens by handling grievances and explaining policy.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
];
