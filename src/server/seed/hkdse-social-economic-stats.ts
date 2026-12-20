import type { VerifiedHistoricalStatDataset } from "./hkdse-historical-stats";

type Series = { name: string; values: number[] };
type Indicator = {
  provenance: string;
  sourceUrl: string;
  unit: string;
  note: string;
};

const indicators: Record<"life" | "urban" | "trade" | "carbon" | "smallpox" | "fertility" | "population" | "child" | "school" | "military" | "earlyPopulation" | "earlyTrade" | "militaryModel" | "maddison" | "infant" | "dtp" | "measles" | "ozone" | "foodSupply" | "olderPopulation" | "militaryPersonnel" | "coalProduction" | "internet" | "literacy" | "regionalSmallpox" | "telephone" | "tradeVolume" | "steel" | "electricity" | "tourism", Indicator> = {
  life: {
    provenance: "聯合國《世界人口展望》2024，Our World in Data 整理；按當年死亡率估算",
    sourceUrl: "https://ourworldindata.org/grapher/life-expectancy",
    unit: "歲",
    note: "出生時預期壽命為按當年各年齡死亡率推算的估計值，並非實際壽命；數值四捨五入至小數點後兩位。",
  },
  urban: {
    provenance: "聯合國《世界都市化展望》2025，Our World in Data 整理；各地定義不同",
    sourceUrl: "https://ourworldindata.org/grapher/share-of-population-urban",
    unit: "%",
    note: "都市人口比例按各地定義估算；定義可能隨地區及時間而異，跨地比較須謹慎。數值四捨五入至小數點後兩位。",
  },
  trade: {
    provenance: "Fouquin 和 Hugot（CEPII，2016），Our World in Data 整理；出口總值非本地增加值",
    sourceUrl: "https://ourworldindata.org/grapher/merchandise-exports-gdp-cepii",
    unit: "%",
    note: "貨物出口總值除以 GDP；出口總值並非本地增加值，涉及轉口的比率可以超過 100%。數值四捨五入至小數點後兩位。",
  },
  carbon: {
    provenance: "Global Carbon Budget 2026 及人口資料，Our World in Data 整理；境內排放估算",
    sourceUrl: "https://ourworldindata.org/grapher/co-emissions-per-capita",
    unit: "噸／人",
    note: "按境內化石燃料及工業排放估算，不包括土地用途變化或進口商品隱含排放；數值四捨五入至小數點後兩位。",
  },
  smallpox: {
    provenance: "世界衞生組織天花呈報數字，Our World in Data 整理；早期呈報不完整",
    sourceUrl: "https://ourworldindata.org/grapher/global-smallpox-cases",
    unit: "宗",
    note: "數字為呈報病例而非估計實際感染數；早期通報不完整，不能將下降完全歸因於單一措施。",
  },
  fertility: {
    provenance: "聯合國《世界人口展望》2024，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/children-per-woman-un",
    unit: "名／婦女",
    note: "總和生育率按該年各年齡組別生育率推算，並非一代婦女實際生育子女人數；估計值四捨五入至小數點後兩位。",
  },
  population: {
    provenance: "聯合國《世界人口展望》2024，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/population",
    unit: "人",
    note: "為聯合國人口估計值，可能與當地普查或其他版本不同；人口變化亦受遷移等因素影響。",
  },
  child: {
    provenance: "Gapminder 2015、聯合國兒童死亡率估算機構 2025，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/child-mortality",
    unit: "每百名活產嬰兒死亡數",
    note: "五歲以下兒童死亡率為估計值，綜合不同來源；反映多種生活和衞生條件，不能單憑數據判定某項政策的成效。",
  },
  school: {
    provenance: "UNESCO 統計研究所 2026、Lee 和 Lee 2016，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/primary-enrollment-selected-countries",
    unit: "%",
    note: "小學適齡入學比例綜合行政紀錄及歷史估算；較早資料可能以調整後毛入學率近似，低於 100% 不代表其餘兒童全無上學。數值四捨五入至小數點後兩位。",
  },
  military: {
    provenance: "斯德哥爾摩國際和平研究所（SIPRI）2026，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/military-spending-as-a-share-of-gdp-sipri",
    unit: "% GDP",
    note: "軍費佔 GDP 比率並非軍費總額；各國統計範圍可能不同，跨國比較須謹慎。數值四捨五入至小數點後兩位。",
  },
  earlyPopulation: {
    provenance: "Gapminder 第 7 版（2022），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/population",
    unit: "人",
    note: "1900–1940 年為歷史人口估計，並非必然等同當年普查；人口變化受自然增長及遷移等因素影響。",
  },
  earlyTrade: {
    provenance: "Fouquin 和 Hugot（CEPII，2016），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/merchandise-exports-gdp-cepii",
    unit: "% GDP",
    note: "貨物出口總值除以 GDP；並非本地增加值。世界數字以資料集內各國出口合計計算，歷史時期覆蓋可能不完整；四捨五入至小數點後兩位。",
  },
  militaryModel: {
    provenance: "Barnum 等《Global Military Spending Dataset》2025，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/military-spending-as-a-share-of-gdp-gmsd",
    unit: "% GDP",
    note: "軍費與 GDP 均經模型推算，存在預測區間與來源不確定性；此處只列點估計，非原始預算記錄。國界及統計範圍可能變動，跨國比較須謹慎；四捨五入至小數點後兩位。",
  },
  maddison: {
    provenance: "Bolt 和 van Zanden《Maddison Project Database 2023》，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database",
    unit: "2011 年國際元",
    note: "人均產出為按購買力及物價調整的歷史估算，並非當年名義收入，也不反映收入分配；四捨五入至小數點後兩位。",
  },
  infant: {
    provenance: "聯合國《世界人口展望》2024，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/infant-mortality-rates",
    unit: "%",
    note: "按當年死亡率估算新生兒未滿一歲死亡的機率，並非實際追蹤同一出生群體；受多種社會及衞生因素影響。數值四捨五入至小數點後兩位。",
  },
  dtp: {
    provenance: "世界衞生組織及聯合國兒童基金會估算，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/global-vaccination-coverage",
    unit: "%",
    note: "指一歲兒童接種第三劑白喉、破傷風及百日咳疫苗的估計比例；估算依賴行政紀錄及調查，不能代表所有疫苗或單獨證明某項措施的因果效果。",
  },
  measles: {
    provenance: "世界衞生組織及聯合國兒童基金會估算，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/global-vaccination-coverage",
    unit: "%",
    note: "指一歲兒童接種首劑麻疹疫苗的估計比例；估算依賴行政紀錄及調查，並非疾病發生率，不能單獨證明國際合作的效果。",
  },
  ozone: {
    provenance: "聯合國環境規劃署臭氧秘書處（2023），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/ozone-depleting-substances-index",
    unit: "指數（1986＝100）",
    note: "按各地 1986 年受管制物質消耗量設為 100，反映相對變化而非消耗總量；各地基數不同，不能以指數比較實際消耗規模。",
  },
  foodSupply: {
    provenance: "聯合國糧食及農業組織（FAOSTAT）食物平衡表，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/daily-per-capita-caloric-supply",
    unit: "千卡／人／日",
    note: "為平均可供消費的食物熱量估算，並非實際攝取量，不反映家庭浪費或人口之間的分配；不能單憑數據判斷營養狀況或政策成效。數值四捨五入至小數點後兩位。",
  },
  olderPopulation: {
    provenance: "聯合國《世界人口展望》2024，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/population-young-working-old",
    unit: "人",
    note: "為年中 65 歲及以上人口估計數，並非佔總人口的比例；人口增減亦受整體人口規模及遷移影響，不能單憑人數判斷人口老化程度。",
  },
  militaryPersonnel: {
    provenance: "Correlates of War《National Material Capabilities》7.0（2026），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/military-personnel",
    unit: "人",
    note: "為每年 1 月 1 日中央政府指揮、準備對外作戰的現役正規軍人數估計；一般不包括後備及獨立管理的殖民地部隊，短期動員未必反映在內。國界及統計口徑變化限制跨時跨國比較，不能單憑人數判定軍力或戰爭成因。",
  },
  coalProduction: {
    provenance: "Etemad 和 Luciani（1991）、Smil（2017）等能源估算，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/coal-production-by-country",
    unit: "太瓦時",
    note: "為煤炭產量折算的能源含量，並非重量、用電量或煤炭消耗量；歷史估計及國界變動影響跨國跨時比較，產量變化不能單獨證明戰爭或政策的影響。數值四捨五入至小數點後兩位。",
  },
  internet: {
    provenance: "國際電信聯盟，經世界銀行（2026）及 Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/share-of-individuals-using-the-internet",
    unit: "%",
    note: "指過去三個月曾使用互聯網的人口比例，並非家庭接駁率或網速；各地資料來源及估計品質不同，數值四捨五入至小數點後兩位。",
  },
  literacy: {
    provenance: "聯合國教科文組織統計研究所（2026），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/literacy-rate-adults",
    unit: "%",
    note: "指 15 歲及以上人口能讀寫簡單日常句子的比例；調查可能使用自報或測試，不能直接代表較高程度的讀寫能力，各時期估計方法亦可能不同。",
  },
  regionalSmallpox: {
    provenance: "世界衞生組織（1988）天花呈報數字，Our World in Data 按地區整理",
    sourceUrl: "https://ourworldindata.org/grapher/reported-number-of-smallpox-infections-by-world-region",
    unit: "宗",
    note: "為呈報病例而非實際感染總數；歷史偵測和呈報不完整，地區數字受通報能力影響，呈報零宗不必然代表沒有病例。不能單憑數據判定某項措施的因果效果。",
  },
  telephone: {
    provenance: "國際電信聯盟，經世界銀行（2026）及 Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/landline-phone-subscriptions",
    unit: "固定電話訂用數",
    note: "固定電話訂用數包括活躍固定電話線路、公共電話等，並非使用人數、家庭數或每百人普及率；各地資料來源及統計口徑可能不同。",
  },
  tradeVolume: {
    provenance: "Federico 和 Tena-Junguito（2019）、世界貿易組織（2026），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/growth-of-global-trade",
    unit: "指數（1800＝1）",
    note: "世界貨物貿易量按不變價格估算並以 1800 年為 1，並非貨幣交易額或增長率；1938 年前及 1950 年後資料來源和計算方法不同，1939–1949 年缺值。數值四捨五入至小數點後兩位。",
  },
  steel: {
    provenance: "美國地質調查局及英國地質調查局，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/minerals?measure=absolute&metric=production&mineral=steel&type=processing__crude",
    unit: "公噸",
    note: "為粗鋼產量，並非鋼材消耗量、出口量或工業總產值；資料綜合不同機構的統計及估算，世界總數未必等於所列國家之和。不能單憑產量判定某項政策或國際合作的成效。",
  },
  electricity: {
    provenance: "Pinto 等（2023）、英國能源安全及淨零部、Ember 等來源，Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/electricity-mix?frequency=annual&metric=generation&source=total",
    unit: "太瓦時",
    note: "為發電量，並非用電量、發電容量或人均用電量；世界 1965 年前為歷史重建估計，英國早年資料來自英國官方估算，之後來源不同，跨時比較須謹慎。數值四捨五入至小數點後兩位。",
  },
  tourism: {
    provenance: "聯合國旅遊組織（2025），Our World in Data 整理",
    sourceUrl: "https://ourworldindata.org/grapher/international-tourist-trips",
    unit: "過夜入境旅客人次",
    note: "為來自境外並過夜的旅客入境人次，同一人多次到訪會重複計算，並非獨立旅客人數或旅遊收入；各地統計方法及範圍可能不同，香港與中國的數字不可直接相加。",
  },
};

