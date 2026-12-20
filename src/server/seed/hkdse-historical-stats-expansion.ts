/**
 * HKDSE 高中歷史科經驗證歷史統計數據庫擴充（第二階段，共 100 組）。
 *
 * 設計原則：
 *   - 全部數據均來自世界銀行《世界發展指標》、聯合國／國際組織公開統計、各國官方統計、
 *     教育局《多角度看軍事史》冊子及 Maddison Project Database 等可追溯來源；
 *   - 每組均附 provenance、sourceUrl（如適用）、sourceNote（口徑與局限）、historicalContextNote
 *     及 suggestedQuestionAngles，供 AI 生成 DBQ 時優先採用並保留統計口徑，避免虛構數字；
 *   - 由 `hkdse-historical-stats.ts` 匯入並與既有數據集合併（不重複既有 id）。
 */
import type {
  DbqChartType,
  DbqSourceChart,
  DbqSourceTable,
} from "@/lib/dbq-types";
import type { VerifiedHistoricalStatDataset } from "./hkdse-historical-stats";

interface ExpansionSeriesInput {
  name: string;
  values: number[];
  header?: string;
}

interface ExpansionDatasetInput {
  id: string;
  topicId: string;
  title: string;
  provenance: string;
  sourceUrl?: string;
  sourceNote: string;
  yearRange: string;
  chartType: DbqChartType;
  unit: string;
  keywords: string[];
  categories: string[];
  series: ExpansionSeriesInput[];
  rowHeader?: string;
  historicalContextNote: string;
  suggestedQuestionAngles: string[];
}

function defineExpansionDataset(input: ExpansionDatasetInput): VerifiedHistoricalStatDataset {
  const rowHeader = input.rowHeader ?? "年份";
  const headers = [
    rowHeader,
    ...input.series.map((item) => item.header ?? `${item.name}（${input.unit}）`),
  ];
  const rows = input.categories.map((category, index) => [
    category,
    ...input.series.map((item) => String(item.values[index])),
  ]);
  const tableData: DbqSourceTable = { headers, rows };
  const chartData: DbqSourceChart = {
    chartType: input.chartType,
    title: input.title,
    unit: input.unit,
    categories: input.categories,
    series: input.series.map((item) => ({ name: item.name, values: item.values })),
  };
  return {
    id: input.id,
    topicId: input.topicId,
    title: input.title,
    provenance: input.provenance,
    ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    sourceNote: input.sourceNote,
    yearRange: input.yearRange,
    preferredChartType: input.chartType,
    unit: input.unit,
    keywords: input.keywords,
    tableData,
    chartData,
    historicalContextNote: input.historicalContextNote,
    suggestedQuestionAngles: input.suggestedQuestionAngles,
  };
}

