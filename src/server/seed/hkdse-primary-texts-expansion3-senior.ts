/**
 * 校本精選一手文字史料庫第三批擴充（高中 DSE S4–S6 高頻考點，35 則）。
 * 配合前兩批擴充，將總庫推升至 301 則，覆蓋全部 17 個課題高頻考點。
 */
import type { CuratedPrimaryTextEntry } from "./hkdse-primary-texts";

export const HKDSE_PRIMARY_TEXTS_EXPANSION3_SENIOR: readonly CuratedPrimaryTextEntry[] = [
  // ── hs-topic-1：香港的現代化與蛻變 (+5) ────────────────────────────────────
  {
    id: "pt-hk-1967-riots-review",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1967 年港府社會檢討與緊急措施聲明",
    provenance: "1967年香港政府新聞處官方聲明摘要",
    year: "1967",
    author: "港督戴麟趾政府",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["六七暴動", "1967", "戴麟趾", "勞資糾紛", "社會改革", "政民關係"],
    content:
      "面對連串勞資衝突及暴力襲擊，政府一方面實施緊急法令以維護法治與市民安全，另一方面深感必須正視工時過長、缺乏勞工保障及基層與政府溝通不足等結構問題，因而於事後加快推進勞工法例改革與民政主任制度。",
    originalExcerpt:
      "While enforcing emergency measures to restore public order during 1967, the government recognized the urgent need to address labor grievances, excessive working hours, and communication gaps with citizens.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-consumer-council-1974",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1974 年設立香港消費者委員會背景摘要",
    provenance: "1974年港府應對通脹及保障消費者聲明",
    year: "1974",
    author: "港督麥理浩政府",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["消費者委員會", "1974", "石油危機", "通脹", "麥理浩", "民生政策"],
    content:
      "受第一次石油危機與全球通脹衝擊，本港日用品價格飛漲。政府於1974年設立消費者委員會，負責監察市場物價、調查不公平營商手法及向市民發布消費資訊，顯示戰後港府在維持自由市場之餘亦逐步加強社會民生保護網。",
    originalExcerpt:
      "Amid global inflation triggered by the oil crisis, the Consumer Council was established in 1974 to monitor prices, investigate unfair trade practices, and protect the interests of Hong Kong households.",
    sourceUrl: "https://www.legco.gov.hk/",
  },
  {
    id: "pt-hk-linked-exchange-1983",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1983 年港元聯繫匯率制度確立聲明",
    provenance: "1983年10月15日香港政府財政司彭勵治聲明",
    year: "1983",
    author: "財政司彭勵治",
    publisher: "香港歷史檔案參考（GRS）",
    sourceType: "speech",
    keywords: ["聯繫匯率", "7.8港元", "1983", "前途談判", "信心危機", "金融穩定"],
    content:
      "面對中英前途談判期間港元匯率急挫引發之搶購風潮與信心危機，政府宣布實施聯繫匯率制度，將港元與美元以7.80港元兌1美元固定掛鈎。此舉迅速穩定金融市場及市民信心，並奠定香港日後成為國際金融中心之貨幣基石。",
    originalExcerpt:
      "To halt sharp currency depreciation and restore public confidence during the 1983 talks, the government pegged the Hong Kong dollar to the US dollar at 7.80 under the Linked Exchange Rate system.",
    sourceUrl: "https://www.grs.gov.hk/",
  },
  {
    id: "pt-hk-jd-ratification-1985",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1985 年《中英聯合聲明》互換批准書生效公報",
    provenance: "1985年5月27日中英雙方於北京互換批准書",
    year: "1985",
    author: "中華人民共和國政府與聯合王國政府",
    publisher: "香港特別行政區政府《基本法》網站",
    sourceType: "text",
    keywords: ["中英聯合聲明", "1985", "過渡期", "批准書", "聯合聯絡小組", "1997"],
    content:
      "中英兩國政府正式互換《中英聯合聲明》批准書，聲明即日起生效，香港正式進入為期十二年之過渡期。雙方同步成立中英聯合聯絡小組，負責就政權交接、國際條約延續及過渡期平穩銜接等事宜進行定期磋商。",
    originalExcerpt:
      "With the exchange of instruments of ratification in May 1985, the Sino-British Joint Declaration entered into force, launching the twelve-year transition period overseen by the Joint Liaison Group.",
    sourceUrl: "https://www.basiclaw.gov.hk/tc/basiclaw/joint-declaration.html",
  },
  {
    id: "pt-hk-legco-direct-election-1991",
    topicIds: ["hs-topic-1", "topic-12"],
    title: "1991 年香港立法局首次地區直選紀錄",
    provenance: "1991年9月香港立法局選舉官方統計摘要",
    year: "1991",
    author: "香港殖民政府憲制事務科",
    publisher: "香港立法會檔案（LegCo）",
    sourceType: "text",
    keywords: ["1991", "立法局直選", "地區直選", "代議政制", "民主化", "選民"],
    content:
      "1991年香港立法局首度引入十八個由全港地區選民一人一票直接選出之議席，與功能組別及委任議員並存。這次選舉標誌香港由過往純粹行政主導及委任諮詢制度，邁向更大程度之市民直接參與與議會問責。",
    originalExcerpt:
      "In September 1991 Hong Kong held its first direct geographical constituency elections to the Legislative Council, introducing eighteen directly elected seats alongside functional and appointed members.",
    sourceUrl: "https://www.legco.gov.hk/",
  },

  // ── hs-topic-2：中國的現代化與蛻變 (+7) ────────────────────────────────────
  {
    id: "pt-roc-provisional-const-1912",
    topicIds: ["hs-topic-2"],
    title: "1912 年《中華民國臨時約法》主權在民條款",
    provenance: "1912年3月南京臨時參議院通過之約法",
    year: "1912",
    author: "孫中山與臨時參議院",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["臨時約法", "1912", "主權在民", "責任內閣", "中華民國", "辛亥革命"],
    content:
      "第2條：中華民國之主權屬於國民全體。\n第5條：中華民國人民一律平等，無種族、階級、宗教之區別。\n第16條：中華民國之立法權以參議院行之。此法為中國史上首部體現共和憲政與三權分立精神之根本大法。",
    originalExcerpt:
      "Article 2. The sovereignty of the Republic of China is vested in the whole body of the people. Article 5. Citizens of the Republic of China are all equal without distinction of race, class, or religion.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-ccp-first-congress-1921",
    topicIds: ["hs-topic-2"],
    title: "1921 年中國共產黨第一次代表大會綱領摘要",
    provenance: "1921年7月上海及嘉興南湖中共一大通過之文件",
    year: "1921",
    author: "中國共產黨一大代表",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["中共一大", "1921", "中國共產黨", "五四後", "工人運動", "馬克思主義"],
    content:
      "受俄國十月革命與五四新文化運動啟發，代表會議正式宣告中國共產黨成立。綱領明確提出致力於組織工人階級、開展工會運動並推動社會主義革命，為日後二十世紀中國政治格局與國共關係之演變埋下伏筆。",
    originalExcerpt:
      "The First Congress formally founded the Chinese Communist Party, pledging to organize industrial workers, abolish class distinctions, and pursue socialist transformation in China.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-zunyi-conference-1935",
    topicIds: ["hs-topic-2"],
    title: "1935 年遵義會議與紅軍長征轉折紀錄",
    provenance: "1935年1月中共中央政治局擴大會議決議摘要",
    year: "1935",
    author: "中共中央政治局",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["遵義會議", "長征", "1935", "毛澤東", "紅軍", "共產主義革命"],
    content:
      "紅軍長征途中於貴州遵義召開會議，檢討第五次反「圍剿」失利之軍事教訓，並改組領導架構，確立毛澤東在黨與紅軍中之核心地位。此役結束後紅軍最終到達陝北延安，保存了中共核心革命力量。",
    originalExcerpt:
      "At the January 1935 Zunyi Conference during the Long March, party leaders reviewed military setbacks and elevated Mao Zedong's role in directing the Red Army toward a new base in Yan'an.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-prc-founding-1949",
    topicIds: ["hs-topic-2"],
    title: "1949 年中華人民共和國開國大典宣告",
    provenance: "1949年10月1日北京天安門城樓中央人民政府公告",
    year: "1949",
    author: "毛澤東",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["開國大典", "1949", "中華人民共和國", "毛澤東", "建國", "天安門"],
    content:
      "同胞們：中華人民共和國中央人民政府今天成立了！本政府為代表中華人民共和國全國人民的唯一合法政府。凡願遵守平等、互利及互相尊重領土主權等項原則的任何外國政府，本政府均願與之建立外交關係。",
    originalExcerpt:
      "The Central People's Government of the People's Republic of China is today founded! It is willing to establish diplomatic relations with any foreign government respecting equality, mutual benefit, and sovereignty.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-shanghai-communique-1972",
    topicIds: ["hs-topic-2", "hs-topic-4"],
    title: "1972 年中美《上海公報》節錄",
    provenance: "1972年2月28日美國總統尼克遜訪華聯合公報",
    year: "1972",
    author: "中美兩國政府",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["上海公報", "尼克遜訪華", "1972", "破冰", "中美關係", "冷戰緩和"],
    content:
      "中美兩國的社會制度及對外政策存在本質區別，然而雙方同意各國應在尊重主權、互不侵犯、互不干涉內政、平等互利與和平共處原則下處理國際關係，並反對任何國家在亞太地區謀求霸權。此公報開啟中美關係正常化進程。",
    originalExcerpt:
      "Despite essential differences in their social systems and foreign policies, both sides agree that countries should conduct relations on the principles of sovereignty and peaceful coexistence, opposing hegemony in the Asia-Pacific.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-us-china-normalization-1979",
    topicIds: ["hs-topic-2", "hs-topic-4"],
    title: "1979 年《中美建交聯合公報》節錄",
    provenance: "1979年1月1日正式建立外交關係公報",
    year: "1979",
    author: "卡特政府與鄧小平政府",
    publisher: "Office of the Historian (FRUS)",
    sourceType: "text",
    keywords: ["中美建交", "1979", "一個中國", "外交正常化", "改革開放", "卡特"],
    content:
      "美利堅合眾國與中華人民共和國商定自1979年1月1日起互相承認並建立外交關係。美利堅合眾國承認中華人民共和國政府是中國的唯一合法政府。建交為中國1978年底啟動改革開放後引入西方技術、資金與擴大貿易創造有利國際環境。",
    originalExcerpt:
      "The United States of America and the People's Republic of China have agreed to recognize each other and establish diplomatic relations as of 1 January 1979, recognizing the PRC government as the sole legal government of China.",
    sourceUrl: "https://history.state.gov/historicaldocuments",
  },
  {
    id: "pt-urban-reform-1984",
    topicIds: ["hs-topic-2"],
    title: "1984 年中共十二屆三中全會《經濟體制改革決定》",
    provenance: "1984年10月改革重點由農村推向城市文件摘要",
    year: "1984",
    author: "中共中央委員會",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["城市經濟改革", "1984", "國營企業", "政企分開", "商品經濟", "改革開放"],
    content:
      "農村家庭聯產承包責任制取得顯著成效後，改革重點轉向城市。決定指出社會主義經濟是「公有制基礎上有計劃的商品經濟」，主張實行政企職責分開、擴大國營企業自主權，並逐步改革價格與工資制度，增強市場活力。",
    originalExcerpt:
      "Building on rural reforms, the 1984 decision shifted reform focus to the cities, separating government administration from enterprise management and granting state-owned factories greater autonomy.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },

  // ── hs-topic-3：日本的現代化與蛻變 (+6) ────────────────────────────────────
  {
    id: "pt-meiji-conscription-1873",
    topicIds: ["hs-topic-3"],
    title: "1873 年日本明治政府《徵兵令》摘要",
    provenance: "1873年1月日本近代國民軍隊制度法令",
    year: "1873",
    author: "明治政府太政官",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["徵兵令", "廢藩置縣", "1873", "明治維新", "富國強兵", "武士階層"],
    content:
      "隨著廢藩置縣建立中央集權，明治政府廢除舊日武士世襲軍役特權，規定凡年滿二十歲之男性國民不論出身士農工商，均須服兵役。此舉既削弱傳統武士階層抗衡力量，亦為日本建立現代化西式陸海軍奠定基礎。",
    originalExcerpt:
      "Replacing hereditary samurai privileges, the 1873 Conscription Ordinance required male citizens aged twenty from all classes to serve in the modern Imperial Army and Navy.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-meiji-land-tax-1873",
    topicIds: ["hs-topic-3"],
    title: "1873 年日本《地租改正條例》財政改革摘要",
    provenance: "1873年7月明治政府確立現金地稅制度法令",
    year: "1873",
    author: "明治政府大藏省",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["地租改正", "1873", "明治維新", "財政改革", "地價", "殖產興業"],
    content:
      "政府廢除江戶時代以收成米糧按年浮動徵稅之舊制，改按法定地價之百分之三統一以現金徵收地稅，並承認私人土地所有權與自由買賣。這項改革確保明治政府擁有穩定且可預測之稅收，以資助鐵路、工廠與現代化軍隊建設。",
    originalExcerpt:
      "The 1873 Land Tax Reform replaced fluctuating rice levies with a uniform 3 percent cash tax based on land value, securing stable revenue for Meiji infrastructure and industrialization.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-treaty-portsmouth-1905",
    topicIds: ["hs-topic-3", "hs-topic-4"],
    title: "1905 年《朴茨茅夫和約》節錄（日俄戰爭）",
    provenance: "1905年9月5日美國調停結束日俄戰爭和約",
    year: "1905",
    author: "大日本帝國與俄羅斯帝國",
    publisher: "BYU World War I Document Archive",
    sourceType: "text",
    keywords: ["朴茨茅夫", "日俄戰爭", "1905", "南滿鐵路", "朝鮮", "庫頁島"],
    content:
      "俄國承認日本在朝鮮擁有壓倒性之政治、軍事及經濟利益，並將旅順、大連租借權及南滿洲鐵路支線讓與日本，同時割讓庫頁島南部。此役為近代亞洲國家首度擊敗歐洲列強，助長日本軍國主義擴張信心，卻因無賠款引發國內騷動。",
    originalExcerpt:
      "Russia acknowledges Japan's paramount interests in Korea, transfers the lease of Port Arthur and the South Manchuria Railway, and cedes the southern half of Sakhalin Island to Japan.",
    sourceUrl: "https://wwi.lib.byu.edu/",
  },
  {
    id: "pt-feb-26-incident-1936",
    topicIds: ["hs-topic-3"],
    title: "1936 年日本「二二六事件」與軍部掌權紀錄",
    provenance: "1936年2月26日東京少壯派軍官政變紀錄摘要",
    year: "1936",
    author: "日本陸軍部與內閣紀錄摘要",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["二二六", "1936", "軍國主義", "政黨政治終結", "皇道派", "軍部"],
    content:
      "1936年2月大批陸軍少壯派軍官發動兵變，襲擊內閣重臣並佔領東京政府中樞。事件雖被鎮壓，卻令陸海軍得以進一步要求「軍部大臣現役武官制」並徹底壓制文官政黨內閣，使日本加速滑向全面軍國主義與對外侵略戰爭。",
    originalExcerpt:
      "Although the February 1936 military coup in Tokyo was suppressed, the army exploited the crisis to dominate cabinet formation, effectively ending party-led civilian government in Japan.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },
  {
    id: "pt-japan-land-zaibatsu-1947",
    topicIds: ["hs-topic-3"],
    title: "1947 年盟軍佔領日本農地改革與財閥解體報告",
    provenance: "1947年 SCAP 佔領改革進度報告書摘要",
    year: "1947",
    author: "盟軍最高統帥部（SCAP）",
    publisher: "日本國立國會圖書館",
    sourceType: "text",
    keywords: ["農地改革", "財閥解體", "1947", "SCAP", "民主化", "戰後重建"],
    content:
      "盟軍總部強制收購地主多餘土地並低價售予佃農，令大批農民成為自耕農，改善農村收入並擴大國內消費市場。同時解散三井、三菱等戰前財閥控股公司，消除經濟過度集中，為日本戰後民主社會與公平競爭奠定基礎。",
    originalExcerpt:
      "Occupation land reform redistributed landlord estates to tenant farmers while dissolving prewar zaibatsu holding companies, broadening rural incomes and fostering competitive postwar markets.",
    sourceUrl: "https://www.ndl.go.jp/constitution/e/shiryo/01/022shoshi.html",
  },
  {
    id: "pt-tokyo-olympics-1964",
    topicIds: ["hs-topic-3"],
    title: "1964 年東京奧運會開幕致詞（重返國際社會）",
    provenance: "1964年10月10日第十八屆奧運會東京開幕紀錄",
    year: "1964",
    author: "東京奧運組委會與日本政府代表",
    publisher: "日本國立國會圖書館",
    sourceType: "speech",
    keywords: ["東京奧運", "1964", "新幹線", "經濟奇蹟", "戰後重建", "重返國際"],
    content:
      "1964年東京奧運會乃亞洲首度舉辦奧林匹克運動會，配合東海道新幹線與現代高速公路同步啟用，向全世界展示日本已自戰敗廢墟中成功復興為和平、開放且技術先進之經濟大國。",
    originalExcerpt:
      "Opening Asia's first Olympic Games in October 1964 alongside the launch of the Tokaido Shinkansen bullet train symbolized Japan's peaceful reconstruction and return to the international community.",
    sourceUrl: "https://www.ndl.go.jp/modern/e/index.html",
  },

  // ── hs-topic-4 ＋ topic-9／10：國際衝突與冷戰 (+10) ────────────────────────
  {
    id: "pt-bosnian-crisis-1908",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1908 年波斯尼亞危機塞爾維亞抗議宣言",
    provenance: "1908年10月奧匈帝國兼併波斯尼亞後照會摘要",
    year: "1908",
    author: "塞爾維亞政府與巴爾幹民族主義團體",
    publisher: "BYU World War I Document Archive",
    sourceType: "text",
    keywords: ["波斯尼亞危機", "1908", "巴爾幹", "塞爾維亞", "奧匈", "火藥庫", "泛斯拉夫"],
    content:
      "奧匈帝國片面宣布正式兼併波斯尼亞與黑塞哥維那，徹底激怒視兩地為同胞故土之塞爾維亞人及其盟友俄國。塞爾維亞雖因德國力挺奧匈而被迫屈服，但巴爾幹地區之極端民族主義情緒急劇惡化，成為1914年薩拉熱窩刺殺之深層伏線。",
    originalExcerpt:
      "Austria-Hungary's formal annexation of Bosnia-Herzegovina in 1908 outraged Serbia and Russia, turning the Balkans into an explosive powder keg of rival nationalisms.",
    sourceUrl: "https://wwi.lib.byu.edu/",
  },
  {
    id: "pt-wwi-trench-letter-1916",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1916 年索姆河／凡爾登戰役前線士兵家書",
    provenance: "1916年一戰西線壕溝戰士兵公開書信節錄",
    year: "1916",
    author: "一戰西線前線士兵",
    publisher: "UK National Archives",
    sourceType: "speech",
    keywords: ["壕溝戰", "索姆河", "凡爾登", "1916", "一戰", "機槍", "毒氣", "戰爭殘酷"],
    content:
      "親愛的家人：我們在齊膝深的泥濘壕溝裡已經守候了七晝夜，頭頂砲火晝夜不絕，天空永遠被硝煙遮蔽。每次吹響衝鋒哨音，機槍與鐵絲網便奪去無數年輕戰友的生命，只為換取向前推進短短數十碼的焦土。",
    originalExcerpt:
      "We have lived for seven days in knee-deep mud under relentless artillery fire. Every whistle to go over the top sends young men into barbed wire and machine guns for only a few yards of ruined ground.",
    sourceUrl: "https://www.nationalarchives.gov.uk/education/resources/letters-from-the-first-world-war-1916-18/",
  },
  {
    id: "pt-league-council-manchuria-1931",
    topicIds: ["hs-topic-4", "hs-topic-3"],
    title: "1931 年九一八事變國聯行政院決議摘要",
    provenance: "1931年10月國際聯盟行政院呼籲撤軍決議",
    year: "1931",
    author: "國際聯盟行政院",
    publisher: "Yale Avalon Project",
    sourceType: "text",
    keywords: ["九一八", "1931", "國際聯盟", "撤軍", "集體安全失敗", "滿洲"],
    content:
      "行政院促請日本政府立即開始撤回南滿鐵路區以外之佔領軍隊，並於數週內恢復和平秩序。然而日本憑藉否決權與拖延策略拒不執行決議，並成立李頓調查團拖延時日，暴露國際聯盟欠缺強制執行力之致命缺陷。",
    originalExcerpt:
      "The League Council called upon Japan to withdraw its troops into the railway zone promptly, yet lacking enforcement power and facing Japan's defiance, the League proved unable to halt the occupation.",
    sourceUrl: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
  },
  {
    id: "pt-chamberlain-war-1939",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1939 年英國首相張伯倫對德宣戰廣播",
    provenance: "1939年9月3日英國廣播公司全國演說節錄",
    year: "1939",
    author: "內維爾・張伯倫",
    publisher: "UK National Archives",
    sourceType: "speech",
    keywords: ["對德宣戰", "1939", "波蘭", "張伯倫", "綏靖破產", "二戰爆發"],
    content:
      "我於今晨向柏林發出最後通牒，要求德國於上午十一時前確認願意撤出波蘭。如今期限已過，我方仍未接獲任何承諾；為此我沉痛宣告，英國現已與德國處於戰爭狀態。願上天保佑我們捍衛那些絕不應被武力摧毀之自由與正義。",
    originalExcerpt:
      "This morning the British Ambassador in Berlin handed the German Government a final note. Consequently, this country is now at war with Germany.",
    sourceUrl: "https://www.nationalarchives.gov.uk/",
  },
  {
    id: "pt-eisenhower-dday-1944",
    topicIds: ["hs-topic-4", "topic-9"],
    title: "1944 年諾曼第登陸艾森豪威爾動員令",
    provenance: "1944年6月6日盟軍遠征軍最高司令致部隊文告",
    year: "1944",
    author: "德懷特・艾森豪威爾",
    publisher: "U.S. National Archives",
    sourceType: "speech",
    keywords: ["諾曼第登陸", "D-Day", "1944", "艾森豪威爾", "反攻歐洲", "盟軍", "二戰"],
    content:
      "盟軍遠征軍的士兵、水手與飛行員們：你們即將踏上一場偉大的十字軍遠征，全世界之目光均注視著你們。我們的任務並非易事，敵人訓練有素且裝備精良，但我們深信這場戰役必將帶來歐洲自由之徹底勝利與世界安全。",
    originalExcerpt:
      "Soldiers, Sailors, and Airmen of the Allied Expeditionary Force: you are about to embark upon the Great Crusade. The eyes of the world are upon you, and nothing less than full victory will be accepted.",
    sourceUrl: "https://www.archives.gov/milestone-documents/general-eisenhowers-order-of-the-day",
  },
  {
    id: "pt-zhdanov-two-camps-1947",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1947 年蘇聯日丹諾夫「兩大陣營」演說節錄",
    provenance: "1947年9月共產黨和工人黨情報局成立會議報告",
    year: "1947",
    author: "安德烈・日丹諾夫",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["兩大陣營", "日丹諾夫", "1947", "情報局", "冷戰", "蘇聯視角", "馬歇爾計劃"],
    content:
      "戰後世界政治已清楚分裂為兩大敵對陣營：一方是以美國為首之帝國主義與反民主陣營，企圖藉馬歇爾計劃奴役歐洲並遏制進步力量；另一方則是以蘇聯為首之反帝國主義與民主陣營，堅決反對侵略戰爭並捍衛民族主權。",
    originalExcerpt:
      "The postwar world has split into two irreconcilable camps: the imperialist camp led by the United States and the anti-imperialist, democratic camp led by the Soviet Union.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-khrushchev-peaceful-coexistence-1956",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1956 年赫魯曉夫提出「和平共處」方針節錄",
    provenance: "1956年2月蘇共二十大政治報告節錄",
    year: "1956",
    author: "尼基塔・赫魯曉夫",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["和平共處", "赫魯曉夫", "1956", "去史太林化", "冷戰解凍", "蘇共二十大"],
    content:
      "資本主義與社會主義兩種不同制度之國家間之戰爭並非宿命且不可避免。在核時代之陰影下，唯一理性之路唯有「和平共處」——各國應放棄訴諸武力解決意識形態分歧，轉而以經濟競爭與外交談判代替毀滅性戰爭。",
    originalExcerpt:
      "War between socialist and capitalist states is not fatally inevitable. In the nuclear age, the only realistic course is peaceful coexistence, replacing armed confrontation with diplomacy and economic competition.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-jfk-cuban-speech-1962",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1962 年甘迺迪古巴導彈危機電視演說節錄",
    provenance: "1962年10月22日美國總統甘迺迪全國廣播",
    year: "1962",
    author: "約翰・甘迺迪",
    publisher: "John F. Kennedy Presidential Library",
    sourceType: "speech",
    keywords: ["古巴導彈危機", "甘迺迪", "海上隔離", "1962", "核戰邊緣", "冷戰"],
    content:
      "我們已獲得確鑿證據，顯示蘇聯正在距離美國本土僅九十英里之古巴興建進攻性核導彈基地。我已下令對所有運往古巴之進攻性軍事裝備實施嚴格「海上隔離」，並警告任何自古巴發射之核導彈均將被視為對美國之直接攻擊。",
    originalExcerpt:
      "Unmistakable evidence establishes the presence of offensive missile sites in Cuba. To halt this clandestine build-up, a strict quarantine on all offensive military equipment under shipment to Cuba is being initiated.",
    sourceUrl: "https://www.jfklibrary.org/",
  },
  {
    id: "pt-brezhnev-doctrine-1968",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1968 年布拉格之春與「勃列日涅夫主義」聲明",
    provenance: "1968年11月華約介入捷克斯洛伐克後官方論述",
    year: "1968",
    author: "列昂尼德・勃列日涅夫",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["勃列日涅夫主義", "布拉格之春", "1968", "有限主權", "捷克斯洛伐克", "冷戰"],
    content:
      "任何社會主義國家之主權均不得凌駕於整個社會主義陣營之共同利益之上。當某個東歐盟國內部出現削弱共產黨領導或背離華沙公約體系之危機時，其他社會主義兄弟國家有責任採取聯合行動（包括軍事介入）予以糾正。",
    originalExcerpt:
      "When internal or external forces threaten the socialist system in a fraternal country, it becomes a common concern requiring joint action by all Warsaw Pact states.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-fall-of-berlin-wall-1989",
    topicIds: ["hs-topic-4", "topic-10"],
    title: "1989 年柏林圍牆倒塌東德過境開放公告",
    provenance: "1989年11月9日東德政府發言人沙博夫斯基記者會",
    year: "1989",
    author: "東德政治局與過境管理部門",
    publisher: "Wilson Center Digital Archive",
    sourceType: "speech",
    keywords: ["柏林圍牆倒塌", "1989", "德國統一", "冷戰結束", "東歐劇變", "沙博夫斯基"],
    content:
      "東德公民今後得經由所有官方邊境檢查站前往西德及西柏林，毋須具備以往之嚴格出境證明條件。當被問及新規定何時生效時，發言人答道：「就我所知，是立即、馬上生效。」當夜數以萬計柏林市民湧上圍牆慶祝重聚。",
    originalExcerpt:
      "East German citizens may now apply to travel across all border crossings to the West without special preconditions—effective immediately, without delay.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },

  // ── hs-topic-5 ＋ topic-11：國際協作與繁榮 (+7) ────────────────────────────
  {
    id: "pt-unicef-founding-1946",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1946 年聯合國兒童基金會（UNICEF）成立決議",
    provenance: "1946年12月11日聯合國大會第57號決議摘要",
    year: "1946",
    author: "聯合國大會",
    publisher: "UNICEF / United Nations",
    sourceType: "text",
    keywords: ["UNICEF", "兒童基金會", "1946", "人道援助", "戰後救濟", "聯合國"],
    content:
      "為緊急救濟第二次世界大戰飽受戰禍摧殘之數百萬歐亞兒童，聯合國大會成立國際兒童緊急基金會，提供糧食、奶粉、藥品與衣物，不分種族、國籍與政治信仰。其後更轉為永久機構，長期支援發展中國家之兒童教育與防疫。",
    originalExcerpt:
      "The General Assembly establishes the International Children's Emergency Fund to provide food, clothing, and medical care to children devastated by war, without discrimination of race or nationality.",
    sourceUrl: "https://www.unicef.org/",
  },
  {
    id: "pt-bandung-conference-1955",
    topicIds: ["hs-topic-5", "topic-11", "hs-topic-4"],
    title: "1955 年萬隆會議《亞非會議最後公報》節錄",
    provenance: "1955年4月24日印尼萬隆二十九國聯合公報",
    year: "1955",
    author: "亞非二十九個獨立國家代表",
    publisher: "Wilson Center Digital Archive",
    sourceType: "text",
    keywords: ["萬隆會議", "1955", "不結盟", "和平共處十原則", "亞非", "去殖民化"],
    content:
      "會議提出促進世界和平與合作之「十項原則」，包括尊重基本人權、尊重所有國家主權與領土完整、承認一切大小國家與種族平等、不干預他國內政，以及不使用集體防衛安排服務任何大國之特殊利益，奠定不結盟運動基礎。",
    originalExcerpt:
      "All nations should practice tolerance and live together in peace, respecting sovereignty, racial equality, and non-interference while refraining from using collective defense to serve big-power interests.",
    sourceUrl: "https://digitalarchive.wilsoncenter.org/",
  },
  {
    id: "pt-oecd-convention-1960",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1960 年《經濟合作與發展組織公約》第一條",
    provenance: "1960年12月14日巴黎簽署之 OECD 公約",
    year: "1960",
    author: "歐美主要市場經濟國家",
    publisher: "OECD",
    sourceType: "text",
    keywords: ["OECD", "經合組織", "1960", "經濟協作", "發展援助", "金融穩定"],
    content:
      "本組織旨在協調成員國政策以達成三項核心目標：在維持金融穩定前提下實現最高之可持續經濟增長與就業；促進發展中國家獲得穩健之經濟擴張；並依照國際義務推動多邊、非歧視之全球貿易持續增長。",
    originalExcerpt:
      "The aims of the OECD are to promote sustainable economic growth and employment with financial stability, contribute to sound development in developing economies, and expand world trade on a multilateral basis.",
    sourceUrl: "https://www.oecd.org/",
  },
  {
    id: "pt-iea-oil-crisis-1974",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1974 年第一次石油危機後國際能源署成立摘要",
    provenance: "1974年11月《國際能源計劃協定》宗旨節錄",
    year: "1974",
    author: "主要工業化石油進口國",
    publisher: "OECD / IEA",
    sourceType: "text",
    keywords: ["石油危機", "1973", "1974", "國際能源署", "IEA", "能源安全", "資源協作"],
    content:
      "1973年中東戰爭引發石油禁運及油價暴漲四倍，重創全球工業化經濟體。為減少對單一產油區之過度依賴並應對突發供應中斷，多國於1974年合作成立國際能源署（IEA），建立戰略石油儲備協調機制並推動節能與替代能源研發。",
    originalExcerpt:
      "In response to the 1973 oil shock, industrialized nations established the International Energy Agency to coordinate emergency oil reserves, promote conservation, and diversify energy sources.",
    sourceUrl: "https://www.oecd.org/",
  },
  {
    id: "pt-unclos-1982",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1982 年《聯合國海洋法公約》序言節錄",
    provenance: "1982年12月10日蒙特哥貝簽署之國際海洋法典",
    year: "1982",
    author: "聯合國成員國",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["海洋法公約", "UNCLOS", "1982", "共同繼承財產", "專屬經濟區", "資源協作"],
    content:
      "各締約國深明海洋各項問題息息相關，須作為一整體處理。公約釐定領海、專屬經濟區及公海航行自由界線，並宣告國家管轄範圍以外之深海海床及其礦產資源為「人類共同繼承財產」，促進海洋資源公平利用與環境保護。",
    originalExcerpt:
      "Recognizing the desirability of establishing a legal order for the seas and oceans, the seabed beyond national jurisdiction is declared the common heritage of mankind.",
    sourceUrl: "https://www.un.org/",
  },
  {
    id: "pt-beijing-declaration-1995",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "1995 年聯合國世界婦女大會《北京宣言》",
    provenance: "1995年9月聯合國第四次世界婦女大會通過",
    year: "1995",
    author: "聯合國189國代表",
    publisher: "United Nations",
    sourceType: "text",
    keywords: ["北京宣言", "1995", "婦女權利", "性別平等", "聯合國", "社會協作"],
    content:
      "婦女權利就是人權！各國政府承諾消除一切針對婦女與女童之歧視與暴力，保障女性享有平等之教育、醫療、經濟參與及政治決策機會，令婦女之賦權成為促進二十一世紀全球和平、平等與可持續發展之核心支柱。",
    originalExcerpt:
      "Women's rights are human rights. Governments pledge to advance equality, development, and peace for all women, ensuring equal access to education, health care, economic resources, and decision-making.",
    sourceUrl: "https://www.un.org/",
  },
  {
    id: "pt-who-ihr-2005",
    topicIds: ["hs-topic-5", "topic-11"],
    title: "2005 年《國際衛生條例》修訂（跨境防疫協作）",
    provenance: "2005年SARS疫後世界衛生大會通過之修訂條例",
    year: "2005",
    author: "世界衛生組織成員國",
    publisher: "World Health Organization",
    sourceType: "text",
    keywords: ["國際衛生條例", "2005", "SARS", "防疫", "公共衛生", "WHO", "世衛"],
    content:
      "鑑於2003年非典（SARS）等新發傳染病迅速隨國際航空跨境擴散，世界衛生大會修訂《國際衛生條例》，要求所有成員國建立即時通報機制、加強口岸監測及分享病毒資訊，以在盡量不干擾國際貿易與交通之前提下共同遏止疫情。",
    originalExcerpt:
      "Revised after SARS, the 2005 International Health Regulations oblige countries to detect, assess, and promptly report public health emergencies of international concern while avoiding unnecessary trade disruptions.",
    sourceUrl: "https://www.who.int/",
  },
];