const years = [1950, 1960, 1970, 1980, 1990];
const s = (name: string, values: number[]): Series => ({ name, values });
const hkLife = s("香港", [57.818, 66.1466, 71.2703, 74.2474, 77.4481]);
const cnLife = s("中國", [43.8289, 33.419, 56.8241, 64.2433, 68.1547]);
const jpLife = s("日本", [59.2548, 67.718, 72.0073, 76.1408, 78.9928]);
const worldLife = s("世界", [46.3944, 47.8198, 56.2664, 60.502, 63.955]);
const hkUrban = s("香港", [85.2, 85.2, 87.67377, 91.47982, 99.31056]);
const cnUrban = s("中國", [11.176535, 19.745646, 17.37999, 19.391115, 26.195702]);
const jpUrban = s("日本", [36.9916, 63.25813, 71.86215, 76.17239, 77.340416]);
const worldUrban = s("世界", [28.7983, 34.3049, 36.4768, 39.5115, 42.8262]);
const cnTrade = s("中國", [3.21338, 4.34454, 2.52141, 9.82109, 24.79003]);
const jpTrade = s("日本", [6.68441, 8.82111, 9.05957, 11.99967, 9.91126]);
const frTrade = s("法國", [10.1679, 10.94021, 12.15014, 16.49038, 16.86912]);
const deTrade = s("德國", [8.43998, 15.80311, 15.92071, 20.37202, 23.18626]);
const worldTrade = s("世界", [7.762, 8.69459, 9.07059, 16.60864, 15.16477]);
const cnCarbon = s("中國", [0.14483194, 1.2175436, 0.9735422, 1.500989, 2.1570206]);
const jpCarbon = s("日本", [1.1874095, 2.3908474, 7.4168344, 8.216555, 9.353638]);
const usCarbon = s("美國", [16.52152, 16.22385, 20.279753, 20.362616, 20.246687]);
const worldCarbon = s("世界", [2.3763635, 3.112259, 3.9768705, 4.3234315, 4.2755957]);
const hkFertility = s("香港", [4.255, 5.085, 3.386, 2.061, 1.283]);
const cnFertility = s("中國", [5.813, 4.451, 6.085, 2.739, 2.514]);
const jpFertility = s("日本", [3.615, 1.981, 2.035, 1.739, 1.509]);
const worldFertility = s("世界", [4.852, 4.696, 4.825, 3.744, 3.31]);
const hkPopulation = s("香港", [1978347, 3094853, 3739916, 4962488, 5560599]);
const cnPopulation = s("中國", [544044355, 654802068, 823308964, 983163540, 1153582725]);
const jpPopulation = s("日本", [86443278, 96399755, 106712370, 118358761, 123399767]);
const worldPopulation = s("世界", [2493092852, 3015470889, 3694683794, 4447606240, 5327803106]);
const cnChild = s("中國", [31.71, 30.9, 11.21, 6.26, 5.36]);
const jpChild = s("日本", [9.15, 3.98, 1.75, 0.99, 0.63]);
const worldChild = s("世界", [24.7, 20.2, 14.2, 11.9, 9.35]);
const hkSchool = s("香港", [35.93, 59, 87, 95]);
const cnSchool = s("中國", [32.9, 68.19, 68.19, 80.44]);
const jpSchool = s("日本", [100, 100, 99, 100]);
const worldSchool = s("世界", [56.645, 68.58777, 71.93984, 78.769646]);
const jpMilitary = s("日本", [1.0805949, 0.7732303, 0.90679425, 0.9417918]);
const usMilitary = s("美國", [8.993124, 8.032743, 5.1535378, 5.6051755]);
const ukMilitary = s("英國", [7.0924864, 5.1974134, 5.0199037, 3.983218]);
const frMilitary = s("法國", [5.428486, 3.4585576, 3.155205, 2.8446398]);
const deMilitary = s("德國", [3.7523952, 2.9986718, 2.9476285, 2.5067637]);
const earlyYears = [1900, 1910, 1920, 1930, 1940];
const hkEarlyPopulation = s("香港", [310869, 445944, 639683, 825680, 1746891]);
const cnEarlyPopulation = s("中國", [395929430, 419058430, 463330522, 482831090, 511303712]);
const jpEarlyPopulation = s("日本", [44416502, 49880362, 56328237, 64665549, 73591941]);
const worldEarlyPopulation = s("世界", [1627273655, 1767417985, 1895426673, 2071786711, 2291979566]);
const hkEarlySchool = s("香港", [15.43, 13.79, 21.99, 53.8, 44.88]);
const cnEarlySchool = s("中國", [1.4, 3.28, 7.4, 17.67, 19.62]);
const jpEarlySchool = s("日本", [86.19, 96.61, 97.5, 100, 100]);
const jpEarlyGdp = s("日本", [2123.2505, 2316.9758, 2973.9624, 3334.1082, 4882.3984]);
const jpEarlyTrade = s("日本", [9.36377, 13.5729, 14.68735, 13.50903, 13.75267]);
const ww1Years = [1910, 1913, 1914, 1918, 1920];
const frWw1Military = s("法國", [2.0692136, 2.4392517, 8.203693, 48.44121, 1.4028242]);
const deWw1Military = s("德國", [1.6378558, 2.0333056, 8.827241, 39.62153, 0.22921085]);
const ukWw1Military = s("英國", [1.796519, 1.9474219, 7.830796, 21.324911, 2.7531776]);
const usWw1Military = s("美國", [0.64403564, 0.67150986, 0.5522777, 9.783887, 1.3191048]);
const rearmYears = [1929, 1930, 1933, 1940, 1945];
const jpRearm = s("日本", [2.1240454, 2.1866684, 2.2807348, 11.141322, 26.583164]);
const deRearm = s("德國", [0.5230658, 0.54208136, 1.5435565, 39.69962, 18.291054]);
const ukRearm = s("英國", [1.5437288, 1.525451, 1.3850803, 24.610996, 28.672838]);
const hkInfant = s("香港", [8.1703, 4.3556, 2.1339, 1.1489, 0.5898]);
const cnInfant = s("中國", [12.7119, 19.6106, 7.7473, 4.807, 4.0118]);
const jpInfant = s("日本", [5.6021, 3.0543, 1.3482, 0.7337, 0.4553]);
const worldInfant = s("世界", [13.8135, 13.1791, 9.6886, 8.0584, 6.4902]);
const vaccineYears = [1980, 1985, 1990, 1995, 2000];
const worldDtp = s("世界", [20, 48, 76, 72, 72]);
const jpDtp = s("日本", [60, 83, 90, 74, 85]);
const ukDtp = s("英國", [41, 65, 84, 94, 91]);
const worldMeasles = s("世界", [16, 46, 73, 73, 71]);
const jpMeasles = s("日本", [69, 73, 73, 93, 96]);
const ozoneYears = [1986, 1990, 1995, 2000, 2005, 2010];
const worldOzone = s("世界", [100, 75.07, 31.26, 20.21, 7.11, 3.35]);
const cnOzone = s("中國", [100, 128.18, 237.3, 195.21, 66.93, 45.94]);
const jpOzone = s("日本", [100, 88.89, 26.73, 4.43, 0.79, 0.17]);
const usOzone = s("美國", [100, 64.01, 13.32, 1.1, 2.99, 0.64]);
const foodYears = [1961, 1970, 1980, 1990, 2000];
const hkFood = s("香港", [2718.4895, 3048.7021, 2973.1953, 3313.1648, 3108.0261]);
const cnFood = s("中國", [1426.0812, 1820.436, 2147.951, 2529.431, 2831.549]);
const jpFood = s("日本", [2424.7493, 2660.39, 2740.1685, 2920.6074, 2869.1782]);
const worldFood = s("世界", [2183.8296, 2357.8975, 2456.2798, 2579.395, 2659.6462]);
const hkOlder = s("香港", [49199, 84407, 155831, 318312, 479089]);
const cnOlder = s("中國", [27433877, 25968767, 30526573, 43212838, 61660067]);
const jpOlder = s("日本", [4234245, 5535635, 7536249, 10732499, 14999139]);
const worldOlder = s("世界", [126304100, 149860352, 195016708, 258253412, 323619713]);
const dePersonnel = s("德國", [673000, 859000, 862000, 8000000, 114000]);
const frPersonnel = s("法國", [652000, 632000, 789000, 5277000, 1457000]);
const ukPersonnel = s("英國", [372000, 533000, 532000, 4222000, 596000]);
const usPersonnel = s("美國", [139000, 155000, 166000, 2897000, 343000]);
const ww2PersonnelYears = [1930, 1939, 1945, 1961, 1970];
const jpWw2Personnel = s("日本", [293000, 957000, 6095000, 230000, 236000]);
const usWw2Personnel = s("美國", [256000, 334000, 12123000, 2307000, 3070000]);
const earlyCoalYears = [1910, 1913, 1920, 1930, 1939];
const cnCoalEarly = s("中國", [57.533848, 33.004364, 82.13889, 115.62571, 201.63004]);
const jpCoalEarly = s("日本", [120.58728, 163.82404, 224.87193, 241.09125, 392.6777]);
const ukCoalEarly = s("英國", [1839.512, 1999.4893, 1596.6569, 1696.4116, 1609.2888]);
const deCoalEarly = s("德國", [923.5813, 1167.7114, 934.5697, 1075.8081, 1399.549]);
const warCoalYears = [1930, 1939, 1945, 1950, 1960];
const jpCoalWar = s("日本", [241.09125, 392.6777, 233.68, 298.54935, 395.61694]);
const frCoalWar = s("法國", [444.44647, 405.4886, 279.5245, 422.14832, 466.69586]);
const deCoalWar = s("德國", [1075.8081, 1399.549, 335.02963, 1389.4547, 1907.4668]);
const worldCoalWar = s("世界", [8920.001, 9479.81, 8728.483, 11332.575, 15475.801]);
const internetYears = [1993, 1995, 1997, 2000];
const hkInternet = s("香港", [1.33, 3.22, 10.5, 27.82776]);
const jpInternet = s("日本", [0.401, 1.59, 9.16, 29.99074]);
const usInternet = s("美國", [2.27, 9.24, 21.6, 43.079163]);
const smallpoxYears = [1930, 1940, 1950, 1960, 1970, 1977];
const eastAsiaSmallpox = s("東亞及太平洋", [11428, 17268, 163193, 5661, 10081, 0]);
const europeSmallpox = s("歐洲及中亞", [17446, 3739, 128, 0, 0, 0]);
const southAsiaSmallpox = s("南亞", [232372, 188192, 180389, 33920, 18128, 0]);
const africaSmallpox = s("撒哈拉以南非洲", [28337, 15427, 41328, 17987, 2609, 3234]);
const phoneYears = [1960, 1970, 1980, 1990, 2000];
const hkPhone = s("香港", [79145, 473000, 1278866, 2474998, 3925843]);
const jpPhone = s("日本", [3632938, 16403000, 39934000, 54527950, 61957096]);
const ukPhone = s("英國", [5037000, 9213000, 18161000, 25368000, 35228000]);
const usPhone = s("美國", [49269000, 69039000, 94282000, 136114200, 192513000]);
const tradeCrisisYears = [1913, 1920, 1929, 1932, 1938];
const tradeCrisis = s("世界", [41.833237, 38.188793, 55.49539, 40.005356, 47.820866]);
const tradePostwarYears = [1950, 1960, 1970, 1980, 1990];
const tradePostwar = s("世界", [50.022854, 104.809784, 238.20407, 399.41867, 582.59235]);
const steelYears = [1970, 1980, 1990, 2000];
const cnSteel = s("中國", [18000000, 37120000, 66350000, 127236100]);
const jpSteel = s("日本", [93322000, 111395000, 110331331, 106444468]);
const usSteel = s("美國", [119308000, 101455000, 89726000, 101824000]);
const frSteel = s("法國", [23773000, 23176000, 19015731, 20742738]);
const ukSteel = s("英國", [28316000, 11277000, 17840700, 15154600]);
const worldSteelWarYears = [1943, 1945, 1950, 1960, 1970];
const worldSteelWar = s("世界", [172000000, 101000000, 189000000, 346000000, 594000000]);
const worldSteelPostwar = s("世界", [189000000, 346000000, 594000000, 716000000, 771000000]);
const electricityWarYears = [1920, 1930, 1939, 1945, 1950];
const worldElectricityWar = s("世界", [116.37793, 282.87253, 493.81232, 604.18256, 946.83624]);
const ukElectricityWar = s("英國", [3.89, 11.417, 28.773, 41.253, 73.491]);
const electricityPostwarYears = [1950, 1960, 1970, 1980, 1990];
const worldElectricityPostwar = s("世界", [946.83624, 2303.6882, 4953.663, 8283.485, 11961.414]);
const ukElectricityPostwar = s("英國", [73.491, 146.1, 256.342, 277.676, 319.75]);
const touristYears = [1995, 1996, 1997, 1998, 1999, 2000];
const hkTourists = s("香港", [8007000, 9983000, 8200000, 7137000, 7837000, 8814000]);
const cnTourists = s("中國", [20034000, 22765000, 23770000, 25073000, 27047000, 31229000]);
const lateElectricityYears = [1990, 1992, 1994, 1996, 1998, 2000];
const cnElectricity = s("中國", [621.2, 753.94, 927.8, 1081.31, 1167, 1355.6]);
const jpElectricity = s("日本", [881.5, 916.787, 984.493, 1029.857, 1059.663, 1099.67]);
const usElectricity = s("美國", [3232.7795, 3284.39, 3458.5261, 3663.3862, 3855.8083, 3802.1]);
const frElectricity = s("法國", [416.04, 458.54, 472.84, 507.79, 505.93, 532.56]);
const deElectricity = s("德國", [542.26, 533.77, 521.05, 548.23, 549.26, 568.95]);
const frTourists = s("法國", [60033000, 62406000, 66591000, 70109000, 73147000, 77190000]);
const ukTourists = s("英國", [21719000, 22936000, 23215000, 23710000, 23341000, 23212000]);
const usTourists = s("美國", [43318000, 46489000, 47767000, 46377000, 48689000, 51238000]);