const EXPANSION_STAT_INPUTS: ExpansionDatasetInput[] = [
  {
    "id": "stat-exp-hk-age-structure-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港人口年齡結構（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.0014.TO.ZS",
    "sourceNote": "數字為世界銀行按聯合國《世界人口展望》整理之人口年齡結構百分比（0–14 歲、15–64 歲、65 歲及以上）；各組經四捨五入，總和可能略偏離 100%；不反映人口絕對數量。",
    "yearRange": "1961–1996",
    "chartType": "stacked-bar",
    "unit": "%",
    "keywords": [
      "香港",
      "人口",
      "年齡結構",
      "人口老化",
      "戰後",
      "嬰兒潮",
      "社會"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "0–14 歲",
        "values": [
          42.2,
          35.8,
          24.8,
          20.8,
          18.5
        ]
      },
      {
        "name": "15–64 歲",
        "values": [
          55,
          59.7,
          68.6,
          70.3,
          71.2
        ]
      },
      {
        "name": "65 歲及以上",
        "values": [
          2.8,
          4.5,
          6.6,
          8.9,
          10.3
        ]
      }
    ],
    "historicalContextNote": "1961 至 1996 年間香港 0–14 歲人口比重由逾四成降至不足兩成，15–64 歲勞動年齡人口長期維持約七成，反映戰後嬰兒潮過去、生育率下降及人口老化初現。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年香港人口年齡結構的變化，並指出 65 歲及以上人口比重的升幅",
      "配合所知，分析人口結構轉變對香港勞動力供應、社會福利及教育規劃的影響"
    ]
  },
  {
    "id": "stat-exp-hk-birth-death-rate-1960-1996",
    "topicId": "hs-topic-1",
    "title": "香港粗出生率與粗死亡率（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.CBRT.IN",
    "sourceNote": "粗出生率及粗死亡率為每千人每年活產／死亡數，按世界銀行／聯合國人口估計；受年齡結構影響，不能單憑數字判定醫療水平或生活質素。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "每千人",
    "keywords": [
      "香港",
      "出生率",
      "死亡率",
      "人口轉變",
      "醫療",
      "社會",
      "家庭計劃"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "粗出生率",
        "values": [
          36.3,
          20,
          17,
          12,
          9.9
        ]
      },
      {
        "name": "粗死亡率",
        "values": [
          6.5,
          5.1,
          5,
          5.2,
          5
        ]
      }
    ],
    "historicalContextNote": "香港粗出生率由 1960 年約 35 降至 1996 年不足 10，粗死亡率長期維持低水平，顯示香港在戰後數十年間完成人口轉變，並逐步進入低生育社會。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年香港出生率與死亡率的變化趨勢",
      "配合所知，說明戰後香港家庭計劃、教育普及與女性就業如何影響生育率下降"
    ]
  },
  {
    "id": "stat-exp-hk-population-growth-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.GROW",
    "sourceNote": "人口年增長率包括自然增長及淨遷移；世界銀行數字按年中人口估算；香港的增長率受戰後移民、難民流入及人口回流影響；1996 年數字顯著上升，可能受人口普查及估算修訂影響；不能單憑增長率區分自然增長與遷移。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "人口增長",
      "移民",
      "難民",
      "都市化",
      "戰後"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "人口年增長率",
        "values": [
          2.34,
          2.16,
          2.35,
          0.83,
          4.44
        ]
      }
    ],
    "historicalContextNote": "香港人口增長率在 1961 至 1981 年間大致維持約 2%，1991 年放緩至不足 1%，1996 年數字則顯著上升（可能與人口估計修訂及人口普查有關）；增長率受出生率、移民及人口估計修訂共同影響，並非平穩上升。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年香港人口增長率的波動，並指出增長最快與最慢的時期",
      "配合所知，解釋戰後香港人口增長的主要來源及其對都市規劃的挑戰"
    ]
  },
  {
    "id": "stat-exp-hk-population-density-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港人口密度（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/EN.POP.DNST",
    "sourceNote": "人口密度為年中人口除以土地面積（每平方公里人數），按世界銀行資料；不包括水域，亦不反映可居住地比例、樓宇密度或實際居住擠迫程度。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "人／平方公里",
    "keywords": [
      "香港",
      "人口密度",
      "都市化",
      "土地",
      "新市鎮",
      "填海"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "人口密度",
        "values": [
          3106,
          3966,
          5183,
          5810,
          6129
        ]
      }
    ],
    "historicalContextNote": "香港人口密度由 1961 年每平方公里約 3,000 人升至 1996 年逾 6,000 人，反映人口增長與土地有限，也解釋新市鎮、填海及高密度公營房屋的發展背景。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年香港人口密度的上升趨勢",
      "配合所知，討論人口密度上升如何推動香港的新市鎮、填海及公共房屋政策"
    ]
  },
  {
    "id": "stat-exp-hk-capital-formation-1960-1996",
    "topicId": "hs-topic-1",
    "title": "香港資本形成總額佔 GDP 比重（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NE.GDI.TOTL.ZS",
    "sourceNote": "資本形成總額（前稱國內投資總額）佔 GDP 比重，反映固定資本投資及存貨變動；按世界銀行國民收入統計定義，不區分公共與私人投資。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "投資",
      "資本形成",
      "工業化",
      "基建",
      "經濟發展"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "資本形成總額佔 GDP",
        "values": [
          27.7,
          20.4,
          34.9,
          27.2,
          31.8
        ]
      }
    ],
    "historicalContextNote": "香港資本形成佔 GDP 比重多在約兩成至三成半之間，支持 1960–1980 年代製造業擴張、港口及新市鎮基建；1990 年代後投資結構逐步轉向服務業及房地產。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年香港資本形成佔 GDP 比重的變化",
      "配合所知，說明外來投資與本地基建投資如何促進香港工業化及經濟轉型"
    ]
  },
  {
    "id": "stat-exp-hk-education-expenditure-1971-1996",
    "topicId": "hs-topic-1",
    "title": "香港政府教育開支佔 GDP 比重（1971–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.XPD.TOTL.GD.ZS",
    "sourceNote": "政府教育開支佔 GDP 比重，按世界銀行／UNESCO 定義；不同年份及統計範圍（是否包括資本開支、私人教育）可能不同；不能單憑比重判定教育質素。",
    "yearRange": "1971–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "教育",
      "教育開支",
      "普及教育",
      "社會",
      "人力資本"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "教育開支佔 GDP",
        "values": [
          2.4,
          2.4,
          2.2,
          2.6,
          2.5,
          2.7
        ]
      }
    ],
    "historicalContextNote": "香港政府教育開支佔 GDP 比重在 1970–1990 年代大致維持 2%–3%，同期推行九年免費教育及擴展高等教育，反映政府對人力資本投資的重視。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1996 年香港教育開支佔 GDP 比重的變化",
      "配合所知，評估香港教育擴展對經濟轉型及社會流動的影響與局限"
    ]
  },
  {
    "id": "stat-exp-hk-secondary-enrollment-gross-1971-1996",
    "topicId": "hs-topic-1",
    "title": "香港中學毛入學率（1971–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.SEC.ENRR",
    "sourceNote": "中學毛入學率為中學在校生相對官方中學學齡人口的百分比，可能超過 100%；不反映教育質素、課程內容或輟學情況。",
    "yearRange": "1971–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "教育",
      "中學",
      "九年免費教育",
      "升學",
      "社會"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1985",
      "1988",
      "1996"
    ],
    "series": [
      {
        "name": "中學毛入學率",
        "values": [
          35.1,
          43.5,
          61.4,
          71.8,
          75.8,
          77.7
        ]
      }
    ],
    "historicalContextNote": "香港中學毛入學率由 1971 年約 35% 升至 1996 年約 78%，與 1978 年推行九年免費教育及中學學位擴展密切相關。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1996 年香港中學毛入學率的升幅",
      "配合所知，說明九年免費教育如何改變香港的教育機會與社會流動"
    ]
  },
  {
    "id": "stat-exp-hk-tertiary-enrollment-gross-1971-1994",
    "topicId": "hs-topic-1",
    "title": "香港高等教育毛入學率（1971–1994）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.TER.ENRR",
    "sourceNote": "高等教育毛入學率為大專及以上在校生相對適齡人口的百分比；世界銀行數據在 1985–1991 年從缺，圖列年份並非連續；各地入學年齡及課程定義不同。",
    "yearRange": "1971–1994",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "高等教育",
      "大學",
      "專上教育",
      "人力資本",
      "經濟轉型"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1984",
      "1992",
      "1994"
    ],
    "series": [
      {
        "name": "高等教育毛入學率",
        "values": [
          7.3,
          8.4,
          9.6,
          12.4,
          19.6,
          21.4
        ]
      }
    ],
    "historicalContextNote": "香港高等教育毛入學率由 1971 年約 7% 升至 1994 年逾 21%，反映 1980–1990 年代大專院校擴展及經濟轉向高增值服務業對高學歷人才的需求。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1994 年香港高等教育毛入學率的變化",
      "配合所知，分析香港高等教育擴展與經濟轉型之間的關係"
    ]
  },
  {
    "id": "stat-exp-hk-physicians-1960-1995",
    "topicId": "hs-topic-1",
    "title": "香港每千人口醫生數目（1960–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.MED.PHYS.ZS",
    "sourceNote": "每千人口醫生數目，按世界銀行／世界衞生組織定義；部分年份為估計，未反映醫生分布、專科比例或醫療質素。",
    "yearRange": "1960–1995",
    "chartType": "bar",
    "unit": "每千人",
    "keywords": [
      "香港",
      "醫療",
      "醫生",
      "公共衞生",
      "社會",
      "生活水平"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1986",
      "1995"
    ],
    "series": [
      {
        "name": "每千人口醫生數目",
        "values": [
          0.33,
          0.66,
          0.83,
          0.93,
          1.32
        ],
        "header": "每千人口醫生數目"
      }
    ],
    "historicalContextNote": "香港每千人口醫生數目由 1960 年約 0.33 增至 1995 年約 1.32，反映戰後公共醫療體系、醫學院培訓及生活水平改善，惟醫生分布及專科資源仍不均。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1995 年香港每千人口醫生數目的變化",
      "配合所知，評估香港公共醫療發展對人口健康及社會穩定的貢獻與局限"
    ]
  },
  {
    "id": "stat-exp-hk-mobile-subscriptions-1984-1996",
    "topicId": "hs-topic-1",
    "title": "香港流動電話用戶數目（1984–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IT.CEL.SETS",
    "sourceNote": "流動電話用戶數目為向營運商訂用流動電話服務的帳戶數（萬戶），同一人可擁有多個帳戶；不直接等同使用人數或普及率。",
    "yearRange": "1984–1996",
    "chartType": "line",
    "unit": "萬戶",
    "keywords": [
      "香港",
      "電訊",
      "流動電話",
      "科技",
      "服務業",
      "國際城市"
    ],
    "categories": [
      "1984",
      "1986",
      "1988",
      "1990",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "流動電話用戶",
        "values": [
          0.1,
          1,
          5.1,
          13.4,
          23.3,
          48.5,
          136.2
        ]
      }
    ],
    "historicalContextNote": "香港流動電話用戶由 1984 年僅約 0.1 萬戶激增至 1996 年約 136 萬戶，反映電訊市場開放、經濟服務化及香港作為國際城市的資訊需求。",
    "suggestedQuestionAngles": [
      "描述 1984 至 1996 年香港流動電話用戶的增長趨勢",
      "配合所知，說明電訊基建發展如何鞏固香港國際金融及貿易中心的地位"
    ]
  },
  {
    "id": "stat-exp-hk-exchange-rate-1961-1996",
    "topicId": "hs-topic-1",
    "title": "港元兌美元官方匯率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
    "sourceNote": "官方匯率為港元兌 1 美元的年度平均匯率（世界銀行）；1983 年 10 月起香港實行聯繫匯率制度，此前為浮動匯率，實際市場匯率可能與官方數字略有差異。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "港元兌 1 美元",
    "keywords": [
      "香港",
      "匯率",
      "聯繫匯率",
      "金融",
      "國際金融中心",
      "1983"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1983",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "港元兌 1 美元",
        "values": [
          5.71,
          5.98,
          5.59,
          7.27,
          7.79,
          7.79,
          7.73
        ],
        "header": "港元兌 1 美元"
      }
    ],
    "historicalContextNote": "港元兌美元匯率在 1970 年代浮動並一度大幅波動，1983 年香港實行聯繫匯率制度後穩定於約 7.8 港元兌 1 美元，有助穩定金融及貿易環境。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年港元兌美元匯率的變化，並指出 1983 年的轉折",
      "配合所知，分析聯繫匯率制度對香港國際金融中心地位的影響"
    ]
  },
  {
    "id": "stat-exp-hk-gdp-nominal-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港名義本地生產總值（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
    "sourceNote": "名義 GDP 以當年美元計（十億美元），受匯率及物價變動影響；不能直接等同實際經濟增長或人均生活水平。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "十億美元",
    "keywords": [
      "香港",
      "GDP",
      "經濟增長",
      "工業化",
      "金融中心",
      "總量"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "名義 GDP",
        "values": [
          1.4,
          4.5,
          31.1,
          89,
          159.7
        ]
      }
    ],
    "historicalContextNote": "香港名義 GDP 由 1961 年約 1.4 十億美元增至 1996 年約 159.7 十億美元，反映出口導向工業化及 1980 年代後金融、貿易服務業的高速擴張，惟部分增幅受物價及匯率影響。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年香港名義 GDP 的增長趨勢",
      "配合所知，解釋戰後香港經濟由轉口港發展為國際金融中心的階段與條件"
    ]
  },
  {
    "id": "stat-exp-hk-fdi-gdp-share-1970-1996",
    "topicId": "hs-topic-1",
    "title": "香港外商直接投資淨流入佔 GDP 比重（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
    "sourceNote": "外商直接投資淨流入佔 GDP 比重，按國際收支平衡表定義；負值代表淨流出或撤資；不反映投資來源、產業或質素。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "外商投資",
      "FDI",
      "開放經濟",
      "金融",
      "國際城市"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "FDI 淨流入佔 GDP",
        "values": [
          1.31,
          3.76,
          2.46,
          -0.75,
          4.26,
          6.55
        ]
      }
    ],
    "historicalContextNote": "香港外商直接投資淨流入佔 GDP 比重波動較大，1987 年及 1990 年代初期顯著上升，與內地改革開放後香港作為外資進入門戶的角色有關；1985 年出現淨流出。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年香港外商直接投資淨流入佔 GDP 比重的波動",
      "配合所知，分析香港在中國改革開放中作為外資橋樑的角色及風險"
    ]
  },
  {
    "id": "stat-exp-hk-life-expectancy-sex-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港男女出生時預期壽命（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.LE00.FE.IN",
    "sourceNote": "出生時預期壽命按世界銀行／聯合國人口估計；反映當年死亡率模式，不代表個人實際壽命；不同估計方法可能略有差異。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "歲",
    "keywords": [
      "香港",
      "預期壽命",
      "醫療",
      "公共衞生",
      "社會",
      "生活水平"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "女性",
        "values": [
          70.2,
          75.3,
          78.5,
          80.7,
          82.7
        ]
      },
      {
        "name": "男性",
        "values": [
          62.8,
          67.8,
          72.3,
          75.2,
          76.7
        ]
      }
    ],
    "historicalContextNote": "香港男女預期壽命由 1961 年約 63–70 歲升至 1996 年約 77–83 歲，反映公共衞生、醫療服務、營養及居住環境的持續改善；女性預期壽命持續高於男性。",
    "suggestedQuestionAngles": [
      "比較 1961 至 1996 年香港男性與女性預期壽命的變化",
      "配合所知，說明戰後香港公共衞生與經濟發展如何提升市民健康水平"
    ]
  },
  {
    "id": "stat-exp-hk-population-1941-1945",
    "topicId": "hs-topic-1",
    "title": "日治時期香港人口銳減（1941–1945）",
    "provenance": "整理自香港日治時期歷史人口估計（香港政府統計處及歷史研究）",
    "sourceNote": "1941 年香港人口約 163.9 萬，1945 年約 60 萬；數字為歷史估計，反映日治時期人口外流、強制遣返及死亡，不同研究可能略有差異。",
    "yearRange": "1941–1945",
    "chartType": "bar",
    "unit": "人",
    "keywords": [
      "香港",
      "日治時期",
      "人口",
      "三年零八個月",
      "移民",
      "戰後"
    ],
    "categories": [
      "1941",
      "1945"
    ],
    "series": [
      {
        "name": "估計人口",
        "values": [
          1639000,
          600000
        ]
      }
    ],
    "historicalContextNote": "1941 年 12 月日軍佔領香港後，因糧食短缺、強制遣返及社會動盪，人口由約 163.9 萬大幅降至 1945 年的約 60 萬；戰後人口回流及內地移民令香港人口迅速回升。",
    "suggestedQuestionAngles": [
      "根據數據描述 1941 至 1945 年香港人口的變化，並解釋其歷史背景",
      "配合所知，評估日治時期對戰後香港社會結構及人口政策的影響"
    ]
  },
  {
    "id": "stat-exp-hk-1941-battle-strength",
    "topicId": "hs-topic-1",
    "title": "香港保衛戰交戰兵力估計（1941 年 12 月）",
    "provenance": "整理自香港保衛戰公開歷史研究（含香港記憶及日方戰鬥序列）",
    "sourceNote": "日軍兵力約 26,928 人為日方戰鬥序列數字，另有香港記憶等估計逾 40,000 人；英聯邦守軍約 14,564 人（另有約 10,976–14,000 人之說）。各項為估計，不同研究差異大；戰事歷時約 18 日，日軍官方稱陣亡 675 人、受傷 2,079 人，守軍傷亡失蹤估計由約 1,500 至近 2,700 人不等。",
    "yearRange": "1941",
    "chartType": "horizontal-bar",
    "unit": "人",
    "keywords": [
      "香港",
      "香港保衛戰",
      "日治時期",
      "1941",
      "太平洋戰爭",
      "軍事"
    ],
    "categories": [
      "日軍",
      "英聯邦守軍"
    ],
    "rowHeader": "交戰方",
    "series": [
      {
        "name": "估計兵力",
        "values": [
          26928,
          14564
        ]
      }
    ],
    "historicalContextNote": "1941 年 12 月 8 日日軍進攻香港，英聯邦守軍包括英軍、印度兵、加拿大部隊及香港義勇防衛軍；經過約 18 日戰鬥，香港於聖誕節投降，展開三年零八個月的日治時期。",
    "suggestedQuestionAngles": [
      "比較交戰雙方估計兵力，並說明數字差異如何影響對香港保衛戰成敗的評估",
      "配合所知，分析香港在 1941 年迅速失守的原因及對日治時期香港社會的影響"
    ]
  },
  {
    "id": "stat-exp-cn-age-structure-1960-1996",
    "topicId": "hs-topic-2",
    "title": "中國人口年齡結構（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.0014.TO.ZS",
    "sourceNote": "數字為世界銀行按聯合國《世界人口展望》整理之人口年齡結構百分比；各組經四捨五入，總和可能略偏離 100%；不反映人口絕對數量。",
    "yearRange": "1960–1996",
    "chartType": "stacked-bar",
    "unit": "%",
    "keywords": [
      "中國",
      "人口",
      "年齡結構",
      "計劃生育",
      "一孩政策",
      "改革開放",
      "社會"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "0–14 歲",
        "values": [
          40.3,
          40.8,
          36.1,
          28.8,
          27
        ]
      },
      {
        "name": "15–64 歲",
        "values": [
          55.7,
          55.5,
          59.5,
          65.9,
          66.8
        ]
      },
      {
        "name": "65 歲及以上",
        "values": [
          4,
          3.7,
          4.4,
          5.3,
          6.2
        ]
      }
    ],
    "historicalContextNote": "中國 0–14 歲人口比重由 1960 年約四成降至 1996 年約 26%，15–64 歲勞動年齡人口比重上升，反映建國後人口轉變及 1970 年代末推行計劃生育的影響。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年中國人口年齡結構的變化",
      "配合所知，分析計劃生育政策與經濟改革對中國人口結構及勞動力的影響"
    ]
  },
  {
    "id": "stat-exp-cn-birth-death-rate-1960-1996",
    "topicId": "hs-topic-2",
    "title": "中國粗出生率與粗死亡率（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.CBRT.IN",
    "sourceNote": "粗出生率及粗死亡率為每千人每年活產／死亡數，按世界銀行／聯合國人口估計；1960 年前後數字受大躍進及經濟困難時期影響，估計不確定性較高。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "每千人",
    "keywords": [
      "中國",
      "出生率",
      "死亡率",
      "大躍進",
      "計劃生育",
      "人口轉變",
      "社會"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "粗出生率",
        "values": [
          20.9,
          33.4,
          18.2,
          21.1,
          17
        ]
      },
      {
        "name": "粗死亡率",
        "values": [
          25.4,
          7.6,
          6.3,
          6.7,
          6.6
        ]
      }
    ],
    "historicalContextNote": "數據顯示 1960 年死亡率異常偏高，與大躍進後的經濟困難及饑荒有關；其後死亡率降至低位，出生率亦因計劃生育及社會變遷而顯著下降。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年中國出生率與死亡率的變化，並指出 1960 年的異常情況",
      "配合所知，解釋計劃生育政策如何影響中國人口增長及社會結構"
    ]
  },
  {
    "id": "stat-exp-cn-population-growth-1961-1996",
    "topicId": "hs-topic-2",
    "title": "中國人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.GROW",
    "sourceNote": "人口年增長率包括自然增長及淨遷移，按世界銀行年中人口估算；1961 年出現負增長，反映大躍進後經濟困難時期的饑荒與人口損失；歷史人口估計存在不確定性。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "人口增長",
      "計劃生育",
      "改革開放",
      "社會"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "人口年增長率",
        "values": [
          -1.02,
          2.75,
          1.28,
          1.36,
          1.05
        ]
      }
    ],
    "historicalContextNote": "中國人口增長率在 1961 年因經濟困難出現負增長，其後回復至 2% 以上；1970 年代推行計劃生育後逐步回落至 1980 年代約 1.3%，1990 年代維持約 1%。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年中國人口增長率的變化趨勢",
      "配合所知，評價計劃生育政策在控制人口增長方面的成效與社會代價"
    ]
  },
  {
    "id": "stat-exp-cn-urban-growth-1961-1996",
    "topicId": "hs-topic-2",
    "title": "中國城鎮人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.URB.GROW",
    "sourceNote": "城鎮人口年增長率按聯合國各地區城鎮定義估算；中國的城鎮定義及戶籍制度隨時代改變，不同統計口徑可能導致差異。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "城鎮化",
      "都市化",
      "戶籍制度",
      "改革開放",
      "社會"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "城鎮人口年增長率",
        "values": [
          -3.33,
          2.06,
          5.15,
          4.17,
          5.89
        ]
      }
    ],
    "historicalContextNote": "中國城鎮人口增長率在 1960 年代受經濟調整及上山下鄉運動影響而放緩，1978 年改革開放後隨鄉鎮企業及沿海城市發展而加快。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年中國城鎮人口增長率的變化",
      "配合所知，說明改革開放政策如何推動中國城鎮化及其社會影響"
    ]
  },
  {
    "id": "stat-exp-cn-capital-formation-1960-1996",
    "topicId": "hs-topic-2",
    "title": "中國資本形成總額佔 GDP 比重（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NE.GDI.TOTL.ZS",
    "sourceNote": "資本形成總額（前稱國內投資總額）佔 GDP 比重，按世界銀行國民收入統計定義；不區分公共與私人投資，亦不反映投資效率。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "投資",
      "資本形成",
      "一五計劃",
      "大躍進",
      "改革開放",
      "經濟"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "資本形成總額佔 GDP",
        "values": [
          39.5,
          32.8,
          34.5,
          34.1,
          37.8
        ]
      }
    ],
    "historicalContextNote": "中國資本形成佔 GDP 比重長期偏高，反映計劃經濟下重工業優先投資及改革開放後基建與外資投資熱潮；高投資率亦可能帶來重複建設及產能過剩問題。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年中國資本形成佔 GDP 比重的變化",
      "配合所知，評價高投資率對中國經濟現代化的貢獻與局限"
    ]
  },
  {
    "id": "stat-exp-cn-education-expenditure-1971-1996",
    "topicId": "hs-topic-2",
    "title": "中國教育開支佔 GDP 比重（1971–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.XPD.TOTL.GD.ZS",
    "sourceNote": "政府教育開支佔 GDP 比重，按世界銀行／UNESCO 定義；不同年份統計範圍可能不同；不能單憑比重判定教育質素或資源分配公平程度。",
    "yearRange": "1971–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "教育",
      "教育開支",
      "文革",
      "改革開放",
      "人力資本"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1985",
      "1992",
      "1996"
    ],
    "series": [
      {
        "name": "教育開支佔 GDP",
        "values": [
          1.39,
          1.71,
          1.91,
          2,
          1.65,
          1.84
        ]
      }
    ],
    "historicalContextNote": "中國教育開支佔 GDP 比重在 1970–1990 年代長期低於 3%，反映文革後教育重建及改革開放初期財力有限，教育資源亦存在城鄉差距。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1996 年中國教育開支佔 GDP 比重的變化",
      "配合所知，討論中國教育政策在文革後如何影響現代化人才培育"
    ]
  },
  {
    "id": "stat-exp-cn-secondary-enrollment-gross-1970-1996",
    "topicId": "hs-topic-2",
    "title": "中國中學毛入學率（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.SEC.ENRR",
    "sourceNote": "中學毛入學率為中學在校生相對官方中學學齡人口的百分比，可能超過 100%；不反映教育質素、課程內容或城鄉入學差距。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "教育",
      "中學",
      "文革",
      "改革開放",
      "現代化"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "中學毛入學率",
        "values": [
          25.7,
          57.6,
          40.3,
          31.3,
          39,
          52.3
        ]
      }
    ],
    "historicalContextNote": "中國中學毛入學率在 1970 年代一度上升，文革後因教育秩序恢復及學制調整而回落，1980 年代後隨改革開放及普及九年義務教育而穩步回升。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年中國中學毛入學率的變化，並指出 1970 年代後的轉折",
      "配合所知，評價文革及改革開放時期中國中等教育發展的成就與局限"
    ]
  },
  {
    "id": "stat-exp-cn-tertiary-enrollment-gross-1970-1996",
    "topicId": "hs-topic-2",
    "title": "中國高等教育毛入學率（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.TER.ENRR",
    "sourceNote": "高等教育毛入學率為大專及以上在校生相對適齡人口的百分比；各地入學年齡及課程定義不同；不反映教育質素或畢業生就業情況。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "高等教育",
      "大學",
      "文革",
      "高考",
      "改革開放",
      "人力資本"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "高等教育毛入學率",
        "values": [
          0.13,
          0.45,
          1.28,
          2.2,
          3,
          5.28
        ]
      }
    ],
    "historicalContextNote": "中國高等教育毛入學率在 1970 年僅約 0.13%，文革期間大學停止正常招生；1977 年恢復高考後逐步回升，但 1996 年仍不足 6%，反映高等教育仍屬精英化階段。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年中國高等教育毛入學率的變化",
      "配合所知，分析恢復高考及改革開放對中國人才培育和現代化的意義"
    ]
  },
  {
    "id": "stat-exp-cn-physicians-1965-1995",
    "topicId": "hs-topic-2",
    "title": "中國每千人口醫生數目（1965–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.MED.PHYS.ZS",
    "sourceNote": "每千人口醫生數目，按世界銀行／世界衞生組織定義；部分年份為估計，未反映醫生分布、赤腳醫生制度或醫療質素。",
    "yearRange": "1965–1995",
    "chartType": "bar",
    "unit": "每千人",
    "keywords": [
      "中國",
      "醫療",
      "醫生",
      "赤腳醫生",
      "公共衞生",
      "社會"
    ],
    "categories": [
      "1965",
      "1970",
      "1975",
      "1986",
      "1995"
    ],
    "series": [
      {
        "name": "每千人口醫生數目",
        "values": [
          1.07,
          0.86,
          0.96,
          1.35,
          1.19
        ],
        "header": "每千人口醫生數目"
      }
    ],
    "historicalContextNote": "中國每千人口醫生數目在 1960–1970 年代約 0.9–1.1 人，文革期間赤腳醫生在農村扮演重要角色；改革開放後正規醫生數目逐步回升，但城鄉醫療資源差距仍然顯著。",
    "suggestedQuestionAngles": [
      "描述 1965 至 1995 年中國每千人口醫生數目的變化",
      "配合所知，評估毛澤東時代與改革開放後中國醫療體系發展的成就與局限"
    ]
  },
  {
    "id": "stat-exp-cn-cereal-yield-1961-1996",
    "topicId": "hs-topic-2",
    "title": "中國穀物單位面積產量（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/AG.YLD.CREL.KG",
    "sourceNote": "穀物單產按每公頃公斤計，按世界銀行／聯合國糧農組織定義；不同作物組合、氣候及耕作技術會影響數值，不能單憑產量判定農業現代化程度。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "公斤／公頃",
    "keywords": [
      "中國",
      "農業",
      "糧食",
      "單位產量",
      "技術",
      "改革開放",
      "現代化"
    ],
    "categories": [
      "1961",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "穀物單產",
        "values": [
          1193,
          2128,
          2937,
          4307,
          4892
        ]
      }
    ],
    "historicalContextNote": "中國穀物單產由 1961 年每公頃約 1,193 公斤增至 1996 年約 4,892 公斤，反映水利、化肥、良種及家庭聯產承包責任制等技術與制度因素的綜合作用。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年中國穀物單位面積產量的增長",
      "配合所知，分析農業技術與制度改革對中國糧食供應及現代化的貢獻"
    ]
  },
  {
    "id": "stat-exp-cn-mobile-subscriptions-1987-1996",
    "topicId": "hs-topic-2",
    "title": "中國流動電話用戶數目（1987–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IT.CEL.SETS",
    "sourceNote": "流動電話用戶數目為向營運商訂用流動電話服務的帳戶數（萬戶），同一人可擁有多個帳戶；不直接等同使用人數或普及率。",
    "yearRange": "1987–1996",
    "chartType": "line",
    "unit": "萬戶",
    "keywords": [
      "中國",
      "電訊",
      "流動電話",
      "改革開放",
      "科技",
      "現代化"
    ],
    "categories": [
      "1987",
      "1989",
      "1991",
      "1993",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "流動電話用戶",
        "values": [
          0.1,
          1,
          4.8,
          63.8,
          362.9,
          685.3
        ]
      }
    ],
    "historicalContextNote": "中國流動電話用戶由 1987 年僅 0.07 萬戶激增至 1996 年約 685 萬戶，反映改革開放後電訊基建迅速擴張及城市居民收入上升。",
    "suggestedQuestionAngles": [
      "描述 1987 至 1996 年中國流動電話用戶的爆發式增長",
      "配合所知，說明電訊及基建發展對中國改革開放與區域經濟的影響"
    ]
  },
  {
    "id": "stat-exp-cn-exchange-rate-1978-1996",
    "topicId": "hs-topic-2",
    "title": "人民幣兌美元官方匯率（1978–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
    "sourceNote": "官方匯率為人民幣兌 1 美元的年度平均匯率（世界銀行）；1994 年匯率並軌前後制度不同，實際市場匯率及外匯調劑價可能與官方數字有差異。",
    "yearRange": "1978–1996",
    "chartType": "line",
    "unit": "人民幣兌 1 美元",
    "keywords": [
      "中國",
      "匯率",
      "改革開放",
      "經濟特區",
      "外資",
      "出口"
    ],
    "categories": [
      "1978",
      "1980",
      "1985",
      "1990",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "人民幣兌 1 美元",
        "values": [
          1.68,
          1.5,
          2.94,
          4.78,
          8.62,
          8.31
        ],
        "header": "人民幣兌 1 美元"
      }
    ],
    "historicalContextNote": "人民幣兌美元官方匯率由 1978 年約 1.68 貶至 1996 年約 8.31，反映改革開放後逐步放寬外匯管制、鼓勵出口及吸引外資的政策取向。",
    "suggestedQuestionAngles": [
      "描述 1978 至 1996 年人民幣兌美元匯率的變化",
      "配合所知，分析匯率貶值對中國出口貿易及外資流入的影響"
    ]
  },
  {
    "id": "stat-exp-cn-fdi-gdp-share-1982-1996",
    "topicId": "hs-topic-2",
    "title": "中國外商直接投資淨流入佔 GDP 比重（1982–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
    "sourceNote": "外商直接投資淨流入佔 GDP 比重，按國際收支平衡表定義；不反映投資來源、產業或質素；早期數字受統計制度及匯率制度影響。",
    "yearRange": "1982–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "外商投資",
      "FDI",
      "經濟特區",
      "改革開放",
      "外資"
    ],
    "categories": [
      "1982",
      "1985",
      "1988",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "FDI 淨流入佔 GDP",
        "values": [
          0.21,
          0.54,
          1.02,
          2.6,
          5.96,
          4.63
        ]
      }
    ],
    "historicalContextNote": "中國外商直接投資淨流入佔 GDP 比重由 1982 年約 0.21% 升至 1994 年約 5.96%，反映 1992 年鄧小平南方談話後外資大規模進入，成為改革開放的重要推動力。",
    "suggestedQuestionAngles": [
      "描述 1982 至 1996 年中國外商直接投資佔 GDP 比重的變化",
      "配合所知，評價外資在中國改革開放及現代化進程中的角色"
    ]
  },
  {
    "id": "stat-exp-cn-gdp-nominal-1980-1996",
    "topicId": "hs-topic-2",
    "title": "中國名義國內生產總值（1980–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
    "sourceNote": "名義 GDP 以當年美元計（十億美元），受匯率及物價變動影響；不能直接等同實際經濟增長或人均水平。",
    "yearRange": "1980–1996",
    "chartType": "line",
    "unit": "十億美元",
    "keywords": [
      "中國",
      "GDP",
      "改革開放",
      "經濟增長",
      "現代化"
    ],
    "categories": [
      "1980",
      "1985",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "名義 GDP",
        "values": [
          191.5,
          310.1,
          361.6,
          738.2,
          868.5
        ]
      }
    ],
    "historicalContextNote": "中國名義 GDP 由 1980 年約 191 十億美元增至 1996 年約 869 十億美元，反映改革開放後經濟高速增長，但部分增幅受人民幣貶值及通脹影響。",
    "suggestedQuestionAngles": [
      "描述 1980 至 1996 年中國名義 GDP 的增長趨勢",
      "配合所知，分析經濟特區及市場化改革對中國經濟起飛的作用"
    ]
  },
  {
    "id": "stat-exp-cn-life-expectancy-sex-1960-1996",
    "topicId": "hs-topic-2",
    "title": "中國男女出生時預期壽命（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.LE00.FE.IN",
    "sourceNote": "出生時預期壽命按世界銀行／聯合國人口估計；反映當年死亡率模式，不代表個人實際壽命；1960 年前後估計受經濟困難時期影響，不確定性較高。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "歲",
    "keywords": [
      "中國",
      "預期壽命",
      "公共衞生",
      "社會",
      "大躍進",
      "改革開放"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "女性",
        "values": [
          34.9,
          58.8,
          66.5,
          70.6,
          73.5
        ]
      },
      {
        "name": "男性",
        "values": [
          32.2,
          54.9,
          62.1,
          65.9,
          68.3
        ]
      }
    ],
    "historicalContextNote": "中國男女預期壽命由 1960 年約 32–35 歲大幅提升至 1996 年約 68–74 歲，反映建國後基本醫療、公共衞生、營養及經濟改善，但 1960 年前後的估計受歷史因素影響。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年中國男性與女性預期壽命的變化",
      "配合所知，討論毛澤東時代與改革開放後中國公共衞生發展的成就與挑戰"
    ]
  },
  {
    "id": "stat-exp-cn-patents-residents-1985-1995",
    "topicId": "hs-topic-2",
    "title": "中國居民專利申請數目（1985–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IP.PAT.RESD",
    "sourceNote": "居民專利申請數目按世界知識產權組織（WIPO）定義；不同國家專利制度、申請費用及保護範圍差異會影響數字；不反映專利質素或商業化程度。",
    "yearRange": "1985–1995",
    "chartType": "bar",
    "unit": "件",
    "keywords": [
      "中國",
      "科技",
      "專利",
      "知識產權",
      "改革開放",
      "現代化"
    ],
    "categories": [
      "1985",
      "1988",
      "1990",
      "1992",
      "1995"
    ],
    "series": [
      {
        "name": "居民專利申請",
        "values": [
          4065,
          4780,
          5832,
          10022,
          10011
        ]
      }
    ],
    "historicalContextNote": "中國居民專利申請數目由 1985 年 4,065 件增至 1995 年一萬餘件，反映專利制度建立及科技人力增加，但相對日本、美國仍屬起步階段。",
    "suggestedQuestionAngles": [
      "描述 1985 至 1995 年中國居民專利申請數目的變化",
      "配合所知，評估中國在改革開放初期科技發展的成就與局限"
    ]
  },
  {
    "id": "stat-exp-cn-gini-1981-1996",
    "topicId": "hs-topic-2",
    "title": "中國收入堅尼系數（1981–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SI.POV.GINI",
    "sourceNote": "堅尼系數為世界銀行貧窮與不平等資料庫的估計值（0＝完全平等，100＝完全不平等）；不同年份的調查方法、住戶定義及覆蓋範圍可能不同；不能單憑系數判定生活水平。",
    "yearRange": "1981–1996",
    "chartType": "line",
    "unit": "指數（0–100）",
    "keywords": [
      "中國",
      "收入差距",
      "堅尼系數",
      "改革開放",
      "社會",
      "經濟轉型"
    ],
    "categories": [
      "1981",
      "1984",
      "1987",
      "1990",
      "1993",
      "1996"
    ],
    "series": [
      {
        "name": "堅尼系數",
        "values": [
          28.2,
          27.1,
          29.3,
          32.2,
          33.8,
          35.2
        ],
        "header": "堅尼系數"
      }
    ],
    "historicalContextNote": "中國堅尼系數由 1981 年約 28.2 升至 1996 年約 35.2，反映改革開放後城鄉及地區收入差距擴大，與「讓一部分人先富起來」的政策取向及市場化改革有關。",
    "suggestedQuestionAngles": [
      "描述 1981 至 1996 年中國堅尼系數的變化趨勢",
      "配合所知，討論改革開放帶來經濟增長的同時如何影響社會公平"
    ]
  },
  {
    "id": "stat-exp-cn-urban-rural-income-1978-1998",
    "topicId": "hs-topic-2",
    "title": "中國城鎮與農村居民人均收入（1978–1998）",
    "provenance": "中國國家統計局年度統計資料（城鎮居民人均可支配收入、農村居民人均純收入）",
    "sourceUrl": "https://www.stats.gov.cn/english/Statisticaldata/yearlydata/YB2000e/J03E.htm",
    "sourceNote": "城鎮居民為人均可支配收入，農村居民為人均純收入，單位為當年人民幣元；兩者統計定義不同，未經物價調整；不能直接視為相同生活水平。",
    "yearRange": "1978–1998",
    "chartType": "line",
    "unit": "元",
    "keywords": [
      "中國",
      "改革開放",
      "城鄉差距",
      "收入",
      "農村",
      "城市",
      "現代化"
    ],
    "categories": [
      "1978",
      "1980",
      "1985",
      "1990",
      "1995",
      "1998"
    ],
    "series": [
      {
        "name": "城鎮居民人均可支配收入",
        "values": [
          343.4,
          477.6,
          739.1,
          1510.2,
          4283,
          5425.1
        ]
      },
      {
        "name": "農村居民人均純收入",
        "values": [
          133.6,
          191.3,
          397.6,
          686.3,
          1577.7,
          2162
        ]
      }
    ],
    "historicalContextNote": "1978 至 1998 年城鄉居民收入均大幅上升，但城鎮收入增長更快，城鄉收入比由 1978 年約 2.57 倍升至 1995 年約 2.71 倍，反映改革開放後城鄉發展差距擴大。",
    "suggestedQuestionAngles": [
      "比較 1978 至 1998 年中國城鎮與農村居民人均收入的變化",
      "配合所知，分析家庭聯產承包責任制及城市改革對城鄉收入差距的影響"
    ]
  },
  {
    "id": "stat-exp-cn-world-gdp-share-1820-1990",
    "topicId": "hs-topic-2",
    "title": "中國、日本、美國及歐洲主要國家佔世界 GDP 比重（1820–1990）",
    "provenance": "Maddison Project Database 2023（經 Our World in Data 整理）",
    "sourceUrl": "https://ourworldindata.org/grapher/gdp-maddison-project-database",
    "sourceNote": "數字按購買力平價及 2011 年國際元估算，為歷史經濟估算而非當年名義 GDP；1990 年後國界及統計方法變化較大；各國份額不等於軍事或綜合國力。",
    "yearRange": "1820–1990",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "中國",
      "日本",
      "美國",
      "英國",
      "德國",
      "法國",
      "世界經濟",
      "現代化",
      "比較"
    ],
    "categories": [
      "1820",
      "1870",
      "1900",
      "1950",
      "1970",
      "1990"
    ],
    "series": [
      {
        "name": "中國",
        "values": [
          28.6,
          17.2,
          11.1,
          5.2,
          5.2,
          7.9
        ]
      },
      {
        "name": "日本",
        "values": [
          3.5,
          2.8,
          2.7,
          3,
          7.4,
          8.6
        ]
      },
      {
        "name": "美國",
        "values": [
          2.3,
          9.8,
          17.5,
          27.4,
          22.4,
          21.5
        ]
      },
      {
        "name": "英國",
        "values": [
          6,
          9.3,
          8.9,
          6.6,
          4.4,
          3.5
        ]
      },
      {
        "name": "德國",
        "values": [
          4.3,
          5.9,
          7.4,
          5,
          6.1,
          4.7
        ]
      },
      {
        "name": "法國",
        "values": [
          4.8,
          5.9,
          5.3,
          4.2,
          4.3,
          3.8
        ]
      }
    ],
    "historicalContextNote": "數據顯示 19 世紀中國佔世界 GDP 份額由 1820 年約 28.6% 持續下跌，至 1950 年僅約 5.2%；日本及美國則在工業化後顯著上升；改革開放後中國份額至 1990 年回升至約 7.9%。",
    "suggestedQuestionAngles": [
      "描述 1820 至 1990 年中國佔世界 GDP 份額的變化，並與日本、美國比較",
      "配合所知，分析 19 至 20 世紀中國經濟相對衰落與其後改革開放復興的原因"
    ]
  },
  {
    "id": "stat-exp-cn-jp-uk-us-gdp-per-capita-1820-1950",
    "topicId": "hs-topic-2",
    "title": "中國、日本、英國及美國長期人均產出估算（1820–1950）",
    "provenance": "Maddison Project Database 2023（經 Our World in Data 整理）",
    "sourceUrl": "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database",
    "sourceNote": "數字為按購買力及物價調整之歷史估算（2011 年國際元），並非當年名義收入；人均產出亦不反映收入分配；1930–1950 年受戰爭及統計限制，估算不確定性較高。",
    "yearRange": "1820–1950",
    "chartType": "line",
    "unit": "2011 年國際元",
    "keywords": [
      "中國",
      "日本",
      "英國",
      "美國",
      "人均產出",
      "工業化",
      "現代化",
      "比較"
    ],
    "categories": [
      "1820",
      "1850",
      "1870",
      "1900",
      "1930",
      "1950"
    ],
    "series": [
      {
        "name": "中國",
        "values": [
          882,
          858,
          945,
          972,
          1012,
          799
        ]
      },
      {
        "name": "日本",
        "values": [
          1317,
          1436,
          1580,
          2123,
          3334,
          3062
        ]
      },
      {
        "name": "英國",
        "values": [
          3306,
          4332,
          5829,
          7594,
          8673,
          11061
        ]
      },
      {
        "name": "美國",
        "values": [
          2674,
          3632,
          4803,
          8038,
          10695,
          15240
        ]
      }
    ],
    "historicalContextNote": "1820 年中國人均產出與西歐差距有限，但工業革命後英國、美國及明治維新後的日本人均產出快速增長，中國則長期停滯；1950 年中國人均產出甚至低於 1820 年水平。",
    "suggestedQuestionAngles": [
      "比較 1820 至 1950 年中國、日本、英國及美國人均產出的變化",
      "配合所知，分析日本明治維新成功而中國現代化相對落後的制度與國際因素"
    ]
  },
  {
    "id": "stat-exp-jp-age-structure-1960-1996",
    "topicId": "hs-topic-3",
    "title": "日本人口年齡結構（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.0014.TO.ZS",
    "sourceNote": "數字為世界銀行按聯合國《世界人口展望》整理之人口年齡結構百分比；各組經四捨五入，總和可能略偏離 100%；不反映人口絕對數量。",
    "yearRange": "1960–1996",
    "chartType": "stacked-bar",
    "unit": "%",
    "keywords": [
      "日本",
      "人口",
      "年齡結構",
      "人口老化",
      "少子化",
      "戰後",
      "社會"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "0–14 歲",
        "values": [
          29.8,
          23.3,
          23.4,
          18,
          15.3
        ]
      },
      {
        "name": "15–64 歲",
        "values": [
          64.4,
          69.7,
          67.5,
          69.8,
          69.5
        ]
      },
      {
        "name": "65 歲及以上",
        "values": [
          5.7,
          7.1,
          9.1,
          12.2,
          15.2
        ]
      }
    ],
    "historicalContextNote": "日本 0–14 歲人口比重由 1960 年約 30% 降至 1996 年約 15%，65 歲及以上人口比重持續上升，反映戰後嬰兒潮結束、生育率下降及人口老化加劇。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年日本人口年齡結構的變化",
      "配合所知，分析人口老化對日本經濟增長、勞動力及社會福利的挑戰"
    ]
  },
  {
    "id": "stat-exp-jp-birth-death-rate-1960-1996",
    "topicId": "hs-topic-3",
    "title": "日本粗出生率與粗死亡率（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.CBRT.IN",
    "sourceNote": "粗出生率及粗死亡率為每千人每年活產／死亡數，按世界銀行／聯合國人口估計；受年齡結構影響，不能單憑數字判定醫療水平或生活質素。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "每千人",
    "keywords": [
      "日本",
      "出生率",
      "死亡率",
      "少子化",
      "人口老化",
      "戰後",
      "社會"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "粗出生率",
        "values": [
          17.2,
          18.8,
          13.6,
          10,
          9.7
        ]
      },
      {
        "name": "粗死亡率",
        "values": [
          7.6,
          6.9,
          6.2,
          6.7,
          7.2
        ]
      }
    ],
    "historicalContextNote": "日本粗出生率由 1960 年約 17 降至 1996 年不足 10，粗死亡率則因人口老化而略為回升；1990 年代日本已進入低生育及人口自然增長放緩階段。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年日本出生率與死亡率的變化",
      "配合所知，討論少子化及人口老化對戰後日本經濟社會的影響"
    ]
  },
  {
    "id": "stat-exp-jp-population-growth-1961-1996",
    "topicId": "hs-topic-3",
    "title": "日本人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.GROW",
    "sourceNote": "人口年增長率包括自然增長及淨遷移，按世界銀行年中人口估算；日本淨遷移影響相對較小；1970 年代初數字較高，可能受人口估計及沖繩返還等人口變動影響，不能單憑增長率區分自然增長與遷移。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "人口增長",
      "少子化",
      "戰後",
      "社會"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "人口年增長率",
        "values": [
          0.9,
          2.19,
          0.73,
          0.39,
          0.23
        ]
      }
    ],
    "historicalContextNote": "日本人口增長率由 1961 年約 0.9% 上升至 1971 年約 2.2%，其後逐步放緩至 1996 年約 0.23%，反映出生率下降及人口老化；1971 年數字可能受人口估計修訂及沖繩返還等變動影響。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年日本人口增長率的變化趨勢",
      "配合所知，分析人口增長放緩對日本經濟及社會政策的影響"
    ]
  },
  {
    "id": "stat-exp-jp-urban-growth-1961-1996",
    "topicId": "hs-topic-3",
    "title": "日本城鎮人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.URB.GROW",
    "sourceNote": "城鎮人口年增長率按聯合國各地區城鎮定義估算；日本城鎮定義及人口普查口徑可能隨時代改變，不同統計口徑可能導致差異。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "都市化",
      "城鎮人口",
      "經濟奇蹟",
      "戰後",
      "新幹線"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "城鎮人口年增長率",
        "values": [
          2.49,
          3.37,
          0.83,
          0.57,
          0.38
        ]
      }
    ],
    "historicalContextNote": "日本城鎮人口增長率在 1960 年代高速經濟增長期間較高，大量農村人口遷往東京、大阪等都市圈；1970 年代後增長放緩，進入成熟都市社會。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年日本城鎮人口增長率的變化",
      "配合所知，說明日本戰後經濟奇蹟與都市化之間的相互關係"
    ]
  },
  {
    "id": "stat-exp-jp-capital-formation-1970-1996",
    "topicId": "hs-topic-3",
    "title": "日本資本形成總額佔 GDP 比重（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NE.GDI.TOTL.ZS",
    "sourceNote": "資本形成總額（前稱國內投資總額）佔 GDP 比重，按世界銀行國民收入統計定義；不區分公共與私人投資，亦不反映投資效率。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "投資",
      "資本形成",
      "經濟奇蹟",
      "製造業",
      "科技",
      "戰後"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "資本形成總額佔 GDP",
        "values": [
          44.3,
          37.2,
          36.6,
          32.4,
          37.5,
          33.5
        ]
      }
    ],
    "historicalContextNote": "日本資本形成佔 GDP 比重長期約三成以上，反映高儲蓄率、企業設備投資及政府基建投入，是戰後高速增長的重要基礎；1990 年代泡沫經濟爆破後投資增長放緩。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年日本資本形成佔 GDP 比重的變化",
      "配合所知，分析高投資率及技術引進對日本經濟奇蹟的貢獻"
    ]
  },
  {
    "id": "stat-exp-jp-education-expenditure-1971-1995",
    "topicId": "hs-topic-3",
    "title": "日本教育開支佔 GDP 比重（1971–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.XPD.TOTL.GD.ZS",
    "sourceNote": "政府教育開支佔 GDP 比重，按世界銀行／UNESCO 定義；不同年份統計範圍可能不同；不能單憑比重判定教育質素或資源分配。",
    "yearRange": "1971–1995",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "教育",
      "教育開支",
      "人力資本",
      "經濟奇蹟",
      "社會"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1983",
      "1989",
      "1995"
    ],
    "series": [
      {
        "name": "教育開支佔 GDP",
        "values": [
          3.5,
          4.48,
          4.86,
          4.63,
          5.17,
          3.33
        ]
      }
    ],
    "historicalContextNote": "日本教育開支佔 GDP 比重由 1971 年約 3.5% 升至 1980 年代後期逾 5%，反映政府及家庭對教育的重視；教育普及與高質素勞動力被視為日本經濟奇蹟的重要因素。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1995 年日本教育開支佔 GDP 比重的變化",
      "配合所知，評價教育投資對日本戰後經濟及社會發展的貢獻"
    ]
  },
  {
    "id": "stat-exp-jp-secondary-enrollment-gross-1971-1996",
    "topicId": "hs-topic-3",
    "title": "日本中學毛入學率（1971–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.SEC.ENRR",
    "sourceNote": "中學毛入學率為中學在校生相對官方中學學齡人口的百分比，可能超過 100%；日本數字在 1990 年代超過 100% 反映部分超齡學生及統計定義，不表示所有適齡人口均在學。",
    "yearRange": "1971–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "教育",
      "中學",
      "升學率",
      "人力資本",
      "經濟奇蹟"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "中學毛入學率",
        "values": [
          88.2,
          92.5,
          96,
          92,
          94.8,
          103.7
        ]
      }
    ],
    "historicalContextNote": "日本中學毛入學率在 1971 年已達約 88%，1996 年超過 100%，反映戰後教育普及程度極高，為製造業及科技產業提供充足且具紀律的勞動力。",
    "suggestedQuestionAngles": [
      "描述 1971 至 1996 年日本中學毛入學率的變化",
      "配合所知，說明日本戰後教育制度如何支持經濟高速增長"
    ]
  },
  {
    "id": "stat-exp-jp-physicians-1960-1994",
    "topicId": "hs-topic-3",
    "title": "日本每千人口醫生數目（1960–1994）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.MED.PHYS.ZS",
    "sourceNote": "每千人口醫生數目，按世界銀行／世界衞生組織定義；部分年份為估計，未反映醫生分布、專科比例或醫療質素。",
    "yearRange": "1960–1994",
    "chartType": "bar",
    "unit": "每千人",
    "keywords": [
      "日本",
      "醫療",
      "醫生",
      "公共衞生",
      "社會",
      "生活水平"
    ],
    "categories": [
      "1960",
      "1970",
      "1981",
      "1990",
      "1994"
    ],
    "series": [
      {
        "name": "每千人口醫生數目",
        "values": [
          1,
          1.1,
          1.3,
          1.65,
          1.77
        ],
        "header": "每千人口醫生數目"
      }
    ],
    "historicalContextNote": "日本每千人口醫生數目由 1960 年約 1.0 增至 1994 年約 1.77，配合國民健康保險制度及公共衞生改善，日本人均預期壽命躍居世界前列。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1994 年日本每千人口醫生數目的變化",
      "配合所知，說明日本醫療及公共衞生制度對戰後社會發展的影響"
    ]
  },
  {
    "id": "stat-exp-jp-maternal-mortality-1985-1996",
    "topicId": "hs-topic-3",
    "title": "日本孕產婦死亡率（1985–1996，模型估計）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.STA.MMRT",
    "sourceNote": "孕產婦死亡率為每十萬活產的孕產婦死亡數，世界銀行採用模型估計；不同模型及數據來源可能得出不同數字。",
    "yearRange": "1985–1996",
    "chartType": "line",
    "unit": "每十萬活產",
    "keywords": [
      "日本",
      "醫療",
      "孕產婦",
      "公共衞生",
      "社會",
      "生活水平"
    ],
    "categories": [
      "1985",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "孕產婦死亡率",
        "values": [
          19,
          14,
          11,
          11
        ]
      }
    ],
    "historicalContextNote": "日本孕產婦死亡率由 1985 年每十萬活產 19 降至 1996 年 11，反映產科醫療、國民健康保險及產前檢查普及。",
    "suggestedQuestionAngles": [
      "描述 1985 至 1996 年日本孕產婦死亡率的變化",
      "配合所知，說明日本公共衞生及醫療制度如何改善母嬰健康"
    ]
  },
  {
    "id": "stat-exp-jp-cereal-yield-1961-1996",
    "topicId": "hs-topic-3",
    "title": "日本穀物單位面積產量（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/AG.YLD.CREL.KG",
    "sourceNote": "穀物單產按每公頃公斤計，按世界銀行／聯合國糧農組織定義；日本農業以稻米為主，不同作物組合及耕地面積減少會影響數字，不能單憑產量判定農業現代化程度。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "公斤／公頃",
    "keywords": [
      "日本",
      "農業",
      "糧食",
      "單位產量",
      "科技",
      "現代化",
      "經濟結構"
    ],
    "categories": [
      "1961",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "穀物單產",
        "values": [
          4174,
          5125,
          4843,
          5846,
          6155
        ]
      }
    ],
    "historicalContextNote": "日本穀物單產由 1961 年每公頃約 4,174 公斤增至 1996 年約 6,155 公斤，反映農業技術及機械化；農業就業人口持續下降，糧食自給率亦下降。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年日本穀物單位面積產量的變化",
      "配合所知，討論日本農業現代化與經濟結構轉型的關係"
    ]
  },
  {
    "id": "stat-exp-jp-mobile-subscriptions-1981-1996",
    "topicId": "hs-topic-3",
    "title": "日本流動電話用戶數目（1981–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IT.CEL.SETS",
    "sourceNote": "流動電話用戶數目為向營運商訂用流動電話服務的帳戶數（萬戶），同一人可擁有多個帳戶；不直接等同使用人數或普及率。",
    "yearRange": "1981–1996",
    "chartType": "line",
    "unit": "萬戶",
    "keywords": [
      "日本",
      "電訊",
      "流動電話",
      "科技",
      "服務業",
      "經濟奇蹟"
    ],
    "categories": [
      "1981",
      "1985",
      "1988",
      "1990",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "流動電話用戶",
        "values": [
          1.3,
          6.2,
          24.3,
          86.8,
          171.3,
          433.1,
          2690.7
        ]
      }
    ],
    "historicalContextNote": "日本流動電話用戶由 1981 年約 1.3 萬戶增至 1996 年約 2,691 萬戶，反映 1980–1990 年代日本科技產業及消費社會的迅速發展。",
    "suggestedQuestionAngles": [
      "描述 1981 至 1996 年日本流動電話用戶的增長趨勢",
      "配合所知，說明科技創新對日本經濟及社會生活的影響"
    ]
  },
  {
    "id": "stat-exp-jp-exchange-rate-1960-1996",
    "topicId": "hs-topic-3",
    "title": "日圓兌美元官方匯率（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
    "sourceNote": "官方匯率為日圓兌 1 美元的年度平均匯率（世界銀行）；1971 年前日本實行固定匯率，1985 年廣場協議後日圓大幅升值；實際市場匯率可能與官方數字略有差異。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "日圓兌 1 美元",
    "keywords": [
      "日本",
      "匯率",
      "廣場協議",
      "日圓升值",
      "出口",
      "貿易摩擦",
      "經濟"
    ],
    "categories": [
      "1960",
      "1970",
      "1971",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "日圓兌 1 美元",
        "values": [
          360,
          360,
          350.68,
          226.74,
          238.54,
          144.79,
          108.78
        ],
        "header": "日圓兌 1 美元"
      }
    ],
    "historicalContextNote": "日圓兌美元匯率由 1960 年代固定於 360 日圓，1971 年史密森協議後逐步升值，1985 年廣場協議後進一步大幅上升至 1996 年約 109 日圓，反映日本經濟實力及美日貿易摩擦。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年日圓兌美元匯率的變化",
      "配合所知，分析日圓升值對日本出口、對外投資及泡沫經濟的影響"
    ]
  },
  {
    "id": "stat-exp-jp-fdi-gdp-share-1970-1996",
    "topicId": "hs-topic-3",
    "title": "日本外商直接投資淨流入佔 GDP 比重（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
    "sourceNote": "外商直接投資淨流入佔 GDP 比重，按國際收支平衡表定義；日本的數字長期接近零，反映其對外資進入的限制及本土企業主導的經濟結構；不反映日本對外投資。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "日本",
      "外商投資",
      "FDI",
      "對外投資",
      "經濟結構",
      "市場開放"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "FDI 淨流入佔 GDP",
        "values": [
          0.04,
          0.04,
          0.02,
          0.04,
          0.06,
          0
        ]
      }
    ],
    "historicalContextNote": "日本外商直接投資淨流入佔 GDP 比重長期低於 0.1%，與歐美國家相比顯示日本市場對外資相對封閉；1990 年代後逐步開放，但外資進入規模仍有限。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年日本外商直接投資淨流入佔 GDP 比重的特徵",
      "配合所知，比較日本與香港、中國吸引外資的模式及原因"
    ]
  },
  {
    "id": "stat-exp-jp-gdp-nominal-1960-1996",
    "topicId": "hs-topic-3",
    "title": "日本名義國內生產總值（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
    "sourceNote": "名義 GDP 以當年美元計（十億美元），受匯率及物價變動影響；不能直接等同實際經濟增長或人均水平。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "十億美元",
    "keywords": [
      "日本",
      "GDP",
      "經濟奇蹟",
      "經濟大國",
      "戰後",
      "現代化"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "名義 GDP",
        "values": [
          48.4,
          221.8,
          1153.2,
          3253,
          5639.6,
          5021.4
        ]
      }
    ],
    "historicalContextNote": "日本名義 GDP 由 1960 年約 44 十億美元躍升至 1995 年逾 5,300 十億美元，反映戰後經濟奇蹟及日圓升值，令日本成為世界第二大經濟體。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年日本名義 GDP 的增長趨勢",
      "配合所知，分析促成日本戰後經濟奇蹟的內外因素及 1990 年代後的停滯"
    ]
  },
  {
    "id": "stat-exp-jp-life-expectancy-sex-1960-1996",
    "topicId": "hs-topic-3",
    "title": "日本男女出生時預期壽命（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.LE00.FE.IN",
    "sourceNote": "出生時預期壽命按世界銀行／聯合國人口估計；反映當年死亡率模式，不代表個人實際壽命；不同估計方法可能略有差異。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "歲",
    "keywords": [
      "日本",
      "預期壽命",
      "醫療",
      "公共衞生",
      "社會",
      "戰後"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "女性",
        "values": [
          70.2,
          74.7,
          78.8,
          81.9,
          83.6
        ]
      },
      {
        "name": "男性",
        "values": [
          65.3,
          69.3,
          73.4,
          75.9,
          77
        ]
      }
    ],
    "historicalContextNote": "日本男女預期壽命由 1960 年約 65–70 歲升至 1996 年約 77–84 歲，成為全球最長壽國家之一，反映經濟富裕、飲食改善、公共衞生及國民健康保險制度。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年日本男性與女性預期壽命的變化",
      "配合所知，說明日本公共衞生及經濟發展如何提升國民健康水平"
    ]
  },
  {
    "id": "stat-exp-jp-patents-residents-1980-1995",
    "topicId": "hs-topic-3",
    "title": "日本居民專利申請數目（1980–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IP.PAT.RESD",
    "sourceNote": "居民專利申請數目按世界知識產權組織（WIPO）定義；日本專利制度及申請費用與其他國家不同；數字反映技術創新活躍程度，但不代表專利質素或商業價值。",
    "yearRange": "1980–1995",
    "chartType": "bar",
    "unit": "件",
    "keywords": [
      "日本",
      "科技",
      "專利",
      "創新",
      "製造業",
      "經濟奇蹟",
      "產業升級"
    ],
    "categories": [
      "1980",
      "1985",
      "1990",
      "1995"
    ],
    "series": [
      {
        "name": "居民專利申請",
        "values": [
          165730,
          274373,
          333230,
          334612
        ]
      }
    ],
    "historicalContextNote": "日本居民專利申請由 1980 年約 16.6 萬件增至 1995 年約 33.5 萬件，長期居世界前列，反映日本企業重視研發及技術自主。",
    "suggestedQuestionAngles": [
      "描述 1980 至 1995 年日本居民專利申請數目的變化",
      "配合所知，說明科技研發對日本產業升級及國際競爭力的重要性"
    ]
  },
  {
    "id": "stat-exp-jp-air-passengers-1970-1996",
    "topicId": "hs-topic-3",
    "title": "日本航空客運量（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IS.AIR.PSGR",
    "sourceNote": "航空客運量為航空公司載運的乘客人次（百萬人次）；轉機乘客可能重複計算；不反映機場數量或航線網絡。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "百萬人次",
    "keywords": [
      "日本",
      "航空",
      "交通",
      "旅遊",
      "國際化",
      "經濟奇蹟"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "航空客運量",
        "values": [
          16.3,
          27.3,
          45.1,
          51.3,
          76.2,
          95.9
        ]
      }
    ],
    "historicalContextNote": "日本航空客運量由 1970 年約 33 百萬人次增至 1996 年逾 900 百萬人次，反映經濟富裕後商務及旅遊出行大增，亦帶動成田機場等國際航空樞紐發展。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年日本航空客運量的增長",
      "配合所知，說明日本經濟起飛及全球化如何促進航空與旅遊業發展"
    ]
  },
  {
    "id": "stat-exp-jp-gdp-per-capita-longrun-1870-1950",
    "topicId": "hs-topic-3",
    "title": "日本長期人均產出估算（1870–1950）",
    "provenance": "Maddison Project Database 2023（經 Our World in Data 整理）",
    "sourceUrl": "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database",
    "sourceNote": "數字為按購買力及物價調整之歷史估算（2011 年國際元），並非當年名義收入；人均產出亦不反映收入分配；戰前及戰時估算不確定性較高。",
    "yearRange": "1870–1950",
    "chartType": "line",
    "unit": "2011 年國際元",
    "keywords": [
      "日本",
      "明治維新",
      "工業化",
      "人均產出",
      "現代化",
      "戰爭",
      "經濟"
    ],
    "categories": [
      "1870",
      "1890",
      "1900",
      "1910",
      "1920",
      "1930",
      "1940",
      "1950"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          1580,
          1854,
          2123,
          2317,
          2974,
          3334,
          4882,
          3062
        ]
      }
    ],
    "historicalContextNote": "日本人均產出由 1870 年 1,580 國際元增至 1940 年 4,882 國際元，反映明治維新後工業化及教育普及的成效；二戰戰敗後 1950 年回落至 3,062 國際元。",
    "suggestedQuestionAngles": [
      "描述 1870 至 1950 年日本人均產出的階段性變化",
      "配合所知，評估明治維新及戰前工業化對日本現代化的貢獻與局限"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-density-1961-1996",
    "topicId": "hs-topic-1",
    "title": "香港、中國、日本及韓國人口密度比較（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/EN.POP.DNST",
    "sourceNote": "人口密度為年中人口除以土地面積（每平方公里人數），按世界銀行資料；不包括水域，亦不反映可居住地比例、樓宇密度或實際居住擠迫程度。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "人／平方公里",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "人口密度",
      "都市化",
      "比較"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "香港",
        "values": [
          3106,
          3966,
          5183,
          5810,
          6129
        ]
      },
      {
        "name": "韓國",
        "values": [
          267,
          341,
          401,
          449,
          472
        ]
      },
      {
        "name": "日本",
        "values": [
          256,
          288,
          321,
          340,
          345
        ]
      },
      {
        "name": "中國",
        "values": [
          70,
          90,
          106,
          123,
          130
        ]
      }
    ],
    "historicalContextNote": "香港人口密度遠高於中國、日本及韓國，1961 至 1996 年間由約 3,000 人升至逾 6,000 人每平方公里，反映香港土地有限及高密度都市發展模式。",
    "suggestedQuestionAngles": [
      "比較 1961 至 1996 年香港、中國、日本及韓國的人口密度",
      "配合所知，說明香港高人口密度如何影響其都市規劃及房屋政策"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-capital-formation-1970-1996",
    "topicId": "hs-topic-1",
    "title": "香港、中國、日本及韓國資本形成佔 GDP 比重比較（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NE.GDI.TOTL.ZS",
    "sourceNote": "資本形成總額佔 GDP 比重，按世界銀行國民收入統計定義；不區分公共與私人投資，亦不反映投資效率。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "投資",
      "資本形成",
      "比較",
      "經濟發展"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "香港",
        "values": [
          20.4,
          22.9,
          34.9,
          21.5,
          27.2,
          31.8
        ]
      },
      {
        "name": "中國",
        "values": [
          32.8,
          35,
          34.5,
          39,
          34.1,
          37.8
        ]
      },
      {
        "name": "日本",
        "values": [
          44.3,
          37.2,
          36.6,
          32.4,
          37.5,
          33.5
        ]
      },
      {
        "name": "韓國",
        "values": [
          26.4,
          28.9,
          34.5,
          33.2,
          40.2,
          39.7
        ]
      }
    ],
    "historicalContextNote": "中國及韓國在工業化階段維持較高的資本形成比率，日本亦長期逾三成；香港的比率相對較低且波動，反映其以服務業為主及私人投資主導的經濟結構。",
    "suggestedQuestionAngles": [
      "比較 1970 至 1996 年香港、中國、日本及韓國的資本形成佔 GDP 比重",
      "配合所知，分析不同經濟發展模式對投資率及經濟結構的影響"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-fdi-1985-1996",
    "topicId": "hs-topic-1",
    "title": "香港、中國、日本及韓國外商直接投資淨流入佔 GDP 比重比較（1985–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
    "sourceNote": "外商直接投資淨流入佔 GDP 比重，按國際收支平衡表定義；負值代表淨流出或撤資；不反映投資來源、產業或質素。",
    "yearRange": "1985–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "外商投資",
      "FDI",
      "開放經濟",
      "比較"
    ],
    "categories": [
      "1985",
      "1988",
      "1991",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "香港",
        "values": [
          -0.75,
          8.34,
          1.15,
          5.76,
          6.55
        ]
      },
      {
        "name": "中國",
        "values": [
          0.54,
          1.02,
          1.14,
          5.96,
          4.63
        ]
      },
      {
        "name": "日本",
        "values": [
          0.04,
          -0.02,
          0.03,
          0.02,
          0
        ]
      },
      {
        "name": "韓國",
        "values": [
          0.34,
          0.63,
          0.43,
          0.24,
          0.44
        ]
      }
    ],
    "historicalContextNote": "香港及中國在 1980–1990 年代吸引大量外商直接投資，香港於 1987 年及 1990 年代初期尤其顯著；日本的外資流入則長期接近零，顯示其經濟較依賴本土企業及對外投資。",
    "suggestedQuestionAngles": [
      "比較 1985 至 1996 年香港、中國、日本及韓國的外商直接投資佔 GDP 比重",
      "配合所知，解釋香港在中國改革開放中作為外資橋樑的角色"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-secondary-1971-1996",
    "topicId": "hs-topic-2",
    "title": "香港、中國及日本中學毛入學率比較（1971–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.SEC.ENRR",
    "sourceNote": "中學毛入學率為中學在校生相對官方中學學齡人口的百分比，可能超過 100%；各地教育制度及學齡定義不同；不反映教育質素。",
    "yearRange": "1971–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "教育",
      "中學",
      "人力資本",
      "比較"
    ],
    "categories": [
      "1971",
      "1975",
      "1980",
      "1985",
      "1988",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          88.2,
          92.5,
          96,
          92,
          93.1,
          103.7
        ]
      },
      {
        "name": "香港",
        "values": [
          35.1,
          43.5,
          61.4,
          71.8,
          75.8,
          77.7
        ]
      },
      {
        "name": "中國",
        "values": [
          34.3,
          57.6,
          40.3,
          31.3,
          37.2,
          52.3
        ]
      }
    ],
    "historicalContextNote": "1971 至 1996 年間日本中學毛入學率一直最高，香港亦快速提升，中國則因文革後教育調整而曾回落，1990 年代後逐步恢復。",
    "suggestedQuestionAngles": [
      "比較 1971 至 1996 年香港、中國及日本的中學毛入學率",
      "配合所知，分析教育普及程度與東亞經濟發展的關係"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-tertiary-1975-1994",
    "topicId": "hs-topic-3",
    "title": "香港、中國及日本高等教育毛入學率比較（1975–1994）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.TER.ENRR",
    "sourceNote": "高等教育毛入學率為大專及以上在校生相對適齡人口的百分比；各地入學年齡及課程定義不同；1994 年後部分地區數據從缺。",
    "yearRange": "1975–1994",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "高等教育",
      "大學",
      "人力資本",
      "比較"
    ],
    "categories": [
      "1975",
      "1980",
      "1984",
      "1992",
      "1994"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          25.1,
          30.7,
          30.1,
          28.8,
          38
        ]
      },
      {
        "name": "香港",
        "values": [
          8.4,
          9.6,
          12.4,
          19.6,
          21.4
        ]
      },
      {
        "name": "中國",
        "values": [
          0.4,
          1.3,
          1.9,
          2.8,
          3.8
        ]
      }
    ],
    "historicalContextNote": "1994 年日本高等教育毛入學率約 38%，遠高於香港的 21%及中國的 3.8%，反映三地經濟發展階段及人力資本投資的差距。",
    "suggestedQuestionAngles": [
      "比較 1975 至 1994 年香港、中國及日本的高等教育毛入學率",
      "配合所知，討論高等教育擴展對東亞經濟轉型及社會流動的影響"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-cereal-yield-1961-1996",
    "topicId": "hs-topic-2",
    "title": "中國、日本、韓國及世界穀物單位面積產量比較（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/AG.YLD.CREL.KG",
    "sourceNote": "穀物單產按每公頃公斤計，按世界銀行／聯合國糧農組織定義；不同作物組合、氣候及耕作技術會影響數值；世界數字為全球平均。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "公斤／公頃",
    "keywords": [
      "中國",
      "日本",
      "韓國",
      "世界",
      "農業",
      "糧食",
      "單位產量",
      "比較"
    ],
    "categories": [
      "1961",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          4174,
          5125,
          4843,
          5846,
          6155
        ]
      },
      {
        "name": "韓國",
        "values": [
          3197,
          3720,
          4056,
          5853,
          6403
        ]
      },
      {
        "name": "中國",
        "values": [
          1193,
          2128,
          2937,
          4307,
          4892
        ]
      },
      {
        "name": "世界",
        "values": [
          1422,
          1816,
          2297,
          2871,
          2922
        ]
      }
    ],
    "historicalContextNote": "1961 年日本穀物單產約為中國的 3.5 倍，至 1996 年中國單產大幅追近，反映綠色革命、化肥、水利及制度改革對農業生產力的影響。",
    "suggestedQuestionAngles": [
      "比較 1961 至 1996 年中國、日本、韓國及世界的穀物單位面積產量",
      "配合所知，分析農業技術與制度改革如何提升東亞糧食生產"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-maternal-mortality-1985-1996",
    "topicId": "hs-topic-3",
    "title": "中國、日本及韓國孕產婦死亡率比較（1985–1996，模型估計）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.STA.MMRT",
    "sourceNote": "孕產婦死亡率為每十萬活產的孕產婦死亡數，世界銀行採用模型估計；不同模型及數據來源可能得出不同數字；香港未列入此世界銀行系列。",
    "yearRange": "1985–1996",
    "chartType": "line",
    "unit": "每十萬活產",
    "keywords": [
      "中國",
      "日本",
      "韓國",
      "醫療",
      "孕產婦",
      "公共衞生",
      "比較"
    ],
    "categories": [
      "1985",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          19,
          14,
          11,
          11
        ]
      },
      {
        "name": "韓國",
        "values": [
          38,
          28,
          22,
          20
        ]
      },
      {
        "name": "中國",
        "values": [
          125,
          102,
          71,
          67
        ]
      }
    ],
    "historicalContextNote": "日本孕產婦死亡率長期最低，韓國及中國亦顯著下降；1996 年中國每十萬活產約 67 人，仍高於日本及韓國，反映醫療資源及城鄉差距。",
    "suggestedQuestionAngles": [
      "比較 1985 至 1996 年中國、日本及韓國的孕產婦死亡率",
      "配合所知，說明經濟發展及公共衞生制度如何影響母嬰健康"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-age65-1960-1996",
    "topicId": "hs-topic-3",
    "title": "香港、中國、日本及韓國 65 歲及以上人口比重比較（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.65UP.TO.ZS",
    "sourceNote": "數字為世界銀行按聯合國《世界人口展望》整理之 65 歲及以上人口百分比；各組經四捨五入；不反映人口絕對數量或撫養成本。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "人口老化",
      "人口結構",
      "比較"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          5.7,
          7.1,
          9.1,
          12.2,
          15.2
        ]
      },
      {
        "name": "香港",
        "values": [
          2.7,
          4.2,
          6.4,
          8.6,
          10.3
        ]
      },
      {
        "name": "韓國",
        "values": [
          3.1,
          3.4,
          3.8,
          4.9,
          6
        ]
      },
      {
        "name": "中國",
        "values": [
          4,
          3.7,
          4.4,
          5.3,
          6.2
        ]
      }
    ],
    "historicalContextNote": "日本 65 歲及以上人口比重由 1960 年約 5.7% 升至 1996 年約 15%，老化速度最快；中國、韓國及香港亦逐步上升，反映東亞人口轉變。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年香港、中國、日本及韓國的 65 歲及以上人口比重",
      "配合所知，討論人口老化對東亞經濟及社會政策的挑戰"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-patents-1985-1995",
    "topicId": "hs-topic-3",
    "title": "日本、中國、韓國及美國居民專利申請數目比較（1985–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IP.PAT.RESD",
    "sourceNote": "居民專利申請數目按世界知識產權組織（WIPO）定義；各國專利制度、申請費用及保護範圍不同；不反映專利質素或商業價值；中國數據由 1985 年起。",
    "yearRange": "1985–1995",
    "chartType": "line",
    "unit": "件",
    "keywords": [
      "日本",
      "中國",
      "韓國",
      "美國",
      "科技",
      "專利",
      "創新",
      "比較"
    ],
    "categories": [
      "1985",
      "1988",
      "1990",
      "1995"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          274373,
          308908,
          333230,
          334612
        ]
      },
      {
        "name": "美國",
        "values": [
          63673,
          75192,
          90643,
          123962
        ]
      },
      {
        "name": "韓國",
        "values": [
          2702,
          5696,
          9082,
          59228
        ]
      },
      {
        "name": "中國",
        "values": [
          4065,
          4780,
          5832,
          10011
        ]
      }
    ],
    "historicalContextNote": "日本居民專利申請數目長期遠高於中國及韓國，1995 年達約 33.5 萬件；韓國自 1980 年代起快速增長，中國則處於起步階段。",
    "suggestedQuestionAngles": [
      "比較 1980 至 1995 年日本、中國、韓國及美國的居民專利申請數目",
      "配合所知，分析科技研發能力與東亞經濟競爭力的關係"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-mobile-1990-1996",
    "topicId": "hs-topic-3",
    "title": "香港、中國、日本及韓國流動電話用戶比較（1990–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IT.CEL.SETS",
    "sourceNote": "流動電話用戶數目為向營運商訂用服務的帳戶數（萬戶），同一人可擁有多個帳戶；不直接等同使用人數或普及率。",
    "yearRange": "1990–1996",
    "chartType": "line",
    "unit": "萬戶",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "電訊",
      "科技",
      "流動電話",
      "比較"
    ],
    "categories": [
      "1990",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          86.8,
          171.3,
          433.1,
          2690.7
        ]
      },
      {
        "name": "韓國",
        "values": [
          8,
          27.2,
          96,
          318.1
        ]
      },
      {
        "name": "中國",
        "values": [
          1.8,
          17.7,
          156.8,
          685.3
        ]
      },
      {
        "name": "香港",
        "values": [
          13.4,
          23.3,
          48.5,
          136.2
        ]
      }
    ],
    "historicalContextNote": "1990 至 1996 年四地流動電話用戶均大幅增長，日本以龐大人口基數領先，香港及韓國人均普及速度較快，反映東亞電訊基建及消費升級。",
    "suggestedQuestionAngles": [
      "比較 1990 至 1996 年香港、中國、日本及韓國的流動電話用戶增長",
      "配合所知，說明電訊科技如何促進東亞地區的經濟及社會轉型"
    ]
  },
  {
    "id": "stat-exp-cmp-gdp-nominal-hk-cn-jp-1980-1996",
    "topicId": "hs-topic-1",
    "title": "香港、中國及日本名義 GDP 比較（1980–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
    "sourceNote": "名義 GDP 以當年美元計（十億美元），受匯率及物價變動影響；三地經濟規模差異大，不能直接比較人均水平或生活質素。",
    "yearRange": "1980–1996",
    "chartType": "line",
    "unit": "十億美元",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "GDP",
      "經濟規模",
      "比較",
      "經濟轉型"
    ],
    "categories": [
      "1980",
      "1985",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "日本",
        "values": [
          1153.2,
          1457.1,
          3253,
          5639.6,
          5021.4
        ]
      },
      {
        "name": "中國",
        "values": [
          191.5,
          310.1,
          361.6,
          738.2,
          868.5
        ]
      },
      {
        "name": "香港",
        "values": [
          28.9,
          35.7,
          76.9,
          144.7,
          159.7
        ]
      }
    ],
    "historicalContextNote": "1980 至 1996 年日本名義 GDP 遠高於中國及香港，但中國經濟規模增長迅速；香港作為小型開放經濟體，GDP 總量較小但人均水平高。",
    "suggestedQuestionAngles": [
      "比較 1980 至 1996 年香港、中國及日本名義 GDP 的變化",
      "配合所知，說明香港與內地經濟關係如何隨改革開放而轉變"
    ]
  },
  {
    "id": "stat-exp-cmp-east-asia-gdp-growth-1962-1996",
    "topicId": "hs-topic-3",
    "title": "香港、中國、日本及韓國實際 GDP 年均增長率（1962–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG",
    "sourceNote": "實際 GDP 年增長率按不變價計算，為世界銀行估計；不同國家統計方法及基期可能略有差異；單年數據受短期波動影響，1960 年代初中國數字受經濟困難時期影響。",
    "yearRange": "1962–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "香港",
      "中國",
      "日本",
      "韓國",
      "經濟增長",
      "經濟奇蹟",
      "比較"
    ],
    "categories": [
      "1962",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "中國",
        "values": [
          -5.58,
          7.06,
          5.11,
          9.38,
          9.97
        ]
      },
      {
        "name": "韓國",
        "values": [
          3.92,
          10.65,
          7.4,
          10.87,
          7.99
        ]
      },
      {
        "name": "日本",
        "values": [
          8.91,
          4.7,
          4.21,
          3.42,
          3.08
        ]
      },
      {
        "name": "香港",
        "values": [
          14.29,
          7.29,
          9.26,
          5.7,
          4.26
        ]
      }
    ],
    "historicalContextNote": "1960 至 1990 年代香港、韓國及日本均曾維持高速增長，但各時期及波動不同；中國在 1960 年代初出現負增長，其後改革開放時期增速加快。單年數據受短期波動影響，不宜單憑一年數字判斷長期趨勢。",
    "suggestedQuestionAngles": [
      "比較 1962 至 1996 年香港、中國、日本及韓國的實際 GDP 年增長率",
      "配合所知，分析東亞不同經濟體高速增長的條件及 1990 年代後的挑戰"
    ]
  },
  {
    "id": "stat-exp-wa-ww1-mobilization",
    "topicId": "hs-topic-4",
    "title": "第一次世界大戰主要參戰國軍事動員人數（1914–1918）",
    "provenance": "整理自第一次世界大戰公開歷史統計（各國動員總數約數）",
    "sourceNote": "數字為各國整個戰爭期間的軍事動員約數，不同歷史統計的定義及估計略有差異；動員人數不等於同時在戰場的兵力，亦不包括殖民地及輔助人員的全部。",
    "yearRange": "1914–1918",
    "chartType": "horizontal-bar",
    "unit": "萬人",
    "keywords": [
      "一戰",
      "第一次世界大戰",
      "動員",
      "總體戰",
      "俄國",
      "德國",
      "英國",
      "法國",
      "美國"
    ],
    "categories": [
      "俄國",
      "德國",
      "英國及帝國",
      "法國",
      "奧匈帝國",
      "意大利",
      "美國",
      "日本"
    ],
    "rowHeader": "國家",
    "series": [
      {
        "name": "動員人數",
        "values": [
          1200,
          1100,
          890,
          841,
          780,
          561,
          473,
          80
        ]
      }
    ],
    "historicalContextNote": "一戰期間主要參戰國動員兵力以百萬計，俄國、德國及英帝國均逾 800 萬人，反映工業化總體戰對人力資源的空前動員。",
    "suggestedQuestionAngles": [
      "比較一戰主要參戰國的動員人數，並指出動員規模最大的國家",
      "配合所知，說明總體戰如何影響參戰國的家庭、經濟及戰後社會"
    ]
  },
  {
    "id": "stat-exp-wa-ww2-tank-production-edb",
    "topicId": "hs-topic-4",
    "title": "二戰德國、美國及蘇聯坦克及自行火砲產量（EDB 冊子）",
    "provenance": "香港教育局《多角度看軍事史：經濟、醫學、國際法及其他》冊子",
    "sourceUrl": "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/pshe/references-and-resources/history/military_history/EDB_Military%20History%20CHI_%20FULL%20Booklet.pdf",
    "sourceNote": "教育局冊子所列約數：德國時段為 1939 年至 1945 年 5 月，美國為 1941 年 12 月至 1945 年 8 月；蘇聯產量 102,800 台，冊子只稱其『比美國稍早一些參加戰爭』，未列明統計起訖日期。三段時段不同，不能視為同期產量比較。",
    "yearRange": "1939–1945",
    "chartType": "bar",
    "unit": "輛／台",
    "keywords": [
      "第二次世界大戰",
      "二戰",
      "戰時生產",
      "軍事生產",
      "坦克",
      "德國",
      "美國",
      "蘇聯"
    ],
    "categories": [
      "德國（1939–1945 年 5 月）",
      "美國（1941 年 12 月–1945 年 8 月）",
      "蘇聯（冊子未列時段）"
    ],
    "rowHeader": "國家／統計時段",
    "series": [
      {
        "name": "坦克及自行火砲產量",
        "values": [
          46000,
          99000,
          102800
        ]
      }
    ],
    "historicalContextNote": "教育局冊子指出二戰是「生產戰爭」，美國及蘇聯的裝甲車輛產量遠超德國，反映同盟國工業動員能力及資源優勢；惟三國統計時段不同，不能簡單比較。",
    "suggestedQuestionAngles": [
      "比較二戰德國、美國及蘇聯的坦克及自行火砲產量，並指出數據局限",
      "配合所知，分析工業生產能力如何影響第二次世界大戰的結局"
    ]
  },
  {
    "id": "stat-exp-wa-ww2-ship-production-edb",
    "topicId": "hs-topic-4",
    "title": "二戰美國與日本遠洋艦隻建造量（EDB 冊子）",
    "provenance": "香港教育局《多角度看軍事史：經濟、醫學、國際法及其他》冊子",
    "sourceUrl": "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/pshe/references-and-resources/history/military_history/EDB_Military%20History%20CHI_%20FULL%20Booklet.pdf",
    "sourceNote": "教育局冊子所列：戰時美國造船廠生產 8,812 艘遠洋艦隻；日本由 1939 年 4 月起僅建造 589 艘。兩國統計時段及艦種定義可能不同，不能直接視為同期同類艦艇比較。",
    "yearRange": "1939–1945",
    "chartType": "bar",
    "unit": "艘",
    "keywords": [
      "第二次世界大戰",
      "二戰",
      "戰時生產",
      "造船",
      "海軍",
      "美國",
      "日本",
      "太平洋戰爭"
    ],
    "categories": [
      "美國",
      "日本（1939 年 4 月起）"
    ],
    "rowHeader": "國家",
    "series": [
      {
        "name": "遠洋艦隻建造量",
        "values": [
          8812,
          589
        ]
      }
    ],
    "historicalContextNote": "教育局冊子以美國與日本造船能力差距說明美國工業動員的壓倒性優勢；美國同時在太平洋作戰，其龐大運輸船隊支持盟軍全球補給。",
    "suggestedQuestionAngles": [
      "根據資料指出二戰美國與日本遠洋艦隻建造量的差距",
      "配合所知，分析美國工業實力如何影響太平洋戰爭的發展"
    ]
  },
  {
    "id": "stat-exp-wa-holocaust-camps-ushmm",
    "topicId": "hs-topic-4",
    "title": "納粹滅絕營估計死亡人數（二戰期間）",
    "provenance": "美國大屠殺紀念館（USHMM）及相關歷史研究估計",
    "sourceUrl": "https://encyclopedia.ushmm.org/content/en/article/killing-centers-an-overview",
    "sourceNote": "數字為歷史研究估計，並非精確記錄；奧斯威辛-比克瑙約 110 萬人，特雷布林卡約 925,000 人，貝爾澤茨約 434,508 人，索比堡至少 167,000 人，海烏姆諾約 156,000–172,000 人。各營死亡人數包括不同族裔受害者，統計方法及年份不一。",
    "yearRange": "1941–1945",
    "chartType": "bar",
    "unit": "人",
    "keywords": [
      "二戰",
      "大屠殺",
      "納粹",
      "種族滅絕",
      "猶太人",
      "人權",
      "戰爭罪行"
    ],
    "categories": [
      "奧斯威辛-比克瑙",
      "特雷布林卡",
      "貝爾澤茨",
      "索比堡",
      "海烏姆諾"
    ],
    "rowHeader": "滅絕營",
    "series": [
      {
        "name": "估計死亡人數",
        "values": [
          1100000,
          925000,
          434508,
          167000,
          172000
        ]
      }
    ],
    "historicalContextNote": "納粹德國在佔領波蘭等地設立滅絕營，系統性殺害猶太人及其他群體；數字反映大屠殺的規模，亦提醒學生區分歷史估計與精確統計。",
    "suggestedQuestionAngles": [
      "根據資料描述納粹滅絕營估計死亡人數的分布",
      "配合所知，討論第二次世界大戰期間種族滅絕的成因及戰後國際人權合作的回應"
    ]
  },
  {
    "id": "stat-exp-wa-atomic-bomb-deaths",
    "topicId": "hs-topic-4",
    "title": "廣島及長崎原子彈爆炸死亡人數估計範圍（1945）",
    "provenance": "《原子科學家公報》（Bulletin of the Atomic Scientists）整理之歷史估計",
    "sourceUrl": "https://thebulletin.org/2020/08/counting-the-dead-at-hiroshima-and-nagasaki/",
    "sourceNote": "數字為 1945 年底前死亡人數的歷史估計範圍：廣島約 70,000–140,000 人，長崎約 40,000–70,000 人；不同研究對死亡定義、時間範圍及人口基數的估計差異很大，不能視為單一確定數字。",
    "yearRange": "1945",
    "chartType": "bar",
    "unit": "人",
    "keywords": [
      "二戰",
      "原子彈",
      "廣島",
      "長崎",
      "冷戰",
      "核威懾",
      "戰爭影響"
    ],
    "categories": [
      "廣島",
      "長崎"
    ],
    "rowHeader": "城市",
    "series": [
      {
        "name": "低估計",
        "values": [
          70000,
          40000
        ]
      },
      {
        "name": "高估計",
        "values": [
          140000,
          70000
        ]
      }
    ],
    "historicalContextNote": "美國於 1945 年 8 月先後在廣島及長崎投下原子彈，造成大量平民死亡；估計範圍差異反映歷史統計的局限，亦成為戰後核武器爭議及冷戰核威懾的重要背景。",
    "suggestedQuestionAngles": [
      "根據資料指出廣島及長崎原子彈爆炸死亡人數的估計範圍及差異",
      "配合所知，討論原子彈的使用對結束二戰及戰後冷戰核軍備競賽的影響"
    ]
  },
  {
    "id": "stat-exp-wa-us-bank-failures-1929-1933",
    "topicId": "hs-topic-4",
    "title": "美國銀行停業數目（1929–1933）",
    "provenance": "美國聯邦存款保險公司（FDIC）歷史統計",
    "sourceUrl": "https://www.fdic.gov/about/history/",
    "sourceNote": "數字為商業銀行停業（suspensions）數目，按 FDIC 歷史統計；不同資料對個別年份（如 1931–1932 年）的數字略有差異；停業不等同倒閉，部分銀行其後復業。",
    "yearRange": "1929–1933",
    "chartType": "bar",
    "unit": "間",
    "keywords": [
      "美國",
      "大蕭條",
      "經濟大危機",
      "銀行",
      "金融危機",
      "1929",
      "新政"
    ],
    "categories": [
      "1929",
      "1930",
      "1931",
      "1932",
      "1933"
    ],
    "series": [
      {
        "name": "銀行停業數目",
        "values": [
          659,
          1350,
          2293,
          1453,
          4000
        ]
      }
    ],
    "historicalContextNote": "1929 年華爾街股市崩盤後，美國銀行停業數目由 659 間急增至 1933 年約 4,000 間，反映銀行體系缺乏存款保險及信心崩潰，促成羅斯福新政下成立 FDIC。",
    "suggestedQuestionAngles": [
      "描述 1929 至 1933 年美國銀行停業數目的變化，並指出最高峰年份",
      "配合所知，說明銀行危機如何加劇大蕭條及促使美國推行金融改革"
    ]
  },
  {
    "id": "stat-exp-wa-us-dow-jones-1929-1933",
    "topicId": "hs-topic-4",
    "title": "美國道瓊斯工業平均指數年終收市（1929–1933）",
    "provenance": "道瓊斯工業平均指數歷史數據（年終收市價）",
    "sourceNote": "數字為每年最後一個交易日之道瓊斯工業平均指數收市點數；指數成分隨時間調整，不能直接等同整體經濟或所有股票表現。",
    "yearRange": "1929–1933",
    "chartType": "line",
    "unit": "點",
    "keywords": [
      "美國",
      "大蕭條",
      "華爾街",
      "股市崩盤",
      "經濟危機",
      "1929",
      "1933"
    ],
    "categories": [
      "1929",
      "1930",
      "1931",
      "1932",
      "1933"
    ],
    "series": [
      {
        "name": "道瓊斯指數年終收市",
        "values": [
          248.48,
          164.58,
          77.9,
          59.93,
          99.9
        ]
      }
    ],
    "historicalContextNote": "道瓊斯指數由 1929 年底 248.48 點跌至 1932 年底 59.93 點，跌幅約 76%，反映華爾街股市崩盤及大蕭條期間投資信心崩潰；1933 年後逐步回升。",
    "suggestedQuestionAngles": [
      "描述 1929 至 1933 年美國道瓊斯指數的變化，並指出最低點年份",
      "配合所知，分析股市崩盤與大蕭條擴散之間的關係"
    ]
  },
  {
    "id": "stat-exp-wa-us-war-deaths-compare",
    "topicId": "hs-topic-4",
    "title": "美國主要戰爭軍事死亡人數比較（一戰至越戰）",
    "provenance": "美國國會研究處（CRS）《American War and Military Operations Casualties》",
    "sourceUrl": "https://www.congress.gov/crs_external_products/RL/PDF/RL32492/RL32492.34.pdf",
    "sourceNote": "數字為美國軍事人員死亡總數（包括戰鬥及非戰鬥死亡）：一戰 116,516；二戰 405,399；韓戰 36,574（戰區內死亡，另有全球死亡 54,246 之說）；越戰 58,220。各戰爭持續時間及統計定義不同。",
    "yearRange": "1917–1973",
    "chartType": "bar",
    "unit": "人",
    "keywords": [
      "美國",
      "一戰",
      "二戰",
      "韓戰",
      "越戰",
      "傷亡",
      "冷戰",
      "軍事"
    ],
    "categories": [
      "第一次世界大戰",
      "第二次世界大戰",
      "韓戰（戰區內）",
      "越戰"
    ],
    "rowHeader": "戰爭",
    "series": [
      {
        "name": "美軍死亡人數",
        "values": [
          116516,
          405399,
          36574,
          58220
        ]
      }
    ],
    "historicalContextNote": "美國在二戰的軍事死亡人數遠高於一戰、韓戰及越戰；冷戰時期的韓戰與越戰雖為有限戰爭，仍造成數萬美軍死亡，深刻影響美國社會及反戰運動。",
    "suggestedQuestionAngles": [
      "比較美國在一戰、二戰、韓戰及越戰的軍事死亡人數",
      "配合所知，說明冷戰時期有限戰爭如何影響美國國內政治及社會"
    ]
  },
  {
    "id": "stat-exp-wa-us-women-labor-force-ww2",
    "topicId": "hs-topic-4",
    "title": "美國女性佔民用勞動力比例（1940–1945）",
    "provenance": "美國勞工部女性局及歷史研究整理",
    "sourceNote": "數字為女性佔美國民用勞動力的百分比：1940 年約 27%，1944 年 35.4%，1945 年 36.1%；1940 年為約數，不同統計口徑略有差異。",
    "yearRange": "1940–1945",
    "chartType": "bar",
    "unit": "%",
    "keywords": [
      "美國",
      "二戰",
      "婦女",
      "女性",
      "勞動力",
      "社會變遷",
      "戰時動員"
    ],
    "categories": [
      "1940",
      "1944",
      "1945"
    ],
    "series": [
      {
        "name": "女性佔民用勞動力比例",
        "values": [
          27,
          35.4,
          36.1
        ]
      }
    ],
    "historicalContextNote": "二戰期間美國大量女性投入軍需工廠及服務業，女性佔民用勞動力比例由 1940 年約 27% 升至 1945 年 36.1%，長遠改變性別角色及戰後婦女就業觀念。",
    "suggestedQuestionAngles": [
      "描述 1940 至 1945 年美國女性佔勞動力比例的變化",
      "配合所知，分析二戰如何改變美國及西方的性別角色與社會結構"
    ]
  },
  {
    "id": "stat-exp-wa-vietnam-us-deaths-1965-1973",
    "topicId": "hs-topic-4",
    "title": "越戰美國軍事人員每年死亡人數（1965–1973）",
    "provenance": "美國國家檔案館（NARA）越戰傷亡統計（DCAS）",
    "sourceUrl": "https://www.archives.gov/research/military/vietnam-war/casualty-statistics",
    "sourceNote": "數字為美國國防部傷亡分析系統（DCAS）記錄之每年死亡人數；1965–1973 年合計約 57,000 餘人，全戰爭總數 58,220 人；不同資料可能因死亡日期或事件日期定義而略有差異。",
    "yearRange": "1965–1973",
    "chartType": "bar",
    "unit": "人",
    "keywords": [
      "美國",
      "越戰",
      "冷戰",
      "傷亡",
      "反戰",
      "1968",
      "春節攻勢"
    ],
    "categories": [
      "1965",
      "1966",
      "1967",
      "1968",
      "1969",
      "1970",
      "1971",
      "1972",
      "1973"
    ],
    "series": [
      {
        "name": "每年死亡人數",
        "values": [
          1928,
          6350,
          11363,
          16899,
          11780,
          6173,
          2414,
          759,
          68
        ]
      }
    ],
    "historicalContextNote": "越戰美軍死亡人數在 1968 年達到高峰（16,899 人），同年發生春節攻勢，美國國內反戰運動高漲；1973 年美軍撤出後死亡人數大幅下降。",
    "suggestedQuestionAngles": [
      "描述 1965 至 1973 年越戰美軍死亡人數的變化，並指出高峰年份",
      "配合所知，分析越戰傷亡如何影響美國社會的反戰運動及冷戰政策"
    ]
  },
  {
    "id": "stat-exp-wa-vietnam-us-troops-1965-1972",
    "topicId": "hs-topic-4",
    "title": "越戰美軍駐越南兵力（1965–1972）",
    "provenance": "美國國防部及公開歷史統計",
    "sourceUrl": "https://www.historycentral.com/Vietnam/Troops.html",
    "sourceNote": "數字為每年美軍在越南的軍事人員約數；不同資料的統計時點（年初／年底）及是否包括支援人員可能略有差異。",
    "yearRange": "1965–1972",
    "chartType": "line",
    "unit": "人",
    "keywords": [
      "美國",
      "越戰",
      "冷戰",
      "駐軍",
      "1968",
      "反戰",
      "軍事"
    ],
    "categories": [
      "1965",
      "1966",
      "1967",
      "1968",
      "1969",
      "1970",
      "1971",
      "1972"
    ],
    "series": [
      {
        "name": "駐越美軍人數",
        "values": [
          184300,
          385300,
          485600,
          536100,
          475200,
          334600,
          156800,
          24200
        ]
      }
    ],
    "historicalContextNote": "美軍駐越兵力由 1965 年約 18 萬人增至 1968 年逾 53 萬人，其後隨「越南化」政策逐步撤減，1972 年僅餘約 2.4 萬人。",
    "suggestedQuestionAngles": [
      "描述 1965 至 1972 年美軍駐越兵力的變化，並指出最高峰年份",
      "配合所知，解釋美國由全面介入越戰轉向「越南化」的原因及影響"
    ]
  },
  {
    "id": "stat-exp-wa-nuclear-tests-1945-1996",
    "topicId": "hs-topic-4",
    "title": "主要核武國家核試次數（1945–1996）",
    "provenance": "美國軍備控制協會（Arms Control Association）核試統計",
    "sourceUrl": "https://www.armscontrol.org/factsheets/nuclear-testing-tally",
    "sourceNote": "數字為各國歷史上核試總次數（截至各國最後一次核試）：美國 1,030、蘇聯／俄羅斯 715、法國 210、中國 45、英國 45；不包括廣島及長崎原子彈；部分聯合核試的計算方法可能不同。",
    "yearRange": "1945–1996",
    "chartType": "horizontal-bar",
    "unit": "次",
    "keywords": [
      "冷戰",
      "核武器",
      "核試",
      "軍備競賽",
      "美國",
      "蘇聯",
      "中國",
      "英國",
      "法國"
    ],
    "categories": [
      "美國",
      "蘇聯／俄羅斯",
      "法國",
      "中國",
      "英國"
    ],
    "rowHeader": "國家",
    "series": [
      {
        "name": "核試次數",
        "values": [
          1030,
          715,
          210,
          45,
          45
        ]
      }
    ],
    "historicalContextNote": "冷戰期間美蘇合共進行超過 1,700 次核試，佔全球絕大部分；1963 年部分禁試條約禁止大氣層核試，但地下核試持續至 1990 年代。",
    "suggestedQuestionAngles": [
      "比較主要核武國家的核試次數，並指出美蘇的主導地位",
      "配合所知，討論冷戰核軍備競賽對國際安全及軍備控制合作的影響"
    ]
  },
  {
    "id": "stat-exp-wa-nato-warsaw-members",
    "topicId": "hs-topic-4",
    "title": "北約與華約成員國數目（1955–1991）",
    "provenance": "北約（NATO）及華沙條約組織公開歷史資料",
    "sourceUrl": "https://www.nato.int/en/about-us/organization/nato-member-countries",
    "sourceNote": "北約 1949 年成立時有 12 個成員國，1952 年希臘及土耳其加入、1955 年西德加入，1982 年西班牙加入，共 16 國；華約 1955 年成立時有 8 國，阿爾巴尼亞於 1968 年退出，1990 年東德退出，1991 年華約解散（0 國）。表列年份並非每年。",
    "yearRange": "1955–1991",
    "chartType": "line",
    "unit": "個成員國",
    "keywords": [
      "冷戰",
      "北約",
      "華約",
      "軍事集團",
      "兩極格局",
      "歐洲",
      "對峙"
    ],
    "categories": [
      "1955",
      "1968",
      "1982",
      "1991"
    ],
    "series": [
      {
        "name": "北約",
        "values": [
          15,
          15,
          16,
          16
        ]
      },
      {
        "name": "華約",
        "values": [
          8,
          7,
          7,
          0
        ]
      }
    ],
    "historicalContextNote": "1955 年西德加入北約後，蘇聯及東歐七國組成華約，形成兩大軍事集團對峙；1991 年華約解體，標誌冷戰兩極格局終結。",
    "suggestedQuestionAngles": [
      "描述 1955 至 1991 年北約與華約成員國數目的變化",
      "配合所知，分析軍事集團對峙如何影響冷戰時期的歐洲國際關係"
    ]
  },
  {
    "id": "stat-exp-wa-nasa-budget-1959-1975",
    "topicId": "hs-topic-4",
    "title": "NASA 預算佔美國聯邦政府開支比重（1959–1975）",
    "provenance": "美國太空總署（NASA）歷史預算數據",
    "sourceUrl": "https://commons.wikimedia.org/wiki/Data:NASA_annual_budget.tab",
    "sourceNote": "數字為 NASA 年度預算佔美國聯邦政府總開支的百分比；不同預算定義（撥款、支出）可能略有差異；1958 年 NASA 成立，1959 年為首個完整年度。",
    "yearRange": "1959–1975",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "冷戰",
      "太空競賽",
      "美國",
      "蘇聯",
      "科技",
      "NASA",
      "政府開支"
    ],
    "categories": [
      "1959",
      "1961",
      "1963",
      "1965",
      "1966",
      "1968",
      "1970",
      "1972",
      "1975"
    ],
    "series": [
      {
        "name": "NASA 預算佔聯邦開支",
        "values": [
          0.16,
          0.76,
          2.29,
          4.31,
          4.41,
          2.65,
          1.92,
          1.48,
          0.98
        ]
      }
    ],
    "historicalContextNote": "NASA 預算佔美國聯邦開支比重由 1959 年 0.16% 升至 1966 年 4.41% 高峰，反映太空競賽及阿波羅計劃；1960 年代末後隨登月成功及越戰開支壓力而回落。",
    "suggestedQuestionAngles": [
      "描述 1959 至 1975 年 NASA 預算佔聯邦開支比重的變化",
      "配合所知，分析太空競賽如何反映及影響美蘇冷戰的科技競爭"
    ]
  },
  {
    "id": "stat-exp-world-age-structure-1960-1996",
    "topicId": "hs-topic-5",
    "title": "世界人口年齡結構（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.0014.TO.ZS",
    "sourceNote": "數字為世界銀行按聯合國《世界人口展望》整理之全球人口年齡結構百分比；各組經四捨五入，總和可能略偏離 100%。",
    "yearRange": "1960–1996",
    "chartType": "stacked-bar",
    "unit": "%",
    "keywords": [
      "世界",
      "人口",
      "年齡結構",
      "人口老化",
      "社會",
      "國際合作"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "0–14 歲",
        "values": [
          37.4,
          37.7,
          35.5,
          33,
          31.8
        ]
      },
      {
        "name": "15–64 歲",
        "values": [
          57.6,
          57,
          58.7,
          60.9,
          61.7
        ]
      },
      {
        "name": "65 歲及以上",
        "values": [
          5,
          5.3,
          5.8,
          6.1,
          6.5
        ]
      }
    ],
    "historicalContextNote": "1960 至 1996 年全球 0–14 歲人口比重由約 37% 降至約 31%，65 歲及以上人口比重逐步上升，反映全球人口轉變及預期壽命延長。",
    "suggestedQuestionAngles": [
      "描述 1960 至 1996 年世界人口年齡結構的變化",
      "配合所知，討論全球人口老化對國際社會及發展中國家的挑戰"
    ]
  },
  {
    "id": "stat-exp-world-birth-death-rate-1960-1996",
    "topicId": "hs-topic-5",
    "title": "世界粗出生率與粗死亡率（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.CBRT.IN",
    "sourceNote": "粗出生率及粗死亡率為每千人每年活產／死亡數，按世界銀行／聯合國人口估計；全球數字為各地區加權平均，受人口結構影響。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "每千人",
    "keywords": [
      "世界",
      "人口",
      "出生率",
      "死亡率",
      "人口轉變",
      "公共衞生"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "粗出生率",
        "values": [
          32,
          32.6,
          27.8,
          26.3,
          23.5
        ]
      },
      {
        "name": "粗死亡率",
        "values": [
          17.2,
          12.1,
          10.4,
          9.3,
          8.9
        ]
      }
    ],
    "historicalContextNote": "全球粗出生率由 1960 年約 32 降至 1996 年約 24，粗死亡率亦由約 17 降至約 9，顯示二十世紀下半葉全球人口轉變及公共衞生改善。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年世界出生率與死亡率的變化",
      "配合所知，說明國際衞生合作及經濟發展如何促成全球人口轉變"
    ]
  },
  {
    "id": "stat-exp-world-life-expectancy-sex-1960-1996",
    "topicId": "hs-topic-5",
    "title": "世界男女出生時預期壽命（1960–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.DYN.LE00.FE.IN",
    "sourceNote": "出生時預期壽命按世界銀行／聯合國人口估計；全球數字為各地區加權平均；反映當年死亡率模式，不代表個人實際壽命。",
    "yearRange": "1960–1996",
    "chartType": "line",
    "unit": "歲",
    "keywords": [
      "世界",
      "預期壽命",
      "公共衞生",
      "國際合作",
      "社會",
      "生活水平"
    ],
    "categories": [
      "1960",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "女性",
        "values": [
          53,
          60.2,
          64.6,
          67.6,
          69
        ]
      },
      {
        "name": "男性",
        "values": [
          49,
          55.8,
          59.9,
          62.8,
          64.2
        ]
      }
    ],
    "historicalContextNote": "全球男女預期壽命由 1960 年約 50–54 歲增至 1996 年約 65–69 歲，反映營養、醫療、疫苗及公共衞生改善，但發達國家與發展中國家差距仍大。",
    "suggestedQuestionAngles": [
      "比較 1960 至 1996 年世界男性與女性預期壽命的變化",
      "配合所知，說明國際組織（如 WHO、UNICEF）在改善全球健康方面的角色"
    ]
  },
  {
    "id": "stat-exp-world-population-growth-1961-1996",
    "topicId": "hs-topic-5",
    "title": "世界人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.POP.GROW",
    "sourceNote": "人口年增長率包括自然增長及淨遷移，按世界銀行年中人口估算；全球數字為各地區加權平均。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "人口增長",
      "人口爆炸",
      "社會",
      "國際合作"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "世界人口年增長率",
        "values": [
          1.36,
          2.1,
          1.77,
          1.67,
          1.49
        ]
      }
    ],
    "historicalContextNote": "世界人口增長率在 1960 年代後期接近 2%，其後隨全球生育率下降而逐步回落，但人口總量仍持續龐大增長。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年世界人口增長率的變化",
      "配合所知，討論全球人口增長對糧食、資源及國際合作的影響"
    ]
  },
  {
    "id": "stat-exp-world-urban-growth-1961-1996",
    "topicId": "hs-topic-5",
    "title": "世界城鎮人口按年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SP.URB.GROW",
    "sourceNote": "城鎮人口年增長率按聯合國各地區城鎮定義估算；不同國家對『城鎮』定義不同，全球數字為加權平均。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "都市化",
      "城鎮人口",
      "現代化",
      "社會",
      "國際合作"
    ],
    "categories": [
      "1961",
      "1971",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "世界城鎮人口年增長率",
        "values": [
          2.16,
          2.66,
          2.75,
          2.45,
          2.59
        ]
      }
    ],
    "historicalContextNote": "全球城鎮人口增長率長期高於總人口增長率，反映二十世紀下半葉全球都市化加速，尤其集中在亞洲及非洲發展中國家。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年世界城鎮人口增長率的變化",
      "配合所知，分析全球都市化對發展中國家社會及環境的影響"
    ]
  },
  {
    "id": "stat-exp-world-capital-formation-1970-1996",
    "topicId": "hs-topic-5",
    "title": "世界資本形成總額佔 GDP 比重（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NE.GDI.TOTL.ZS",
    "sourceNote": "資本形成總額佔 GDP 比重，按世界銀行國民收入統計定義；全球數字為加權平均；不區分公共與私人投資。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "投資",
      "資本形成",
      "經濟增長",
      "全球化",
      "國際合作"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "資本形成總額佔 GDP",
        "values": [
          26.6,
          25.5,
          26.7,
          25.1,
          26.6,
          24.9
        ]
      }
    ],
    "historicalContextNote": "全球資本形成佔 GDP 比重在 1970–1996 年間大致維持約四分之一，反映各國投資及經濟增長；1990 年代全球化加速亦帶動跨境投資。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年世界資本形成佔 GDP 比重的變化",
      "配合所知，說明國際投資及跨國企業如何促進全球經濟合作"
    ]
  },
  {
    "id": "stat-exp-world-secondary-enrollment-1970-1996",
    "topicId": "hs-topic-5",
    "title": "世界中學毛入學率（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.SEC.ENRR",
    "sourceNote": "中學毛入學率為中學在校生相對官方中學學齡人口的百分比，可能超過 100%；全球數字為加權平均；不反映教育質素。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "教育",
      "中學",
      "UNESCO",
      "人力資本",
      "國際合作"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "中學毛入學率",
        "values": [
          43.9,
          49.2,
          46.6,
          48.2,
          49.8,
          55.1
        ]
      }
    ],
    "historicalContextNote": "世界中學毛入學率由 1970 年約 44% 升至 1996 年約 55%，反映發展中國家基礎教育擴展，但地區差距仍然顯著。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年世界中學毛入學率的變化",
      "配合所知，說明國際教育合作（如聯合國教科文組織）對全球教育發展的貢獻"
    ]
  },
  {
    "id": "stat-exp-world-tertiary-enrollment-1970-1996",
    "topicId": "hs-topic-5",
    "title": "世界高等教育毛入學率（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SE.TER.ENRR",
    "sourceNote": "高等教育毛入學率為大專及以上在校生相對適齡人口的百分比；全球數字為加權平均；不同國家教育制度及入學年齡不同。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "高等教育",
      "大學",
      "UNESCO",
      "人力資本",
      "國際合作"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "高等教育毛入學率",
        "values": [
          12.1,
          11.1,
          12.9,
          13,
          14,
          16.8
        ]
      }
    ],
    "historicalContextNote": "世界高等教育毛入學率由 1970 年約 10% 升至 1996 年約 17%，反映高等教育由精英化走向大眾化，但發達國家與發展中國家差距仍大。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年世界高等教育毛入學率的變化",
      "配合所知，討論全球高等教育擴展與知識經濟發展的關係"
    ]
  },
  {
    "id": "stat-exp-world-maternal-mortality-1985-1996",
    "topicId": "hs-topic-5",
    "title": "世界孕產婦死亡率（1985–1996，模型估計）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/SH.STA.MMRT",
    "sourceNote": "孕產婦死亡率為每十萬活產的孕產婦死亡數，世界銀行採用模型估計；全球數字為加權平均；不同模型及數據來源可能得出不同數字。",
    "yearRange": "1985–1996",
    "chartType": "line",
    "unit": "每十萬活產",
    "keywords": [
      "世界",
      "孕產婦",
      "醫療",
      "公共衞生",
      "WHO",
      "國際合作",
      "社會"
    ],
    "categories": [
      "1985",
      "1990",
      "1995",
      "1996"
    ],
    "series": [
      {
        "name": "孕產婦死亡率",
        "values": [
          460,
          391,
          371,
          366
        ]
      }
    ],
    "historicalContextNote": "全球孕產婦死亡率由 1985 年每十萬活產約 460 降至 1996 年約 366，反映產科醫療及國際衞生合作改善，但撒哈拉以南非洲等地仍然偏高。",
    "suggestedQuestionAngles": [
      "描述 1985 至 1996 年世界孕產婦死亡率的變化",
      "配合所知，評估世界衞生組織等國際機構在改善母嬰健康方面的成效與限制"
    ]
  },
  {
    "id": "stat-exp-world-cereal-yield-1961-1996",
    "topicId": "hs-topic-5",
    "title": "世界穀物單位面積產量（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/AG.YLD.CREL.KG",
    "sourceNote": "穀物單產按每公頃公斤計，按世界銀行／聯合國糧農組織定義；不同作物組合、氣候及耕作技術會影響數值。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "公斤／公頃",
    "keywords": [
      "世界",
      "農業",
      "糧食",
      "綠色革命",
      "FAO",
      "國際合作",
      "科技"
    ],
    "categories": [
      "1961",
      "1970",
      "1980",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "穀物單產",
        "values": [
          1422,
          1816,
          2297,
          2871,
          2922
        ]
      }
    ],
    "historicalContextNote": "世界穀物單產由 1961 年每公頃約 1,422 公斤增至 1996 年約 2,922 公斤，反映綠色革命、化肥、灌溉及國際農業研究合作的成果。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年世界穀物單位面積產量的增長",
      "配合所知，分析國際農業科技合作如何影響全球糧食供應"
    ]
  },
  {
    "id": "stat-exp-world-mobile-1990-1996",
    "topicId": "hs-topic-5",
    "title": "世界流動電話用戶數目（1990–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IT.CEL.SETS",
    "sourceNote": "流動電話用戶數目為向營運商訂用服務的帳戶數（百萬戶），同一人可擁有多個帳戶；不直接等同使用人數或普及率。",
    "yearRange": "1990–1996",
    "chartType": "line",
    "unit": "百萬戶",
    "keywords": [
      "世界",
      "電訊",
      "流動電話",
      "全球化",
      "科技",
      "國際合作"
    ],
    "categories": [
      "1990",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "流動電話用戶",
        "values": [
          11.2,
          23.2,
          55.5,
          145
        ]
      }
    ],
    "historicalContextNote": "全球流動電話用戶由 1990 年約 1,120 萬戶激增至 1996 年約 1.45 億戶，反映電訊技術普及及全球化下跨國通訊需求。",
    "suggestedQuestionAngles": [
      "描述 1990 至 1996 年世界流動電話用戶的增長",
      "配合所知，說明資訊及通訊科技如何促進全球化與國際合作"
    ]
  },
  {
    "id": "stat-exp-world-patents-1985-1995",
    "topicId": "hs-topic-5",
    "title": "世界居民專利申請數目（1985–1995）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IP.PAT.RESD",
    "sourceNote": "居民專利申請數目按世界知識產權組織（WIPO）定義；各國專利制度及申請費用不同；不反映專利質素或商業價值。",
    "yearRange": "1985–1995",
    "chartType": "line",
    "unit": "件",
    "keywords": [
      "世界",
      "科技",
      "專利",
      "知識產權",
      "全球化",
      "國際合作"
    ],
    "categories": [
      "1985",
      "1987",
      "1990",
      "1993",
      "1995"
    ],
    "series": [
      {
        "name": "居民專利申請",
        "values": [
          651100,
          712400,
          687700,
          649200,
          703600
        ]
      }
    ],
    "historicalContextNote": "世界居民專利申請數目由 1985 年約 65 萬件增至 1995 年約 70 萬件，增長相對平緩，反映技術創新主要集中在少數發達國家。",
    "suggestedQuestionAngles": [
      "描述 1985 至 1995 年世界居民專利申請數目的變化",
      "配合所知，討論國際知識產權合作及技術轉移對發展中國家的意義"
    ]
  },
  {
    "id": "stat-exp-world-fdi-gdp-share-1980-1996",
    "topicId": "hs-topic-5",
    "title": "世界外商直接投資淨流入佔 GDP 比重（1980–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
    "sourceNote": "外商直接投資淨流入佔 GDP 比重，按國際收支平衡表定義；全球數字為加權平均；不反映投資質素或資金來源。",
    "yearRange": "1980–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "外商投資",
      "FDI",
      "全球化",
      "跨國企業",
      "國際合作"
    ],
    "categories": [
      "1980",
      "1985",
      "1990",
      "1993",
      "1996"
    ],
    "series": [
      {
        "name": "FDI 淨流入佔 GDP",
        "values": [
          0.5,
          0.36,
          1.08,
          0.9,
          1.3
        ]
      }
    ],
    "historicalContextNote": "全球外商直接投資淨流入佔 GDP 比重由 1980 年約 0.50% 升至 1996 年約 1.30%，反映全球化下跨境投資及跨國企業活動增加。",
    "suggestedQuestionAngles": [
      "描述 1980 至 1996 年世界外商直接投資佔 GDP 比重的變化",
      "配合所知，分析跨國投資對全球經濟合作及發展中國家的影響"
    ]
  },
  {
    "id": "stat-exp-world-gdp-nominal-1970-1996",
    "topicId": "hs-topic-5",
    "title": "世界名義國內生產總值（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
    "sourceNote": "世界名義 GDP 以當年美元計（萬億美元），受匯率及物價變動影響；不能直接等同實際全球產出增長。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "萬億美元",
    "keywords": [
      "世界",
      "GDP",
      "全球經濟",
      "經濟增長",
      "全球化",
      "國際合作"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "世界名義 GDP",
        "values": [
          3.01,
          6.04,
          11.47,
          13.04,
          23,
          32.06
        ]
      }
    ],
    "historicalContextNote": "世界名義 GDP 由 1970 年約 3.0 萬億美元增至 1996 年約 32 萬億美元，反映全球經濟增長、貿易擴張及全球化，但部分增幅受通脹及匯率影響。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年世界名義 GDP 的增長趨勢",
      "配合所知，分析戰後國際經濟合作（如 GATT、世界銀行）如何促進全球經濟增長"
    ]
  },
  {
    "id": "stat-exp-world-air-passengers-1970-1996",
    "topicId": "hs-topic-5",
    "title": "世界航空客運量（1970–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/IS.AIR.PSGR",
    "sourceNote": "航空客運量為航空公司載運的乘客人次（十億人次）；轉機乘客可能重複計算；不反映機場數量或航線網絡。",
    "yearRange": "1970–1996",
    "chartType": "line",
    "unit": "十億人次",
    "keywords": [
      "世界",
      "航空",
      "交通",
      "全球化",
      "旅遊",
      "國際合作"
    ],
    "categories": [
      "1970",
      "1975",
      "1980",
      "1985",
      "1990",
      "1996"
    ],
    "series": [
      {
        "name": "航空客運量",
        "values": [
          0.31,
          0.43,
          0.64,
          0.78,
          1.02,
          1.39
        ]
      }
    ],
    "historicalContextNote": "世界航空客運量由 1970 年約 0.3 十億人次增至 1996 年約 1.6 十億人次，反映全球化下國際商務、旅遊及人員交流的迅速增長。",
    "suggestedQuestionAngles": [
      "描述 1970 至 1996 年世界航空客運量的增長",
      "配合所知，說明交通及通訊科技進步如何促進全球人員交流與國際合作"
    ]
  },
  {
    "id": "stat-exp-world-electricity-per-capita-1990-1996",
    "topicId": "hs-topic-5",
    "title": "世界人均用電量（1990–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/EG.USE.ELEC.KH.PC",
    "sourceNote": "人均用電量按每千瓦時／人計，世界銀行數據只從 1990 年起；不反映能源結構、發電效率或電力供應是否普及。",
    "yearRange": "1990–1996",
    "chartType": "line",
    "unit": "千瓦時／人",
    "keywords": [
      "世界",
      "能源",
      "用電量",
      "經濟發展",
      "科技",
      "國際合作"
    ],
    "categories": [
      "1990",
      "1992",
      "1994",
      "1996"
    ],
    "series": [
      {
        "name": "人均用電量",
        "values": [
          2085,
          2094,
          2121,
          2193
        ]
      }
    ],
    "historicalContextNote": "全球人均用電量在 1990 年代小幅上升，反映經濟發展及電氣化普及；發達國家與發展中國家的人均用電量差距仍然巨大。",
    "suggestedQuestionAngles": [
      "描述 1990 至 1996 年世界人均用電量的變化",
      "配合所知，討論能源使用與經濟發展及環境保護之間的矛盾"
    ]
  },
  {
    "id": "stat-exp-coop-league-members-1920-1934",
    "topicId": "hs-topic-5",
    "title": "國際聯盟成員國數目（1920 及 1934 年高峰）",
    "provenance": "國際聯盟公開歷史資料",
    "sourceNote": "國際聯盟 1920 年成立時有 42 個創始成員國，1934–1935 年高峰時有 58 個成員國；期間多國加入或退出（如美國未加入、德國及日本退出），成員數目並非持續上升。",
    "yearRange": "1920–1934",
    "chartType": "bar",
    "unit": "個成員國",
    "keywords": [
      "國際聯盟",
      "國際合作",
      "集體安全",
      "凡爾賽條約",
      "一戰後",
      "外交"
    ],
    "categories": [
      "1920 年成立",
      "1934–1935 年高峰"
    ],
    "rowHeader": "時期",
    "series": [
      {
        "name": "成員國數目",
        "values": [
          42,
          58
        ]
      }
    ],
    "historicalContextNote": "一戰後成立的國際聯盟以集體安全及國際仲裁為目標，但美國未加入，且缺乏武力制裁能力，最終未能阻止 1930 年代侵略行為及第二次世界大戰爆發。",
    "suggestedQuestionAngles": [
      "根據資料指出國際聯盟成員國數目的變化，並說明其局限",
      "配合所知，比較國際聯盟與聯合國在維持國際和平方面的成效"
    ]
  },
  {
    "id": "stat-exp-coop-eu-parliament-seats-1979-1995",
    "topicId": "hs-topic-5",
    "title": "歐洲議會議席數目（1979–1995）",
    "provenance": "歐洲議會官方歷史資料",
    "sourceUrl": "https://www.europarl.europa.eu/factsheets/en/sheet/11/the-european-parliament-historical-background",
    "sourceNote": "數字為歐洲議會議席總數：1979 年首次直選 410 席，1981 年希臘加入後 434 席，1986 年西班牙及葡萄牙加入後 518 席，1994 年增至 567 席，1995 年奧地利、芬蘭及瑞典加入後 626 席。",
    "yearRange": "1979–1995",
    "chartType": "bar",
    "unit": "議席",
    "keywords": [
      "歐洲議會",
      "歐洲聯盟",
      "歐洲統合",
      "歐洲合作",
      "民主",
      "政治合作"
    ],
    "categories": [
      "1979",
      "1981",
      "1986",
      "1994",
      "1995"
    ],
    "series": [
      {
        "name": "歐洲議會議席",
        "values": [
          410,
          434,
          518,
          567,
          626
        ]
      }
    ],
    "historicalContextNote": "歐洲議會議席由 1979 年首次直選的 410 席增至 1995 年 626 席，反映歐洲共同體／歐盟成員國擴大及超國家民主制度的發展。",
    "suggestedQuestionAngles": [
      "描述 1979 至 1995 年歐洲議會議席數目的變化",
      "配合所知，分析歐洲經濟及政治統合對成員國主權及民主制度的影響"
    ]
  },
  {
    "id": "stat-exp-coop-oecd-members-1961-1995",
    "topicId": "hs-topic-5",
    "title": "經濟合作與發展組織（OECD）成員國數目（1961–1995）",
    "provenance": "經濟合作與發展組織（OECD）官方資料",
    "sourceUrl": "https://www.oecd.org/",
    "sourceNote": "OECD 於 1961 年成立時有 20 個成員國；其後日本（1964）、芬蘭（1969）、澳洲（1971）、新西蘭（1973）、墨西哥（1994）及捷克（1995）先後加入，1995 年共 26 個成員國。",
    "yearRange": "1961–1995",
    "chartType": "bar",
    "unit": "個成員國",
    "keywords": [
      "OECD",
      "經濟合作",
      "國際組織",
      "發達國家",
      "貿易",
      "援助"
    ],
    "categories": [
      "1961",
      "1964",
      "1969",
      "1971",
      "1973",
      "1994",
      "1995"
    ],
    "series": [
      {
        "name": "成員國數目",
        "values": [
          20,
          21,
          22,
          23,
          24,
          25,
          26
        ]
      }
    ],
    "historicalContextNote": "OECD 由戰後歐洲經濟合作組織（OEEC）演變而來，成員國由創始 20 國增至 1995 年 26 國，成為發達國家協調經濟政策、貿易及發展援助的重要平台。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1995 年 OECD 成員國數目的變化",
      "配合所知，說明 OECD 在戰後國際經濟合作中的角色及局限"
    ]
  },
  {
    "id": "stat-exp-coop-world-bank-gdp-growth-1961-1996",
    "topicId": "hs-topic-5",
    "title": "世界實際 GDP 年增長率（1961–1996）",
    "provenance": "世界銀行《世界發展指標》（World Development Indicators）",
    "sourceUrl": "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG",
    "sourceNote": "實際 GDP 年增長率按不變價計算，為世界銀行全球加權平均估計；受短期經濟周期影響，單年數字波動較大。",
    "yearRange": "1961–1996",
    "chartType": "line",
    "unit": "%",
    "keywords": [
      "世界",
      "經濟增長",
      "GDP",
      "全球化",
      "國際合作",
      "經濟危機"
    ],
    "categories": [
      "1961",
      "1971",
      "1975",
      "1981",
      "1991",
      "1996"
    ],
    "series": [
      {
        "name": "世界實際 GDP 年增長率",
        "values": [
          3.91,
          4.11,
          0.81,
          1.89,
          1.24,
          3.58
        ]
      }
    ],
    "historicalContextNote": "世界實際 GDP 增長率在 1960 年代較高，1970 年代石油危機及 1980 年代初衰退期間放緩，1990 年代全球化加速後回升；單年數字受經濟周期影響，不能單憑一年判定長期趨勢。",
    "suggestedQuestionAngles": [
      "描述 1961 至 1996 年世界實際 GDP 年增長率的波動",
      "配合所知，分析戰後國際經濟合作及全球化如何影響全球經濟增長"
    ]
  }
];

export const HKDSE_EXPANDED_HISTORICAL_STATS: readonly VerifiedHistoricalStatDataset[] =
  EXPANSION_STAT_INPUTS.map(defineExpansionDataset);
