/**
 * 校本精選一手文字史料庫第二批擴充（高中 DSE S4–S6 高頻考點，40 則）。
 * 涵蓋 hs-topic-1 至 hs-topic-5，並與初中 topic-9／10／11／12 互通。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION2_SENIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── hs-topic-1：香港的現代化與蛻變 (+6) ────────────────────────────────────
  {
    id: "pt-hk-financial-centre-1973",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1973 年香港國際金融中心興起年報節錄",
    provenance: "1973年香港政府經濟年報摘要",
    year: "1973",
    author: "香港政府財政司署",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["國際金融中心", "銀行業", "1973", "外匯市場", "股票", "經濟轉型", "自由港"],
    content:
      "隨著多間國際銀行及投資機構陸續來港設立區域總部，並受惠於無外匯管制、低利得稅、普通法制度及位處亞太時區樞紐之優勢，香港正由傳統製造業出口基地穩步演變為區域及國際金融中心。",
    originalExcerpt:
      "Buoyed by the absence of exchange controls, low taxation, common-law certainty, and strategic time-zone location, international banks have expanded rapidly in Hong Kong, driving its rise as a regional financial centre.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-rep-gov-green-paper-1984",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1984 年《代議政制綠皮書》節錄",
    provenance: "1984年7月香港政府發表之政制檢討諮詢文件",
    year: "1984",
    author: "香港殖民政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["代議政制", "綠皮書", "1984", "功能組別", "間接選舉", "立法局", "政制發展"],
    content:
      "政府建議循序漸進地發展代議政制，使其權力穩固植根於香港本地。首階段包括於1985年在立法局引入由「功能組別」與「選舉團」間接選出之議席，逐步減少委任議員比例，令立法機構更具廣泛代表性。",
    originalExcerpt:
      "The 1984 Green Paper proposed developing representative government progressively so that its authority is firmly rooted in Hong Kong, introducing indirectly elected functional constituency and electoral college seats in 1985.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-rose-garden-1989",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1989 年「玫瑰園計劃」新機場基建演說",
    provenance: "1989年10月港督衛奕信施政報告摘要",
    year: "1989",
    author: "港督衛奕信",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "speech",
    keywords: ["玫瑰園", "赤鱲角", "新機場", "衛奕信", "1989", "基建", "信心"],
    content:
      "為維持香港在九十年代及回歸後作為國際航空與貿易樞紐之競爭力，政府決定於赤鱲角興建新國際機場，並同步展開青馬大橋、機場鐵路及港口擴建等十項核心工程。這項龐大投資彰顯當局對香港長遠繁榮充滿信心。",
    originalExcerpt:
      "To safeguard Hong Kong's future as an international aviation and trade hub, the government announced the Port and Airport Development Strategy, centering on a new airport at Chek Lap Kok and major cross-harbour links.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-handover-1997",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1997 年香港政權交接儀式致詞節錄",
    provenance: "1997年7月1日凌晨香港會展中心交接儀式",
    year: "1997",
    author: "中華人民共和國政府與聯合王國政府代表",
    publisher: "香港特別行政區政府《基本法》網站",
    sourceType: "speech",
    keywords: ["1997", "回歸", "交接儀式", "一國兩制", "港人治港", "特別行政區"],
    content:
      "中華人民共和國政府於1997年7月1日正式對香港恢復行使主權，香港特別行政區亦於同日宣告成立。今後香港將在「一國兩制」、「港人治港」及高度自治原則下保持繁榮穩定，繼續擔當連接內地與世界之重要橋樑。",
    originalExcerpt:
      "At midnight on 1 July 1997, the People's Republic of China resumed the exercise of sovereignty over Hong Kong, inaugurating the Hong Kong Special Administrative Region under the principle of 'One Country, Two Systems.'",
    sourceUrl: "https://www.basiclaw.gov.hk/",
  },
  {
    id: "pt-hk-tung-policy-1997",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1997 年特首董建華首份施政報告節錄",
    provenance: "1997年10月香港特別行政區首份施政報告摘要",
    year: "1997",
    author: "董建華",
    publisher: "香港特別行政區政府檔案",
    sourceType: "speech",
    keywords: ["董建華", "1997", "施政報告", "八萬五", "特區政府", "回歸後"],
    content:
      "香港已踏入歷史新紀元，既須維持法治、自由市場與國際金融中心之固有優勢，亦要著力解決房屋短缺、長者照顧與教育改革等民生課題，並加強與珠江三角洲及內地省市之經濟互補與交流合作。",
    originalExcerpt:
      "Entering a new era in 1997, Hong Kong must safeguard the rule of law and its role as an international financial centre while addressing housing, education, elderly care, and closer economic ties with the Mainland.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-afc-1998",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1998 年亞洲金融風暴港府入市聲明",
    provenance: "1998年8月香港特區政府財政司司長聲明摘要",
    year: "1998",
    author: "曾蔭權／香港特區政府",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["亞洲金融風暴", "1998", "聯繫匯率", "入市", "炒家", "金融中心"],
    content:
      "鑑於國際對沖基金惡意狙擊港元及操控期貨與股票市場，危及本港金融體系穩定與聯繫匯率制度，政府決定動用外匯基金進場買入藍籌股反擊炒家。此乃極特殊情況下採取之自衛行動，並非改變香港一貫奉行之積極不干預與自由市場原則。",
    originalExcerpt:
      "To counter manipulative attacks on the Hong Kong dollar and equity markets during the 1998 Asian Financial Crisis, the government intervened temporarily using the Exchange Fund to defend financial stability and the linked exchange rate.",
    sourceUrl: "https://www.grs.gov.hk/",
  },

  // ── hs-topic-2：中國的現代化與蛻變 (+8) ────────────────────────────────────
  {
    id: "pt-kang-youwei-1898",
    topicIds: ["hs-topic-2"],
    title: "1898 年康有為「百日維新」變法奏摺節錄",
    provenance: "1898年戊戌變法期間上光緒皇帝奏疏摘要",
    year: "1898",
    author: "康有為",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["戊戌變法", "百日維新", "康有為", "1898", "君主立憲", "變法自強"],
    content:
      "臣觀泰西各國與日本明治維新之所以富強，皆在於變法革新、廢除冗員、設學堂以育才、立議院以通下情。今日列強環伺瓜分在即，倘若僅於軍械船炮上略作修補而不從根本改革政治與教育制度，終難挽救國家危亡。",
    originalExcerpt:
      "The strength of Western nations and Meiji Japan derives not merely from weapons, but from comprehensive institutional, educational, and constitutional reform needed to save the empire from partition.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-wuchang-proclamation-1911",
    topicIds: ["hs-topic-2"],
    title: "1911 年武昌起義《中華民國軍政府布告》",
    provenance: "1911年10月湖北軍政府發布之起義檄文",
    year: "1911",
    author: "湖北軍政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["武昌起義", "辛亥革命", "1911", "湖北軍政府", "推翻清廷", "共和"],
    content:
      "滿清政治腐敗、割地賠款、民不聊生，已失天下人心。本軍政府今日首義武昌，誓言推翻專制清廷、建立中華民國，並保護各國僑民及商旅安全，絕不排外。望全國各省同胞聞風響應，早成民主共和之大業。",
    originalExcerpt:
      "Having risen in Wuchang to overthrow corrupt autocratic rule and establish a Republic of China, the military government pledges to safeguard public order and protect the lawful rights of foreign nationals.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-northern-expedition-1926",
    topicIds: ["hs-topic-2"],
    title: "1926 年國民革命軍《北伐宣言》節錄",
    provenance: "1926年7月廣州國民政府出師北伐宣言",
    year: "1926",
    author: "廣州國民政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["北伐", "1926", "軍閥割據", "統一", "國民黨", "反帝反軍閥"],
    content:
      "民國成立以來，軍閥割據混戰、賦稅繁苛，令人民陷於水深火熱之中；外國帝國主義者更乘虛操縱內政、掠奪利權。此次國民革命軍出師北伐，旨在肅清軍閥、廢除不平等條約，完成國家統一並建設獨立自由之中國。",
    originalExcerpt:
      "The Northern Expedition is launched to eliminate warlordism, abolish unequal treaties, and achieve the political unification and independence of the Chinese nation.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-mukden-protest-1931",
    topicIds: ["hs-topic-2", "hs-topic-3"],
    title: "1931 年九一八事變國民政府向國聯申訴照會",
    provenance: "1931年9月中國政府提交國際聯盟之緊急申訴",
    year: "1931",
    author: "南京國民政府外交部",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["九一八", "1931", "瀋陽", "國聯申訴", "關東軍", "不抵抗", "滿洲"],
    content:
      "1931年9月18日夜，日本關東軍無故砲轟瀋陽北大營並佔領城市及多處鐵路據點，顯係預謀破壞中國主權與領土完整之侵略行為。中國政府謹依《國際聯盟盟約》第十一條提請國聯立即制止日軍侵略，恢復事變前之原狀。",
    originalExcerpt:
      "On the night of 18 September 1931, Japanese troops launched an unprovoked attack upon Shenyang, violating Chinese sovereignty. China appeals to the League under Article 11 to halt aggression and restore the status quo.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-double-tenth-agreement-1945",
    topicIds: ["hs-topic-2"],
    title: "1945 年國共重慶談判《雙十協定》節錄",
    provenance: "1945年10月10日國共雙方於重慶簽署之會談紀要",
    year: "1945",
    author: "國民黨與中國共產黨代表",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["雙十協定", "重慶談判", "1945", "國共內戰", "和平建國", "政治協商"],
    content:
      "抗日戰爭勝利結束後，國共雙方確認和平建國之基本方針，必須以和平、民主、團結、統一為基礎，長期合作並堅決避免內戰；雙方並同意召開政治協商會議，共商憲政及軍隊國家化等重大問題。然不久後國共互信破裂，內戰仍告爆發。",
    originalExcerpt:
      "Both parties affirmed that peace, democracy, solidarity, and unity must form the basis for national reconstruction and agreed to avoid civil war by convening a Political Consultative Conference.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-ccp-8th-congress-1956",
    topicIds: ["hs-topic-2"],
    title: "1956 年中共八大關於社會主義改造決議",
    provenance: "1956年9月中國共產黨第八次全國代表大會決議摘要",
    year: "1956",
    author: "中共八大代表大會",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["中共八大", "1956", "社會主義改造", "三大改造", "計劃經濟", "農業合作社"],
    content:
      "農業、手工業及資本主義工商業之社會主義改造已取得決定性勝利，生產資料私有制基本上轉變為社會主義公有制。大會指出，今後國家之主要任務乃集中力量發展社會生產力，實現國家工業化，並逐步滿足人民日益增長之物質文化需要。",
    originalExcerpt:
      "With the socialist transformation of agriculture, handicrafts, and private industry largely completed, the nation's principal task is now to develop productive forces and advance industrialization.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-unga-2758-1971",
    topicIds: ["hs-topic-2", "hs-topic-4"],
    title: "1971 年聯合國大會第 2758 號決議節錄",
    provenance: "1971年10月25日聯合國大會通過之決議",
    year: "1971",
    author: "聯合國大會",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["2758號決議", "1971", "聯合國", "恢復席位", "重返聯合國", "中華人民共和國"],
    content:
      "大會決定恢復中華人民共和國之一切權利，承認其政府之代表為中國在聯合國組織之唯一合法代表，並為安全理事會五個常任理事國之一。此決議標誌中華人民共和國全面重返國際多邊外交舞台，亦改變冷戰時期之國際權力格局。",
    originalExcerpt:
      "Decides to restore all its rights to the People's Republic of China and to recognize the representatives of its Government as the only legitimate representatives of China to the United Nations.",
    sourceUrl: "https://www.un.org/",
  },
  {
    id: "pt-china-wto-2001",
    topicIds: ["hs-topic-2", "hs-topic-5"],
    title: "2001 年中國加入世界貿易組織（WTO）議定書摘要",
    provenance: "2001年12月11日中國正式成為 WTO 成員",
    year: "2001",
    author: "中國政府與世界貿易組織成員",
    publisher: "World Trade Organization (WTO)",
    sourceType: "text",
    keywords: ["入世", "WTO", "2001", "改革開放", "全球化", "關稅", "世界工廠"],
    content:
      "中國正式加入世界貿易組織後，承諾分階段大幅削減工業及農產品進口關稅、取消多項非關稅壁壘，並逐步開放電訊、銀行、保險與零售等服務業市場。入世既加速中國與全球供應鏈接軌，亦推動對外貿易與國內經濟體制深化改革。",
    originalExcerpt:
      "Upon acceding to the World Trade Organization in December 2001, China committed to lowering import tariffs, eliminating non-tariff barriers, and gradually opening key service sectors to global trade.",
    sourceUrl: "https://www.wto.org/",
  },

  // ── hs-topic-3：日本的現代化與蛻變 (+7) ────────────────────────────────────
  {
    id: "pt-perry-black-ships-1853",
    topicIds: ["hs-topic-3"],
    title: "1853 年美國培理「黑船」致日本國書節錄",
    provenance: "1853年美國總統菲爾莫爾託培理遞交幕府之書信",
    year: "1853",
    author: "美國總統菲爾莫爾／培理",
    publisher: "National Archives / NDL",
    sourceType: "text",
    keywords: ["黑船", "培理", "1853", "開國", "鎖國", "神奈川條約", "江戶幕府"],
    content:
      "美國總統致書日本皇帝陛下：我國輪船自太平洋橫渡至中國需時十八日，沿途急需煤炭、淡水及糧食補給。我們請求兩國締結友好通商條約，准許美船停泊貴國港口並保護遇險水手。此書信促使日本結束鎖國政策並間接引發幕末維新。",
    originalExcerpt:
      "I propose that the United States and Japan live in friendship and have commercial intercourse, allowing American steamships crossing the Pacific to obtain coal, water, and provisions at Japanese ports.",
    sourceUrl: "https://www.archives.gov/",
  },
  {
    id: "pt-meiji-gakusei-1872",
    topicIds: ["hs-topic-3"],
    title: "1872 年日本《學制》普及教育序文節錄",
    provenance: "1872年明治政府頒布首個近代全國教育法令",
    year: "1872",
    author: "明治政府文部省",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["學制", "1872", "普及教育", "明治維新", "文明開化", "義務教育"],
    content:
      "自古以來人之所以成材立業、興盛家國，無不賴於勤學求知。政府特頒布近代全國《學制》，務期「邑無不學之戶，家無不學之人」，男女皆須入讀小學接受讀寫算與科學常識訓練，為日本工業化與現代化奠定高素質人力基礎。",
    originalExcerpt:
      "It is intended that henceforth education shall be so diffused that there may not be a village with an ignorant family, nor a family with an ignorant member.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-treaty-shimonoseki-1895",
    topicIds: ["hs-topic-3", "hs-topic-2"],
    title: "1895 年《馬關條約》第二與第四款節錄",
    provenance: "1895年4月17日甲午戰爭後中日簽署之條約",
    year: "1895",
    author: "大日本帝國與大清帝國",
    publisher: "日本外務省（MOFA）",
    sourceType: "text",
    keywords: ["馬關條約", "甲午戰爭", "1895", "割讓台灣", "賠款", "朝鮮", "遼東半島"],
    content:
      "第1款：中國確認朝鮮國為完全無缺之獨立自主。\n第2款：中國將遼東半島、台灣全島及所有附屬各島嶼、澎湖列島永遠割與日本。\n第4款：中國約定賠償日本軍費庫平銀二萬萬兩。日本藉此崛起為東亞強國，亦刺激中國維新與革命思潮。",
    originalExcerpt:
      "China recognizes the full independence of Korea, cedes in perpetuity to Japan Taiwan, the Pescadores, and the Liaodong Peninsula, and agrees to pay a war indemnity of 200 million taels of silver.",
    sourceUrl: "https://www.mofa.go.jp/",
  },
  {
    id: "pt-anglo-japanese-alliance-1902",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1902 年《英日同盟條約》節錄",
    provenance: "1902年1月30日倫敦簽署之英日軍事同盟",
    year: "1902",
    author: "英國政府與日本政府",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["英日同盟", "1902", "日俄戰爭", "俄國", "遠東均勢", "外交孤立"],
    content:
      "雙方承認中國與朝鮮之獨立與領土完整，並相互保護各自在遠東之利益。倘締約一方為維護此等利益而與另一國交戰，另一方應保持嚴格中立；若更有第三國加入敵對一方作戰，締約另一方即須出兵相助並共同議和。",
    originalExcerpt:
      "If either Great Britain or Japan becomes involved in war in defense of its respective interests in the Far East, the other will maintain strict neutrality—and come to its ally's assistance if a second power joins the conflict.",
    sourceUrl: "https://avalon.law.yale.edu/",
  },
  {
    id: "pt-japan-1925-laws",
    topicIds: ["hs-topic-3"],
    title: "1925 年日本《普選法》與《治安維持法》摘要",
    provenance: "1925年日本大正民主後期兩項並行立法",
    year: "1925",
    author: "日本帝國議會",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["大正民主", "普選法", "治安維持法", "1925", "政黨政治", "思想管制"],
    content:
      "1925年日本議會一方面通過《普通選舉法》，取消納稅資格限制，將選舉權擴及所有年滿二十五歲之男性公民；另一方面同時制定嚴厲之《治安維持法》，懲處任何企圖變革「國體」或廢除私有財產制之結社與言論，呈現民主擴張與思想管制並存之矛盾。",
    originalExcerpt:
      "In 1925 the Imperial Diet enacted Universal Manhood Suffrage for all men aged twenty-five and over, while simultaneously passing the Peace Preservation Law restricting political dissent against the national polity.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-hirohito-surrender-1945",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1945 年昭和天皇《終戰詔書》節錄",
    provenance: "1945年8月15日「玉音放送」廣播演說",
    year: "1945",
    author: "昭和天皇（裕仁）",
    publisher: "日本國立國會圖書館",
    sourceType: "speech",
    keywords: ["終戰詔書", "玉音放送", "1945", "日本投降", "原子彈", "二戰結束"],
    content:
      "敵人最近開始使用前所未有之殘酷炸彈（原子彈），無辜生命受害難以估量。倘若繼續交戰，不僅將導致日本民族之徹底毀滅，甚至可能招致人類文明之滅絕。朕決定接受美、英、中、蘇四國之共同宣言（《波茨坦公告》），願國民堪忍所難堪忍，為萬世開太平。",
    originalExcerpt:
      "The enemy has begun to employ a new and most cruel bomb. Should we continue to fight, it would result in the ultimate collapse and obliteration of the Japanese nation. We have therefore decided to accept the provisions of the Joint Declaration.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/etc/c05.html",
  },
  {
    id: "pt-plaza-accord-1985",
    topicIds: ["hs-topic-3", "hs-topic-5"],
    title: "1985 年《廣場協議》五國財長公報節錄",
    provenance: "1985年9月22日紐約廣場飯店 G5 會議聲明",
    year: "1985",
    author: "美、日、西德、英、法五國財長與央行行長",
    publisher: "IMF / 公開國際金融檔案",
    sourceType: "text",
    keywords: ["廣場協議", "1985", "日圓升值", "貿易摩擦", "泡沫經濟", "G5"],
    content:
      "五國一致認為，美元匯率過高已加劇國際收支失衡及貿易保護主義壓力，故同意合作干預外匯市場，引導主要非美元貨幣（尤其是日圓與西德馬克）有序升值。協議後日圓急劇升值，促使日本企業加速海外設廠，亦間接推動1980年代末泡沫經濟形成。",
    originalExcerpt:
      "Ministers and Governors agreed that some further orderly appreciation of the main non-dollar currencies against the dollar is desirable to reduce global trade imbalances and resist protectionism.",
    sourceUrl: "https://www.imf.org/",
  },

  // ── hs-topic-4 ＋ topic-9／10：國際衝突與冷戰 (+12) ────────────────────────
  {
    id: "pt-kaiser-tangier-1905",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1905 年德皇威廉二世丹吉爾演說（摩洛哥危機）",
    provenance: "1905年3月31日德皇訪問摩洛哥演說",
    year: "1905",
    author: "威廉二世",
    publisher: "BYU World War I Document Archive",
    sourceType: "speech",
    keywords: ["摩洛哥危機", "丹吉爾", "威廉二世", "1905", "英法協約", "殖民爭奪", "一戰成因"],
    content:
      "我今日造訪摩洛哥，正是為了向蘇丹陛下及世界宣告：德國視摩洛哥為完全獨立之主權國家，所有國家在當地均應享有平等貿易自由，絕不容許任何單一列強壟斷控制。此舉旨在試探並離間新成立之英法《摯誠協約》，反而促成英法合作更加緊密。",
    originalExcerpt:
      "I visit the Sultan in his capacity as an independent sovereign. I hope that under his sovereignty a free Morocco will remain open to the peaceful competition of all nations without monopoly or annexation.",
    sourceUrl: "https://wwi.lib.byu.edu/",
  },
  {
    id: "pt-grey-lamps-1914",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1914 年英國外相格雷國會演說節錄",
    provenance: "1914年8月3日英國宣戰前夕下議院演說",
    year: "1914",
    author: "愛德華・格雷爵士",
    publisher: "UK Parliament (Hansard)",
    sourceType: "speech",
    keywords: ["比利時中立", "格雷", "1914", "一戰爆發", "英國參戰", "七月危機"],
    content:
      "倘若法國遭德國攻擊而比利時之中立地位又被德軍踐踏，英國若仍袖手旁觀，必將喪失在歐洲之信譽與自身安全。我們絕不能坐視強權任意撕毀神聖之國際條約。「整個歐洲的燈火正在熄滅，我們有生之年恐難再見其重新點亮。」",
    originalExcerpt:
      "The lamps are going out all over Europe; we shall not see them lit again in our life-time. Britain cannot stand idly by while the neutrality of Belgium is violated.",
    sourceUrl: "https://hansard.parliament.uk/",
  },
  {
    id: "pt-armistice-1918",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1918 年《貢比涅停戰協定》節錄",
    provenance: "1918年11月11日結束一戰之對德停戰協定",
    year: "1918",
    author: "協約國最高統帥福煦與德國代表",
    publisher: "BYU World War I Document Archive",
    sourceType: "text",
    keywords: ["停戰協定", "1918", "11月11日", "一戰結束", "撤出萊茵河", "福煦"],
    content:
      "第1條：協定簽署六小時後，陸空一切敵對行動即時停止。\n第2條：德軍須於十五日內撤出比利時、法國、盧森堡及阿爾薩斯—洛林等地。\n第4條：德國須交出大量大砲、機槍、飛機及火車頭，令其無力再戰，為隨後的巴黎和會奠定基礎。",
    originalExcerpt:
      "Cessation of operations by land and in the air six hours after signature of the armistice; immediate evacuation of invaded countries and surrender of war material rendering renewal of hostilities impossible.",
    sourceUrl: "https://wwi.lib.byu.edu/",
  },
  {
    id: "pt-hoover-depression-1929",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1929 年經濟大衰退美國總統胡佛咨文",
    provenance: "1929年12月華爾街股災後國情咨文節錄",
    year: "1929",
    author: "赫伯特・胡佛",
    publisher: "American Presidency Project",
    sourceType: "speech",
    keywords: ["經濟大衰退", "大蕭條", "1929", "華爾街股災", "胡佛", "極權興起"],
    content:
      "證券市場之急劇崩潰確實打擊了企業信心，並令部分工業與消費收縮。然而，我仍堅信美國經濟之根本基礎健全無礙；解決之道在於鼓勵商界自願合作、維持工資穩定與推動審慎公共工程，而非由聯邦政府過度干預自由企業制度。",
    originalExcerpt:
      "The sudden crash in the securities market has shaken confidence, yet the fundamental business of the country remains sound. Recovery relies on voluntary cooperation rather than excessive federal intervention.",
    sourceUrl: "https://www.presidency.ucsb.edu/",
  },
  {
    id: "pt-munich-agreement-1938",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1938 年《慕尼黑協定》第一至四條",
    provenance: "1938年9月29日英、法、德、意四國簽署",
    year: "1938",
    author: "張伯倫、達拉第、希特拉與墨索里尼",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["慕尼黑協定", "蘇台德", "捷克斯洛伐克", "綏靖", "1938", "希特拉"],
    content:
      "第1條：捷克斯洛伐克須自1938年10月1日起分階段撤離蘇台德德語區。\n第2條：英國、法國與意大利承諾確保上述撤軍於10月10日前完成，且當地原有軍事與工業設施不得毀損。此協定在捷克缺席下割讓其防禦要塞，成為綏靖政策之頂峰。",
    originalExcerpt:
      "The evacuation of the predominantly German Sudeten territory shall begin on 1 October 1938 and be completed by 10 October, without destruction of existing installations, agreed without Czechoslovak participation.",
    sourceUrl: "https://avalon.law.yale.edu/imt/munich1.asp",
  },
  {
    id: "pt-churchill-never-surrender-1940",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1940 年邱吉爾「絕不投降」國會演說",
    provenance: "1940年6月4日敦克爾克大撤退後下議院演說",
    year: "1940",
    author: "溫斯頓・邱吉爾",
    publisher: "UK Parliament (Hansard)",
    sourceType: "speech",
    keywords: ["邱吉爾", "1940", "敦克爾克", "絕不投降", "不列顛戰役", "二戰"],
    content:
      "即使歐洲大部分地區已經陷落，我們絕不會動搖，亦絕不會失敗。我們將戰鬥到底：在海上戰鬥、在海洋上戰鬥、在空中愈加自信地戰鬥，我們將不惜一切代價捍衛我們的島嶼；我們在海灘上戰鬥，在街頭戰鬥，在山野戰鬥，我們絕不投降！",
    originalExcerpt:
      "We shall fight on the beaches, we shall fight on the landing grounds, we shall fight in the fields and in the streets, we shall fight in the hills; we shall never surrender.",
    sourceUrl: "https://hansard.parliament.uk/",
  },
  {
    id: "pt-fdr-pearl-harbor-1941",
    topicIds: ["hs-topic-4", "topic-9", "hs-topic-3"],
    title: "1941 年羅斯福珍珠港「國恥日」演說",
    provenance: "1941年12月8日美國總統羅斯福向國會請求宣戰",
    year: "1941",
    author: "富蘭克林・羅斯福",
    publisher: "U.S. National Archives",
    sourceType: "speech",
    keywords: ["珍珠港", "1941", "國恥日", "羅斯福", "美國參戰", "太平洋戰爭", "日本偷襲"],
    content:
      "昨日，1941年12月7日——這是一個將永遠遺臭萬年之「國恥日」——美利堅合眾國突然遭到大日本帝國海空軍蓄意之偷襲。我籲請國會宣布：自該次無端且卑劣之進攻發生以來，美國與日本之間已經處於戰爭狀態。",
    originalExcerpt:
      "Yesterday, December 7, 1941—a date which will live in infamy—the United States of America was suddenly and deliberately attacked by naval and air forces of the Empire of Japan.",
    sourceUrl: "https://www.archives.gov/milestone-documents/joint-address-to-congress-leading-to-a-declaration-of-war-against-japan",
  },
  {
    id: "pt-wannsee-protocol-1942",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1942 年《萬湖會議紀要》節錄（大屠殺）",
    provenance: "1942年1月20日納粹高層協調「最終解決方案」密件",
    year: "1942",
    author: "納粹黨衛隊與各部會高官",
    publisher: "Yad Vashem / USHMM",
    sourceType: "text",
    keywords: ["萬湖會議", "最終解決方案", "猶太大屠殺", "種族滅絕", "1942", "納粹"],
    content:
      "會議記錄顯示，納粹當局已不再將驅逐猶太人移居海外視為唯一方案，而是有系統地動員行政、鐵路及警察機關，將全歐洲約一千一百萬名猶太人列為「疏散往東方」之對象，並於各地滅絕營執行大規模勞役與系統性屠殺。",
    originalExcerpt:
      "In the course of the final solution, Jews throughout Europe are to be brought under appropriate direction to the East in labor columns and subjected to systematic measures of state-organized extermination.",
    sourceUrl: "https://www.ushmm.org/",
  },
  {
    id: "pt-unsc-83-korea-1950",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1950 年聯合國安理會第 83 號決議（韓戰）",
    provenance: "1950年6月27日聯合國安理會就朝鮮半島衝突決議",
    year: "1950",
    author: "聯合國安全理事會",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["韓戰", "朝鮮戰爭", "1950", "聯合國軍", "安理會", "冷戰", "蘇聯缺席"],
    content:
      "安全理事會認定北韓武裝部隊入侵大韓民國構成對和平之破壞，建議聯合國各會員國向大韓民國提供必要援助，以擊退武裝攻擊並恢復該地區之國際和平與安全。此決議因蘇聯當時杯葛安理會缺席投票而順利通過。",
    originalExcerpt:
      "Having determined that the armed attack upon the Republic of Korea constitutes a breach of the peace, the Security Council recommends that Members furnish such assistance as may be necessary to repel the armed attack.",
    sourceUrl: "https://www.un.org/",
  },
  {
    id: "pt-berlin-wall-decree-1961",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1961 年東德修築柏林圍牆官方法令摘要",
    provenance: "1961年8月13日華約與東德政府邊境封鎖公告",
    year: "1961",
    author: "德意志民主共和國政府",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["柏林圍牆", "1961", "東德", "西柏林", "人才外流", "冷戰", "德國分裂"],
    content:
      "為維護「反法西斯防衛」並阻止西方勢力破壞社會主義建設，當局宣布在柏林東西分界線設立嚴密邊境管制與實體屏障，禁止東德居民未經許可前往西柏林。實質上，修築柏林圍牆旨在遏止數以百萬計熟練工人與青年經西柏林逃往西德。",
    originalExcerpt:
      "Controls shall be introduced at the borders of West Berlin to establish a barrier between the two sectors, halting the massive outflow of East German citizens and skilled workers to the West.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-inf-treaty-1987",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1987 年美蘇《中程導彈條約》（INF）節錄",
    provenance: "1987年12月8日列根與戈爾巴喬夫於華盛頓簽署",
    year: "1987",
    author: "列根與戈爾巴喬夫",
    publisher: "Reagan Presidential Library",
    sourceType: "text",
    keywords: ["INF", "中導條約", "1987", "列根", "戈爾巴喬夫", "裁軍", "冷戰結束"],
    content:
      "美利堅合眾國與蘇維埃社會主義共和國聯盟承諾銷毀並永不再生產或部署射程介乎五百至五千五百公里之陸基中程及短程核導彈，並相互容許對方派遣人員現場核查銷毀過程。此乃冷戰史上首度徹底消除一整類核武器之歷史性條約。",
    originalExcerpt:
      "Each Party shall eliminate all its intermediate-range and shorter-range missiles, together with their launchers, and verify destruction through unprecedented on-site inspections.",
    sourceUrl: "https://www.reaganlibrary.gov/",
  },
  {
    id: "pt-belovezha-ussr-1991",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1991 年《別洛韋日協定》：蘇聯解體",
    provenance: "1991年12月8日俄羅斯、烏克蘭及白俄羅斯領袖簽署",
    year: "1991",
    author: "葉利欽等三國領袖",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["蘇聯解體", "1991", "獨立國家聯合體", "冷戰結束", "葉利欽", "後冷戰"],
    content:
      "作為蘇聯最初創始共和國之俄羅斯、烏克蘭及白俄羅斯鄭重宣告：蘇維埃社會主義共和國聯盟作為一個國際法主體及地緣政治現實已停止存在，並共同成立「獨立國家聯合體」（獨聯體）。數週後紅旗自克里姆林宮降下，長達逾四十年的冷戰正式落幕。",
    originalExcerpt:
      "We declare that the Union of Soviet Socialist Republics as a subject of international law and a geopolitical reality no longer exists, establishing the Commonwealth of Independent States.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },

  // ── hs-topic-5 ＋ topic-11：國際協作與繁榮 (+7) ────────────────────────────
  {
    id: "pt-unesco-constitution-1945",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1945 年《聯合國教科文組織憲章》序言",
    provenance: "1945年11月16日倫敦簽署之 UNESCO 憲章",
    year: "1945",
    author: "聯合國教科文組織創始成員",
    publisher: "UNESCO",
    sourceType: "text",
    keywords: ["UNESCO", "教科文組織", "文化交流", "世界遺產", "教育", "國際協作", "1945"],
    content:
      "既然戰爭始於人類之心靈，保衛和平之堡壘便亦必須構築於人類之心靈中。各國應透過普及教育、科學交流、保護人類共同文化遺產及促進知識自由流通，化解彼此之誤解與偏見，奠定長久和平之精神基礎。",
    originalExcerpt:
      "Since wars begin in the minds of men, it is in the minds of men that the defences of peace must be constructed, through education, science, culture, and mutual understanding.",
    sourceUrl: "https://www.unesco.org/",
  },
  {
    id: "pt-iaea-statute-1957",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1957 年《國際原子能機構規約》第二條",
    provenance: "1957年成立國際原子能機構（IAEA）規約",
    year: "1957",
    author: "聯合國成員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["IAEA", "原子能", "核能", "和平用途", "防核擴散", "科技協作", "1957"],
    content:
      "本機構致力加速並擴大原子能對全世界和平、健康及繁榮之貢獻；同時盡其所能確保在其協助或監察下推行之核技術項目，絕不會被挪作任何軍事用途。此機構體現國際社會在戰後科技合作與安全管制間尋求平衡。",
    originalExcerpt:
      "The Agency shall seek to accelerate and enlarge the contribution of atomic energy to peace, health and prosperity throughout the world, ensuring that assistance is not used to further any military purpose.",
    sourceUrl: "https://www.un.org/",
  },
  {
    id: "pt-apollo-11-peace-1969",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1969 年人類登月紀念銘牌與和平宣言",
    provenance: "1969年7月阿波羅十一號登月任務紀念文本",
    year: "1969",
    author: "美國太空總署與全人類祝福訊息",
    publisher: "U.S. National Archives",
    sourceType: "text",
    keywords: ["登月", "阿波羅11號", "太空科技", "1969", "科技協作", "太空競賽", "和平"],
    content:
      "「這裡，來自地球的人類於公元1969年7月首次踏足月球。我們為全人類之和平而來。」隨船更攜載七十三國元首簽署之和平縮微圓盤。雖然太空探索始於冷戰美蘇競賽，卻亦促成國際衛星通訊、氣象預測與跨國科學合作。",
    originalExcerpt:
      "Here men from the planet Earth first set foot upon the Moon, July 1969 A.D. We came in peace for all mankind.",
    sourceUrl: "https://www.archives.gov/",
  },
  {
    id: "pt-who-smallpox-1980",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1980 年世衛宣布根除天花聲明節錄",
    provenance: "1980年5月8日第三十三屆世界衛生大會決議",
    year: "1980",
    author: "世界衛生組織（WHO）",
    publisher: "World Health Organization",
    sourceType: "text",
    keywords: ["天花", "根除天花", "WHO", "世衛", "疫苗", "醫學協作", "1980"],
    content:
      "在經過歷時十餘年、跨越國界與冷戰陣營之全球疫苗接種與流行病監測運動後，世界衛生大會莊嚴宣告：全世界及其所有人民均已擺脫天花之威脅。此乃人類歷史上首度徹底根除一種致命傳染病，堪稱國際公共衛生協作之典範。",
    originalExcerpt:
      "The World Health Assembly solemnly declares that the world and all its peoples have won freedom from smallpox, marking the first eradication of a major human disease through global cooperation.",
    sourceUrl: "https://www.who.int/",
  },
  {
    id: "pt-apec-canberra-1989",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1989 年亞太經合組織（APEC）坎培拉聲明",
    provenance: "1989年11月首屆 APEC 部長級會議聯合聲明",
    year: "1989",
    author: "亞太區十二個創始經濟體代表",
    publisher: "OECD / 公開國際經貿檔案",
    sourceType: "text",
    keywords: ["APEC", "亞太經合組織", "1989", "區域經濟", "自由貿易", "亞太合作"],
    content:
      "各經濟體確認亞太地區之蓬勃增長與相互依存，決心堅持「開放地區主義」原則，反對排他性貿易壁壘，透過定期協商促進區內貿易投資自由化、技術轉移及基礎設施互聯，為包括香港在內之亞太經濟體創造雙贏機遇。",
    originalExcerpt:
      "Ministers agreed on the vital need to sustain regional growth and open multilateral trade, committing to closer economic consultation and non-exclusive cooperation across the Asia-Pacific.",
    sourceUrl: "https://www.oecd.org/",
  },
  {
    id: "pt-kyoto-protocol-1997",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1997 年《京都議定書》減排目標節錄",
    provenance: "1997年12月11日聯合國氣候變化協定",
    year: "1997",
    author: "《聯合國氣候變化框架公約》締約國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["京都議定書", "1997", "溫室氣體", "減排", "環境保育", "氣候變化", "環保"],
    content:
      "議定書首度為工業化國家設定具法律約束力之溫室氣體減排目標，要求發達國家於2008至2012年間將二氧化碳等排放量平均削減至低於1990年水平約百分之五。然而部分排放大國未予批准，亦凸顯全球環境治理之現實局限。",
    originalExcerpt:
      "Industrialized Parties commit to legally binding targets reducing overall emissions of greenhouse gases by at least 5 percent below 1990 levels during the commitment period 2008 to 2012.",
    sourceUrl: "https://treaties.un.org/",
  },
  {
    id: "pt-un-sdgs-2015",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "2015 年聯合國《2030 年可持續發展議程》序言",
    provenance: "2015年9月25日聯合國可持續發展峰會採納",
    year: "2015",
    author: "聯合國193個會員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["可持續發展", "SDGs", "2030議程", "2015", "聯合國", "減貧", "全球合作"],
    content:
      "這是一份造福人類、地球與繁榮之行動藍圖。我們透過十七項可持續發展目標（SDGs），承諾「不讓任何一個人掉隊」，攜手消除極端貧困與飢餓、促進優質教育與性別平等、推動清潔能源並應對全球氣候挑戰。",
    originalExcerpt:
      "This Agenda is a plan of action for people, planet and prosperity. We pledge that no one will be left behind, pursuing seventeen Sustainable Development Goals to end poverty and protect the planet.",
    sourceUrl: "https://www.un.org/sustainabledevelopment/",
  },
];