function dataset(
  id: string,
  topicId: string,
  title: string,
  keywords: string[],
  indicator: Indicator,
  selectedYears: number[],
  inputSeries: Series[],
): VerifiedHistoricalStatDataset {
  const categories = selectedYears.map(String);
  const series = inputSeries.map((item) => ({
    name: item.name,
    values: item.values.map((value) => Math.round((value + Number.EPSILON * value) * 100) / 100),
  }));
  return {
    id: `stat-social-${id}`,
    topicId,
    title,
    ...indicator,
    sourceNote: indicator.note,
    yearRange: `${categories[0]}–${categories[categories.length - 1]}`,
    preferredChartType: "line",
    keywords,
    tableData: {
      headers: ["年份", ...series.map((item) => `${item.name}（${indicator.unit}）`)],
      rows: categories.map((year, index) => [year, ...series.map((item) => String(item.values[index]))]),
    },
    chartData: { chartType: "line", title, unit: indicator.unit, categories, series },
    historicalContextNote: indicator.note,
    suggestedQuestionAngles: ["描述或比較數據的變化", "結合時代背景解釋趨勢，並指出數據的局限"],
  };
}

export const HKDSE_SOCIAL_ECONOMIC_STATS: readonly VerifiedHistoricalStatDataset[] = [
  dataset("hk-life", "hs-topic-1", "香港出生時預期壽命（1950–1990）", ["香港", "人口", "社會", "壽命", "衞生"], indicators.life, years, [hkLife]),
  dataset("hk-urban", "hs-topic-1", "香港都市人口比例估算（1950–1990）", ["香港", "都市化", "人口", "新市鎮"], indicators.urban, years, [hkUrban]),
  dataset("hk-trade", "hs-topic-1", "香港貨物出口總值與本地生產總值比率", ["香港", "轉口", "貿易", "出口", "經濟"], indicators.trade, years.slice(1), [s("香港", [52.17659, 65.85777, 68.3257, 106.94623])]),
  dataset("hk-jp-life", "hs-topic-1", "香港與日本預期壽命（1950–1990）", ["香港", "日本", "人口", "社會", "壽命"], indicators.life, years, [hkLife, jpLife]),
  dataset("hk-cn-urban", "hs-topic-1", "香港與中國都市人口比例（1950–1990）", ["香港", "中國", "都市化", "人口"], indicators.urban, years, [hkUrban, cnUrban]),
  dataset("cn-life", "hs-topic-2", "中國出生時預期壽命（1950–1990）", ["中國", "大躍進", "社會", "人口", "壽命"], indicators.life, years, [cnLife]),
  dataset("cn-urban", "hs-topic-2", "中國都市人口比例估算（1950–1990）", ["中國", "都市化", "人口", "現代化"], indicators.urban, years, [cnUrban]),
  dataset("cn-trade", "hs-topic-2", "中國貨物出口總值與 GDP 比率（1950–1990）", ["中國", "出口", "改革開放", "貿易"], indicators.trade, years, [cnTrade]),
  dataset("cn-jp-life", "hs-topic-2", "中國與日本預期壽命（1950–1990）", ["中國", "日本", "現代化", "衞生", "壽命"], indicators.life, years, [cnLife, jpLife]),
  dataset("cn-jp-urban", "hs-topic-2", "中國與日本都市人口比例（1950–1990）", ["中國", "日本", "都市化", "現代化"], indicators.urban, years, [cnUrban, jpUrban]),
  dataset("jp-life", "hs-topic-3", "日本出生時預期壽命（1950–1990）", ["日本", "戰後", "社會", "衞生", "壽命"], indicators.life, years, [jpLife]),
  dataset("jp-urban", "hs-topic-3", "日本都市人口比例估算（1950–1990）", ["日本", "戰後", "都市化", "人口"], indicators.urban, years, [jpUrban]),
  dataset("jp-trade", "hs-topic-3", "日本貨物出口總值與 GDP 比率（1950–1990）", ["日本", "戰後", "出口", "貿易"], indicators.trade, years, [jpTrade]),
  dataset("jp-cn-trade", "hs-topic-3", "中日貨物出口總值與 GDP 比率", ["日本", "中國", "貿易", "亞洲關係"], indicators.trade, years, [jpTrade, cnTrade]),
  dataset("war-trade", "hs-topic-4", "戰後世界貨物出口總值與 GDP 比率", ["世界大戰", "戰後", "國際貿易", "冷戰"], indicators.trade, years, [worldTrade]),
  dataset("war-urban", "hs-topic-4", "戰後全球都市人口比例（1950–1990）", ["世界大戰", "戰後", "世界", "人口", "都市化"], indicators.urban, years, [worldUrban]),
  dataset("war-life", "hs-topic-4", "戰後全球預期壽命（1950–1990）", ["世界大戰", "戰後", "冷戰", "世界", "人口"], indicators.life, years, [worldLife]),
  dataset("war-europe-trade", "hs-topic-4", "戰後法德貨物出口總值與 GDP 比率", ["戰後", "歐洲", "冷戰", "重建", "法國", "德國"], indicators.trade, years, [frTrade, deTrade]),
  dataset("coop-europe-trade", "hs-topic-5", "戰後法德貨物出口總值與 GDP 比率", ["歐洲", "法國", "德國", "經濟統合", "貿易"], indicators.trade, years, [frTrade, deTrade]),
  dataset("coop-world-trade", "hs-topic-5", "世界貨物出口總值與 GDP 比率", ["世界", "國際貿易", "經濟合作", "全球化"], indicators.trade, years, [worldTrade]),
  dataset("coop-smallpox", "hs-topic-5", "全球呈報天花病例（1950–1980）", ["天花", "世界衞生組織", "醫學", "國際合作", "衞生"], indicators.smallpox, [1950, 1960, 1970, 1980], [s("呈報病例", [426006, 67146, 33706, 0])]),
  dataset("coop-world-life", "hs-topic-5", "全球預期壽命（1950–1990）", ["國際衞生", "人口", "壽命", "社會合作"], indicators.life, years, [worldLife]),
  dataset("coop-world-carbon", "hs-topic-5", "全球人均二氧化碳排放估算", ["環境保育", "氣候", "碳排放", "國際合作"], indicators.carbon, years, [worldCarbon]),
  dataset("coop-carbon-compare", "hs-topic-5", "中美日人均二氧化碳排放估算", ["環境", "碳排放", "中國", "美國", "日本", "國際合作"], indicators.carbon, years, [cnCarbon, usCarbon, jpCarbon]),
  dataset("hk-fertility", "hs-topic-1", "香港總和生育率估算（1950–1990）", ["香港", "人口", "社會", "生育"], indicators.fertility, years, [hkFertility]),
  dataset("hk-population-un", "hs-topic-1", "香港人口估算（1950–1990）", ["香港", "人口", "都市化", "戰後"], indicators.population, years, [hkPopulation]),
  dataset("hk-school", "hs-topic-1", "香港小學適齡入學比例（1950–1980）", ["香港", "教育", "人口", "社會"], indicators.school, years.slice(0, 4), [hkSchool]),
  dataset("hk-cn-school", "hs-topic-1", "香港與中國小學適齡入學比例（1950–1980）", ["香港", "中國", "教育", "社會"], indicators.school, years.slice(0, 4), [hkSchool, cnSchool]),
  dataset("hk-jp-fertility", "hs-topic-1", "香港與日本總和生育率估算（1950–1990）", ["香港", "日本", "人口", "生育"], indicators.fertility, years, [hkFertility, jpFertility]),
  dataset("cn-population-un", "hs-topic-2", "中國人口估算（1950–1990）", ["中國", "人口", "改革開放", "社會"], indicators.population, years, [cnPopulation]),
  dataset("cn-fertility", "hs-topic-2", "中國總和生育率估算（1950–1990）", ["中國", "人口", "生育", "計劃生育"], indicators.fertility, years, [cnFertility]),
  dataset("cn-child", "hs-topic-2", "中國五歲以下兒童死亡率估算（1950–1990）", ["中國", "兒童", "醫療", "衞生", "社會"], indicators.child, years, [cnChild]),
  dataset("cn-school", "hs-topic-2", "中國小學適齡入學比例（1950–1980）", ["中國", "教育", "現代化", "社會"], indicators.school, years.slice(0, 4), [cnSchool]),
  dataset("cn-jp-child", "hs-topic-2", "中日五歲以下兒童死亡率估算（1950–1990）", ["中國", "日本", "兒童", "衞生", "現代化"], indicators.child, years, [cnChild, jpChild]),
  dataset("jp-population-un", "hs-topic-3", "日本人口估算（1950–1990）", ["日本", "人口", "戰後", "社會"], indicators.population, years, [jpPopulation]),
  dataset("jp-fertility", "hs-topic-3", "日本總和生育率估算（1950–1990）", ["日本", "人口", "戰後", "生育"], indicators.fertility, years, [jpFertility]),
  dataset("jp-child", "hs-topic-3", "日本五歲以下兒童死亡率估算（1950–1990）", ["日本", "兒童", "戰後", "衞生"], indicators.child, years, [jpChild]),
  dataset("jp-school", "hs-topic-3", "日本小學適齡入學比例（1950–1980）", ["日本", "教育", "戰後", "社會"], indicators.school, years.slice(0, 4), [jpSchool]),
  dataset("jp-military-sipri", "hs-topic-3", "日本軍費佔 GDP 比率（1960–1990）", ["日本", "防衛費", "戰後", "經濟"], indicators.military, years.slice(1), [jpMilitary]),
  dataset("jp-us-military", "hs-topic-3", "日美軍費佔 GDP 比率（1960–1990）", ["日本", "美國", "防衛費", "美日關係"], indicators.military, years.slice(1), [jpMilitary, usMilitary]),
  dataset("war-us-military", "hs-topic-4", "美國軍費佔 GDP 比率（1960–1990）", ["美國", "冷戰", "軍費", "國際衝突"], indicators.military, years.slice(1), [usMilitary]),
  dataset("war-uk-military", "hs-topic-4", "英國軍費佔 GDP 比率（1960–1990）", ["英國", "冷戰", "軍費", "國際衝突"], indicators.military, years.slice(1), [ukMilitary]),
  dataset("war-fr-military", "hs-topic-4", "法國軍費佔 GDP 比率（1960–1990）", ["法國", "冷戰", "軍費", "國際衝突"], indicators.military, years.slice(1), [frMilitary]),
  dataset("war-us-uk-military", "hs-topic-4", "美英軍費佔 GDP 比率（1960–1990）", ["美國", "英國", "冷戰", "軍費"], indicators.military, years.slice(1), [usMilitary, ukMilitary]),
  dataset("war-fr-de-military", "hs-topic-4", "法德軍費佔 GDP 比率（1960–1990）", ["法國", "德國", "冷戰", "軍費"], indicators.military, years.slice(1), [frMilitary, deMilitary]),
  dataset("war-us-jp-military", "hs-topic-4", "美日軍費佔 GDP 比率（1960–1990）", ["美國", "日本", "冷戰", "軍費"], indicators.military, years.slice(1), [usMilitary, jpMilitary]),
  dataset("coop-world-population", "hs-topic-5", "世界人口估算（1950–1990）", ["世界", "人口", "社會", "國際合作"], indicators.population, years, [worldPopulation]),
  dataset("coop-world-fertility", "hs-topic-5", "世界總和生育率估算（1950–1990）", ["世界", "人口", "生育", "社會"], indicators.fertility, years, [worldFertility]),
  dataset("coop-world-child", "hs-topic-5", "世界五歲以下兒童死亡率估算（1950–1990）", ["世界", "兒童", "衞生", "醫療", "國際合作"], indicators.child, years, [worldChild]),
  dataset("coop-world-school", "hs-topic-5", "世界小學適齡入學比例（1950–1980）", ["世界", "教育", "UNESCO", "國際合作"], indicators.school, years.slice(0, 4), [worldSchool]),
  dataset("coop-cn-world-child", "hs-topic-5", "中國與世界五歲以下兒童死亡率估算", ["中國", "世界", "兒童", "公共衞生", "國際合作"], indicators.child, years, [cnChild, worldChild]),
  dataset("early-hk-population", "hs-topic-1", "香港人口估算（1900–1940）", ["香港", "人口", "戰前", "都市化"], indicators.earlyPopulation, earlyYears, [hkEarlyPopulation]),
  dataset("early-hk-school", "hs-topic-1", "香港小學適齡入學比例估算（1900–1940）", ["香港", "教育", "戰前", "社會"], indicators.school, earlyYears, [hkEarlySchool]),
  dataset("early-hk-cn-school", "hs-topic-1", "香港與中國小學適齡入學比例估算（1900–1940）", ["香港", "中國", "教育", "戰前"], indicators.school, earlyYears, [hkEarlySchool, cnEarlySchool]),
  dataset("early-hk-jp-school", "hs-topic-1", "香港與日本小學適齡入學比例估算（1900–1940）", ["香港", "日本", "教育", "戰前"], indicators.school, earlyYears, [hkEarlySchool, jpEarlySchool]),
  dataset("early-cn-population", "hs-topic-2", "中國人口估算（1900–1940）", ["中國", "人口", "民國", "社會"], indicators.earlyPopulation, earlyYears, [cnEarlyPopulation]),
  dataset("early-cn-school", "hs-topic-2", "中國小學適齡入學比例估算（1900–1940）", ["中國", "教育", "清末", "南京政府"], indicators.school, earlyYears, [cnEarlySchool]),
  dataset("early-cn-jp-school", "hs-topic-2", "中日小學適齡入學比例估算（1900–1940）", ["中國", "日本", "教育", "現代化"], indicators.school, earlyYears, [cnEarlySchool, jpEarlySchool]),
  dataset("early-jp-population", "hs-topic-3", "日本人口估算（1900–1940）", ["日本", "人口", "戰前", "現代化"], indicators.earlyPopulation, earlyYears, [jpEarlyPopulation]),
  dataset("early-jp-school", "hs-topic-3", "日本小學適齡入學比例估算（1900–1940）", ["日本", "教育", "戰前", "現代化"], indicators.school, earlyYears, [jpEarlySchool]),
  dataset("early-jp-gdp", "hs-topic-3", "日本人均產出估算（1900–1940）", ["日本", "經濟", "戰前", "現代化"], indicators.maddison, earlyYears, [jpEarlyGdp]),
  dataset("early-jp-trade", "hs-topic-3", "日本貨物出口總值佔 GDP 比率（1900–1940）", ["日本", "出口", "經濟", "戰前"], indicators.earlyTrade, earlyYears, [jpEarlyTrade]),
  dataset("early-jp-military", "hs-topic-3", "日本軍費佔 GDP 比率模型估算（1929–1945）", ["日本", "軍國主義", "軍費", "戰爭"], indicators.militaryModel, rearmYears, [jpRearm]),
  dataset("early-war-ww1-military", "hs-topic-4", "一戰前後英法德軍費佔 GDP 比率模型估算", ["一戰", "第一次世界大戰", "英國", "法國", "德國", "軍費"], indicators.militaryModel, ww1Years, [ukWw1Military, frWw1Military, deWw1Military]),
  dataset("early-war-ww1-us-uk", "hs-topic-4", "一戰前後英美軍費佔 GDP 比率模型估算", ["一戰", "美國", "英國", "軍費"], indicators.militaryModel, ww1Years, [ukWw1Military, usWw1Military]),
  dataset("early-war-ww1-trade", "hs-topic-4", "一戰前後世界貨物出口總值佔 GDP 比率", ["一戰", "第一次世界大戰", "貿易", "世界"], indicators.earlyTrade, [1910, 1913, 1918, 1920, 1929], [s("世界", [12.5439, 13.95516, 9.51234, 13.029, 10.835])]),
  dataset("early-war-depression-trade", "hs-topic-4", "大蕭條前後世界貨物出口總值佔 GDP 比率", ["大蕭條", "經濟危機", "貿易", "世界"], indicators.earlyTrade, [1929, 1930, 1933, 1940, 1945], [s("世界", [10.835, 9.64413, 6.16076, 4.92123, 4.15623])]),
  dataset("early-war-europe-trade", "hs-topic-4", "大蕭條前後英法德貨物出口總值佔 GDP 比率", ["大蕭條", "貿易", "英國", "法國", "德國"], indicators.earlyTrade, [1929, 1930, 1933, 1940], [s("英國", [15.54348, 12.36836, 8.5598, 6.14228]), s("法國", [14.47322, 12.82163, 7.42703, 4.71848]), s("德國", [16.36316, 16.44366, 8.71577, 4.06479])]),
  dataset("early-war-rearmament", "hs-topic-4", "英德日軍費佔 GDP 比率模型估算（1929–1945）", ["二戰", "軍備", "英國", "德國", "日本"], indicators.militaryModel, rearmYears, [ukRearm, deRearm, jpRearm]),
  dataset("early-coop-population", "hs-topic-5", "世界人口估算（1900–1940）", ["世界", "人口", "資源", "國際合作"], indicators.earlyPopulation, earlyYears, [worldEarlyPopulation]),
  dataset("early-coop-child", "hs-topic-5", "世界五歲以下兒童死亡率估算（1930–1970）", ["世界", "兒童", "衞生", "醫學", "國際合作"], indicators.child, [1930, 1940, 1950, 1960, 1970], [s("世界", [31.6, 27.9, 24.7, 20.2, 14.2])]),
  dataset("early-coop-school", "hs-topic-5", "世界小學適齡入學比例估算（1910–1950）", ["世界", "教育", "社會", "國際合作"], indicators.school, [1910, 1920, 1930, 1940, 1950], [s("世界", [32.250828, 35.141075, 44.467052, 47.339893, 56.645])]),
  dataset("early-coop-europe-trade", "hs-topic-5", "二戰前後英法貨物出口總值佔 GDP 比率", ["歐洲", "戰後重建", "貿易", "英國", "法國"], indicators.earlyTrade, [1940, 1945, 1950], [s("英國", [6.14228, 4.38535, 16.41881]), s("法國", [4.71848, 1.03409, 10.1679])]),
  dataset("early-coop-world-trade", "hs-topic-5", "二戰前後世界貨物出口總值佔 GDP 比率", ["世界", "戰後重建", "國際貿易", "經濟合作"], indicators.earlyTrade, [1930, 1940, 1945, 1950], [s("世界", [9.64413, 4.92123, 4.15623, 7.762])]),
  dataset("health-hk-infant", "hs-topic-1", "香港嬰兒死亡率估算（1950–1990）", ["香港", "人口", "社會", "醫療", "衞生"], indicators.infant, years, [hkInfant]),
  dataset("health-hk-cn-infant", "hs-topic-1", "香港與中國嬰兒死亡率估算（1950–1990）", ["香港", "中國", "社會", "衞生"], indicators.infant, years, [hkInfant, cnInfant]),
  dataset("health-hk-jp-infant", "hs-topic-1", "香港與日本嬰兒死亡率估算（1950–1990）", ["香港", "日本", "社會", "醫療"], indicators.infant, years, [hkInfant, jpInfant]),
  dataset("health-cn-infant", "hs-topic-2", "中國嬰兒死亡率估算（1950–1990）", ["中國", "人口", "社會", "醫療", "大躍進"], indicators.infant, years, [cnInfant]),
  dataset("health-cn-jp-infant", "hs-topic-2", "中國與日本嬰兒死亡率估算（1950–1990）", ["中國", "日本", "現代化", "衞生"], indicators.infant, years, [cnInfant, jpInfant]),
  dataset("health-jp-infant", "hs-topic-3", "日本嬰兒死亡率估算（1950–1990）", ["日本", "戰後", "社會", "衞生"], indicators.infant, years, [jpInfant]),
  dataset("health-jp-world-infant", "hs-topic-3", "日本與世界嬰兒死亡率估算（1950–1990）", ["日本", "世界", "戰後", "衞生"], indicators.infant, years, [jpInfant, worldInfant]),
  dataset("health-world-infant", "hs-topic-5", "世界嬰兒死亡率估算（1950–1990）", ["世界", "人口", "醫學", "公共衞生", "國際合作"], indicators.infant, years, [worldInfant]),
  dataset("health-world-dtp", "hs-topic-5", "世界兒童第三劑百白破疫苗接種率估算", ["世界", "疫苗", "WHO", "UNICEF", "醫學", "國際合作"], indicators.dtp, vaccineYears, [worldDtp]),
  dataset("health-jp-dtp", "hs-topic-3", "日本兒童第三劑百白破疫苗接種率估算", ["日本", "戰後", "疫苗", "社會"], indicators.dtp, vaccineYears, [jpDtp]),
  dataset("health-cn-dtp", "hs-topic-2", "中國兒童第三劑百白破疫苗接種率估算", ["中國", "疫苗", "改革開放", "公共衞生"], indicators.dtp, vaccineYears.slice(1), [s("中國", [78, 97, 80, 85])]),
  dataset("health-jp-world-dtp", "hs-topic-5", "日本與世界兒童第三劑百白破疫苗接種率估算", ["日本", "世界", "疫苗", "醫學", "國際合作"], indicators.dtp, vaccineYears, [jpDtp, worldDtp]),
  dataset("health-uk-world-dtp", "hs-topic-5", "英國與世界兒童第三劑百白破疫苗接種率估算", ["英國", "世界", "疫苗", "醫學", "國際合作"], indicators.dtp, vaccineYears, [ukDtp, worldDtp]),
  dataset("health-world-measles", "hs-topic-5", "世界兒童首劑麻疹疫苗接種率估算", ["世界", "麻疹", "疫苗", "WHO", "國際合作"], indicators.measles, vaccineYears, [worldMeasles]),
  dataset("health-jp-measles", "hs-topic-3", "日本兒童首劑麻疹疫苗接種率估算", ["日本", "戰後", "麻疹", "疫苗"], indicators.measles, vaccineYears, [jpMeasles]),
  dataset("health-cn-world-measles", "hs-topic-5", "中國與世界兒童首劑麻疹疫苗接種率估算", ["中國", "世界", "麻疹", "疫苗", "國際合作"], indicators.measles, vaccineYears.slice(1), [s("中國", [88, 98, 80, 84]), s("世界", [46, 73, 73, 71])]),
  dataset("environment-world-ozone", "hs-topic-5", "世界受管制臭氧消耗物質消耗指數（1986–2010）", ["世界", "環境", "臭氧層", "蒙特利爾議定書", "國際合作"], indicators.ozone, ozoneYears, [worldOzone]),
  dataset("environment-cn-ozone", "hs-topic-5", "中國受管制臭氧消耗物質消耗指數（1986–2010）", ["中國", "環境", "臭氧層", "國際合作"], indicators.ozone, ozoneYears, [cnOzone]),
  dataset("environment-jp-ozone", "hs-topic-5", "日本受管制臭氧消耗物質消耗指數（1986–2010）", ["日本", "環境", "臭氧層", "國際合作"], indicators.ozone, ozoneYears, [jpOzone]),
  dataset("environment-compare-ozone", "hs-topic-5", "中美日受管制臭氧消耗物質消耗指數（1986–2010）", ["中國", "美國", "日本", "環境", "臭氧層", "國際合作"], indicators.ozone, ozoneYears, [cnOzone, usOzone, jpOzone]),
  dataset("food-hk", "hs-topic-1", "香港每日人均食物熱量供應（1961–2000）", ["香港", "戰後", "民生", "食物", "社會"], indicators.foodSupply, foodYears, [hkFood]),
  dataset("food-hk-cn", "hs-topic-1", "香港與中國每日人均食物熱量供應（1961–2000）", ["香港", "中國", "民生", "食物"], indicators.foodSupply, foodYears, [hkFood, cnFood]),
  dataset("food-cn", "hs-topic-2", "中國每日人均食物熱量供應（1961–2000）", ["中國", "民生", "食物", "改革開放"], indicators.foodSupply, foodYears, [cnFood]),
  dataset("food-cn-jp", "hs-topic-2", "中國與日本每日人均食物熱量供應（1961–2000）", ["中國", "日本", "民生", "現代化"], indicators.foodSupply, foodYears, [cnFood, jpFood]),
  dataset("food-jp", "hs-topic-3", "日本每日人均食物熱量供應（1961–2000）", ["日本", "戰後", "民生", "食物"], indicators.foodSupply, foodYears, [jpFood]),
  dataset("food-world", "hs-topic-5", "世界每日人均食物熱量供應（1961–2000）", ["世界", "食物", "民生", "糧食", "國際合作"], indicators.foodSupply, foodYears, [worldFood]),
  dataset("food-jp-world", "hs-topic-5", "日本與世界每日人均食物熱量供應（1961–2000）", ["日本", "世界", "糧食", "國際合作"], indicators.foodSupply, foodYears, [jpFood, worldFood]),
  dataset("older-hk", "hs-topic-1", "香港 65 歲及以上人口估計（1950–1990）", ["香港", "人口", "社會", "老年"], indicators.olderPopulation, years, [hkOlder]),
  dataset("older-hk-jp", "hs-topic-1", "香港與日本 65 歲及以上人口估計（1950–1990）", ["香港", "日本", "人口", "老年"], indicators.olderPopulation, years, [hkOlder, jpOlder]),
  dataset("older-cn", "hs-topic-2", "中國 65 歲及以上人口估計（1950–1990）", ["中國", "人口", "社會", "老年"], indicators.olderPopulation, years, [cnOlder]),
  dataset("older-cn-jp", "hs-topic-2", "中國與日本 65 歲及以上人口估計（1950–1990）", ["中國", "日本", "人口", "老年"], indicators.olderPopulation, years, [cnOlder, jpOlder]),
  dataset("older-jp", "hs-topic-3", "日本 65 歲及以上人口估計（1950–1990）", ["日本", "戰後", "人口", "社會", "老年"], indicators.olderPopulation, years, [jpOlder]),
  dataset("older-world", "hs-topic-5", "世界 65 歲及以上人口估計（1950–1990）", ["世界", "人口", "老年", "社會", "國際合作"], indicators.olderPopulation, years, [worldOlder]),
  dataset("personnel-de", "hs-topic-4", "德國一戰前後軍事人員估計", ["德國", "一戰", "軍備競賽", "軍人"], indicators.militaryPersonnel, ww1Years, [dePersonnel]),
  dataset("personnel-fr", "hs-topic-4", "法國一戰前後軍事人員估計", ["法國", "一戰", "軍備競賽", "軍人"], indicators.militaryPersonnel, ww1Years, [frPersonnel]),
  dataset("personnel-us", "hs-topic-4", "美國一戰前後軍事人員估計", ["美國", "一戰", "動員", "軍人"], indicators.militaryPersonnel, ww1Years, [usPersonnel]),
  dataset("personnel-europe", "hs-topic-4", "英法德一戰前後軍事人員估計", ["英國", "法國", "德國", "一戰", "軍備競賽"], indicators.militaryPersonnel, ww1Years, [ukPersonnel, frPersonnel, dePersonnel]),
  dataset("personnel-fr-de", "hs-topic-4", "法德一戰前後軍事人員估計", ["法國", "德國", "一戰", "軍備競賽"], indicators.militaryPersonnel, ww1Years, [frPersonnel, dePersonnel]),
  dataset("personnel-jp", "hs-topic-3", "日本二戰前後軍事人員估計", ["日本", "軍國主義", "二戰", "戰後", "軍人"], indicators.militaryPersonnel, ww2PersonnelYears, [jpWw2Personnel]),
  dataset("personnel-jp-us", "hs-topic-4", "日本與美國二戰前後軍事人員估計", ["日本", "美國", "二戰", "戰後", "動員"], indicators.militaryPersonnel, ww2PersonnelYears, [jpWw2Personnel, usWw2Personnel]),
  dataset("coal-cn", "hs-topic-2", "中國煤炭生產的能源含量估計（1910–1939）", ["中國", "工業", "現代化", "煤炭"], indicators.coalProduction, earlyCoalYears, [cnCoalEarly]),
  dataset("coal-cn-jp", "hs-topic-2", "中國與日本煤炭生產的能源含量估計（1910–1939）", ["中國", "日本", "工業", "現代化"], indicators.coalProduction, earlyCoalYears, [cnCoalEarly, jpCoalEarly]),
  dataset("coal-jp", "hs-topic-3", "日本煤炭生產的能源含量估計（1910–1939）", ["日本", "工業", "現代化", "煤炭"], indicators.coalProduction, earlyCoalYears, [jpCoalEarly]),
  dataset("coal-jp-war", "hs-topic-3", "日本二戰前後煤炭生產的能源含量估計", ["日本", "二戰", "戰後", "工業", "煤炭"], indicators.coalProduction, warCoalYears, [jpCoalWar]),
  dataset("coal-fr-de", "hs-topic-4", "法德二戰前後煤炭生產的能源含量估計", ["法國", "德國", "二戰", "工業", "戰後"], indicators.coalProduction, warCoalYears, [frCoalWar, deCoalWar]),
  dataset("coal-uk-de", "hs-topic-4", "英德一戰前後煤炭生產的能源含量估計", ["英國", "德國", "一戰", "工業", "煤炭"], indicators.coalProduction, earlyCoalYears, [ukCoalEarly, deCoalEarly]),
  dataset("coal-fr-world", "hs-topic-5", "法國與世界二戰前後煤炭生產的能源含量估計", ["法國", "世界", "戰後重建", "能源", "經濟合作"], indicators.coalProduction, warCoalYears, [frCoalWar, worldCoalWar]),
  dataset("coal-world", "hs-topic-5", "世界二戰前後煤炭生產的能源含量估計", ["世界", "戰後重建", "能源", "工業"], indicators.coalProduction, warCoalYears, [worldCoalWar]),
  dataset("internet-hk", "hs-topic-1", "香港互聯網使用人口比例（1993–2000）", ["香港", "通訊", "科技", "社會", "全球化"], indicators.internet, internetYears, [hkInternet]),
  dataset("internet-hk-jp", "hs-topic-1", "香港與日本互聯網使用人口比例（1993–2000）", ["香港", "日本", "通訊", "科技", "社會"], indicators.internet, internetYears, [hkInternet, jpInternet]),
  dataset("internet-cn", "hs-topic-2", "中國互聯網使用人口比例（1997–2000）", ["中國", "改革開放", "通訊", "科技"], indicators.internet, [1997, 1998, 1999, 2000], [s("中國", [0.0324, 0.169, 0.708, 1.7759132])]),
  dataset("internet-jp", "hs-topic-3", "日本互聯網使用人口比例（1993–2000）", ["日本", "通訊", "科技", "社會"], indicators.internet, internetYears, [jpInternet]),
  dataset("internet-us-jp", "hs-topic-5", "美日互聯網使用人口比例（1993–2000）", ["美國", "日本", "通訊", "科技", "全球化"], indicators.internet, internetYears, [usInternet, jpInternet]),
  dataset("literacy-cn", "hs-topic-2", "中國成人基本識字率（1982–2000）", ["中國", "教育", "社會", "改革開放", "識字"], indicators.literacy, [1982, 1990, 2000], [s("中國", [65.51, 77.79, 90.92])]),
  dataset("literacy-world", "hs-topic-5", "世界成人基本識字率（1975–2000）", ["世界", "教育", "識字", "國際合作"], indicators.literacy, [1975, 1980, 1990, 2000], [s("世界", [65.42, 67.76, 74.63, 81.12])]),
  dataset("regional-pox-east-asia", "hs-topic-5", "東亞及太平洋地區呈報天花病例（1930–1977）", ["東亞", "天花", "衞生", "國際合作"], indicators.regionalSmallpox, smallpoxYears, [eastAsiaSmallpox]),
  dataset("regional-pox-comparison", "hs-topic-5", "東亞及南亞呈報天花病例（1930–1977）", ["東亞", "南亞", "天花", "衞生", "國際合作"], indicators.regionalSmallpox, smallpoxYears, [eastAsiaSmallpox, southAsiaSmallpox]),
  dataset("regional-pox-europe", "hs-topic-5", "歐洲及中亞呈報天花病例（1930–1977）", ["歐洲", "天花", "衞生", "國際合作"], indicators.regionalSmallpox, smallpoxYears, [europeSmallpox]),
  dataset("regional-pox-south-asia", "hs-topic-5", "南亞呈報天花病例（1930–1977）", ["南亞", "天花", "衞生", "國際合作"], indicators.regionalSmallpox, smallpoxYears, [southAsiaSmallpox]),
  dataset("regional-pox-africa", "hs-topic-5", "撒哈拉以南非洲呈報天花病例（1930–1977）", ["非洲", "天花", "衞生", "國際合作"], indicators.regionalSmallpox, smallpoxYears, [africaSmallpox]),
  dataset("phone-hk", "hs-topic-1", "香港固定電話訂用數（1960–2000）", ["香港", "戰後", "通訊", "科技", "社會"], indicators.telephone, phoneYears, [hkPhone]),
  dataset("phone-hk-jp", "hs-topic-1", "香港與日本固定電話訂用數（1960–2000）", ["香港", "日本", "通訊", "科技"], indicators.telephone, phoneYears, [hkPhone, jpPhone]),
  dataset("phone-cn", "hs-topic-2", "中國固定電話訂用數（1980–2000）", ["中國", "改革開放", "通訊", "科技"], indicators.telephone, [1980, 1990, 2000], [s("中國", [2140700, 6850300, 144829000])]),
  dataset("phone-jp", "hs-topic-3", "日本固定電話訂用數（1960–2000）", ["日本", "戰後", "通訊", "科技", "社會"], indicators.telephone, phoneYears, [jpPhone]),
  dataset("phone-us-jp", "hs-topic-5", "美國與日本固定電話訂用數（1960–2000）", ["美國", "日本", "通訊", "科技", "國際聯繫"], indicators.telephone, phoneYears, [usPhone, jpPhone]),
  dataset("phone-uk", "hs-topic-5", "英國固定電話訂用數（1960–2000）", ["英國", "通訊", "科技", "國際聯繫"], indicators.telephone, phoneYears, [ukPhone]),
  dataset("trade-volume-crisis", "hs-topic-4", "兩次大戰之間世界貨物貿易量指數", ["世界", "一戰", "大蕭條", "貿易", "經濟危機"], indicators.tradeVolume, tradeCrisisYears, [tradeCrisis]),
  dataset("trade-volume-depression", "hs-topic-4", "大蕭條期間世界貨物貿易量指數", ["世界", "大蕭條", "經濟危機", "貿易"], indicators.tradeVolume, [1929, 1930, 1932, 1933, 1938], [s("世界", [55.49539, 51.591923, 40.005356, 39.77289, 47.820866])]),
  dataset("trade-volume-postwar", "hs-topic-5", "戰後世界貨物貿易量指數（1950–1990）", ["世界", "戰後重建", "貿易", "全球化", "經濟合作"], indicators.tradeVolume, tradePostwarYears, [tradePostwar]),
  dataset("trade-volume-long", "hs-topic-5", "世界貨物貿易量指數（1913–1990）", ["世界", "大蕭條", "戰後", "貿易", "經濟合作"], indicators.tradeVolume, [1913, 1929, 1938, 1950, 1970, 1990], [s("世界", [41.833237, 55.49539, 47.820866, 50.022854, 238.20407, 582.59235])]),
  dataset("steel-cn", "hs-topic-2", "中國粗鋼產量（1970–2000）", ["中國", "工業", "現代化", "改革開放"], indicators.steel, steelYears, [cnSteel]),
  dataset("steel-cn-jp", "hs-topic-2", "中日粗鋼產量（1970–2000）", ["中國", "日本", "工業", "現代化"], indicators.steel, steelYears, [cnSteel, jpSteel]),
  dataset("steel-jp", "hs-topic-3", "日本粗鋼產量（1970–2000）", ["日本", "工業", "經濟增長", "戰後"], indicators.steel, steelYears, [jpSteel]),
  dataset("steel-jp-us", "hs-topic-3", "日美粗鋼產量（1970–2000）", ["日本", "美國", "工業", "經濟"], indicators.steel, steelYears, [jpSteel, usSteel]),
  dataset("steel-war-world", "hs-topic-4", "二戰前後世界粗鋼產量（1943–1970）", ["世界", "二戰", "戰後", "工業", "重建"], indicators.steel, worldSteelWarYears, [worldSteelWar]),
  dataset("steel-war-us", "hs-topic-4", "美國粗鋼產量（1970–2000）", ["美國", "冷戰", "工業", "經濟"], indicators.steel, steelYears, [usSteel]),
  dataset("steel-coop-world", "hs-topic-5", "戰後世界粗鋼產量（1950–1990）", ["世界", "戰後", "工業", "經濟重建"], indicators.steel, electricityPostwarYears, [worldSteelPostwar]),
  dataset("steel-coop-fr-uk", "hs-topic-5", "法英粗鋼產量（1970–2000）", ["法國", "英國", "工業", "歐洲", "經濟"], indicators.steel, steelYears, [frSteel, ukSteel]),
  dataset("steel-coop-fr", "hs-topic-5", "法國粗鋼產量（1970–2000）", ["法國", "工業", "歐洲", "經濟"], indicators.steel, steelYears, [frSteel]),
  dataset("steel-coop-uk", "hs-topic-5", "英國粗鋼產量（1970–2000）", ["英國", "工業", "歐洲", "經濟"], indicators.steel, steelYears, [ukSteel]),
  dataset("electricity-war-world", "hs-topic-4", "兩次大戰前後世界發電量估算（1920–1950）", ["世界", "一戰", "二戰", "工業", "能源"], indicators.electricity, electricityWarYears, [worldElectricityWar]),
  dataset("electricity-war-uk", "hs-topic-4", "兩次大戰前後英國發電量估算（1920–1950）", ["英國", "一戰", "二戰", "工業", "能源"], indicators.electricity, electricityWarYears, [ukElectricityWar]),
  dataset("electricity-coop-world", "hs-topic-5", "戰後世界發電量估算（1950–1990）", ["世界", "戰後", "能源", "資源", "環境"], indicators.electricity, electricityPostwarYears, [worldElectricityPostwar]),
  dataset("electricity-coop-uk", "hs-topic-5", "戰後英國發電量估算（1950–1990）", ["英國", "戰後", "能源", "資源", "經濟"], indicators.electricity, electricityPostwarYears, [ukElectricityPostwar]),
  dataset("electricity-coop-compare", "hs-topic-5", "戰後世界及英國發電量估算（1950–1990）", ["世界", "英國", "能源", "資源", "環境"], indicators.electricity, electricityPostwarYears, [worldElectricityPostwar, ukElectricityPostwar]),
  dataset("tourism-hk", "hs-topic-1", "香港境外過夜旅客入境人次（1995–2000）", ["香港", "國際城市", "旅遊", "服務業"], indicators.tourism, touristYears, [hkTourists]),
  dataset("tourism-cn", "hs-topic-2", "中國境外過夜旅客入境人次（1995–2000）", ["中國", "改革開放", "旅遊", "國際聯繫"], indicators.tourism, touristYears, [cnTourists]),
  dataset("tourism-hk-cn", "hs-topic-1", "香港及中國境外過夜旅客入境人次（1995–2000）", ["香港", "中國", "旅遊", "國際城市"], indicators.tourism, touristYears, [hkTourists, cnTourists]),
  dataset("electricity-cn-late", "hs-topic-2", "中國發電量（1990–2000）", ["中國", "工業", "改革開放", "能源"], indicators.electricity, lateElectricityYears, [cnElectricity]),
  dataset("electricity-cn-jp-late", "hs-topic-2", "中日發電量（1990–2000）", ["中國", "日本", "經濟", "能源"], indicators.electricity, lateElectricityYears, [cnElectricity, jpElectricity]),
  dataset("electricity-jp-late", "hs-topic-3", "日本發電量（1990–2000）", ["日本", "戰後", "經濟", "能源"], indicators.electricity, lateElectricityYears, [jpElectricity]),
  dataset("electricity-jp-us-late", "hs-topic-3", "日美發電量（1990–2000）", ["日本", "美國", "經濟", "能源"], indicators.electricity, lateElectricityYears, [jpElectricity, usElectricity]),
  dataset("electricity-us-late", "hs-topic-4", "美國發電量（1990–2000）", ["美國", "冷戰後", "經濟", "能源"], indicators.electricity, lateElectricityYears, [usElectricity]),
  dataset("electricity-fr-late", "hs-topic-5", "法國發電量（1990–2000）", ["法國", "歐洲", "能源", "環境"], indicators.electricity, lateElectricityYears, [frElectricity]),
  dataset("electricity-de-late", "hs-topic-5", "德國發電量（1990–2000）", ["德國", "歐洲", "能源", "環境"], indicators.electricity, lateElectricityYears, [deElectricity]),
  dataset("electricity-fr-de-late", "hs-topic-5", "法德發電量（1990–2000）", ["法國", "德國", "歐洲", "能源"], indicators.electricity, lateElectricityYears, [frElectricity, deElectricity]),
  dataset("tourism-fr", "hs-topic-5", "法國境外過夜旅客入境人次（1995–2000）", ["法國", "旅遊", "國際聯繫", "經濟"], indicators.tourism, touristYears, [frTourists]),
  dataset("tourism-uk", "hs-topic-5", "英國境外過夜旅客入境人次（1995–2000）", ["英國", "旅遊", "國際聯繫", "經濟"], indicators.tourism, touristYears, [ukTourists]),
  dataset("tourism-us", "hs-topic-5", "美國境外過夜旅客入境人次（1995–2000）", ["美國", "旅遊", "國際聯繫", "經濟"], indicators.tourism, touristYears, [usTourists]),
  dataset("tourism-fr-uk", "hs-topic-5", "法國及英國境外過夜旅客入境人次（1995–2000）", ["法國", "英國", "歐洲", "旅遊"], indicators.tourism, touristYears, [frTourists, ukTourists]),
  dataset("tourism-hk-us", "hs-topic-1", "香港及美國境外過夜旅客入境人次（1995–2000）", ["香港", "美國", "旅遊", "國際城市"], indicators.tourism, touristYears, [hkTourists, usTourists]),
  dataset("tourism-cn-us", "hs-topic-2", "中國及美國境外過夜旅客入境人次（1995–2000）", ["中國", "美國", "旅遊", "國際聯繫"], indicators.tourism, touristYears, [cnTourists, usTourists]),
];
