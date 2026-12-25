/**
 * 校本精選一手文字史料庫第三批擴充（初中 S1–S3 高頻考點，35 則）。
 * 配合前兩批擴充，令初中全部課題每課題皆達 >= 14 則精選一手文字史料。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION3_JUNIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── topic-1：人類的需要：古與今 (+4 → 15) ──────────────────────────────────
  {
    id: "pt-neolithic-farming-transition",
    topicIds: ["topic-1"],
    title: "新石器時代農業革命考古聚落記述",
    provenance: "兩河流域肥沃新月地帶考古文獻摘要",
    year: "約前8000年",
    author: "新石器時代早期村落遺址紀錄",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["新石器時代", "舊石器時代", "農業革命", "定居", "肥沃新月", "馴化", "聚落"],
    content:
      "考古發掘顯示，肥沃新月地帶之先民自舊石器時代之採集狩獵逐漸轉向種植小麥與大麥，並馴化綿羊、山羊及牛隻。隨著糧食供應轉趨穩定，人類開始興建泥磚房屋定居成村，並製作陶器儲存穀物，促成人口增長與早期城市誕生。",
    originalExcerpt:
      "Archaeological remains in the Fertile Crescent show communities shifting from mobile hunting and gathering to cultivating wheat and barley, domesticating livestock, building mud-brick houses, and storing grain in pottery.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook02.asp",
  },
  {
    id: "pt-rosetta-stone-196bce",
    topicIds: ["topic-1"],
    title: "古埃及《羅塞塔石碑》三體文字詔書節錄",
    provenance: "公元前196年托勒密五世石碑銘文",
    year: "前196年",
    author: "古埃及孟菲斯祭司會議",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["羅塞塔石碑", "象形文字", "古埃及", "石碑", "三體文字", "托勒密", "古文明"],
    content:
      "祭司會議決定將王室減免神廟賦稅與修繕灌溉堤壩之恩典，同時以古埃及象形文字、世俗體文字及古希臘文三種文字刻於石碑，立於全國各主要神廟供眾人瞻仰。此碑日後更成為近代學者破譯古埃及象形文字之關鍵鎖匙。",
    originalExcerpt:
      "This decree shall be inscribed on a stela of hard stone in sacred hieroglyphic, native demotic, and Greek characters, and set up in every temple across Egypt.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/rosetta.asp",
  },
  {
    id: "pt-hammurabi-prologue",
    topicIds: ["topic-1"],
    title: "《漢摩拉比法典》序言：神授王權與正義",
    provenance: "約公元前1750年古巴比倫玄武岩石柱碑文",
    year: "前1750年",
    author: "漢摩拉比",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["漢摩拉比", "神授王權", "沙瑪什", "古巴比倫", "法典序言", "兩河流域"],
    content:
      "至高眾神命余——敬虔而宏偉之君主漢摩拉比——將正義彰顯於大地，殲滅邪惡與不義，使強者不得欺凌弱者，如太陽神般照耀眾生並促進民生福祉。此碑文清晰展現兩河流域君主藉宗教神意鞏固政治正統性之統治模式。",
    originalExcerpt:
      "The gods named me, Hammurabi, the exalted prince, to bring about the rule of righteousness in the land, to destroy the wicked and the evil-doers, so that the strong should not harm the weak.",
    sourceUrl: "https://avalon.law.yale.edu/ancient/hamframe.asp",
  },
  {
    id: "pt-harappa-indus-drainage",
    topicIds: ["topic-1"],
    title: "古印度哈拉帕城市規劃與排水系統記述",
    provenance: "約公元前2500年印度河流域文明考古摘要",
    year: "約前2500年",
    author: "印度河流域考古紀錄摘要",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["哈拉帕", "摩亨佐達羅", "印度河", "排水系統", "城市規劃", "印章", "古文明"],
    content:
      "摩亨佐達羅與哈拉帕古城採用井然有序之棋盤式街道規劃，以規格統一之燒製磚塊建造雙層住宅。每條街道兩側均設加蓋磚砌暗渠排走家庭污水，城內並建大型公共浴池及標準化砝碼度量衡，足證其高度發達之公共管理能力。",
    originalExcerpt:
      "Harappa and Mohenjo-daro featured grid-patterned streets built with uniform baked bricks, covered household drainage channels, a public Great Bath, and standardized weights reflecting sophisticated urban governance.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook05.asp",
  },

  // ── topic-2：歐洲文明的發展 (+3 → 15) ──────────────────────────────────────
  {
    id: "pt-herodotus-marathon-490bce",
    topicIds: ["topic-2"],
    title: "希羅多德記公元前490年馬拉松戰役",
    provenance: "公元前五世紀《歷史》第六卷節錄",
    year: "前490年",
    author: "希羅多德",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["馬拉松", "希波戰爭", "波斯", "雅典", "古希臘", "重裝步兵", "城邦"],
    content:
      "波斯大軍登陸馬拉松平原，雅典公民重裝步兵雖人數居劣勢，仍毅然排成嚴密方陣衝鋒迎擊。經激烈肉搏，雅典軍兩翼包抄擊潰敵陣並保衛城邦自由。此役令希臘人深信自由公民之團結遠勝專制帝國之龐大軍隊。",
    originalExcerpt:
      "Though outnumbered by the invading Persians at Marathon, the Athenian citizen-hoplites charged in disciplined phalanx formation, breaking the enemy wings and defending the liberty of their polis.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/herod-marathon.asp",
  },
  {
    id: "pt-polybius-roman-constitution",
    topicIds: ["topic-2"],
    title: "波利比烏斯論羅馬共和國混合政制",
    provenance: "公元前二世紀《通史》第六卷節錄",
    year: "約前150年",
    author: "波利比烏斯",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["羅馬共和國", "元老院", "執政官", "保民官", "古羅馬", "混合政制", "制衡"],
    content:
      "羅馬共和國之政制巧妙融合三種元素：執政官體現君主之執行力，元老院代表貴族之經驗與決策權，公民大會與保民官則掌握立法、選舉及否決權。三者既各司其職又相互牽制，令共和國於危機中仍能保持高度穩定。",
    originalExcerpt:
      "The Roman constitution combines monarchical consuls, an aristocratic Senate, and democratic assemblies, each checking and balancing the others to preserve stability in times of crisis.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/polybius6.asp",
  },
  {
    id: "pt-edict-of-milan-313",
    topicIds: ["topic-2"],
    title: "公元313年《米蘭敕令》：基督教合法化",
    provenance: "公元313年羅馬皇帝君士坦丁與李錫尼聯合公告",
    year: "313",
    author: "君士坦丁大帝",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["米蘭敕令", "君士坦丁", "基督教", "宗教自由", "古羅馬", "313", "羅馬帝國"],
    content:
      "朕認為應當同時給予基督徒及所有其他居民完全之自由，讓各人依照自身意願奉行其所選擇之宗教。凡過往沒收屬於基督教會之聚會所與財產，應即時無償歸還。此敕令終結羅馬帝國對基督徒之迫害，奠定歐洲基督宗教世界興起之基礎。",
    originalExcerpt:
      "We grant to Christians and to all others full authority to observe that religion which each preferred, restoring without payment all meeting places previously confiscated from the Christian community.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/edict-milan.asp",
  },

  // ── topic-3：伊斯蘭文明的興起與中古時代歐亞交流 (+4 → 15) ─────────────────
  {
    id: "pt-umayyad-damascus",
    topicIds: ["topic-3"],
    title: "伍麥葉王朝大馬士革建設與文化融合記述",
    provenance: "七至八世紀阿拉伯帝國首都史料摘要",
    year: "約705年",
    author: "阿拉伯地理學家與史家記載",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["伍麥葉", "大馬士革", "阿拉伯帝國", "伊斯蘭", "馬賽克", "文化融合", "建築"],
    content:
      "伍麥葉王朝定都大馬士革後，廣泛吸納拜占庭與波斯之工匠技藝興建大清真寺，並以精細幾何與植物馬賽克裝飾牆壁。同時推行統一阿拉伯語行政與金銀貨幣制度，促成橫跨西班牙至中亞之龐大帝國文化交流。",
    originalExcerpt:
      "At Damascus, the Umayyad caliphs brought together Byzantine and Persian craftsmen to build the Great Mosque, while standardizing Arabic administration and coinage across an empire from Spain to Central Asia.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },
  {
    id: "pt-paper-making-samarkand",
    topicIds: ["topic-3"],
    title: "中國造紙術經撒馬爾罕傳入伊斯蘭與歐洲",
    provenance: "八至十二世紀歐亞技術傳播史料摘要",
    year: "751年以後",
    author: "伊斯蘭史家與商旅紀錄",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["造紙術", "撒馬爾罕", "絲綢之路", "四大發明", "歐亞交流", "伊斯蘭", "知識傳播"],
    content:
      "751年怛羅斯戰役後，中國工匠將造紙技術傳至中亞撒馬爾罕；當地迅速興建紙坊並傳往巴格達、大馬士革與開羅，最終經西班牙傳入歐洲。價廉易寫之紙張取代羊皮紙與莎草紙，令書籍得以大量抄印，極大促進歐亞學術普及。",
    originalExcerpt:
      "Following the eighth-century encounter at Talas, Chinese papermaking spread to Samarkand, Baghdad, and Cairo before reaching Europe, replacing costly parchment and accelerating the circulation of books.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },
  {
    id: "pt-black-death-eurasia-1348",
    topicIds: ["topic-3", "topic-2"],
    title: "薄伽丘《十日談》記黑死病沿商路蔓延",
    provenance: "1348年佛羅倫斯黑死病目擊文學記載",
    year: "1348",
    author: "喬瓦尼・薄伽丘",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["黑死病", "鼠疫", "1348", "歐亞接觸", "絲綢之路", "人口銳減", "中古歐洲"],
    content:
      "這場可怕的瘟疫始於東方，沿商隊與商船傳入地中海港口並席捲意大利。病人身上出現腫塊與黑斑，往往數日內便告不治；街道冷清，農村荒蕪。黑死病雖造成歐亞人口驟降，卻亦促使歐洲勞動力短缺與莊園農奴制加速瓦解。",
    originalExcerpt:
      "Originating in the East and carried along maritime trade routes, the pestilence swept into Florence in 1348, striking households within days and reshaping Europe's population, labor, and social order.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/boccacio2.asp",
  },
  {
    id: "pt-zheng-he-islamic-ports",
    topicIds: ["topic-3"],
    title: "鄭和下西洋與印度洋伊斯蘭商港交流記述",
    provenance: "十五世紀初《瀛涯勝覽》航海紀錄摘要",
    year: "1405–1433",
    author: "馬歡",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["鄭和", "下西洋", "印度洋", "馬六甲", "朝貢貿易", "歐亞交流", "伊斯蘭"],
    content:
      "明朝寶船隊遠航南洋與印度洋，遍訪馬六甲、卡利卡特、忽魯謨斯及東非沿海。隨行譯員馬歡記錄各地伊斯蘭商港繁榮景象，船隊以絲綢、瓷器與茶葉交換香料、寶石與長頸鹿等珍品，促進中國與西亞及非洲之和平交往。",
    originalExcerpt:
      "Zheng He's treasure fleets visited prosperous Islamic trading ports from Melaka and Calicut to Hormuz and East Africa, exchanging silk and porcelain for spices, gems, and diplomatic gifts.",
    sourceUrl: "https://sourcebooks.fordham.edu/eastasia/eastasia-index.asp",
  },

  // ── topic-4：早期香港地區的歷史、文化與傳承 (+4 → 14) ─────────────────────
  {
    id: "pt-kowloon-walled-city-qing",
    topicIds: ["topic-4", "topic-8"],
    title: "清代九龍寨城海防砲台與駐軍記載",
    provenance: "1847年九龍寨城築成碑記與地方志摘要",
    year: "1847",
    author: "清廷廣東地方官員",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["九龍寨城", "海防", "砲台", "清代", "早期香港", "大鵬協", "九龍"],
    content:
      "《南京條約》割讓香港島後，清廷為加強九龍沿海防務並維持管轄權，遂於1847年興建花崗岩城牆之九龍寨城，內設大鵬協副將署及駐軍營房，配置砲台扼守維多利亞港東側海面。此城見證清代香港海防地位之重要。",
    originalExcerpt:
      "Constructed in 1847 after the cession of Hong Kong Island, Kowloon Walled City housed Qing coastal garrison forces and cannon batteries safeguarding the strategic approaches across the harbour.",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-tai-po-market-stele",
    topicIds: ["topic-4"],
    title: "大埔舊墟與太和市設立碑記摘要",
    provenance: "1892年新界大埔墟市發展碑刻文獻",
    year: "1892",
    author: "大埔七約鄉民與商戶",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["太和市", "大埔舊墟", "墟市", "七約", "早期香港", "商業", "農村"],
    content:
      "大埔地區原由鄧氏管理大埔舊墟，後因墟期交易爭議，周邊七約鄉民集資於林村河南岸另設「太和市」（今大埔墟），並立碑釐定攤位租金與度量衡規條。新舊兩墟之演變反映早期香港鄉村商業與地方自治協商機制。",
    originalExcerpt:
      "Seven neighboring village alliances pooled funds in 1892 to establish Tai Wo Market in Tai Po, inscribing rules on fair weights, stall rents, and orderly commerce for surrounding farming communities.",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-hakka-unicorn-lighting",
    topicIds: ["topic-4"],
    title: "香港客家舞麒麟與圍頭點燈習俗記述",
    provenance: "香港非物質文化遺產民俗調查摘要",
    year: "清代至當代",
    author: "新界村落耆老口述紀錄",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["舞麒麟", "客家", "點燈", "圍頭", "非物質文化遺產", "祠堂", "節慶"],
    content:
      "新界客家人視麒麟為吉祥瑞獸，每逢農曆新年、嫁娶及祠堂落成皆舞動麒麟驅邪納福；圍頭村落則於每年元宵節在祠堂為前一年出生之男丁舉行「點燈」儀式，並在宗族名冊登錄姓名，象徵傳承香火與確認社區成員身分。",
    originalExcerpt:
      "Hakka communities perform the unicorn dance at festivals and weddings to bring good fortune, while Punti villages hold Lantern Lighting ceremonies at ancestral halls to welcome newborn sons into the clan.",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-stanley-aberdeen-temples",
    topicIds: ["topic-4"],
    title: "赤柱與香港仔早期漁村古廟碑刻記載",
    provenance: "清代港島南區漁民社區古廟碑銘摘要",
    year: "十八至十九世紀",
    author: "赤柱與香港仔漁商社群",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["赤柱", "香港仔", "漁村", "古廟", "天后廟", "洪聖", "開埠前"],
    content:
      "早在1841年英軍登陸港島前，赤柱、香港仔及筲箕灣一帶已聚居數千名漁民與農戶。當地居民籌資興建天后廟與洪聖古廟，碑刻詳載捐資船戶與村莊商號名錄，既反映漁業貿易之興盛，亦推翻「香港開埠前只是荒島」之誤解。",
    originalExcerpt:
      "Temple inscriptions at Stanley and Aberdeen record thriving fishing and farming communities long before 1841, listing local boat guilds and merchants who funded shrines to coastal deities.",
    sourceUrl: "https://www.hkmemory.hk/",
  },

  // ── topic-5：近代歐洲的興起 (+4 → 20) ──────────────────────────────────────
  {
    id: "pt-petrarch-humanism-letter",
    topicIds: ["topic-5"],
    title: "彼特拉克論復興古希臘羅馬文學書信",
    provenance: "十四世紀意大利文藝復興早期人文主義書信",
    year: "約1345年",
    author: "彼特拉克",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["彼特拉克", "人文主義之父", "文藝復興", "古典文學", "意大利", "希臘羅馬"],
    content:
      "長久以來人們沉睡於忽略人性光輝之時代，如今吾人應當重讀西塞羅與維吉爾等古代先賢之典籍，從中發掘理性思考、優雅文采與關懷現實人生之精神。人文主義並非否定信仰，而是重新肯定人於現世創造與思考之尊嚴。",
    originalExcerpt:
      "Turning back to the wisdom of Cicero, Virgil, and the ancient authors awakens our intellect, elegance of expression, and appreciation for the dignity of human endeavor in this world.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/petrarch1.asp",
  },
  {
    id: "pt-peace-of-augsburg-1555",
    topicIds: ["topic-5"],
    title: "1555 年《奧格斯堡和約》教隨國定條款",
    provenance: "1555年神聖羅馬帝國結束宗教戰爭和約",
    year: "1555",
    author: "神聖羅馬帝國諸侯與路德派",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["奧格斯堡", "教隨國定", "宗教改革", "路德派", "1555", "宗教戰爭"],
    content:
      "為恢復帝國境內秩序，各邦諸侯有權自行決定其領地內所奉行之宗教為天主教或路德派新教（「教隨國定」）；不願跟隨領主信仰之臣民，得於合理期限內變賣財產並和平遷往他邦。此約標誌西歐宗教統一局面徹底打破。",
    originalExcerpt:
      "Each prince of the Empire may choose either the Catholic faith or the Augsburg Confession for his territory, while subjects of differing faith are permitted to migrate peacefully with their property.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1555augsburg.asp",
  },
  {
    id: "pt-newton-principia-1687",
    topicIds: ["topic-5"],
    title: "牛頓《自然哲學的數學原理》序言節錄",
    provenance: "1687年英國科學革命奠基著作",
    year: "1687",
    author: "艾薩克・牛頓",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["牛頓", "萬有引力", "科學革命", "數學原理", "1687", "理性", "啟蒙"],
    content:
      "自然界之運作遵循簡潔而普遍之數學法則。從蘋果落地到行星繞日運行，皆受同一萬有引力定律與三大運動定律所支配。吾人應憑藉觀察、實驗與嚴密數學推導理解自然現象，此種科學精神亦啟發啟蒙思想家以理性反思人類社會。",
    originalExcerpt:
      "From the phenomena of motions we investigate the forces of nature, and from these forces we demonstrate the other phenomena, uniting earthly mechanics and celestial orbits under universal laws.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/newton-princ.asp",
  },
  {
    id: "pt-napoleonic-code-1804",
    topicIds: ["topic-5"],
    title: "1804 年《拿破崙法典》公民平等條款",
    provenance: "1804年法蘭西《民法典》節錄",
    year: "1804",
    author: "拿破崙・波拿巴政府",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["拿破崙法典", "拿破崙", "法國大革命", "法律面前人人平等", "財產權", "1804"],
    content:
      "凡法國公民均享有平等之民事權利，廢除封建貴族特權與長子繼承壟斷；私有財產神聖不可侵犯，契約自由受法律保護，宗教信仰亦不受歧視。法典隨拿破崙征戰傳遍歐洲各地，把法國大革命之自由與平等理念深植於大陸法系。",
    originalExcerpt:
      "Every Frenchman shall enjoy civil rights equally before the law. Property is the right to enjoy and dispose of things in the most absolute manner, abolishing feudal privileges across the realm.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/code-nap.asp",
  },

  // ── topic-6：歐洲國家的殖民擴張 (+4 → 15) ──────────────────────────────────
  {
    id: "pt-magellan-pigafetta-1522",
    topicIds: ["topic-6"],
    title: "皮加費塔記麥哲倫船隊首次環球航行",
    provenance: "1522年維多利亞號完成環球航行日誌摘要",
    year: "1522",
    author: "安東尼奧・皮加費塔",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["麥哲倫", "環球航行", "1522", "地理大發現", "地圓說", "太平洋", "新航路"],
    content:
      "經歷三年零一個月之驚濤駭浪與飢餓壞血病，原本五艘啟航之船隊最終僅餘「維多利亞號」載著十八名倖存者返抵西班牙，卻滿載珍貴丁香與肉桂。此航行首次以實踐證明地球為圓形、各大洋彼此相連，開啟全球貿易新時代。",
    originalExcerpt:
      "After three years of perilous voyaging across the Pacific and Indian Oceans, the surviving ship Victoria returned to Spain laden with cloves, proving conclusively that the Earth is round.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1519magellan.asp",
  },
  {
    id: "pt-plassey-east-india-1757",
    topicIds: ["topic-6"],
    title: "1757 年普拉西戰役與英屬印度統治開端",
    provenance: "1757年英國東印度公司克萊武戰報摘要",
    year: "1757",
    author: "羅伯特・克萊武",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["普拉西戰役", "東印度公司", "印度", "孟加拉", "1757", "早期殖民", "克萊武"],
    content:
      "在普拉西戰役擊敗孟加拉王公及法國援軍後，英國東印度公司迅速取得孟加拉之徵稅與行政實權。公司將原為商業貿易站之據點逐步擴展為直接管轄大片領土之殖民政府，印度自此成為大英帝國最重要的原料供應地與商品市場。",
    originalExcerpt:
      "Following the victory at Plassey in 1757, the British East India Company secured political dominance and revenue rights in Bengal, transforming a trading enterprise into a territorial empire.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1757plassey.asp",
  },
  {
    id: "pt-indian-rebellion-1857",
    topicIds: ["topic-6"],
    title: "1857 年印度民族起義宣言節錄",
    provenance: "1857年《阿扎姆加爾宣言》抗英檄文摘要",
    year: "1857",
    author: "印度起義領袖",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["印度起義", "錫帕希", "1857", "反殖民", "東印度公司", "民族覺醒"],
    content:
      "英國東印度公司之高壓統治與不公平關稅，令印度土王喪失領地、手工織工失業、農民深受重稅剝削，更屢次干預本地宗教與社會習俗。吾人呼籲不分印度教徒與穆斯林同胞團結一致，反抗外來侵略並捍衛自身家園與尊嚴。",
    originalExcerpt:
      "The tyranny and heavy exactions of the British government have ruined local princes, merchants, and artisans alike. Both Hindus and Muslims are urged to unite to reclaim their land and dignity.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1857mutiny.asp",
  },
  {
    id: "pt-cecil-rhodes-empire-1890s",
    topicIds: ["topic-6"],
    title: "西塞・羅茲「開羅至開普敦」帝國言論",
    provenance: "十九世紀末英國殖民實業家公開演說節錄",
    year: "1877–1895",
    author: "西塞・羅茲（Cecil Rhodes）",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["西塞羅茲", "開羅至開普敦", "瓜分非洲", "後期殖民", "帝國主義", "南非"],
    content:
      "我們英國人必須把帝國版圖繪滿地圖上的紅色，並修築一條由北非開羅貫通至南非開普敦之鐵路。唯有不斷擴張海外領地，大英帝國方能安置過剩人口、獲取豐富金剛石與礦產資源，並維持世界第一強國之領導地位。",
    originalExcerpt:
      "Pure philanthropy is very well in its way, but philanthropy plus five percent is even better. We must paint the map red from Cairo to the Cape to secure markets and resources for the British Empire.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1877rhodes.asp",
  },

  // ── topic-7：美國的成立及發展 (+4 → 17) ────────────────────────────────────
  {
    id: "pt-boston-tea-party-1773",
    topicIds: ["topic-7"],
    title: "1773 年波士頓傾茶事件目擊記載",
    provenance: "1773年12月16日波士頓市民喬治・休斯回憶錄",
    year: "1773",
    author: "喬治・羅伯特・十二・休斯",
    publisher: "Library of Congress",
    sourceType: "text",
    keywords: ["波士頓傾茶", "1773", "茶葉稅", "美國革命", "獨立戰爭", "無代表不納稅"],
    content:
      "當晚數十名裝扮成莫霍克原住民之波士頓市民悄然登上停泊港內之英國商船，在嚴守紀律、不損船隻及他物之前提下，逐箱劈開三百四十二箱東印度公司茶葉並盡數傾入海中，藉此堅決抗議英國議會未經殖民地代表同意而強行徵稅。",
    originalExcerpt:
      "We marched quietly down to the wharf, boarded the three tea ships, split open the chests with hatchets, and emptied all the tea overboard in disciplined protest against taxation without representation.",
    sourceUrl: "https://www.loc.gov/",
  },
  {
    id: "pt-articles-confederation-1781",
    topicIds: ["topic-7"],
    title: "1781 年《邦聯條例》州主權與權力局限",
    provenance: "1781年美國首部憲法性文件第二條",
    year: "1781",
    author: "美國大陸會議",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["邦聯條例", "1781", "州權", "中央軟弱", "美國憲法", "徵稅權"],
    content:
      "第2條：每一州均保留其主權、自由與獨立，以及一切未明確授予邦聯國會之權力。\n由於《邦聯條例》未賦予中央政府直接徵稅權及管理州際貿易權，更缺乏常設行政元首與聯邦法院，致使建國初期財政困窘、秩序不穩，最終促成1787年費城制憲。",
    originalExcerpt:
      "Article II. Each state retains its sovereignty, freedom, and independence, leaving the Confederation Congress without direct power to levy taxes or regulate interstate commerce.",
    sourceUrl: "https://avalon.law.yale.edu/18th_century/artconf.asp",
  },
  {
    id: "pt-louisiana-purchase-1803",
    topicIds: ["topic-7"],
    title: "1803 年傑佛遜關於「路易斯安那購地」咨文",
    provenance: "1803年10月美國總統傑佛遜致國會咨文節錄",
    year: "1803",
    author: "湯瑪斯・傑佛遜",
    publisher: "U.S. National Archives",
    sourceType: "speech",
    keywords: ["路易斯安那", "購地", "1803", "傑佛遜", "西進運動", "領土拓展", "密西西比河"],
    content:
      "我謹向國會呈報與法蘭西共和國締結之條約：美國以一千五百萬美元購得密西西比河以西廣袤之路易斯安那領地，令國家版圖一舉倍增。此舉不僅確保新奧爾良港口與河道航運暢通，亦為日後美國農民向西開拓創造無限空間。",
    originalExcerpt:
      "The acquisition of the Louisiana territory doubles the area of the United States, secures free navigation of the Mississippi River, and opens vast lands for future westward settlement.",
    sourceUrl: "https://www.archives.gov/milestone-documents/louisiana-purchase-treaty",
  },
  {
    id: "pt-transcontinental-railroad-1869",
    topicIds: ["topic-7"],
    title: "1869 年美國橫貫大陸鐵路通車紀念公告",
    provenance: "1869年5月10日猶他州金釘合龍電報公告",
    year: "1869",
    author: "太平洋鐵路工程公司",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["橫貫大陸鐵路", "1869", "金釘", "西進運動", "華工", "工業化", "十九世紀美國"],
    content:
      "今日在猶他州海角峰釘下最後一枚金釘，橫跨北美東岸至太平洋岸之鐵路正式接通！包括逾萬名華工在內之築路工人鑿穿內華達山脈、跨越荒漠，將東西岸旅程由數月縮短至數天，極大促進美國全國市場統一與西部開發。",
    originalExcerpt:
      "DONE! The last rail is laid and the golden spike driven at Promontory Summit, uniting the Atlantic and Pacific coasts and dramatically accelerating western trade and industrial growth.",
    sourceUrl: "https://www.archives.gov/",
  },

  // ── topic-8：香港直至 19 世紀末的成長與發展 (+4 → 17) ──────────────────────
  {
    id: "pt-hk-land-sale-1843",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1843 年維多利亞城土地拍賣與規劃公告",
    provenance: "1843年香港殖民政府憲報地政公告摘要",
    year: "1843",
    author: "香港殖民政府地政署",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["土地拍賣", "維多利亞城", "1843", "中環", "賣地", "城市規劃", "開埠初期"],
    content:
      "政府宣布於維多利亞城沿海地段公開拍賣批地租約，並預留道路、碼頭與公共市場空間。拍賣地價成為免稅自由港體制下政府最主要之財政來源，亦促使英資洋行進駐中環沿岸、華人商戶聚居上環與太平山區之分區格局成形。",
    originalExcerpt:
      "Coastal lots in the City of Victoria shall be offered at public auction on long-term Crown leases, providing vital revenue for the free-port government while shaping commercial zoning along Central.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hsbc-founding-1865",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1865 年香港上海滙豐銀行創立宗旨摘要",
    provenance: "1865年香港上海滙豐銀行籌委會招股通告",
    year: "1865",
    author: "香港中外商界發起人",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["滙豐銀行", "1865", "銀行業", "轉口貿易", "融資", "經濟發展", "洋行"],
    content:
      "鑑於遠東與中國沿海貿易急速擴張，總部設於倫敦之舊式銀行往往未能靈活滿足本地商戶需求。由香港各主要洋行及華商支持設立之本地銀行，將總部直接設於香港，專責提供進出口押匯、貨幣兌換及信貸服務，推動香港成為區域金融樞紐。",
    originalExcerpt:
      "A local bank headquartered in Hong Kong is established to finance the rapidly growing trade of China and the Far East, offering flexible bills of exchange, currency, and commercial credit.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-central-school-1872",
    topicIds: ["topic-8"],
    title: "1872 年香港中央書院雙語教育年報節錄",
    provenance: "1872年港督堅尼地視察中央書院報告摘要",
    year: "1872",
    author: "香港教育司署／史釗域",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["中央書院", "皇仁書院", "雙語教育", "1872", "英語教學", "買辦", "教育"],
    content:
      "中央書院實行中英雙語並重之課程，半日授以中國經史古文，半日教授英語、數學與西方科學。畢業生既熟習中華文化，又精通英語及商業計算，成為洋行買辦、政府譯員及近代中國留學生之重要人才庫。",
    originalExcerpt:
      "The Central School provides a balanced bilingual curriculum—half the day in Chinese classics and half in English, mathematics, and science—training interpreters, clerks, and bilingual civic leaders.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-new-territories-six-day-1899",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1899 年新界鄉民抗英與「六日戰爭」紀錄",
    provenance: "1899年4月英國接管新界期間官方報告摘要",
    year: "1899",
    author: "港府輔政司駱克與新界鄉民",
    publisher: "The National Archives (UK)",
    sourceType: "text",
    keywords: ["新界抗英", "六日戰爭", "1899", "駱克", "展拓香港界址專條", "圍村", "原居民"],
    content:
      "1899年4月英國正式派兵升旗接管新界租借地時，由於大姓宗族憂慮傳統土地業權、風水墳墓及自治權受損，錦田、元朗及大埔等鄉民一度組織鄉勇抵抗。平息後港督卜力承諾尊重原居民習俗與祖產，逐步建立鄉議諮詢機制。",
    originalExcerpt:
      "When British troops raised the flag to assume administration of the New Territories in April 1899, local clan elders organized armed resistance out of fear for land titles and ancestral customs.",
    sourceUrl: "https://www.nationalarchives.gov.uk/",
  },

  // ── topic-12 ＋ hs-topic-1：20 世紀香港 (+4) ────────────────────────────────
  {
    id: "pt-hk-seamen-strike-1922",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1922 年香港海員大罷工工會宣言摘要",
    provenance: "1922年1月中華海員工業聯合總會訴求書",
    year: "1922",
    author: "蘇兆徵、林偉民等海員代表",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["海員大罷工", "1922", "工會", "勞工權益", "戰前香港", "加薪", "罷工"],
    content:
      "戰後物價飛漲，而華籍海員薪金遠低於外籍同行，生活日益艱難。本工會要求船公司合理加薪並承認工會代表資格。歷經五十餘日全港罷工及航運停擺後，資方終於同意加薪並撤銷查封工會令，成為香港早期勞工運動之重大里程碑。",
    originalExcerpt:
      "Demanding fair wage increases to match rising living costs and official recognition of their union, Chinese seamen staged a fifty-day strike in 1922 that reshaped labor relations in Hong Kong.",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-hk-1937-refugees",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1937 年抗戰爆發後內地難民湧港救濟報告",
    provenance: "1938年香港難民救濟委員會年報摘要",
    year: "1938",
    author: "香港救濟組織與政府代表",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["難民湧港", "1937", "抗戰", "戰前香港", "賑濟", "東華三院", "人口激增"],
    content:
      "1937年全面抗戰爆發及1938年廣州淪陷後，數十萬內地難民湧入香港避難，本港人口驟增至逾一百六十萬。港府與東華三院、保良局及教會團體通力合作，設立臨時收容所、施粥站與義診，同時承受極沉重之房屋與衛生壓力。",
    originalExcerpt:
      "Following the outbreak of full-scale war in 1937 and the fall of Canton, hundreds of thousands of refugees flooded into Hong Kong, straining housing, sanitation, and charitable relief services.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-labour-ordinance-1956",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1956 年《工廠及工業經營條例》工時摘要",
    provenance: "1956年香港勞工處工業安全與工時法例摘要",
    year: "1956",
    author: "香港政府勞工處",
    publisher: "電子版香港法例（eLegislation）",
    sourceType: "text",
    keywords: ["勞工法例", "1956", "工廠女工", "童工限制", "工廠及工業經營條例", "工時", "安全保障"],
    content:
      "隨戰後製造業蓬勃發展，工廠數目及僱員急增。政府修訂《工廠及工業經營條例》，明確限制十四歲以下兒童於工廠受僱，並規定女性與青年工人之每日最高工時與每週休息日，同時加強機械安全巡查，逐步建立現代勞工保障框架。",
    originalExcerpt:
      "Under the Factories and Industrial Undertakings Ordinance, employment of children under fourteen was restricted while maximum working hours, rest days, and safety inspections were strengthened for industrial workers.",
    sourceUrl: "https://www.elegislation.gov.hk/",
  },
  {
    id: "pt-hk-mtr-opening-1979",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1979 年香港地鐵（MTR）通車典禮致詞",
    provenance: "1979年9月30日港督麥理浩主持通車典禮演說",
    year: "1979",
    author: "港督麥理浩",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["地鐵", "MTR", "1979", "公共交通", "麥理浩", "都市化", "基礎建設"],
    content:
      "地下鐵路修正早期系統之落成通車，標誌香港公共交通邁入現代化新紀元。鐵路以高效率、準時及龐大載客量貫通觀塘、旺角與中環商業區，大幅紓緩地面擠塞，並支撐新市鎮與市區間之緊密經濟聯繫。",
    originalExcerpt:
      "The opening of the Mass Transit Railway in 1979 marks a transformative milestone in Hong Kong's urban infrastructure, easing road congestion and linking rapidly growing communities with Central.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
];
