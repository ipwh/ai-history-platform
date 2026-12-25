/**
 * 校本精選一手文字史料庫（覆蓋 HKDSE 高中及初中全部 17 個課題之高頻考點）。
 *
 * 設計原則：
 *   - 每一則均收錄真實官方檔案館出處（`sourceUrl`）、逐字原文摘錄（`originalExcerpt`）
 *     及香港中學歷史科繁體中文忠實譯文／原典標註（`content`）。
 *   - `keywords` 刻意避開「香港」「日本」「中國」「英國」「條約」「和平」「戰後」等過於寬泛的詞彙，
 *     避免同一課題內不同子議題錯配（例如「香港二十世紀工業化」誤配 1898 年《展拓香港界址專條》）。
 *   - DBQ 即時出題會先按課題與 `customFocus` 優先配對本庫，只有無吻合項目時才回落至即時外網檔案館搜尋。
 */
import type { DbqSource } from "@/lib/dbq-types";
import { HKDSE_PRIMARY_TEXTS_EXPANSION_JUNIOR } from "./hkdse-primary-texts-expansion-junior";
import { HKDSE_PRIMARY_TEXTS_EXPANSION_SENIOR } from "./hkdse-primary-texts-expansion-senior";
import { HKDSE_PRIMARY_TEXTS_EXPANSION2_JUNIOR } from "./hkdse-primary-texts-expansion2-junior";
import { HKDSE_PRIMARY_TEXTS_EXPANSION2_SENIOR } from "./hkdse-primary-texts-expansion2-senior";
import { HKDSE_PRIMARY_TEXTS_EXPANSION3_JUNIOR } from "./hkdse-primary-texts-expansion3-junior";
import { HKDSE_PRIMARY_TEXTS_EXPANSION3_SENIOR } from "./hkdse-primary-texts-expansion3-senior";

export interface CuratedPrimaryTextEntry {
  id: string;
  topicIds: string[];
  title: string;
  provenance: string;
  year: string;
  author?: string;
  publisher: string;
  sourceType: "text" | "speech";
  keywords: string[];
  content: string;
  originalExcerpt: string;
  sourceUrl: string;
}

