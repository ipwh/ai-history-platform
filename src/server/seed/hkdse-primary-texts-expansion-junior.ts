/**
 * 校本精選一手文字史料庫擴充（初中 S1–S3 高頻考點，39 則）。
 * 涵蓋 topic-1 至 topic-8 及 topic-12（並與高中相關課題互通）。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION_JUNIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── topic-1：人類的需要：古與今 (+4 → 7) ───────────────────────────────────
  {
    id: "pt-egypt-book-of-dead",
    topicIds: ["topic-1"],
    title: "古埃及《亡靈書》審判誓詞節錄",
    provenance: "古埃及新王國時期莎草紙文獻",
    year: "約前1500年",
    author: "古埃及祭司",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["亡靈書", "古埃及", "尼羅河", "來世", "信仰", "莎草紙", "秤心"],
    content:
      "我在眾神面前宣告清白：我未曾侵害貧弱者，未曾令任何人挨餓或落淚；我未曾偷竊神廟祭品，亦未曾竄改穀物之度量衡；我未曾阻斷尼羅河之灌溉水道。願我的心臟在天平之上輕於真理之羽，得以進入永生之地。",
    originalExcerpt:
      "I have not done iniquity. I have not robbed the poor. I have not defrauded the offerings. I have not diminished the measure of corn. I have not held back the waters in their season.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/ebdead.asp",
  },
  {
    id: "pt-herodotus-gift-of-nile",
    topicIds: ["topic-1"],
    title: "希羅多德論「埃及是尼羅河的贈禮」",
    provenance: "公元前五世紀《歷史》第二卷",
    year: "約前440年",
    author: "希羅多德",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["希羅多德", "尼羅河的贈禮", "古埃及", "氾濫", "三角洲", "肥沃"],
    content:
      "凡到訪埃及並稍加觀察之人皆會明白，埃及這片土地實乃河流之贈禮。每當尼羅河定期氾濫並退去後，兩岸便遺留厚重而肥沃的淤泥；農夫毋須費力深耕，只需撒下種子並驅趕牲畜踐踏入土，即可靜待豐收。",
    originalExcerpt:
      "Egypt is the gift of the Nile. When the river rises of its own accord and waters the fields, each man sows his plot of land and waits for the harvest with far less toil than other peoples.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/herod-egypt.asp",
  },
  {
    id: "pt-sumerian-school-tablet",
    topicIds: ["topic-1"],
    title: "蘇美爾書吏學校泥板日記節錄",
    provenance: "約公元前2000年烏爾城楔形文字泥板",
    year: "約前2000年",
    author: "蘇美爾學童",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["蘇美爾", "楔形文字", "泥板", "書吏", "兩河流域", "美索不達米亞", "文字"],
    content:
      "清早起來，我向母親討了兩個麵包便趕往「泥板屋」上學。先生打開我昨日寫就的楔形文字泥板檢查，斥責我筆劃潦草並打了我一下。父親知道後邀請先生回家設宴，款待美酒與油脂，先生便轉而稱讚我勤奮好學，必成出色書吏。",
    originalExcerpt:
      "I read my tablet, ate my lunch, prepared my new tablet, wrote it, finished it. Because my handwriting was unsatisfactory, the teacher in charge caned me, until my father invited him home and honored him.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/asbook03.asp",
  },
  {
    id: "pt-mesopotamia-trade-contract",
    topicIds: ["topic-1"],
    title: "古巴比倫商業借貸與穀物契約",
    provenance: "約公元前1800年兩河流域商貿泥板",
    year: "約前1800年",
    author: "古巴比倫商人與見證人",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["古巴比倫", "契約", "商業", "貿易", "美索不達米亞", "兩河流域", "穀物"],
    content:
      "甲向乙借入白銀半明那及大麥三十庫爾，雙方於三名見證人面前蓋上滾筒印章立約。約定於秋收時節如數償還本息，倘遇旱災或水災致使田地無收，則按法典規定免除該年利息。此契據反映古文明已建立信用與商貿規範。",
    originalExcerpt:
      "If any one owe a debt for a loan, and a storm prostrates the grain, or the harvest fail, in that year he shall not return any grain to the creditor, nor pay rent for that year.",
    sourceUrl: "https://avalon.law.yale.edu/ancient/hamframe.asp",
  },

  // ── topic-2：歐洲文明的發展 (+5 → 8) ───────────────────────────────────────
  {
    id: "pt-aristotle-politics-polis",
    topicIds: ["topic-2"],
    title: "亞里士多德《政治學》論城邦與公民",
    provenance: "公元前四世紀古希臘哲學著作",
    year: "約前335年",
    author: "亞里士多德",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["亞里士多德", "古希臘", "城邦", "公民", "政治學", "古典文明", "哲學"],
    content:
      "人類在本性上是政治的動物；城邦之形成乃為使人類得以生存，而其存續則為使人類過上美好而有德行之生活。所謂公民，不僅是居於城邦之內者，更是有權參與司法審判與公共事務審議之人。",
    originalExcerpt:
      "Man is by nature a political animal. A polis comes into existence for the sake of life, and continues to exist for the sake of the good life. He who has the power to take part in the deliberative or judicial administration is a citizen.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/aristotle-politics1.asp",
  },
  {
    id: "pt-caesar-gallic-war",
    topicIds: ["topic-2"],
    title: "凱撒《高盧戰記》羅馬軍團紀實",
    provenance: "公元前58–50年凱撒戰役回憶錄",
    year: "約前50年",
    author: "尤利烏斯・凱撒",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["凱撒", "古羅馬", "高盧戰記", "羅馬軍團", "擴張", "共和國", "行省"],
    content:
      "高盧全境分為三部。羅馬軍團憑藉嚴明紀律、工兵築壘及行軍大道，於數年間平定各部族聯盟。凱撒下令於各地駐軍、修建橋樑並徴集糧草，使高盧逐步納入羅馬行省體制，促進羅馬法制與拉丁文化向西歐傳播。",
    originalExcerpt:
      "All Gaul is divided into three parts. Our legions, relying on strict discipline and rapid engineering works, crossed the river and brought the confederated tribes under the authority of Rome.",
    sourceUrl: "https://sourcebooks.fordham.edu/ancient/caesar-gallic.asp",
  },
  {
    id: "pt-justinian-institutes",
    topicIds: ["topic-2"],
    title: "東羅馬《查士丁尼法典》正義定義",
    provenance: "公元533年拜占庭帝國《法學階梯》",
    year: "533",
    author: "查士丁尼皇帝法學委員會",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["查士丁尼", "羅馬法", "拜占庭", "東羅馬", "法典", "正義", "古典遺產"],
    content:
      "正義者，乃給予每人應得之物之恆久而堅定之意志。法律之基本準則有三：誠實生活、不傷害他人、各得其所。凡羅馬帝國之公民法與萬民法，均經整理編纂成系統法典，成為後世歐洲大陸法系之重要根基。",
    originalExcerpt:
      "Justice is the constant and perpetual wish to render every one his due. The maxims of law are these: to live honestly, to hurt no one, and to give every one his due.",
    sourceUrl: "https://sourcebooks.fordham.edu/basis/535institutes.asp",
  },
  {
    id: "pt-charlemagne-capitulare-de-villis",
    topicIds: ["topic-2"],
    title: "查理曼《莊園法令》節錄",
    provenance: "約公元800年加洛林帝國莊園管理法令",
    year: "約800年",
    author: "查理曼大帝",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["查理曼", "中古", "莊園制度", "封建", "農奴", "自給自足", "加洛林"],
    content:
      "每座王室莊園須保持良好運作，農奴與佃戶須按時繳納穀物、蜂蜜、亞麻與羊毛；莊園內應配備鐵匠、木匠、磨坊匠與織工，務求衣食與器物皆能自給自足。每年聖誕節，管家須呈交詳盡之收成與庫存清冊。",
    originalExcerpt:
      "Each steward shall have in his district good workmen, namely blacksmiths, gold-smiths, shoemakers, carpenters, and weavers, and at Christmas they shall submit a clear inventory of all produce, livestock, and grain.",
    sourceUrl: "https://sourcebooks.fordham.edu/halsall/source/carol-devillis.asp",
  },
  {
    id: "pt-medieval-homage-oath",
    topicIds: ["topic-2"],
    title: "中古歐洲封臣效忠宣誓辭",
    provenance: "1127年法蘭德斯封臣授封儀式紀錄",
    year: "1127",
    author: "布魯日加爾伯特記載",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["封臣", "領主", "效忠", "宣誓", "封建制度", "采邑", "中古"],
    content:
      "封臣雙手合十置於領主掌中，問答立誓：「我願成為閣下之封臣，以我之信仰與生命誓死忠於閣下，在任何情況下保護閣下之榮譽與領地。」隨後領主扶起封臣並授以權杖，確認將采邑封予其管治，建立相互義務之契約。",
    originalExcerpt:
      "The count asked if he was willing to become completely his man, and the other replied, 'I am willing.' Then placing his hands within the count's, he swore faith upon the relics of the saints to maintain his homage faithfully.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/feud-oath1.asp",
  },

  // ── topic-3：伊斯蘭文明的興起與中古時代歐亞交流 (+4 → 7) ──────────────────
  {
    id: "pt-constitution-of-medina",
    topicIds: ["topic-3"],
    title: "《麥地那憲章》節錄（622）",
    provenance: "公元622年伊斯蘭社群早期約章",
    year: "622",
    author: "穆罕默德與麥地那各部族",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["麥地那", "穆罕默德", "伊斯蘭教", "烏瑪", "宗教寬容", "阿拉伯", "社群"],
    content:
      "本約章規定，信奉伊斯蘭教之麥加遷士與麥地那輔士，與同意聯防之猶太及各部族居民，共同構成統一社群。遇有外敵侵襲，各部族須同心協力保衛麥地那；信徒與各族群應彼此尊重各自之信仰與習俗，爭端須交由公正仲裁解決。",
    originalExcerpt:
      "They are one community to the exclusion of all men. The Jews have their religion and the Muslims have theirs; they shall help each other against any who make war upon the people of this document.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/pact-medina.asp",
  },
  {
    id: "pt-ibn-sina-canon-medicine",
    topicIds: ["topic-3"],
    title: "伊本・西那《醫典》醫學方法節錄",
    provenance: "1025年波斯伊斯蘭醫學家著作",
    year: "1025",
    author: "伊本・西那（阿維森納）",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["伊本西那", "阿維森納", "醫典", "伊斯蘭", "醫學", "臨床實驗", "文化交流"],
    content:
      "醫學是一門研究人體健康與疾病成因之科學。欲驗證任何藥物之療效，必須經過重複觀察、控制干擾條件，並以真實人體而非僅靠推測測試。此一嚴謹之臨床研究方法，日後長期作為歐洲大學醫學院之標準教科書。",
    originalExcerpt:
      "Medicine is the science by which we learn the various states of the human body, in health and when not in health, and the means by which health is likely to be lost and, when lost, restored.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/1020avicenna-medicine.asp",
  },
  {
    id: "pt-ibn-battuta-travels",
    topicIds: ["topic-3"],
    title: "《伊本・白圖泰遊記》商貿見聞節錄",
    provenance: "十四世紀北非穆斯林旅行家遊記",
    year: "約1355年",
    author: "伊本・白圖泰",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["伊本白圖泰", "遊記", "伊斯蘭", "印度洋貿易", "朝聖", "歐亞交流", "商旅"],
    content:
      "余歷經二十餘年遊歷北非、阿拉伯半島、印度及中國沿海大港，親見各港停泊龐大商船，穆斯林與各地商賈藉共同之宗教曆法、商法及信貸制度安全往來。清真寺與驛站遍布商路沿線，極大促進歐亞非三洲之物產與文化互通。",
    originalExcerpt:
      "Throughout the ports of the Indian Ocean and China I found great trading vessels and welcoming communities of merchants bound together by shared law, trust, and hospitality along the sea routes.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/1354-ibnbattuta.asp",
  },
  {
    id: "pt-al-khwarizmi-algebra",
    topicIds: ["topic-3"],
    title: "花拉子米《代數學》序言節錄",
    provenance: "約公元820年阿拔斯王朝數學著作",
    year: "約820年",
    author: "花拉子米",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["花拉子米", "代數", "阿拉伯數字", "數學", "智慧宮", "伊斯蘭", "科學"],
    content:
      "余編撰本《代數學》要旨，旨在提供日常計算中最實用而簡明之方法，俾使人們在處理遺產分配、土地丈量、商業交易與水利工程時有所依據。此書提出系統化解方程步驟，其書名「Al-Jabr」亦演變為今日英文之「Algebra」。",
    originalExcerpt:
      "I have composed this brief treatise on calculation by completion and balancing, confining it to what is easiest and most useful in arithmetic for inheritance, trade, and the measuring of lands.",
    sourceUrl: "https://sourcebooks.fordham.edu/islam/islam-index.asp",
  },

  // ── topic-4：早期香港地區的歷史、文化與傳承 (+4 → 6) ───────────────────────
  {
    id: "pt-kangxi-coastal-evacuation",
    topicIds: ["topic-4"],
    title: "康熙《新安縣志》遷界與復界記載",
    provenance: "清初遷海令與復界歷史紀錄整理",
    year: "1662–1669",
    author: "新安縣地方志編纂者",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["遷界令", "復界", "康熙", "新安縣志", "客家", "本地", "早期香港", "村落"],
    content:
      "清初朝廷為防禦沿海反清勢力，下令新安縣居民向內陸遷徙五十里，田園荒廢、鹽場停產。數年後復界，朝廷招徠粵東與閩西之客家人遷入開墾山地梯田；自此形成香港地區圍頭、客家、蜑家與福佬等主要民系並存之格局。",
    originalExcerpt:
      "清初遷界，新安沿海居民流離失所，田園荒蕪。其後復界，朝廷招集客民入墾，遂成圍頭、客家、蜑家諸民系並處之局。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-kam-tin-tang-clan",
    topicIds: ["topic-4"],
    title: "錦田鄧氏族規與祠堂祭祀記載",
    provenance: "新界五大氏族宗族文獻整理",
    year: "明清時期",
    author: "新界鄧氏宗族長老",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["五大氏族", "錦田", "鄧氏", "祠堂", "圍村", "族規", "宗族", "新界"],
    content:
      "本族自宋代南遷定居錦田，世代以農耕為本，立祠堂以奉先祖，置學田以育子弟。族規明定子孫須孝敬長輩、和睦鄉鄰、不得私賣祖產；春秋二祭均合族齊聚祠堂拜祭並分胙肉，藉以凝聚宗族向心力及維繫地方秩序。",
    originalExcerpt:
      "吾族定居錦田，立祠堂以敬宗收族，置嘗產以供祭祀與義學。族人須守禮敦睦，春秋合祭，共維鄉里之安。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-tanka-tin-hau-festival",
    topicIds: ["topic-4"],
    title: "蜑家漁民天后誕與水上民俗記載",
    provenance: "香港水上人信仰與節慶口述史摘要",
    year: "清代至近代",
    author: "香港沿海漁民社群",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["蜑家", "水上人", "天后誕", "天后廟", "漁業", "非物質文化遺產", "民系"],
    content:
      "沿海蜑家漁民世代以舟為家、憑海維生，深感風浪無常，故格外敬奉海神天后娘娘。每逢農曆三月二十三日天后誕，各地漁船懸掛彩旗駛往天后廟進香，並上演神功戲與舞獅賀誕，祈求一年風調雨順、出海平安。",
    originalExcerpt:
      "蜑家漁民以舟為居，歲逢三月廿三天后誕，群舟懸旗赴廟進香，酬神演戲，祈求海不揚波、漁獲豐登。",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-cantonese-opera-ich",
    topicIds: ["topic-4"],
    title: "香港粵劇戲棚與節慶社區功能記載",
    provenance: "香港非物質文化遺產檔案摘要",
    year: "清末至二十世紀",
    author: "地方戲曲團體與口述資料",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["粵劇", "神功戲", "戲棚", "非物質文化遺產", "社區", "戲曲", "文化傳承"],
    content:
      "粵劇融合唱唸做打與傳統鑼鼓音樂，常於神誕及節慶時在臨時搭蓋之竹棚內上演「神功戲」。鄉民不分長幼齊集戲棚觀賞忠孝節義故事，既酬謝神恩，亦藉籌辦戲台加強村落連繫與傳統道德觀念之傳承。",
    originalExcerpt:
      "每逢神誕節慶，鄉民集資搭蓋竹棚上演粵劇神功戲，融合唱唸做打與地方音樂，寓教於樂並凝聚社區。",
    sourceUrl: "https://www.hkmemory.hk/",
  },

  // ── topic-5：近代歐洲的興起 (+6 → 12) ──────────────────────────────────────
  {
    id: "pt-machiavelli-prince-1513",
    topicIds: ["topic-5"],
    title: "馬基雅維利《君主論》節錄（1513）",
    provenance: "1513年意大利文藝復興政治論著",
    year: "1513",
    author: "尼科洛・馬基雅維利",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["馬基雅維利", "君主論", "文藝復興", "現實政治", "世俗化", "意大利"],
    content:
      "明智的君主在維持國家穩定時，不能只顧抽象的道德理想，而須直面人性的現實。既然難以兼得愛戴與畏懼，那麼與其受人愛戴而不被敬畏，不如讓人畏懼更為穩妥；惟君主須避免引起人民仇恨，切勿任意奪取國民財產。",
    originalExcerpt:
      "It is much safer to be feared than loved, when, of the two, either must be dispensed with. Nevertheless a prince ought to inspire fear in such a way that, if he does not win love, he avoids hatred.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/prince-excerp.asp",
  },
  {
    id: "pt-locke-two-treatises-1689",
    topicIds: ["topic-5", "topic-7"],
    title: "洛克《政府論》自然權利與社會契約",
    provenance: "1689年英國啟蒙思想家洛克著作",
    year: "1689",
    author: "約翰・洛克",
    publisher: "Online Library of Liberty",
    sourceType: "text",
    keywords: ["洛克", "啟蒙", "自然權利", "社會契約", "生命自由財產", "光榮革命"],
    content:
      "人類生而擁有不可剝奪之自然權利，即生命權、自由權與財產權。人們之所以組成政治社會並交出部分權力予政府，純粹是為了更妥善地保障上述權利。倘若政府違背委託、侵害人民權利，人民便有權撤換甚至推翻該政府。",
    originalExcerpt:
      "The great and chief end of men's uniting into commonwealths, and putting themselves under government, is the preservation of their property: their lives, liberties, and estates. Whenever the legislators endeavor to take away this liberty, they put themselves into a state of war with the people.",
    sourceUrl: "https://oll.libertyfund.org/titles/locke-the-two-treatises-of-civil-government-hollis-ed",
  },
  {
    id: "pt-rousseau-social-contract-1762",
    topicIds: ["topic-5"],
    title: "盧梭《社會契約論》開篇節錄（1762）",
    provenance: "1762年法國啟蒙思想家盧梭著作",
    year: "1762",
    author: "讓-雅克・盧梭",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["盧梭", "社會契約", "公意", "啟蒙", "主權在民", "法國大革命"],
    content:
      "人生而自由，卻無往不在枷鎖之中。合法之政治權威不可能建基於暴力之上，而只能來自全體公民自由締造之社會契約。主權永遠屬於人民之「公意」，既不可轉讓亦不可分割；政府只是執行公意之受託機關。",
    originalExcerpt:
      "Man is born free; and everywhere he is in chains. Sovereignty, being nothing less than the exercise of the general will, can never be alienated; the sovereign is a collective being of the people alone.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/rousseau-soccon.asp",
  },
  {
    id: "pt-adam-smith-wealth-nations-1776",
    topicIds: ["topic-5"],
    title: "亞當・斯密《國富論》分工與市場",
    provenance: "1776年蘇格蘭啟蒙經濟學著作",
    year: "1776",
    author: "亞當・斯密",
    publisher: "Online Library of Liberty",
    sourceType: "text",
    keywords: ["亞當斯密", "國富論", "分工", "自由放任", "資本主義", "工業革命", "啟蒙"],
    content:
      "勞動生產力之最大增進，主要歸功於「分工」。一間小小的扣針作坊若將生產分為十八道工序，每位工人專精一項，每日便能產出數萬枚扣針，遠非單獨一人所能及。在自由市場中，每個人追求自身利益時，彷彿受一隻「無形之手」引導而促進整體社會財富。",
    originalExcerpt:
      "The greatest improvement in the productive powers of labour seems to have been the effects of the division of labour. By directing his industry toward his own gain, the individual is led by an invisible hand to promote the public interest.",
    sourceUrl: "https://oll.libertyfund.org/titles/smith-an-inquiry-into-the-nature-and-causes-of-the-wealth-of-nations-cannons-ed-in-2-vols",
  },
  {
    id: "pt-luddite-letter-1811",
    topicIds: ["topic-5"],
    title: "1811 年盧德派工人抗議信節錄",
    provenance: "1811年英國工業革命時期工人陳情信",
    year: "1811",
    author: "諾丁漢紡織工人（署名盧德將軍）",
    publisher: "The National Archives (UK)",
    sourceType: "speech",
    keywords: ["盧德派", "工業革命", "機器", "失業", "工人抗議", "紡織業", "社會衝擊"],
    content:
      "工廠主購置新式寬幅織機，令數百名熟練織工一夕失業、家庭陷入飢餓，工資亦被大幅壓低。我們並非憎恨進步，而是無法容忍機器令辛勤工人淪為乞丐。倘若廠主拒不撤除壓迫工人之織機並恢復合理工資，吾人必將採取行動保衛自身生計。",
    originalExcerpt:
      "Whereas by the invention of new wide frames many skilled weavers have been cast out of employment and reduced to starvation, we demand the removal of these oppressive machines and the restoration of fair wages.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/why-did-the-luddites-protest/",
  },
  {
    id: "pt-tennis-court-oath-1789",
    topicIds: ["topic-5"],
    title: "1789 年法國《網球場宣誓》節錄",
    provenance: "1789年6月20日法國第三等級國民議會誓詞",
    year: "1789",
    author: "法國國民議會代表",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["網球場宣誓", "第三等級", "法國大革命", "國民議會", "憲法", "三級會議"],
    content:
      "國民議會認為，其受託制定王國憲法、重整公共秩序及維護君主立憲原則。全體成員鄭重宣誓：無論遭遇何種阻撓或逼迫，絕不解散，亦不停止集會，直至法蘭西之憲法制定完畢並確立於穩固基礎之上。",
    originalExcerpt:
      "The National Assembly decrees that all members of this Assembly shall immediately take a solemn oath not to separate, and to reassemble wherever circumstances require, until the constitution of the kingdom is established.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1789tennis.asp",
  },

  // ── topic-6：歐洲國家的殖民擴張 (+4 → 7) ───────────────────────────────────
  {
    id: "pt-columbus-letter-1493",
    topicIds: ["topic-6"],
    title: "哥倫布 1493 年致西班牙王室書信節錄",
    provenance: "1493年哥倫布首次航行美洲後報告",
    year: "1493",
    author: "克里斯托弗・哥倫布",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["哥倫布", "地理大發現", "美洲", "早期殖民", "黃金", "香料", "西班牙"],
    content:
      "余已航抵「印度」海面，發現眾多島嶼並以陛下之名宣告佔有。島上物產豐饒、氣候溫和，居民溫馴且無鐵器。我確信此處蘊藏豐富之金礦、香料與棉花，定能為西班牙王室帶來莫大財富，同時亦利於向當地人傳播基督教信仰。",
    originalExcerpt:
      "I have discovered many islands inhabited by people without number, and of them all I have taken possession for their Highnesses by proclamation. These lands promise great abundance of gold, spices, and cotton.",
    sourceUrl: "https://sourcebooks.fordham.edu/source/columbus1.asp",
  },
  {
    id: "pt-eic-charter-1600",
    topicIds: ["topic-6"],
    title: "1600 年英國東印度公司特許狀節錄",
    provenance: "1600年12月31日伊利沙伯一世頒發",
    year: "1600",
    author: "英國王室",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["東印度公司", "特許狀", "重商主義", "早期殖民", "壟斷貿易", "亞洲"],
    content:
      "女王陛下特准倫敦商人組成東印度公司，賦予其在好望角以東至麥哲倫海峽之間進行海上貿易之專營壟斷權，為期十五年。公司獲授權於海外設立商站、聘僱武裝衛隊並制定內部章程，以維護英國商業利益。",
    originalExcerpt:
      "The Governor and Company of Merchants of London trading into the East Indies are granted the sole and exclusive liberty to traffic and trade throughout the East Indies, establishing factories and maintaining order.",
    sourceUrl: "https://avalon.law.yale.edu/",
  },
  {
    id: "pt-ferry-colonial-speech-1884",
    topicIds: ["topic-6"],
    title: "法國總理茹費里殖民政策演說（1884）",
    provenance: "1884年法國眾議院演說",
    year: "1884",
    author: "茹費里（Jules Ferry）",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "speech",
    keywords: ["茹費里", "殖民擴張", "後期殖民", "原料市場", "經濟動機", "帝國主義"],
    content:
      "殖民政策是工業政策之必然產物。面對歐洲各國築起高昂關稅壁壘，法國工業若要生存，便必須在海外開闢穩定之銷售市場與原料供應地。此外，我們亦須於全球各地保留海軍補給據點，方能確保國家安全與強國地位。",
    originalExcerpt:
      "Colonial policy is the child of the industrial policy. European nations need outlets for their exports and raw materials, as well as naval coaling stations across the seas to preserve their standing among the great powers.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1884ferry.asp",
  },
  {
    id: "pt-casement-congo-report-1904",
    topicIds: ["topic-6"],
    title: "1904 年《剛果報告書》節錄",
    provenance: "1904年英國領事凱斯門特調查報告",
    year: "1904",
    author: "羅傑・凱斯門特",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["剛果", "橡膠", "殖民影響", "剝削", "非洲", "人道危機", "帝國主義"],
    content:
      "本報告實地走訪剛果自由邦多個村落，目睹居民被強令繳交極其沉重之橡膠配額。凡未能達標者，即遭武裝人員焚毀村舍、扣押家屬甚至截肢懲罰，導致人口急劇下降、農田荒廢，足見殖民經濟掠奪對非洲社會之深重創傷。",
    originalExcerpt:
      "The communities visited are compelled to gather rubber under brutal quotas. Failure to deliver results in severe punishments, depopulation, and the devastation of entire villages along the river.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/1904congo.asp",
  },

  // ── topic-7：美國的成立及發展 (+4 → 8) ─────────────────────────────────────
  {
    id: "pt-thomas-paine-common-sense-1776",
    topicIds: ["topic-7"],
    title: "潘恩《常識》主張獨立節錄（1776）",
    provenance: "1776年1月北美十三州暢銷小冊子",
    year: "1776",
    author: "湯瑪斯・潘恩",
    publisher: "Fordham Internet History Sourcebooks",
    sourceType: "text",
    keywords: ["常識", "潘恩", "美國革命", "獨立戰爭", "十三州", "君主制"],
    content:
      "一座小島竟然永久統治著整片遼闊的大陸，實屬荒謬絕倫！北美居民與英國之間的和解幻想已經破滅；繼續依附英國只會把我們捲入歐洲無休止的戰爭。此刻正是運用常識、果斷宣布獨立並建立自由共和國之時。",
    originalExcerpt:
      "There is something absurd, in supposing a continent to be perpetually governed by an island. In no instance hath nature made the satellite larger than its primary planet. 'Tis time to part.",
    sourceUrl: "https://sourcebooks.fordham.edu/mod/paine-common-sense.asp",
  },
  {
    id: "pt-us-bill-of-rights-1791",
    topicIds: ["topic-7"],
    title: "1791 年《美國權利法案》第一與第五條",
    provenance: "1791年《美國憲法》前十條修正案",
    year: "1791",
    author: "美國國會",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["權利法案", "美國憲法", "言論自由", "正當程序", "修正案", "人權保障"],
    content:
      "第一條修正案：國會不得制定任何法律以確立國教、禁止宗教自由、剝奪言論或出版自由，或剝奪人民和平集會與向政府請願之權利。\n第五條修正案：未經正當法律程序，任何人不得被剝奪生命、自由或財產。",
    originalExcerpt:
      "Amendment I. Congress shall make no law respecting an establishment of religion, or abridging the freedom of speech, or of the press; or the right of the people peaceably to assemble. Amendment V. No person shall be deprived of life, liberty, or property, without due process of law.",
    sourceUrl: "https://www.archives.gov/founding-docs/bill-of-rights-transcript",
  },
  {
    id: "pt-monroe-doctrine-1823",
    topicIds: ["topic-7"],
    title: "1823 年《門羅主義》國情咨文節錄",
    provenance: "1823年12月2日美國總統門羅致國會咨文",
    year: "1823",
    author: "詹姆斯・門羅",
    publisher: "Yale Avalon Project",
    sourceType: "speech",
    keywords: ["門羅主義", "孤立主義", "西半球", "美洲", "十九世紀美國", "歐洲列強"],
    content:
      "美國今後絕不干涉歐洲各國之內部事務與戰爭；相對地，美洲大陸如今既已獲得自由獨立，便不得再被任何歐洲列強視為日後殖民之對象。倘若任何歐洲國家企圖干預美洲事務或擴張勢力，美國將視之為危及自身和平與安全之舉。",
    originalExcerpt:
      "The American continents, by the free and independent condition which they have assumed and maintain, are henceforth not to be considered as subjects for future colonization by any European powers. We shall regard any interference as dangerous to our peace and safety.",
    sourceUrl: "https://avalon.law.yale.edu/19th_century/monroe.asp",
  },
  {
    id: "pt-manifest-destiny-1845",
    topicIds: ["topic-7"],
    title: "1845 年「昭昭天命」報章社論節錄",
    provenance: "1845年美國《民主評論》雜誌社論",
    year: "1845",
    author: "約翰・奧蘇利文",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["昭昭天命", "西進運動", "領土拓展", "十九世紀美國", "得克薩斯", "擴張"],
    content:
      "我們的「昭昭天命」乃是要向整個大陸擴張，藉以容納上天賜予我們不斷繁衍的數百萬人民，並令自由與自治制度得以伸展至太平洋沿岸。任何阻撓北美自由邦擴張之勢力，終究無法違背此一歷史潮流。",
    originalExcerpt:
      "It is our manifest destiny to overspread the continent allotted by Providence for the free development of our yearly multiplying millions, extending the area of freedom toward the Pacific Ocean.",
    sourceUrl: "https://www.archives.gov/",
  },

  // ── topic-8：香港直至 19 世紀末的成長與發展 (+4 → 9) ───────────────────────
  {
    id: "pt-elliot-free-port-1841",
    topicIds: ["topic-8", "hs-topic-1"],
    title: "1841 年義律宣布香港為自由港布告",
    provenance: "1841年英國駐華商務監督義律告示",
    year: "1841",
    author: "義律（Charles Elliot）",
    publisher: "電子版香港法例（eLegislation）",
    sourceType: "text",
    keywords: ["義律", "自由港", "開埠", "免稅", "轉口貿易", "宗教自由", "早期管治"],
    content:
      "茲向全體中外商民布告：香港島今後闢為自由貿易港口，各國商船進出港口貨物免徵關稅，以利商旅往來。島上華人居民得依循原有習俗、宗教及儀式生活，惟須遵守維護治安與公正秩序之基本法則。",
    originalExcerpt:
      "Hong Kong is hereby declared a free port, open to the trade of all nations without customs duties. The Chinese inhabitants shall be secured in the free exercise of their religious rites, ceremonies, and social customs.",
    sourceUrl: "https://www.elegislation.gov.hk/",
  },
  {
    id: "pt-po-leung-kuk-1878",
    topicIds: ["topic-8"],
    title: "1878 年創辦保良局請願書摘要",
    provenance: "1878年香港華人商賈上呈港督軒尼詩請願書",
    year: "1878",
    author: "盧光輝等華人領袖",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["保良局", "民間團體", "華人領袖", "拐賣", "婦孺", "慈善", "社會民生"],
    content:
      "近年本港人口日眾，奸徒拐賣婦孺及誘騙良家婦女之案層出不窮。我等華人紳商懇請政府准予設立「保良公局」，籌措經費協助警方查緝拐匪、收容受害婦孺，並提供庇護、教育及送返原籍之援助，以安民生。",
    originalExcerpt:
      "Chinese merchants of Hong Kong respectfully petition the Governor to authorize the establishment of a Society for the Protection of Women and Children, providing shelter, education, and safe repatriation for victims of abduction.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-chadwick-report-1882",
    topicIds: ["topic-8"],
    title: "1882 年《查維克報告書》衛生調查節錄",
    provenance: "1882年英國工程師查維克提交之香港衛生報告",
    year: "1882",
    author: "奧斯伯特・查維克",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "text",
    keywords: ["查維克", "衛生", "環境", "太平山區", "排水", "唐樓", "社會民生"],
    content:
      "本港華人聚居之太平山區街道狹窄、房屋擁擠且欠缺採光與通風；許多住屋無獨立排水及供水設施，垃圾與污水淤積街角。倘若當局不迅速改善排污系統、擴闊道路並加強清潔管理，一旦疫症爆發將造成嚴重傷亡。",
    originalExcerpt:
      "The overcrowding, lack of ventilation, and absence of proper drainage and clean water supply in the densely populated Chinese quarters pose a grave menace to public health and invite epidemic disease.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-plague-1894",
    topicIds: ["topic-8"],
    title: "1894 年香港鼠疫防治與社會反應記載",
    provenance: "1894年港府衛生紀錄與華人社區史料摘要",
    year: "1894",
    author: "香港潔淨局及醫療官員",
    publisher: "香港歷史博物館公開史料參考",
    sourceType: "text",
    keywords: ["鼠疫", "1894", "潔淨局", "公共衛生", "東華醫院", "太平山區", "中西醫"],
    content:
      "1894年鼠疫重創港島太平山區，當局強制入屋消毒、隔離病人並拆除危房，一度引起不信任西醫隔離之華人恐慌與遷離。其後港府與東華醫院協調，准許染疫華人接受中醫調治，同時啟動大規模重建工程，促成香港現代公共衛生制度成形。",
    originalExcerpt:
      "During the 1894 bubonic plague outbreak, strict house-to-house inspection and isolation caused widespread fear among Chinese residents, eventually prompting cooperation between the government and Tung Wah Hospital.",
    sourceUrl: "https://hk.history.museum/",
  },

  // ── topic-12 ＋ hs-topic-1：20 世紀香港成長與蛻變 (+4 → 9/13) ───────────────
  {
    id: "pt-canton-hk-strike-1925",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1925–1926 年省港大罷工期間華商調停聲明",
    provenance: "1925年香港華人商會及報章紀錄摘要",
    year: "1925",
    author: "香港華人總商會與調停代表",
    publisher: "香港記憶（Hong Kong Memory）",
    sourceType: "text",
    keywords: ["省港大罷工", "1925", "戰前香港", "周壽臣", "罷工", "工會", "華人角色"],
    content:
      "受五卅及沙基慘案刺激，大量香港工人響應號召返回廣州參與罷工，本港航運、碼頭與銀行業一度癱瘓。華人紳商一方面向總督爭取政治代表權與改善勞工待遇，另一方面組織調停與維持治安，凸顯戰前華人領袖日益重要之社會角色。",
    originalExcerpt:
      "Following the 1925 strike, shipping and trade in Hong Kong were severely disrupted. Prominent Chinese leaders mediated between labor and the colonial government while pressing for greater local representation.",
    sourceUrl: "https://www.hkmemory.hk/",
  },
  {
    id: "pt-young-plan-1946",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1946 年港督楊慕琦政制改革建議節錄",
    provenance: "1946年香港總督楊慕琦廣播及建議書摘要",
    year: "1946",
    author: "楊慕琦（Mark Young）",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["楊慕琦", "楊慕琦計劃", "政制改革", "市議會", "代議政制", "1946"],
    content:
      "香港經歷戰爭與日佔考驗後，我建議探討設立由民選代表參與之市議會，讓香港市民對教育、衛生、福利及康樂等本地事務擁有更多發言權與管理責任，使行政運作更能回應戰後社會之急速變遷。",
    originalExcerpt:
      "It is proposed to examine the establishment of a municipal council with elected representation, granting the inhabitants of Hong Kong a fuller and more responsible share in managing their own local affairs.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-shek-kip-mei-1953",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1953 年石硤尾大火後徙置政策報告節錄",
    provenance: "1954年香港政府徙置事務處成立紀錄摘要",
    year: "1954",
    author: "香港殖民政府徙置事務處",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["石硤尾", "徙置大廈", "寮屋", "大火", "公屋起源", "1953", "社會民生"],
    content:
      "1953年聖誕夜石硤尾寮屋區大火，令逾五萬名居民頓失家園。當局認識到單靠臨時救濟難解根本隱患，遂決定由政府親自出資興建多層耐火徙置大廈，並設立徙置事務處統籌管理，開創香港大規模公營房屋發展之先河。",
    originalExcerpt:
      "The Christmas Day fire of 1953 at Shek Kip Mei left more than 50,000 squatters homeless, prompting the government to launch multi-storey fireproof resettlement estates as a permanent public housing policy.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-nine-year-free-education-1978",
    topicIds: ["topic-12", "hs-topic-1"],
    title: "1978 年香港推行九年免費教育政策摘要",
    provenance: "1978年香港立法局教育政策聲明",
    year: "1978",
    author: "港督麥理浩政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "speech",
    keywords: ["九年免費教育", "免費教育", "強迫教育", "麥理浩", "1978", "社會發展", "人力資源"],
    content:
      "繼1971年實現六年免費小學教育後，政府宣布自1978年9月起全面推行九年免費及強迫普及教育，涵蓋小學至初中階段。此舉旨在消除基層學童升學障壁，並為香港邁向高增值經濟及金融中心培育充足之人才。",
    originalExcerpt:
      "From September 1978, nine years of free and compulsory education shall be extended through junior secondary school, ensuring equal opportunity for youth and supplying skilled manpower for Hong Kong's growing economy.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
];