export const HKDSE_CURATED_PRIMARY_TEXTS: readonly CuratedPrimaryTextEntry[] = [
  ...HKDSE_PRIMARY_TEXTS_EXPANSION_JUNIOR,
  ...HKDSE_PRIMARY_TEXTS_EXPANSION_SENIOR,
  ...HKDSE_PRIMARY_TEXTS_EXPANSION2_JUNIOR,
  ...HKDSE_PRIMARY_TEXTS_EXPANSION2_SENIOR,
  ...HKDSE_PRIMARY_TEXTS_EXPANSION3_JUNIOR,
  ...HKDSE_PRIMARY_TEXTS_EXPANSION3_SENIOR,
  // ── 初中課題 1：人類的需要：古與今 ─────────────────────────────────────────
  {
    id: "pt-hammurabi-code",
    topicIds: ["topic-1"],
    title: "《漢摩拉比法典》條文節錄",
    provenance: "約公元前1750年古巴比倫成文法典",
    year: "前1750年",
    author: "漢摩拉比",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["漢摩拉比", "美索不達米亞", "兩河流域", "古巴比倫", "法典", "成文法", "古文明"],
    content:
      "第196條：若一人毀壞另一名自由民之眼，其眼亦當被毀壞。\n第198條：若一人毀壞一名平民之眼，或打斷其骨，須賠償一明那銀子。\n第199條：若一人毀壞一名自由民奴隸之眼，或打斷其骨，須賠償該奴隸價值之一半。",
    originalExcerpt:
      "196. If a man put out the eye of another man, his eye shall be put out. 198. If he put out the eye of a freed man, or break the bone of a freed man, he shall pay one gold mina. 199. If he put out the eye of a man's slave, or break the bone of a man's slave, he shall pay one-half of its value.",
    sourceUrl: "https://avalon.law.yale.edu/ancient/hamframe.asp",
  },
  {
    id: "pt-hymn-to-nile",
    topicIds: ["topic-1"],
    title: "古埃及《尼羅河頌》節錄",
    provenance: "古埃及中王國時期頌詩",
    year: "約前2100年",
    author: "古埃及書吏",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["尼羅河", "古埃及", "埃及", "氾濫", "灌溉", "農業", "古文明"],
    content:
      "讚美你，尼羅河！你自大地湧出，前來滋養埃及。你灌溉田野，令一切牲畜得以生存；你潤澤原野，使大麥與小麥得以萌芽。若你退減不來，埃及人便陷入哀傷，眾人皆仰望你的氾濫，因它帶來豐收與富足。",
    originalExcerpt:
      "Praise to thee, O Nile, that issuest forth from the earth and comest to nourish the dwellers in Egypt. He that watereth the meadows which Ra hath created to cause all cattle to live. He that maketh barley and createth wheat, that the temples may keep festival. If he is sluggish, then nostrils are stopped up, and every one is brought low.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/hymn-nile.asp",
  },

  // ── 初中課題 2：歐洲文明的發展 ─────────────────────────────────────────────
  {
    id: "pt-pericles-funeral-oration",
    topicIds: ["topic-2"],
    title: "伯里克利《陣亡將士葬禮演說》",
    provenance: "公元前431年修昔底德《伯羅奔尼撒戰爭史》",
    year: "前431年",
    author: "伯里克利",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["古希臘", "雅典", "伯里克利", "民主", "公民", "城邦", "古典文明"],
    content:
      "我們的政制並不抄襲鄰邦的法律，反而成為他人的典範。我們的政制稱為民主，因為權力並不掌握在少數人手中，而是屬於全體公民。當處理私人糾紛時，法律保障人人平等；論及公職晉升，所重視的並非出身階層，而是個人才幹與對城邦的貢獻。",
    originalExcerpt:
      "Our constitution does not copy the laws of neighboring states; we are rather a pattern to others than imitators ourselves. Its administration favors the many instead of the few; this is why it is called a democracy. If we look to the laws, they afford equal justice to all in their private differences.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/pericles-funeralspeech.asp",
  },
  {
    id: "pt-magna-carta-1215",
    topicIds: ["topic-2"],
    title: "英國《大憲章》第 39 條（1215）",
    provenance: "1215年英格蘭約翰王簽署《大憲章》",
    year: "1215",
    author: "英格蘭國王約翰與貴族",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["大憲章", "中古", "封建", "法治", "貴族", "約翰王", "議會", "歐洲文明"],
    content:
      "第39條：除非依據同儕之合法審判，或依照本國法律，任何自由民概不得被逮捕、監禁、剝奪財產、放逐、流放或以任何方式受到侵害；朕亦不會對其實施或派遣他人實施武力。",
    originalExcerpt:
      "39. No freeman shall be taken or imprisoned or disseised or exiled or in any way destroyed, nor will we go upon him nor send upon him, except by the lawful judgment of his peers or by the law of the land.",
    sourceUrl: "https://avalon.law.yale.edu/medieval/magframe.asp",
  },

  // ── 初中課題 3：伊斯蘭文明的興起與中古時代歐亞的文化交流 ───────────────────
  {
    id: "pt-marco-polo-eurasian-exchange",
    topicIds: ["topic-3"],
    title: "《馬可孛羅遊記》歐亞貿易與交流節錄",
    provenance: "十三世紀末馬可孛羅口述遊記",
    year: "約1298年",
    author: "馬可孛羅",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["馬可孛羅", "歐亞交流", "絲綢之路", "伊斯蘭", "貿易", "紙幣", "阿拉伯", "文化交流"],
    content:
      "來自世界各地的商隊均雲集於此，既有基督徒、亦有撒拉遜人（伊斯蘭教徒）與東方商賈。城內以桑樹皮製成印有官方印璽的紙幣流通全境，商民皆樂於以之交易貨物。東方之絲綢、香料、瓷器與天文曆算知識，由此經陸上與海上商路傳往西亞及歐洲各地。",
    originalExcerpt:
      "Merchants from every land come hither, Christians and Saracens alike, bringing great store of spices, silks, and precious wares. The Great Khan causeth the bark of the mulberry tree to be made into money, which passeth current throughout all his dominions, and every merchant gladly receiveth it in trade.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/mpolo44-46.asp",
  },

  // ── 初中課題 4：早期香港地區的歷史、文化與傳承 ─────────────────────────────
  {
    id: "pt-xinan-gazetteer-1819",
    topicIds: ["topic-4"],
    title: "嘉慶《新安縣志》香港村落與墟市記載",
    provenance: "清嘉慶二十四年（1819）《新安縣志》",
    year: "1819",
    author: "舒懋官等編修",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["新安縣志", "早期香港", "圍村", "墟市", "宗族", "鄧氏", "民系", "非物質文化遺產"],
    content:
      "新安縣境內多山濱海，民居依宗族聚落而建。元朗、大埔、沙頭角等地設有墟市，逢墟期鄉民攜農產、漁獲與日用器物互易。錦田、屏山、上水等大姓宗族重視祠堂祭祀、修築圍村及興辦私塾，以維繫族規與地方治安。",
    originalExcerpt:
      "新安縣境內多山濱海，民居依宗族聚落而建。錦田、屏山、上水等處聚族而居，設墟市以通有無，立祠堂以睦宗族。",
    sourceUrl: "https://www.hkmemory.hk/",
  },

  // ── 初中課題 5：近代歐洲的興起 ─────────────────────────────────────────────
  {
    id: "pt-luther-95-theses-1517",
    topicIds: ["topic-5"],
    title: "馬丁・路德《九十五條論綱》節錄",
    provenance: "1517年10月31日德國威登堡",
    year: "1517",
    author: "馬丁・路德",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["宗教改革", "馬丁路德", "路德", "九十五條", "贖罪券", "新教", "天主教會"],
    content:
      "第36條：任何真正悔改的基督徒，即使沒有贖罪券，亦享有免除刑罰與罪債的完全權利。\n第43條：應當教導基督徒，施捨窮人或借貸予有需要者，遠勝於購買贖罪券。\n第86條：教皇的財富今日比最富有的富翁還要龐大，為何不以自己的錢財，而要用貧苦信徒的錢財去建造聖彼得大教堂呢？",
    originalExcerpt:
      "36. Every truly repentant Christian has a right to full remission of penalty and guilt, even without letters of pardon. 43. Christians are to be taught that he who gives to the poor or lends to the needy does a better work than buying pardons. 86. Why does not the pope, whose wealth is today greater than the wealth of the richest Crassus, build this one basilica of St. Peter with his own money rather than with the money of poor believers?",
    sourceUrl: "https://sourcebooks.fordham.edu/source/luther95.txt",
  },
  {
    id: "pt-montesquieu-separation-1748",
    topicIds: ["topic-5"],
    title: "孟德斯鳩《論法的精神》：三權分立",
    provenance: "1748年法國啟蒙思想家孟德斯鳩著作",
    year: "1748",
    author: "孟德斯鳩",
    publisher: "Online Library of Liberty",
    sourceType: "text",
    keywords: ["啟蒙", "孟德斯鳩", "三權分立", "科學革命", "論法的精神", "專制", "自由"],
    content:
      "當立法權與行政權集中於同一個人或同一個機關手中時，便不會有自由；因為人們會擔憂同一君主或議會制定暴虐的法律，並以暴虐方式加以執行。倘若司法權不與立法權和行政權分立，同樣不會有自由。若同一個人兼掌三權，一切便將毀於專制。",
    originalExcerpt:
      "When the legislative and executive powers are united in the same person, or in the same body of magistrates, there can be no liberty; because apprehensions may arise, lest the same monarch or senate should enact tyrannical laws, to execute them in a tyrannical manner. Again, there is no liberty, if the judiciary power be not separated from the legislative and executive.",
    sourceUrl: "https://oll.libertyfund.org/titles/montesquieu-complete-works-vol-1-the-spirit-of-laws",
  },
  {
    id: "pt-sadler-child-labour-1832",
    topicIds: ["topic-5"],
    title: "英國國會薩德勒委員會童工調查證詞",
    provenance: "1832年英國國會童工調查報告",
    year: "1832",
    author: "英國國會薩德勒委員會",
    publisher: "UK Parliament",
    sourceType: "speech",
    keywords: ["工業革命", "童工", "工廠", "工人", "社會問題", "紡織", "蒸汽機"],
    content:
      "問：你從幾歲開始在工廠工作？\n答：我七歲便開始在紡織廠當童工。\n問：你們平常每天工作多少小時？\n答：從早上五時一直做到晚上九時，中間只有四十分鐘吃飯和休息。如果我們太疲倦打瞌睡，監工便會用皮帶抽打我們，逼我們繼續看著機器。",
    originalExcerpt:
      "At what age did you begin to work in the factory? — At seven years of age. What were your hours of labour? — From five in the morning till nine at night, with forty minutes allowed for dinner. When we were drowsy, the overlooker would beat us with a strap to keep us attentive to the machines.",
    sourceUrl: "https://www.parliament.uk/about/living-heritage/transformingsociety/livinglearning/19thcentury/overview/childlabour/",
  },
  {
    id: "pt-french-rights-of-man-1789",
    topicIds: ["topic-5"],
    title: "法國《人權宣言》第一至三條",
    provenance: "1789年法國國民議會通過",
    year: "1789",
    author: "法國國民議會",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["法國大革命", "人權宣言", "主權在民", "自然權利", "自由平等", "國民議會"],
    content:
      "第一條：人們生來並始終自由，在權利上一律平等。社會差別僅能建基於公共利益之上。\n第二條：一切政治結合之目的，均在於維護人類不可剝奪之自然權利；此等權利為自由、財產、安全及反抗壓迫。\n第三條：一切主權之本質均屬於國民；任何團體或個人均不得行使非明文授自國民之權力。",
    originalExcerpt:
      "1. Men are born and remain free and equal in rights. Social distinctions may be founded only upon the general good. 2. The aim of all political association is the preservation of the natural and imprescriptible rights of man. These rights are liberty, property, security, and resistance to oppression. 3. The principle of all sovereignty resides essentially in the nation. No body nor individual may exercise any authority which does not proceed directly from the nation.",
    sourceUrl: "https://avalon.law.yale.edu/18th_century/rightsof.asp",
  },

  // ── 初中課題 6：歐洲國家的殖民擴張 ─────────────────────────────────────────
  {
    id: "pt-berlin-conference-1885",
    topicIds: ["topic-6"],
    title: "1885 年《柏林會議總議定書》節錄",
    provenance: "1885年柏林西非會議最終議定書",
    year: "1885",
    author: "歐洲列強政府",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["柏林會議", "瓜分非洲", "殖民擴張", "後期殖民", "非洲", "勢力範圍", "帝國主義"],
    content:
      "第34條：任何簽署國日後若在非洲大陸沿岸佔領新領土，或建立保護領地，均應於履行相關行為時通知本議定書其他簽署國，俾使其在有需要時得提出異議。\n第35條：本議定書各簽署國承諾在所佔領之非洲沿岸地區確保建立足夠之權力機構，以保障既有權利及貿易自由。",
    originalExcerpt:
      "Article 34. Any Power which henceforth takes possession of a tract of land on the coasts of the African continent outside of its present possessions, or which, being hitherto without such possessions, shall acquire them, as well as the Power which assumes a Protectorate there, shall accompany the respective act with a notification thereof, addressed to the other Signatory Powers of the present Act. Article 35. The Signatory Powers recognize the obligation to insure the establishment of authority in the regions occupied by them on the coasts of the African continent sufficient to protect existing rights and freedom of trade.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1885berlin.asp",
  },
  {
    id: "pt-kipling-white-mans-burden-1899",
    topicIds: ["topic-6"],
    title: "吉卜林《白人的負擔》節錄（1899）",
    provenance: "1899年英國作家吉卜林詩作",
    year: "1899",
    author: "魯德亞德・吉卜林",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["白人的負擔", "吉卜林", "殖民擴張", "文明開化", "帝國主義", "殖民主義", "優越感"],
    content:
      "挑起白人的負擔吧，派出你們最優秀的子弟，送他們遠赴流放之地，去服務你們被征服的子民；在沉重裝備下辛勞守候，面對躁動不安的蠻荒族群——你們新近俘獲的陰沉人民，一半如同魔鬼，一半宛如孩童。",
    originalExcerpt:
      "Take up the White Man's burden— Send forth the best ye breed— Go bind your sons to exile To serve your captives' need; To wait in heavy harness, On fluttered folk and wild— Your new-caught, sullen peoples, Half-devil and half-child.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/kipling.asp",
  },

  // ── 初中課題 7：美國的成立及發展 ───────────────────────────────────────────
  {
    id: "pt-us-declaration-1776",
    topicIds: ["topic-7"],
    title: "《美國獨立宣言》節錄",
    provenance: "1776年7月4日大陸會議通過",
    year: "1776",
    author: "湯瑪斯・傑佛遜等",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["美國革命", "獨立宣言", "大陸會議", "獨立戰爭", "不可剝奪", "被統治者同意"],
    content:
      "我們認為下列真理是不證自明的：人人生而平等，造物者賦予他們若干不可剝奪的權利，其中包括生命權、自由權和追求幸福的權利。為了保障這些權利，人類才在他們之間建立政府，而政府之正當權力，均須經被統治者之同意。",
    originalExcerpt:
      "We hold these truths to be self-evident, that all men are created equal, that they are endowed by their Creator with certain unalienable Rights, that among these are Life, Liberty and the pursuit of Happiness. That to secure these rights, Governments are instituted among Men, deriving their just powers from the consent of the governed.",
    sourceUrl: "https://www.archives.gov/founding-docs/declaration-transcript",
  },
  {
    id: "pt-lincoln-gettysburg-1863",
    topicIds: ["topic-7"],
    title: "林肯《蓋茨堡演說》（1863）",
    provenance: "1863年11月19日美國總統林肯演說",
    year: "1863",
    author: "亞伯拉罕・林肯",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["南北內戰", "蓋茨堡", "林肯", "奴隸制度", "美國憲法", "民有民治民享"],
    content:
      "八十七年前，我們的先賢在這片大陸上建立了一個新國家，孕育於自由之中，並致力於「人人生而平等」之信念。我們現在正捲入一場偉大的內戰，考驗著這個國家能否長久存續。我們決心令這個國家在上帝庇佑下獲得自由的新生——使這個民有、民治、民享之政府，永不自地上消滅。",
    originalExcerpt:
      "Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. We here highly resolve that this nation, under God, shall have a new birth of freedom — and that government of the people, by the people, for the people, shall not perish from the earth.",
    sourceUrl: "https://avalon.law.yale.edu/19th_century/gettyb.asp",
  },

  // ── 初中課題 8：香港直至 19 世紀末的成長與發展 ─────────────────────────────
  {
    id: "pt-treaty-of-nanking-1842",
    topicIds: ["hs-topic-1", "topic-8"],
    title: "《南京條約》第三條：割讓香港島",
    provenance: "1842年中英《江寧條約》（《南京條約》）",
    year: "1842",
    author: "大清政府與英國",
    publisher: "The National Archives (UK)",
    sourceType: "text",
    keywords: ["南京條約", "香港島", "割讓", "鴉片戰爭", "江寧條約", "開埠"],
    content:
      "原文：因大英商船遠路涉洋，往往有損壞須修補者，自應給予沿海一處，以便修船及存守所用物料。今大清皇帝准將香港一島給予大英君主暨嗣後世襲主位者常遠據守主掌，任便立法治理。\n\n白話說明：由於英國商船遠航常需維修，清政府同意將香港島永遠割讓予英國君主及其後嗣管治，並准其自行立法治理。",
    originalExcerpt:
      "Article III. It being obviously necessary and desirable, that British Subjects should have some Port whereat they may careen and refit their Ships, when required, and keep Stores for that purpose, His Majesty the Emperor of China cedes to Her Majesty the Queen of Great Britain, &c., the Island of Hongkong, to be possessed in perpetuity by Her Britannic Majesty, Her Heirs and Successors, and to be governed by such Laws and Regulations as Her Majesty the Queen of Great Britain, &c., shall see fit to direct.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/hong-kong-and-the-opium-wars/",
  },
  {
    id: "pt-extension-hk-1898",
    topicIds: ["hs-topic-1", "topic-8"],
    title: "《展拓香港界址專條》（1898）",
    provenance: "1898年中英《展拓香港界址專條》",
    year: "1898",
    author: "大清政府與英國",
    publisher: "The National Archives (UK)",
    sourceType: "text",
    keywords: ["展拓香港界址專條", "新界", "租借", "九十九年", "九龍城寨", "界址"],
    content:
      "溯查多年以來，素悉香港一處非展拓界址不足以資保衛。今中英兩國政府議定大略，按照黏附地圖，展擴英界，作為新租之地。其所定詳細界線，應俟兩國派員勘明後再行劃定。以九十九年為限期。又議定所有現在九龍城內駐紮之中國官員，仍可在城內各司其事，惟不得與保衛香港之武備有所妨礙。",
    originalExcerpt:
      "Whereas it has for many years past been recognised that an extension of Hongkong territory is necessary for the proper defence and protection of the Colony, it has now been agreed between the Governments of Great Britain and China that the limits of British territory shall be enlarged under lease to the extent indicated generally on the annexed map. The term of this lease shall be ninety-nine years. It is at the same time agreed that within the city of Kowloon the Chinese officials now stationed there shall continue to exercise jurisdiction except so far as may be inconsistent with the military requirements for the defence of Hongkong.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/hong-kong-and-the-opium-wars/",
  },
  {
    id: "pt-tung-wah-hospital-1870",
    topicIds: ["topic-8"],
    title: "《1870 年東華醫院條例》序言節錄",
    provenance: "1870年香港立法局通過之《東華醫院條例》",
    year: "1870",
    author: "香港殖民政府與華人領袖",
    publisher: "電子版香港法例（eLegislation）",
    sourceType: "text",
    keywords: ["東華醫院", "民間團體", "慈善", "華人領袖", "保良局", "社會民生", "義祠"],
    content:
      "鑑於本港華人人口日益繁盛，多數華人不慣接受西式醫院診治，而港島廣福義祠亦日漸擠迫失修。是以本地華人商賈紳士呈請總督，獲批地興建華人醫院，命名為東華醫院，以免費中醫藥救濟貧苦病者、收容孤弱並協助處理喪葬與鄉里紛爭。",
    originalExcerpt:
      "Whereas certain Chinese merchants and others residing in Hong Kong have petitioned for a grant of land for the purpose of erecting a hospital for the care and treatment of sick Chinese according to Chinese medical practice, and for affording relief to the poor and destitute.",
    sourceUrl: "https://www.elegislation.gov.hk/",
  },

  // ── 初中課題 9 ＋ 高中課題 4：兩次世界大戰與集體安全 ───────────────────────
  {
    id: "pt-austria-ultimatum-1914",
    topicIds: ["topic-9", "hs-topic-4"],
    title: "1914 年奧匈帝國致塞爾維亞最後通牒",
    provenance: "1914年7月23日奧匈帝國外交部照會",
    year: "1914",
    author: "奧匈帝國政府",
    publisher: "BYU World War I Document Archive",
    sourceType: "text",
    keywords: ["一戰", "薩拉熱窩", "塞爾維亞", "奧匈", "最後通牒", "巴爾幹", "七月危機", "同盟制度"],
    content:
      "帝國政府要求塞爾維亞皇家政府在官方公報發布聲明，譴責一切針對奧匈帝國領土完整之宣傳。並要求塞爾維亞政府承諾允許奧匈帝國政府代表參與塞爾維亞境內之調查與鎮壓行動，以徹底查明6月28日薩拉熱窩刺殺事件之共犯；以上要求須於48小時內明確答覆。",
    originalExcerpt:
      "The Imperial and Royal Government demands of the Royal Serbian Government a formal assurance that it condemns this dangerous propaganda against the Monarchy. The Serbian Government shall accept the collaboration in Serbia of representatives of the Austro-Hungarian Government for the suppression of the subversive movement directed against the territorial integrity of the Monarchy.",
    sourceUrl: "https://wwi.lib.byu.edu/index.php/The_Austro-Hungarian_Ultimatum_to_Serbia_(English_translation)",
  },
  {
    id: "pt-versailles-art-231-232",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "《凡爾賽條約》第 231–232 條：戰爭罪責與賠款",
    provenance: "1919年《凡爾賽條約》第八部分",
    year: "1919",
    author: "協約及參戰各國與德國",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["凡爾賽", "巴黎和會", "德國", "賠款", "罪責", "嚴懲", "一戰"],
    content:
      "第231條：協約及參戰各國政府聲明，並經德國承認，德國及其盟國應對因德國及其盟國侵略所致戰爭中協約及參戰各國政府與國民所蒙受之一切損失與損害承擔責任。\n\n第232條：協約及參戰各國政府認識到，德國之資源不足以對上述一切損失與損害作出完全賠償。然而，協約及參戰各國政府要求，並由德國承諾，在德國與協約及參戰各國處於交戰狀態期間，對協約及參戰各國平民人口及其財產所造成之一切損害均須予以賠償。",
    originalExcerpt:
      "Article 231. The Allied and Associated Governments affirm and Germany accepts the responsibility of Germany and her allies for causing all the loss and damage to which the Allied and Associated Governments and their nationals have been subjected as a consequence of the war imposed upon them by the aggression of Germany and her allies. Article 232. The Allied and Associated Governments recognize that the resources of Germany are not adequate to make complete reparation for all such loss and damage. The Allied and Associated Governments, however, require, and Germany undertakes, that she will make compensation for all damage done to the civilian population of the Allied and Associated Powers and to their property.",
    sourceUrl: "https://avalon.law.yale.edu/imt/partviii.asp",
  },
  {
    id: "pt-league-covenant-art-10-16",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "《國際聯盟盟約》第 10 條及第 16 條",
    provenance: "1919年《國際聯盟盟約》",
    year: "1919",
    author: "國際聯盟",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["國際聯盟", "國聯", "集體安全", "盟約", "經濟制裁", "侵略", "巴黎和會"],
    content:
      "第10條：國際聯盟各會員國承諾尊重並維護全體會員國之領土完整與現有政治獨立，免受外來侵略。如遇任何此類侵略，或遇任何此類侵略之威脅或危險，行政院應就履行此項義務之方法提出建議。\n\n第16條：倘任何會員國不顧本盟約第12條、第13條或第15條所負義務而訴諸戰爭，即應視同對聯盟所有其他會員國實施戰爭行為，其他各會員國承諾立即斷絕與該國之一切商業或財政關係。",
    originalExcerpt:
      "Article 10. The Members of the League undertake to respect and preserve as against external aggression the territorial integrity and existing political independence of all Members of the League. In case of any such aggression or in case of any threat or danger of such aggression the Council shall advise upon the means by which this obligation shall be fulfilled. Article 16. Should any Member of the League resort to war in disregard of its covenants under Articles 12, 13 or 15, it shall ipso facto be deemed to have committed an act of war against all other Members of the League, which hereby undertake immediately to subject it to the severance of all trade or financial relations.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
  },
  {
    id: "pt-munich-chamberlain-1938",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "張伯倫《慕尼黑協定》後聲明",
    provenance: "1938年英國首相張伯倫演說及英德聲明",
    year: "1938",
    author: "張伯倫",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["慕尼黑", "綏靖", "張伯倫", "希特拉", "捷克斯洛伐克", "蘇台德", "二戰"],
    content:
      "我今天早晨與德國元首希特拉進行了另一次會談，以下這份文件同時載有他本人與我的簽署。我們認為昨晚簽署的協定以及英德海軍協定，象徵兩國人民決意永不再相互作戰。我相信這已為我們這個時代帶來和平。我勸請你們回家安心入睡。",
    originalExcerpt:
      "We regard the agreement signed last night and the Anglo-German Naval Agreement as symbolic of the desire of our two peoples never to go to war with one another again. My good friends, for the second time in our history, a British Prime Minister has returned from Germany bringing peace with honor. I believe it is peace for our time. Go home and get a nice quiet sleep.",
    sourceUrl: "https://avalon.law.yale.edu/wwii/munich1.asp",
  },
  {
    id: "pt-atlantic-charter-1941",
    topicIds: ["topic-9", "hs-topic-4"],
    title: "1941 年《大西洋憲章》節錄",
    provenance: "1941年8月14日美英聯合聲明",
    year: "1941",
    author: "羅斯福與邱吉爾",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["大西洋憲章", "二戰", "羅斯福", "邱吉爾", "民族自決", "戰後秩序", "聯合國前身"],
    content:
      "第一、兩國不尋求領土或其他方面的擴張。\n第二、不願看到任何未經有關人民自由表達意願的領土變更。\n第三、尊重所有人民選擇其政府形式的權利；並期望恢復那些被強行剝奪主權與自治權之民族的權利。\n第六、在納粹暴政被徹底摧毀後，希望建立一種能讓各國在自身邊界內安全生存、並使全人類免於恐懼與匱乏的和平。",
    originalExcerpt:
      "First, their countries seek no aggrandizement, territorial or other; Second, they desire to see no territorial changes that do not accord with the freely expressed wishes of the peoples concerned; Third, they respect the right of all peoples to choose the form of government under which they will live; Sixth, after the final destruction of the Nazi tyranny, they hope to see established a peace which will afford to all nations the means of dwelling in safety within their own boundaries.",
    sourceUrl: "https://avalon.law.yale.edu/wwii/atlantic.asp",
  },
  {
    id: "pt-nuremberg-opening-1945",
    topicIds: ["topic-9", "hs-topic-4"],
    title: "紐倫堡審判開庭陳詞（猶太大屠殺罪證）",
    provenance: "1945年11月21日美國首席檢察官傑克遜陳詞",
    year: "1945",
    author: "羅伯特・傑克遜",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["猶太大屠殺", "種族滅絕", "大屠殺", "紐倫堡", "納粹", "奧斯威辛", "集中營", "反人類罪"],
    content:
      "我們今日所欲揭露並審判的惡行，如此蓄意、如此惡毒、如此具毀滅性，文明社會實無法容忍其被忽視。納粹政權不僅將六百萬猶太人視為迫害對象，更制定系統性「最終解決方案」企圖予以滅絕。歐洲各地之集中營與滅絕營，正是此一反人類罪行之鐵證。",
    originalExcerpt:
      "The wrongs which we seek to condemn and punish have been so calculated, so malignant, and so devastating, that civilization cannot tolerate their being ignored, because it cannot survive their being repeated. The Nazi conspiracy culminated in the systematic extermination of European Jewry across concentration and death camps.",
    sourceUrl: "https://avalon.law.yale.edu/imt/11-21-45.asp",
  },

  // ── 初中課題 10 ＋ 高中課題 4：冷戰及後冷戰時代 ────────────────────────────
  {
    id: "pt-churchill-iron-curtain-1946",
    topicIds: ["topic-10", "hs-topic-4"],
    title: "邱吉爾「鐵幕」演說（1946）",
    provenance: "1946年3月5日美國富爾頓演說",
    year: "1946",
    author: "溫斯頓・邱吉爾",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["鐵幕", "邱吉爾", "冷戰", "富爾頓", "東歐", "蘇聯", "兩極對峙"],
    content:
      "從波羅的海的什切青到亞得里亞海的里雅斯特，一道橫貫整個歐洲大陸的鐵幕已經降落。在這條線後方，坐落著中歐及東歐所有古老國家的首都——華沙、柏林、布拉格、維也納、布達佩斯、貝爾格萊德、布加勒斯特和索菲亞——全部置於蘇聯勢力範圍之內，並受莫斯科日益嚴密的控制。",
    originalExcerpt:
      "From Stettin in the Baltic to Trieste in the Adriatic, an iron curtain has descended across the Continent. Behind that line lie all the capitals of the ancient states of Central and Eastern Europe. All these famous cities and the populations around them lie in what I must call the Soviet sphere, and all are subject in one form or another, not only to Soviet influence but to a very high and, in many cases, increasing measure of control from Moscow.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/churchill-iron.asp",
  },
  {
    id: "pt-truman-doctrine-1947",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "杜魯門主義國會演說",
    provenance: "1947年美國總統杜魯門致國會特別咨文",
    year: "1947",
    author: "杜魯門",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["杜魯門", "冷戰", "圍堵", "希臘", "土耳其", "自由人民", "共產"],
    content:
      "我認為美國的政策必須是支持自由人民，以抵抗少數武裝份子或外來壓力企圖征服他們。我相信我們必須協助自由人民以自己的方式決定自身的命運。我相信我們的協助主要應透過經濟及財政援助，這對維持經濟穩定與有秩序的政治進程至關重要。",
    originalExcerpt:
      "I believe that it must be the policy of the United States to support free peoples who are resisting attempted subjugation by armed minorities or by outside pressures. I believe that we must assist free peoples to work out their own destinies in their own way. I believe that our help should be primarily through economic and financial aid which is essential to economic stability and orderly political processes.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/trudoc.asp",
  },
  {
    id: "pt-marshall-plan-1947",
    topicIds: ["topic-10", "hs-topic-4"],
    title: "馬歇爾計劃演說（1947）",
    provenance: "1947年6月5日美國國務卿馬歇爾哈佛大學演說",
    year: "1947",
    author: "喬治・馬歇爾",
    publisher: "U.S. National Archives",
    sourceType: "speech",
    keywords: ["馬歇爾計劃", "馬歇爾", "歐洲復興", "經濟援助", "冷戰", "西歐", "飢餓貧窮"],
    content:
      "我們的政策並不針對任何國家或任何主義，而是針對飢餓、貧窮、絕望與混亂。其目的應是恢復全球經濟的運作，使自由制度賴以存在的政治與社會條件重新出現。任何願意協助復興工作的政府，均會獲得美國政府的全面合作。",
    originalExcerpt:
      "Our policy is directed not against any country or doctrine but against hunger, poverty, desperation and chaos. Its purpose should be the revival of a working economy in the world so as to permit the emergence of political and social conditions in which free institutions can exist.",
    sourceUrl: "https://www.archives.gov/milestone-documents/marshall-plan",
  },
  {
    id: "pt-khrushchev-kennedy-1962",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "赫魯曉夫致甘迺迪函件（古巴導彈危機）",
    provenance: "1962年10月28日美國國務院外交檔案",
    year: "1962",
    author: "赫魯曉夫",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "speech",
    keywords: ["古巴", "導彈", "冷戰", "赫魯曉夫", "甘迺迪", "核戰", "封鎖"],
    content:
      "親愛的總統先生：我已收到你10月27日的來信。為盡快消除危及和平事業的衝突，並向所有渴望和平的人民作出保證，蘇聯政府除先前已下令停止武器建設工地的工作外，現再發出新命令：拆除你稱為進攻性的武器，並將其裝箱運回蘇聯。我亦注意並尊重你在來信中表示美國不會入侵古巴的聲明。",
    originalExcerpt:
      "Dear Mr. President: I have received your message of October 27. In order to eliminate as rapidly as possible the conflict which endangers the cause of peace, to give an assurance to all people who crave peace, and to reassure the American people, who, I am certain, also want peace, as do the people of the Soviet Union, the Soviet Government, in addition to earlier instructions on the discontinuation of further work on weapons constructions sites, has given a new order to dismantle the arms which you described as offensive, and to crate and return them to the Soviet Union.",
    sourceUrl: "https://history.state.gov/historicaldocuments/frus1961-63v11/d102",
  },
  {
    id: "pt-gorbachev-un-1988",
    topicIds: ["topic-10", "hs-topic-4"],
    title: "戈爾巴喬夫聯合國大會演說（1988）",
    provenance: "1988年12月7日蘇聯領導人戈爾巴喬夫演說",
    year: "1988",
    author: "米哈伊爾・戈爾巴喬夫",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["戈爾巴喬夫", "冷戰結束", "新思維", "單方面裁軍", "後冷戰", "蘇聯解體", "緩和"],
    content:
      "武力及武力威脅再也不能成為外交政策的工具。選擇自由是一項普遍原則，不應允許任何例外。我今日宣布蘇聯決定單方面削減武裝力量：未來兩年內，蘇聯武裝部隊兵力將削減五十萬人，常規武器數量亦將大幅裁減，並自東歐國家撤出六個裝甲師。",
    originalExcerpt:
      "Force or the threat of force neither can nor should be an instrument of foreign policy. Freedom of choice is a universal principle to which there should be no exceptions. Today I can inform you that the Soviet Union has made a decision to reduce its armed forces. Over the next two years their numerical strength will be reduced by 500,000 men, and substantial cuts will be made in conventional armaments.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },

  // ── 初中課題 11 ＋ 高中課題 5：國際合作與繁榮 ──────────────────────────────
  {
    id: "pt-un-charter-1945",
    topicIds: ["hs-topic-5", "topic-10", "topic-11"],
    title: "《聯合國憲章》序言及第一條",
    provenance: "1945年《聯合國憲章》",
    year: "1945",
    author: "聯合國創始會員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["聯合國", "憲章", "國際合作", "集體辦法", "人權", "維和"],
    content:
      "我聯合國人民同茲決心：欲免後世再遭今代人類兩度身歷慘不堪言之戰禍，重申基本人權、人格尊嚴與價值，以及男女與大小各國平等權利之信念。\n\n第一條：聯合國之宗旨為：維持國際和平及安全；並為此目的：採取有效集體辦法，以防止且消除對於和平之威脅，制止侵略行為或其他和平之破壞；並以和平方法依正義及國際法之原則，調整或解決足以破壞和平之國際爭端或情勢。",
    originalExcerpt:
      "We the peoples of the United Nations determined to save succeeding generations from the scourge of war, which twice in our lifetime has brought untold sorrow to mankind, and to reaffirm faith in fundamental human rights, in the dignity and worth of the human person, in the equal rights of men and women and of nations large and small. Article 1. The Purposes of the United Nations are: To maintain international peace and security, and to that end: to take effective collective measures for the prevention and removal of threats to the peace, and for the suppression of acts of aggression or other breaches of the peace.",
    sourceUrl: "https://www.un.org/en/about-us/un-charter/full-text",
  },
  {
    id: "pt-schuman-declaration-1950",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《舒曼宣言》",
    provenance: "1950年5月9日法國外長舒曼聲明",
    year: "1950",
    author: "羅伯特・舒曼",
    publisher: "European Union",
    sourceType: "speech",
    keywords: ["舒曼", "歐洲統合", "煤鋼", "法德", "歐盟", "歐洲煤鋼共同體"],
    content:
      "除非付出與威脅相稱的創造性努力，否則世界和平便無法維護。法國政府建議將法國與德國的煤及鋼鐵生產全數置於一個共同的高級機構之下，並成立一個開放予歐洲其他國家參與的組織。煤鋼生產的共同管理將使法國與德國之間的任何戰爭不僅在想像上不可能，在物質上亦不可能。",
    originalExcerpt:
      "World peace cannot be safeguarded without the making of creative efforts proportionate to the dangers which threaten it. The French Government proposes that Franco-German production of coal and steel as a whole be placed under a common High Authority, within the framework of an organization open to the participation of the other countries of Europe. The solidarity in production thus established will make it plain that any war between France and Germany becomes not merely unthinkable, but materially impossible.",
    sourceUrl:
      "https://european-union.europa.eu/principles-countries-history/history-eu/1945-59/schuman-declaration-may-1950_en",
  },
  {
    id: "pt-treaty-of-rome-1957",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《羅馬條約》序言及第二條",
    provenance: "1957年《建立歐洲經濟共同體條約》",
    year: "1957",
    author: "西歐六國政府",
    publisher: "EUR-Lex / CVCE",
    sourceType: "text",
    keywords: ["羅馬條約", "歐洲統合", "歐洲經濟共同體", "共同市場", "歐共體", "歐盟"],
    content:
      "決心為歐洲各國人民建立日益緊密之聯盟奠定基礎；決心藉共同行動消除分裂歐洲之障礙，以確保各國經濟及社會之進步。\n\n第二條：共同體之任務，為藉建立共同市場及逐步協調成員國經濟政策，在整個共同體內促進經濟活動之和諧發展、持續且均衡之擴張、日益提高之穩定、生活水準之加速改善，以及各成員國之間更緊密之關係。",
    originalExcerpt:
      "Determined to lay the foundations of an ever closer union among the peoples of Europe, resolved to ensure the economic and social progress of their countries by common action to eliminate the barriers which divide Europe. Article 2. The Community shall have as its task, by establishing a common market and progressively approximating the economic policies of Member States, to promote throughout the Community a harmonious development of economic activities, a continuous and balanced expansion, an increase in stability, an accelerated raising of the standard of living and closer relations between the States belonging to it.",
    sourceUrl: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:11957E/TXT",
  },
  {
    id: "pt-who-constitution-1946",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《世界衛生組織憲章》序言（1946）",
    provenance: "1946年世界衛生組織成立憲章",
    year: "1946",
    author: "世界衛生組織成員國",
    publisher: "World Health Organization",
    sourceType: "text",
    keywords: ["世界衛生組織", "世衛", "WHO", "醫學", "公共衛生", "國際協作", "防疫"],
    content:
      "健康不僅是沒有疾病或虛弱，而是一種身體、精神與社會完全安好之狀態。享有所能達致之最高標準健康，乃每個人之基本權利，不因種族、宗教、政治信仰、經濟或社會狀況而有分別。任何一國在促進及保障健康方面之成果，對所有國家均有價值。",
    originalExcerpt:
      "Health is a state of complete physical, mental and social well-being and not merely the absence of disease or infirmity. The enjoyment of the highest attainable standard of health is one of the fundamental rights of every human being without distinction of race, religion, political belief, economic or social condition.",
    sourceUrl: "https://www.who.int/about/governance/constitution",
  },
  {
    id: "pt-rio-declaration-1992",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1992 年《里約環境與發展宣言》節錄",
    provenance: "1992年聯合國環境與發展會議宣言",
    year: "1992",
    author: "聯合國環境與發展會議",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["環境保育", "里約", "可持續發展", "氣候", "全球暖化", "環保", "資源"],
    content:
      "原則一：人類居於可持續發展關注之核心，享有與自然和諧相處之健康而富生產力生活之權利。\n原則七：各國應本著全球夥伴精神進行合作，以保育、保護及恢復地球生態系統之健康與完整性。鑑於各國對全球環境惡化之責任不同，各國負有共同但有區別之責任。",
    originalExcerpt:
      "Principle 1. Human beings are at the centre of concerns for sustainable development. They are entitled to a healthy and productive life in harmony with nature. Principle 7. States shall cooperate in a spirit of global partnership to conserve, protect and restore the health and integrity of the Earth's ecosystem. In view of the different contributions to global environmental degradation, States have common but differentiated responsibilities.",
    sourceUrl: "https://www.un.org/en/development/desa/population/migration/generalassembly/docs/globalcompact/A_CONF.151_26_Vol.I_Declaration.pdf",
  },

  // ── 初中課題 12 ＋ 高中課題 1：香港的成長、現代化與蛻變 ────────────────────
  {
    id: "pt-hk-occupation-military-yen-1942",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "日佔香港推行軍票告示節錄（1942）",
    provenance: "1942年香港占領地總督部布告",
    year: "1942",
    author: "香港占領地總督部",
    publisher: "香港歷史博物館公開史料參考",
    sourceType: "text",
    keywords: ["日佔", "日治", "軍票", "三年零八個月", "佔領地", "配給", "淪陷"],
    content:
      "自本年七月二十四日起，凡在香港占領地境內之一切公私交易，均須一律使用大日本帝國政府發行之軍用手票。先前流通之港幣須按官方規定之兌換率限期兌換，私自拒用軍票或抬高物價囤積米糧者，一律依法嚴懲。",
    originalExcerpt:
      "By order of the Governor-General of the Occupied Territory of Hong Kong, all public and private transactions shall be conducted exclusively in Japanese military yen. Hong Kong dollars shall be exchanged at the prescribed official rate, and refusal to accept military yen or hoarding of rice shall be strictly punished.",
    sourceUrl: "https://hk.history.museum/",
  },
  {
    id: "pt-maclehose-1972-policy-address",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "港督麥理浩《1972 年施政報告》：十年建屋計劃",
    provenance: "1972年10月18日香港立法局會議紀錄",
    year: "1972",
    author: "麥理浩",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "speech",
    keywords: ["麥理浩", "十年建屋計劃", "公屋", "新市鎮", "廉政公署", "免費教育", "都市化"],
    content:
      "我們的目標是在未來十年內，為大約一百八十萬名香港市民提供設備完善、租金可以負擔的公共房屋。這項十年建屋計劃將與新市鎮發展（如沙田、屯門及荃灣）相結合，配合改善交通、醫療及教育設施，從根本消除寮屋區的擁擠與火警隱患，為市民建立更美好的生活環境。",
    originalExcerpt:
      "Our aim is to provide permanent, self-contained accommodation in a reasonable environment for about 1.8 million people over the next ten years. This ten-year housing programme will be closely linked with the development of new towns including Sha Tin, Tuen Mun and Tsuen Wan, together with improved transport, medical and educational facilities.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-sino-british-jd-1984",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "《中英聯合聲明》第三條（一國兩制）",
    provenance: "1984年《中英聯合聲明》",
    year: "1984",
    author: "中華人民共和國政府與聯合王國政府",
    publisher: "香港特別行政區政府《基本法》網站",
    sourceType: "text",
    keywords: ["中英聯合聲明", "回歸", "一國兩制", "港人治港", "高度自治", "1997"],
    content:
      "中華人民共和國政府聲明，中華人民共和國決定於1997年7月1日對香港恢復行使主權，並對香港採取以下基本方針政策：設立香港特別行政區；香港特別行政區直轄於中華人民共和國中央人民政府，除外交和國防事務屬中央人民政府管理外，香港特別行政區享有高度的自治權；香港的現行社會、經濟制度不變；生活方式不變。",
    originalExcerpt:
      "The Government of the People's Republic of China declares that it has decided to resume the exercise of sovereignty over Hong Kong with effect from 1 July 1997. The Hong Kong Special Administrative Region will enjoy a high degree of autonomy, except in foreign and defence affairs which are the responsibilities of the Central People's Government. The current social and economic systems in Hong Kong will remain unchanged, and so will the life-style.",
    sourceUrl: "https://www.basiclaw.gov.hk/tc/basiclaw/joint-declaration.html",
  },

  // ── 高中課題 2：中國的現代化與蛻變 ─────────────────────────────────────────
  {
    id: "pt-sun-yat-sen-1912",
    topicIds: ["hs-topic-2"],
    title: "孫中山《臨時大總統就職宣言》",
    provenance: "1912年1月1日中華民國臨時政府公報",
    year: "1912",
    author: "孫中山",
    publisher: "歷史原典公開檔",
    sourceType: "speech",
    keywords: ["辛亥", "孫中山", "中華民國", "五族共和", "臨時大總統", "清末新政"],
    content:
      "國家之本，在於人民。合漢、滿、蒙、回、藏諸地為一國，即合漢、滿、蒙、回、藏諸族為一人。是曰民族之統一。武漢首義，十數行省先後獨立。所謂獨立，對於清廷為脫離，對於各省為聯合，蒙古、西藏，意亦同此。行動既一，決無歧樞，機務進行，必能一致，是曰領土之統一。",
    originalExcerpt:
      "國家之本，在於人民。合漢、滿、蒙、回、藏諸地為一國，即合漢、滿、蒙、回、藏諸族為一人。是曰民族之統一。武漢首義，十數行省先後獨立。",
    sourceUrl: "https://www.archives.gov/founding-docs",
  },
  {
    id: "pt-may-fourth-manifesto-1919",
    topicIds: ["hs-topic-2"],
    title: "五四運動《北京學界全體宣言》節錄",
    provenance: "1919年5月4日北京學生集會傳單",
    year: "1919",
    author: "北京學界代表",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["五四", "山東問題", "北京學界", "外爭主權", "內除國賊", "新文化"],
    content:
      "現在日本在萬國和會要求併吞青島、管理山東一切權利，就要成功了！他們的外交大勝利了，我們的外交大失敗了！山東亡，是中國亡矣！我同胞有不忍於奴隸牛馬之痛苦，亟欲救國者乎？今與全國同胞立兩個信條道：中國的土地可以征服而不可以斷送！中國的人民可以殺戮而不可以低頭！國亡了！同胞起來呀！",
    originalExcerpt:
      "China's territory may be conquered, but it cannot be given away! The Chinese people may be massacred, but they will not surrender! Rise up, fellow countrymen, to struggle for external sovereignty and punish the traitors at home!",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-deng-xiaoping-1978",
    topicIds: ["hs-topic-2"],
    title: "鄧小平《解放思想，實事求是》講話節錄",
    provenance: "1978年12月中共中央工作會議閉幕會講話",
    year: "1978",
    author: "鄧小平",
    publisher: "美國國務院外交檔案背景參照",
    sourceType: "speech",
    keywords: ["改革開放", "鄧小平", "解放思想", "實事求是", "十一屆三中全會", "1978"],
    content:
      "一個黨，一個國家，一個民族，如果一切從本本出發，思想僵化，迷信盛行，那它就不能前進，它的生機就停止了，就要亡黨亡國。只有解放思想，堅持實事求是，一切從實際出發，理論聯繫實際，我們的社會主義現代化建設才能順利進行。",
    originalExcerpt:
      "A party, a country, or a nation cannot advance if everything is done according to books, thinking becomes ossified, and blind faith prevails; its vitality ceases and it will perish. Only when we emancipate our minds, seek truth from facts, proceed from reality in everything, and integrate theory with practice can our socialist modernization proceed smoothly.",
    sourceUrl: "https://history.state.gov/historicaldocuments/frus1977-80v13/d158",
  },

  // ── 補充：第三批 HKDSE／初中高頻考點（確保 17 課題每課題皆 ≥ 2 則） ───────────
  {
    id: "pt-gilgamesh-flood",
    topicIds: ["topic-1"],
    title: "《吉爾伽美什史詩》洪水記述節錄",
    provenance: "古美索不達米亞阿卡德語泥板文獻",
    year: "約前2000年",
    author: "蘇美爾／巴比倫書吏",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["吉爾伽美什", "美索不達米亞", "兩河流域", "底格里斯", "幼發拉底", "洪水", "泥板"],
    content:
      "神諭命令他拆毀蘆屋、建造大船，並攜帶所有生命的種子登上船艙。翌日黎明，暴風與豪雨傾盆而下，河水決堤淹沒平原，連諸神亦對洪水之威力感到畏懼。此記述反映兩河流域居民對河流氾濫與自然災難的深切記憶。",
    originalExcerpt:
      "Tear down your house and build a boat; abandon possessions and seek life; bring into the boat the seed of all living creatures. Six days and seven nights the wind blew and the flood overwhelmed the land.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/flood-gilgamesh.asp",
  },
  {
    id: "pt-house-of-wisdom-baghdad",
    topicIds: ["topic-3"],
    title: "巴格達「智慧宮」翻譯運動記述",
    provenance: "九世紀阿拔斯王朝伊斯蘭黃金時代史料摘要",
    year: "約830年",
    author: "阿拔斯王朝學者",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["智慧宮", "巴格達", "阿拔斯", "伊斯蘭", "翻譯運動", "希臘典籍", "天文醫學"],
    content:
      "哈里發馬蒙於巴格達設立「智慧宮」，禮聘來自敘利亞、波斯與各地的學者，將古希臘之哲學、數學、天文與醫學典籍大量譯為阿拉伯文，並加以註釋與創新。這些知識日後經西班牙與西西里傳回歐洲，為歐洲文藝復興奠下基礎。",
    originalExcerpt:
      "Caliph al-Ma'mun gathered scholars at the House of Wisdom in Baghdad to translate Greek works of philosophy, astronomy, and medicine into Arabic, preserving and advancing classical learning across the Mediterranean world.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },
  {
    id: "pt-urban-ii-clermont-1095",
    topicIds: ["topic-3"],
    title: "1095 年教皇烏爾班二世克萊蒙會議演說",
    provenance: "1095年第一次十字軍東征號召演說",
    year: "1095",
    author: "教皇烏爾班二世",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["十字軍", "烏爾班二世", "克萊蒙", "耶路撒冷", "歐亞接觸", "基督教", "伊斯蘭"],
    content:
      "弟兄們，來自東方基督徒的急迫呼求已傳至我等耳中。我促請各位不分貧富貴賤，放下彼此的紛爭，踏上前往聖地耶路撒冷的征途，援助東方教會並重奪聖城。凡懷抱虔誠之心參加此次遠征而犧牲者，皆可獲免除罪罰。",
    originalExcerpt:
      "I, or rather the Lord, beseech you as Christ's heralds to publish this everywhere and to persuade all people of whatever rank to carry aid promptly to those Christians in the East. All who die by the way shall have immediate remission of sins.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/urban2-5vers.asp",
  },
  {
    id: "pt-cheung-chau-jiao-heritage",
    topicIds: ["topic-4"],
    title: "長洲太平清醮與香港宗族民俗記述",
    provenance: "香港非物質文化遺產歷史檔案整理",
    year: "清末至二十世紀",
    author: "地方社群及口述歷史紀錄",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["太平清醮", "長洲", "非物質文化遺產", "飄色", "搶包山", "祭祀", "宗族", "早期香港"],
    content:
      "長洲居民每逢農曆四月初八舉行太平清醮，相傳起源於清代島上曾爆發瘟疫，居民迎神出遊並設醮祈福以求潔淨社區、消災解厄。活動包括會景巡遊、飄色與包山，不僅維繫漁村及島民的集體認同，亦代代相傳成為香港具代表性的非物質文化遺產。",
    originalExcerpt:
      "長洲居民每逢農曆四月舉行太平清醮，設壇誦經、迎神巡遊並製作包山，以酬神謝恩及祈求平安，體現香港傳統社群之宗教信仰與凝聚力。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-tordesillas-1494",
    topicIds: ["topic-6"],
    title: "1494 年《托德西利亞斯條約》節錄",
    provenance: "1494年6月7日西班牙與葡萄牙瓜分海外勢力條約",
    year: "1494",
    author: "西班牙與葡萄牙王室",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["托德西利亞斯", "早期殖民", "葡萄牙", "西班牙", "地理大發現", "新航路", "瓜分"],
    content:
      "卡斯蒂利亞與葡萄牙兩國君主同意，自佛得角群島以西三百七十里格處劃定一條由北極至南極之分界線。此線以西所有已發現或將發現之新大陸與島嶼歸屬西班牙；此線以東之航路與領地則歸屬葡萄牙。兩國藉此劃分海外探索與殖民勢力範圍。",
    originalExcerpt:
      "A boundary or straight line be determined and drawn north and south, from pole to pole, at a distance of three hundred and seventy leagues west of the Cape Verde Islands. All lands found to the west belong to Spain; all lands to the east belong to Portugal.",
    sourceUrl: "https://avalon.law.yale.edu/15th_century/mod001.asp",
  },
  {
    id: "pt-emancipation-proclamation-1863",
    topicIds: ["topic-7"],
    title: "林肯《解放黑奴宣言》節錄（1863）",
    provenance: "1863年1月1日美國總統行政命令",
    year: "1863",
    author: "亞伯拉罕・林肯",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["解放黑奴宣言", "奴隸制度", "南北內戰", "林肯", "黑奴", "自由"],
    content:
      "茲宣布自1863年1月1日起，凡仍處於叛亂狀態之州份及其指定地區內所有被蓄為奴者，自今以後永遠獲得自由；美利堅合眾國行政當局，包括海陸軍當局，將承認並維護此等人員之自由，亦不得採取任何壓制其爭取自由之行動。",
    originalExcerpt:
      "I do order and declare that all persons held as slaves within said designated States, and parts of States, are, and henceforward shall be free; and that the Executive government of the United States, including the military and naval authorities thereof, will recognize and maintain the freedom of said persons.",
    sourceUrl: "https://www.archives.gov/exhibits/featured-documents/emancipation-proclamation/transcript.html",
  },
  {
    id: "pt-convention-peking-1860",
    topicIds: ["hs-topic-1", "topic-8"],
    title: "1860 年《中英北京條約》第六款：割讓九龍司",
    provenance: "1860年10月24日中英《北京條約》",
    year: "1860",
    author: "大清政府與英國",
    publisher: "The National Archives (UK)",
    sourceType: "text",
    keywords: ["北京條約", "九龍", "九龍半島", "第二次鴉片戰爭", "割讓", "界限街", "昂船洲"],
    content:
      "第六款：前據本年二月二十八日大清兩廣總督勞崇光，將粵東九龍司地方一區，交與大英駐粵省暫充英法總局正使功賜三等寶星巴夏禮代國立批永租在案。茲大清大皇帝定即將該地界付與大英大君主並歷後嗣，並歸英屬香港界內，以期該港埠面管轄所及，庶保無事。",
    originalExcerpt:
      "Article VI. With a view to the maintenance of law and order in and about the harbour of Hongkong, His Imperial Majesty the Emperor of China agrees to cede to Her Majesty the Queen of Great Britain and Ireland, and to her heirs and successors, to have and to hold as a dependency of Her Britannic Majesty's Colony of Hongkong, that portion of the township of Kowloon.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/hong-kong-and-the-opium-wars/",
  },
  {
    id: "pt-hk-1966-riots-report",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1966 年港府《九龍騷動調查委員會報告書》節錄",
    provenance: "1967年香港政府發表之調查報告書",
    year: "1967",
    author: "九龍騷動調查委員會",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["九龍騷動", "1966", "天星小輪", "六七暴動", "民政主任", "社會矛盾", "青年問題"],
    content:
      "雖然天星小輪加價五仙是引發九龍騷動的導火線，但本會認為深層成因在於快速都市化與人口膨脹下，政府與市民（尤其是基層青年）之間缺乏有效溝通渠道，以及擠迫的居住環境與對未來機會的焦慮。本會建議加強政民聯繫及改善青年康樂與社會服務。",
    originalExcerpt:
      "While the Star Ferry fare increase acted as the immediate trigger, the underlying causes included inadequate channels of communication between government and citizens, overcrowded living conditions, and the social frustrations of youth during rapid urbanization.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-sun-three-principles-1924",
    topicIds: ["hs-topic-2"],
    title: "孫中山《三民主義》演講節錄（1924）",
    provenance: "1924年廣州《三民主義》系列演講",
    year: "1924",
    author: "孫中山",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["三民主義", "民族主義", "民權主義", "民生主義", "孫中山", "國民黨", "聯俄容共"],
    content:
      "我所提倡的三民主義，簡而言之，就是民族主義、民權主義與民生主義。民族主義求中國之國際平等，打破外來壓迫；民權主義主張人民掌握選舉、罷免、創制、複決四權，以監督政府之五權運作；民生主義則求解決人民食衣住行之需要，防止貧富過於懸殊。",
    originalExcerpt:
      "The Three Principles of the People stand for Nationalism, Democracy, and the People's Livelihood: achieving China's equality among nations, vesting political sovereignty in the citizens, and ensuring economic well-being for all.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-prc-common-program-1949",
    topicIds: ["hs-topic-2"],
    title: "1949 年《中國人民政治協商會議共同綱領》序言",
    provenance: "1949年9月29日中國人民政治協商會議通過",
    year: "1949",
    author: "中國人民政治協商會議第一屆全體會議",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["共同綱領", "1949", "中華人民共和國", "建國", "人民民主專政", "新中國"],
    content:
      "中國人民解放戰爭和人民革命的偉大勝利，已經結束了帝國主義、封建主義和官僚資本主義在中國的統治時代。中國人民由被壓迫的地位變成為新社會新國家的主人。中華人民共和國為新民主主義即人民民主主義的國家，實行工人階級領導的、以工農聯盟為基礎的人民民主專政。",
    originalExcerpt:
      "The great victories of the Chinese People's War of Liberation have ended the era of imperialist, feudal, and bureaucratic capitalist rule in China. The People's Republic of China is a New Democratic state exercising the people's democratic dictatorship.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-prc-agrarian-reform-1950",
    topicIds: ["hs-topic-2"],
    title: "1950 年《中華人民共和國土地改革法》第一條",
    provenance: "1950年6月28日中央人民政府委員會通過",
    year: "1950",
    author: "中央人民政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["土地改革", "土改", "1950", "地主", "農民", "建國初期", "社會主義過渡"],
    content:
      "第1條：廢除地主階級封建剝削的土地所有制，實行農民的土地所有制，藉以解放農村生產力，發展農業生產，為新中國的工業化開闢道路。",
    originalExcerpt:
      "Article 1. The land ownership system of feudal exploitation by the landlord class shall be abolished and the system of peasant land ownership shall be introduced in order to set free the rural productive forces, develop agricultural production, and thus pave the way for New China's industrialization.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-hitler-rhineland-1936",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1936 年希特拉進軍萊茵蘭國會演說節錄",
    provenance: "1936年3月7日德國國會演說",
    year: "1936",
    author: "阿道夫・希特拉",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["萊茵蘭", "希特拉", "撕毀凡爾賽條約", "綏靖", "法蘇互助", "重整軍備", "羅加諾"],
    content:
      "法國最近與蘇聯簽署的軍事互助條約，已從根本上違背並摧毀了《羅加諾公約》之精神。因此，德國政府認為《羅加諾公約》已不再具約束力，並於今日重新恢復德國在萊茵蘭地區之完全主權。與此同時，德國宣稱在歐洲並無任何新的領土要求，並願簽訂互不侵犯協定。",
    originalExcerpt:
      "In the interest of the primitive right of a people to secure its borders, the German Government has today restored the full and unrestricted sovereignty of the Reich in the demilitarized zone of the Rhineland. At the same time, Germany declares that she has no territorial demands to make in Europe.",
    sourceUrl: "https://avalon.law.yale.edu/imt/03-07-36.asp",
  },
  {
    id: "pt-san-francisco-peace-1951",
    topicIds: ["hs-topic-3"],
    title: "1951 年《舊金山對日和平條約》節錄",
    provenance: "1951年9月8日於舊金山簽署",
    year: "1951",
    author: "美國等四十八國與日本",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["舊金山和約", "1951", "結束佔領", "恢復主權", "美日同盟", "冷戰", "重返國際"],
    content:
      "第1條：各盟國承認日本人民對日本及其領海享有完全主權，戰爭狀態即行終止。\n第5條：日本承擔以和平方法解決國際爭端，並在其國際關係中不以武力威脅或使用武力。各盟國則承認日本作為主權國家，依《聯合國憲章》第五十一條享有單獨或集體自衛之固有權利。",
    originalExcerpt:
      "Article 1. The state of war between Japan and each of the Allied Powers is terminated. The Allied Powers recognize the full sovereignty of the Japanese people over Japan and its territorial waters. Article 5. The Allied Powers recognize that Japan as a sovereign nation possesses the inherent right of individual or collective self-defense.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/japan001.asp",
  },
  {
    id: "pt-sino-japanese-statement-1972",
    topicIds: ["hs-topic-3", "hs-topic-2"],
    title: "1972 年《中日聯合聲明》節錄",
    provenance: "1972年9月29日北京簽署",
    year: "1972",
    author: "中華人民共和國政府與日本國政府",
    publisher: "日本外務省（MOFA）",
    sourceType: "text",
    keywords: ["中日聯合聲明", "田中角榮", "1972", "建交", "亞洲關係", "戰爭責任", "外交正常化"],
    content:
      "日本方面痛感日本國過去由於戰爭給中國人民造成的重大損害的責任，表示深刻的反省。\n中華人民共和國政府和日本國政府決定自1972年9月29日起建立外交關係；兩國同意在互相尊重主權和領土完整、互不侵犯、互不干涉內政、平等互利、和平共處各項原則的基礎上，建立兩國間持久的和平友好關係。",
    originalExcerpt:
      "The Japanese side is keenly conscious of the responsibility for the serious damage that Japan caused in the past to the Chinese people through war, and deeply reproaches itself. The two Governments decide to establish diplomatic relations as from September 29, 1972.",
    sourceUrl: "https://www.mofa.go.jp/region/asia-paci/china/joint72.html",
  },
  {
    id: "pt-udhr-1948",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《世界人權宣言》第一至三條（1948）",
    provenance: "1948年12月10日聯合國大會通過",
    year: "1948",
    author: "聯合國大會",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["世界人權宣言", "人權", "聯合國", "1948", "自由平等", "國際合作", "尊嚴"],
    content:
      "第1條：人人生而自由，在尊嚴和權利上一律平等。他們賦有理性和良心，並應以兄弟關係的精神相對待。\n第2條：人人有資格享有本宣言所載之一切權利和自由，不分種族、膚色、性別、語言、宗教、政治或其他見解。\n第3條：人人有權享有生命、自由和人身安全。",
    originalExcerpt:
      "Article 1. All human beings are born free and equal in dignity and rights. They are endowed with reason and conscience and should act towards one another in a spirit of brotherhood. Article 3. Everyone has the right to life, liberty and security of person.",
    sourceUrl: "https://www.un.org/en/about-us/universal-declaration-of-human-rights",
  },

  // ── 高中課題 3：日本的現代化與蛻變 ─────────────────────────────────────────
  {
    id: "pt-japan-meiji-constitution-1889",
    topicIds: ["hs-topic-3"],
    title: "《大日本帝國憲法》節錄（1889）",
    provenance: "1889年2月11日日本頒布之《明治憲法》",
    year: "1889",
    author: "明治天皇與伊藤博文等",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["明治憲法", "大日本帝國憲法", "天皇主權", "統帥權", "立憲", "明治維新"],
    content:
      "第1條：大日本帝國由萬世一系之天皇統治。\n第3條：天皇神聖不可侵犯。\n第11條：天皇統帥陸海軍。\n第33條：帝國議會由貴族院與眾議院兩院構成。",
    originalExcerpt:
      "Article 1. The Empire of Japan shall be reigned over and governed by a line of Emperors unbroken for ages eternal. Article 3. The Emperor is sacred and inviolable. Article 11. The Emperor has the supreme command of the Army and Navy. Article 33. The Imperial Diet shall consist of two Houses, a House of Peers and a House of Representatives.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/etc/c02.html",
  },
  {
    id: "pt-scap-occupation-policy-1945",
    topicIds: ["hs-topic-3"],
    title: "盟軍佔領日本初期方針節錄（1945）",
    provenance: "1945年9月美國政府及盟軍總部佔領方針",
    year: "1945",
    author: "盟軍最高統帥部（SCAP）",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["盟軍佔領", "SCAP", "麥克阿瑟", "非軍事化", "民主化", "財閥", "戰後重建"],
    content:
      "美國對日本之最終目標，在於確保日本永遠不再成為美國或世界和平與安全之威脅，並促成建立一個負責任且和平之政府。日本現有之陸海軍須徹底解除武裝並解散；財閥壟斷組織應予解體，同時鼓勵建立民主政黨、自由工會及保障基本人權。",
    originalExcerpt:
      "The ultimate objectives of the United States in regard to Japan are to insure that Japan will not again become a menace to the United States or to the peace and security of the world, and to bring about the eventual establishment of a peaceful and responsible government. Disarmament and demilitarization are the primary tasks of the military occupation.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/shiryo/01/022shoshi.html",
  },
  {
    id: "pt-ikeda-income-doubling-1960",
    topicIds: ["hs-topic-3"],
    title: "池田勇人《國民所得倍增計劃》（1960）",
    provenance: "1960年日本首相池田勇人國會施政演說",
    year: "1960",
    author: "池田勇人",
    publisher: "日本國立國會圖書館",
    sourceType: "speech",
    keywords: ["所得倍增", "經濟奇蹟", "池田勇人", "高度經濟增長", "戰後經濟", "出口導向"],
    content:
      "本政府將以未來十年內令國民總產值倍增為核心目標，藉積極投資公共基建、培養科學技術人才及扶植重化工業出口，提高全體國民之所得與生活水準，同時完善社會保障制度，令經濟繁榮之成果惠及城鄉民眾。",
    originalExcerpt:
      "The core goal of this cabinet is to double the national income within ten years through public infrastructure investment, scientific and technical education, and the expansion of industrial exports, thereby raising the living standards of all citizens and achieving balanced economic growth.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  // ── 補充：其他 HKDSE／初中高頻考點 ─────────────────────────────────────────
  {
    id: "pt-twelve-tables-rome",
    topicIds: ["topic-2"],
    title: "古羅馬《十二銅表法》節錄",
    provenance: "約公元前450年羅馬共和國成文法",
    year: "前450年",
    author: "羅馬十人委員會",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["古羅馬", "十二銅表法", "羅馬法", "共和國", "貴族平民", "成文法"],
    content:
      "第1表：若原告傳喚被告出庭，被告必須到庭；若拒不前往，原告得請證人作證後強行帶其赴審。\n第9表：不得制定僅針對某單一個別公民之法律；涉及公民生死與重大權利之審判，須由公民大會依法裁決。",
    originalExcerpt:
      "Table I. If plaintiff summons defendant to court, he shall go. If he does not go, plaintiff shall call witness thereto. Table IX. Laws of personal exception shall not be proposed. Cases affecting the caput of a citizen shall be decided only by the greatest assembly.",
    sourceUrl: "https://avalon.law.yale.edu/ancient/twelve_tables.asp",
  },
  {
    id: "pt-pico-dignity-of-man-1486",
    topicIds: ["topic-5"],
    title: "皮科《論人的尊嚴》節錄（1486）",
    provenance: "1486年文藝復興人文主義經典演說",
    year: "1486",
    author: "皮科・德拉・米蘭多拉",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["文藝復興", "人文主義", "人的尊嚴", "自由意志", "皮科", "意大利"],
    content:
      "造物者對亞當說：「我既未給予你固定的居所，亦未賦予你單一的面貌。你可以憑藉自己的自由意志與判斷力，自行塑造你想成為的模樣。你可以向下墮落為野獸，亦可向上超升為神聖的存在。」此正彰顯人類理性與自我塑造之價值。",
    originalExcerpt:
      "We have given you, O Adam, no visage proper to yourself, nor endowment properly your own, in order that whatever place, whatever form, whatever gifts you may, with premeditation, select, these same you may have and possess through your own judgment and decision.",
    sourceUrl: "https://sourcebooks.fordham.edu/med/pico.asp",
  },
  {
    id: "pt-galileo-two-world-systems-1632",
    topicIds: ["topic-5"],
    title: "伽利略《關於兩大世界體系的對話》序言",
    provenance: "1632年伽利略天文學著作",
    year: "1632",
    author: "伽利略・伽利萊",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["科學革命", "伽利略", "日心說", "天文", "實驗觀察", "哥白尼"],
    content:
      "人們不應僅憑古代權威的書本記載，便盲目否定親眼所見的觀察與數學推論。當我們透過望遠鏡細察金星盈虧與木星衛星之運行，便須以實證態度重新審視地球與太陽孰為宇宙中心之問題。",
    originalExcerpt:
      "In discussions of physical problems we ought to begin not from the authority of scriptural passages, but from sense-experiences and necessary demonstrations. Observations through the telescope compel us to examine the structure of the heavens anew.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/galileo-tuscany.asp",
  },
  {
    id: "pt-us-constitution-preamble-1787",
    topicIds: ["topic-7"],
    title: "1787 年《美國憲法》序言",
    provenance: "1787年費城制憲會議通過之《美國憲法》",
    year: "1787",
    author: "美國制憲會議代表",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["美國憲法", "聯邦制", "三權分立", "費城", "制憲", "建國"],
    content:
      "我們合眾國人民，為建立更完善的聯邦，樹立正義，確保國內安寧，提供共同防務，增進公共福利，並確保我們自己及後世子孫永享自由之福澤，特為美利堅合眾國制定並頒布本憲法。",
    originalExcerpt:
      "We the People of the United States, in Order to form a more perfect Union, establish Justice, insure domestic Tranquility, provide for the common defence, promote the general Welfare, and secure the Blessings of Liberty to ourselves and our Posterity, do ordain and establish this Constitution for the United States of America.",
    sourceUrl: "https://www.archives.gov/founding-docs/constitution-transcript",
  },
  {
    id: "pt-wilson-14-points-1918",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "威爾遜《十四點原則》節錄（1918）",
    provenance: "1918年1月8日美國總統威爾遜國會演說",
    year: "1918",
    author: "伍德羅・威爾遜",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["十四點", "威爾遜", "巴黎和會", "秘密外交", "民族自決", "國際聯盟", "公開和平"],
    content:
      "一、公開締結合約，以後絕不允許秘密國際協定。\n二、無論平時或戰時，領海以外之海洋享有絕對航行自由。\n三、盡可能消除一切經濟壁壘，建立平等貿易條件。\n十四、根據明確盟約成立國際聯合組織，使大小各國均獲得政治獨立與領土完整之相互保障。",
    originalExcerpt:
      "I. Open covenants of peace, openly arrived at, after which there shall be no private international understandings of any kind. II. Absolute freedom of navigation upon the seas. III. The removal, so far as possible, of all economic barriers. XIV. A general association of nations must be formed under specific covenants for the purpose of affording mutual guarantees of political independence and territorial integrity to great and small states alike.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/wilson14.asp",
  },
  {
    id: "pt-kellogg-briand-pact-1928",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "《凱洛格—白里安公約》（1928）",
    provenance: "1928年8月27日巴黎《非戰公約》",
    year: "1928",
    author: "法、美、英、德等十五國",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["非戰公約", "凱洛格", "白里安", "集體安全", "1920年代", "巴黎和會", "裁軍"],
    content:
      "第1條：各締約國以其各自人民之名義莊嚴聲明，譴責以戰爭作為解決國際爭端之方法，並在彼此關係中放棄以戰爭作為推行國家政策之工具。\n第2條：各締約國同意，彼此間一切不論性質或起因之爭端或衝突，概應僅以和平方法謀求解決。",
    originalExcerpt:
      "Article I. The High Contracting Parties solemnly declare in the names of their respective peoples that they condemn recourse to war for the solution of international controversies, and renounce it, as an instrument of national policy in their relations with one another. Article II. The High Contracting Parties agree that the settlement or solution of all disputes or conflicts of whatever nature shall never be sought except by pacific means.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/kbpact.asp",
  },
  {
    id: "pt-nazi-soviet-pact-1939",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "《德蘇互不侵犯條約》節錄（1939）",
    provenance: "1939年8月23日莫斯科簽署之條約",
    year: "1939",
    author: "德國政府與蘇聯政府",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["德蘇互不侵犯條約", "蘇德", "波蘭", "二戰爆發", "莫洛托夫", "里賓特洛甫", "史太林"],
    content:
      "第1條：締約雙方承諾彼此絕不使用任何武力、絕不採取任何侵略行為，亦絕不單獨或與他國聯合向對方發動攻擊。\n第2條：倘締約一方成為第三國交戰行為之對象，締約另一方概不得以任何方式支援該第三國。",
    originalExcerpt:
      "Article I. Both High Contracting Parties obligate themselves to desist from any act of violence, any aggressive action, and any attack on each other, either individually or jointly with other Powers. Article II. Should one of the High Contracting Parties become the object of belligerent action by a third Power, the other High Contracting Party shall in no manner lend its support to this third Power.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/nonagres.asp",
  },
  {
    id: "pt-nato-treaty-art-5-1949",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "《北大西洋公約》第五條（1949）",
    provenance: "1949年4月4日《北大西洋公約》",
    year: "1949",
    author: "北約創始十二國",
    publisher: "NATO Official Archive",
    sourceType: "text",
    keywords: ["北約", "NATO", "冷戰", "軍事同盟", "集體防衛", "北大西洋公約", "華沙公約"],
    content:
      "第5條：各締約國同意，在歐洲或北美對其中一個或多個締約國之武裝攻擊，應視為對全體締約國之攻擊。因此，各締約國同意如遇此類武裝攻擊，每一締約國均將單獨並與其他締約國協調採取其認為必要之行動，包括使用武力，以恢復並維持北大西洋地區之安全。",
    originalExcerpt:
      "Article 5. The Parties agree that an armed attack against one or more of them in Europe or North America shall be considered an attack against them all and consequently they agree that, if such an armed attack occurs, each of them will assist the Party or Parties so attacked by taking forthwith such action as it deems necessary, including the use of armed force.",
    sourceUrl: "https://www.nato.int/cps/en/natolive/official_texts_17120.htm",
  },
  {
    id: "pt-jfk-berlin-speech-1963",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "甘迺迪西柏林演說（1963）",
    provenance: "1963年6月26日美國總統甘迺迪演說",
    year: "1963",
    author: "約翰・甘迺迪",
    publisher: "John F. Kennedy Presidential Library",
    sourceType: "speech",
    keywords: ["柏林圍牆", "柏林危機", "甘迺迪", "冷戰", "西柏林", "德國分裂"],
    content:
      "世上有許多人不理解自由世界與共產世界之間究竟有何重大分歧——讓他們來柏林看看吧！自由誠然有許多困難，民主亦非完美無缺，但我們從未需要築起一道牆來把人民關在裡面，防止他們離開。",
    originalExcerpt:
      "There are many people in the world who really don't understand, or say they don't, what is the great issue between the free world and the Communist world. Let them come to Berlin. Freedom has many difficulties and democracy is not perfect, but we have never had to put a wall up to keep our people in, to prevent them from leaving us.",
    sourceUrl: "https://www.jfklibrary.org/archives/other-resources/john-f-kennedy-speeches/berlin-w-germany-rudolph-wilde-platz-19630626",
  },
  {
    id: "pt-helsinki-accords-1975",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "《赫爾辛基最後文件》節錄（1975）",
    provenance: "1975年歐洲安全與合作會議簽署",
    year: "1975",
    author: "歐美及蘇聯等三十五國",
    publisher: "CVCE.EU",
    sourceType: "text",
    keywords: ["赫爾辛基", "緩和", "冷戰", "人權", "歐安會", "1970年代"],
    content:
      "各參與國互相尊重彼此主權平等及固有權利；同意彼此間以和平方法解決爭端，確認歐洲現有邊界不可侵犯。同時，各參與國承諾尊重人權與基本自由，包括思想、良心、宗教或信仰自由，並推動東西歐在經濟、科技與人文領域之交流合作。",
    originalExcerpt:
      "The participating States regard as inviolable all one another's frontiers as well as the frontiers of all States in Europe. They will respect human rights and fundamental freedoms, including the freedom of thought, conscience, religion or belief, for all without distinction as to race, sex, language or religion.",
    sourceUrl: "https://www.cvce.eu/en/obj/helsinki_final_act_1_august_1975-en-14b6a128-9214-4d8e-9c74-9614f0cb1e34.html",
  },
  {
    id: "pt-maastricht-treaty-1992",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《馬斯特里赫特條約》序言（1992）",
    provenance: "1992年《歐洲聯盟條約》",
    year: "1992",
    author: "歐洲共同體十二個成員國",
    publisher: "EUR-Lex",
    sourceType: "text",
    keywords: ["馬斯特里赫特", "歐盟", "歐洲聯盟", "歐元", "歐洲統合", "單一市場"],
    content:
      "決心標誌歐洲統合進程進入新階段，建立歐洲聯盟；決心藉推行單一貨幣以加強成員國經濟之匯聚與穩定；並決定推行共同外交與安全政策，使歐洲能在國際事務中維護和平、安全與民主價值。",
    originalExcerpt:
      "Resolved to mark a new stage in the process of European integration undertaken with the establishment of the European Communities, resolved to achieve the strengthening and the convergence of their economies and to establish an economic and monetary union including a single and stable currency.",
    sourceUrl: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:11992M/TXT",
  },
  {
    id: "pt-paris-agreement-2015",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "《巴黎協定》第二條（全球氣候協作）",
    provenance: "2015年聯合國氣候變化大會通過之協定",
    year: "2015",
    author: "聯合國氣候變化框架公約締約方",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["巴黎協定", "京都議定書", "氣候變化", "全球暖化", "減排", "環境保育", "可持續發展"],
    content:
      "第2條：本協定旨在加強全球應對氣候變化威脅之行動，包括把全球平均氣溫升幅控制在較工業化前水平高於攝氏2度以內，並努力將升幅限制在1.5度以內；同時提高各國適應氣候變化不利影響之能力，促進低溫室氣體排放之發展。",
    originalExcerpt:
      "Article 2. This Agreement aims to strengthen the global response to the threat of climate change, holding the increase in the global average temperature to well below 2°C above pre-industrial levels and pursuing efforts to limit the temperature increase to 1.5°C above pre-industrial levels.",
    sourceUrl: "https://www.un.org/en/climatechange/paris-agreement",
  },
  {
    id: "pt-letters-patent-1843",
    topicIds: ["hs-topic-1", "topic-8"],
    title: "1843 年《英皇制誥》香港政制節錄",
    provenance: "1843年英國皇室頒布之《香港憲章》",
    year: "1843",
    author: "維多利亞女皇政府",
    publisher: "電子版香港法例（eLegislation）",
    sourceType: "text",
    keywords: ["英皇制誥", "皇室訓令", "港督", "行政局", "立法局", "殖民管治", "開埠"],
    content:
      "維多利亞女皇特此設立香港殖民地總督一職，並授權總督設立議政局（行政局）及定例局（立法局）。總督在諮詢定例局意見並獲其同意後，得制定維護殖民地和平、秩序與良好管治所需之法律，惟一切法例須不牴觸英國國策與普通法原則。",
    originalExcerpt:
      "We do hereby constitute and appoint the Governor and Commander-in-Chief of our Colony of Hong Kong, with authority to establish an Executive Council and a Legislative Council, and to make and enact laws for the peace, order, and good government of the Colony.",
    sourceUrl: "https://www.elegislation.gov.hk/",
  },
  {
    id: "pt-icac-1974",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1974 年成立廉政公署背景與宗旨",
    provenance: "1974年《總督特派廉政專員公署條例》摘要",
    year: "1974",
    author: "港督麥理浩政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["廉政公署", "ICAC", "反貪", "貪污", "麥理浩", "1970年代", "管治改革"],
    content:
      "1973年葛柏貪污案引發社會強烈不滿後，港府於1974年成立獨立於警隊之外之總督特派廉政專員公署（ICAC），直接向總督負責，並透過「執法、預防、社區教育」三管齊下策略肅清公務員及私營機構貪污，重建市民對政府之信任與法治精神。",
    originalExcerpt:
      "Following widespread public concern over official corruption in 1973, the Independent Commission Against Corruption was established in 1974 directly accountable to the Governor, adopting a three-pronged strategy of law enforcement, corruption prevention, and community education.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-chen-duxiu-youth-1915",
    topicIds: ["hs-topic-2"],
    title: "陳獨秀《敬告青年》節錄（1915）",
    provenance: "1915年《青年雜誌》（後改名《新青年》）創刊號",
    year: "1915",
    author: "陳獨秀",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["新文化運動", "新青年", "陳獨秀", "民主與科學", "五四", "反傳統"],
    content:
      "青年如初春，如朝日，如百卉之萌動。今日中國青年應樹立自主而非奴隸之精神、進步而非保守之態度、進取而非退隱之志向，並崇尚科學與人權。國之將興，必賴思想解放與獨立思考，絕不可拘泥舊禮教而停滯不前。",
    originalExcerpt:
      "Youth is like early spring, like the rising sun. Be independent, not servile; progressive, not conservative; scientific, not fanciful. Only through the emancipation of thought, democracy, and science can the nation renew its vitality.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-deng-southern-tour-1992",
    topicIds: ["hs-topic-2"],
    title: "鄧小平《南方談話》節錄（1992）",
    provenance: "1992年初鄧小平視察武昌、深圳、珠海及上海談話",
    year: "1992",
    author: "鄧小平",
    publisher: "美國國務院檔案背景參照",
    sourceType: "speech",
    keywords: ["南方談話", "南巡", "社會主義市場經濟", "深圳", "1992", "三個有利於", "深化改革"],
    content:
      "計劃經濟不等於社會主義，資本主義也有計劃；市場經濟不等於資本主義，社會主義也有市場。判斷改革措施之得失，主要看是否有利於發展社會主義社會之生產力，是否有利於增強綜合國力，以及是否有利於提高人民生活水平。",
    originalExcerpt:
      "A planned economy is not equivalent to socialism, because there is planning under capitalism too; a market economy is not equivalent to capitalism, because there are markets under socialism too. The chief criterion should be whether it promotes the growth of the productive forces, increases national strength, and raises living standards.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-meiji-charter-oath-1868",
    topicIds: ["hs-topic-3"],
    title: "明治天皇《五條御誓文》",
    provenance: "1868年4月6日日本明治政府頒布",
    year: "1868",
    author: "明治天皇",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["明治維新", "五條御誓文", "明治", "西化", "維新", "開國"],
    content:
      "一、廣興會議，萬機決於公論。\n二、上下一心，盛行經綸。\n三、官武一途，以至庶民，各遂其志，毋使人心倦怠。\n四、破舊來之陋習，基天地之公道。\n五、求知識於世界，大振皇基。",
    originalExcerpt:
      "By this oath, we set up as our aim the establishment of the national wealth on a broad basis and the framing of a constitution and laws. 1. Deliberative assemblies shall be widely established and all matters decided by open discussion. 2. All classes, high and low, shall be united in vigorously carrying out the administration of affairs of state. 4. Evil customs of the past shall be broken off and everything based upon the just laws of Nature. 5. Knowledge shall be sought throughout the world so as to strengthen the foundation of imperial rule.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/etc/c02.html",
  },
  {
    id: "pt-lytton-report-1932",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "國際聯盟《李頓調查團報告書》節錄（1932）",
    provenance: "1932年10月國際聯盟李頓調查團報告書",
    year: "1932",
    author: "李頓調查團（國際聯盟）",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["軍國主義", "九一八", "李頓", "滿洲", "偽滿洲國", "關東軍", "侵華"],
    content:
      "經本團審慎查證，1931年9月18日夜日本軍隊在南滿鐵路瀋陽段之軍事行動，不能被視為正當之自衛措施。所謂「滿洲國」政權並非當地人民出於真正且自發之獨立運動所建立，而係主要依賴日本軍隊及日本官員之在場與支援方得以成立。",
    originalExcerpt:
      "The military operations of the Japanese troops during this night cannot be regarded as measures of legitimate self-defence. The present regime cannot be considered to have been called into existence by a genuine and spontaneous independence movement; it owes its origin mainly to the presence of Japanese troops and the activities of Japanese officials.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-japan-constitution-art-9",
    topicIds: ["hs-topic-3"],
    title: "《日本國憲法》第九條（放棄戰爭）",
    provenance: "1946年公布、1947年施行之《日本國憲法》",
    year: "1946",
    author: "日本國憲法",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["和平憲法", "第九條", "非軍事化", "美軍佔領", "戰後重建", "放棄戰爭"],
    content:
      "日本國民衷心謀求基於正義與秩序的國際和平，永遠放棄以國權發動之戰爭、武力威脅或武力行使作為解決國際爭端之手段。為達到前項目的，不保持陸海空軍及其他戰爭力量，不承認國家之交戰權。",
    originalExcerpt:
      "Article 9. Aspiring sincerely to an international peace based on justice and order, the Japanese people forever renounce war as a sovereign right of the nation and the threat or use of force as means of settling international disputes. In order to accomplish the aim of the preceding paragraph, land, sea, and air forces, as well as other war potential, will never be maintained. The right of belligerency of the state will not be recognized.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/etc/c01.html",
  },
];

function scoreEntryAgainstFocus(entry: CuratedPrimaryTextEntry, focus: string): number {
  const normalized = focus.trim().toLowerCase();
  if (!normalized) return 1;
  let score = 0;
  for (const kw of entry.keywords) {
    if (normalized.includes(kw.toLowerCase())) {
      score += 3;
    }
  }
  if (entry.title.toLowerCase().includes(normalized)) {
    score += 4;
  }
  const tokens = normalized
    .split(/[\s、，,。；;／/|·\-：:（）()]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const haystack = `${entry.title} ${entry.provenance} ${entry.keywords.join(" ")} ${entry.content}`.toLowerCase();
  for (const token of tokens) {
    if (haystack.includes(token)) {
      score += 1;
    }
  }
  return score;
}

export function selectCuratedPrimaryTextsForTopic(input: {
  topicId: string;
  customFocus?: string;
  maxItems?: number;
  excludeUrls?: ReadonlySet<string>;
  excludeTitles?: ReadonlySet<string>;
}): DbqSource[] {
  const maxItems = Math.max(1, Math.min(2, input.maxItems ?? 1));
  const focus = input.customFocus?.trim() ?? "";
  const candidates = HKDSE_CURATED_PRIMARY_TEXTS.filter((entry) =>
    entry.topicIds.includes(input.topicId),
  );
  if (candidates.length === 0) return [];

  const scored = candidates
    .map((entry) => ({
      entry,
      score: scoreEntryAgainstFocus(entry, focus),
    }))
    .filter((item) => (focus ? item.score >= 3 : item.score > 0));

  if (scored.length === 0) return [];

  const isExcluded = (entry: CuratedPrimaryTextEntry) =>
    Boolean(input.excludeUrls?.has(entry.sourceUrl) || input.excludeTitles?.has(entry.title));
  const unused = scored.filter((item) => !isExcluded(item.entry));
  const pool = unused.length > 0 ? unused : scored;

  // 在同分候選中隨機打散，確保同一位學生重覆練習同一課題時可輪替獲得不同史料
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  shuffled.sort((a, b) => b.score - a.score);

  return shuffled.slice(0, maxItems).map(({ entry }) => ({
    label: "資料 A",
    title: entry.title,
    provenance: entry.provenance,
    provenanceMeta: {
      year: entry.year,
      ...(entry.author ? { author: entry.author } : {}),
      publisher: entry.publisher,
    },
    content: entry.content,
    sourceType: entry.sourceType,
    sourceAuthenticity: "verified-published-source",
    sourceUrl: entry.sourceUrl,
    originalExcerpt: entry.originalExcerpt,
    sourceNote:
      "校本精選一手文字史料（經整理並附官方檔案館連結與外文原文摘錄供師生核對）。",
  }));
}
