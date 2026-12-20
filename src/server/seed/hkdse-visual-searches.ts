import type { CuratedHistoricalVisualItem } from "./hkdse-historical-visuals";

type Search = [string, string, string, string, string];

const searches: Search[] = [
  ["hk-tram", "hs-topic-1", "香港電車與都市交通", "Hong Kong tram 1900", "香港交通"],
  ["hk-peak", "hs-topic-1", "太平山纜車與城市景觀", "Hong Kong Peak Tram historical", "香港城市發展"],
  ["hk-kowloon", "hs-topic-1", "九龍早期街景", "Kowloon street Hong Kong 1900", "香港城市發展"],
  ["hk-port", "hs-topic-1", "香港港口與航運", "Hong Kong harbour shipping 1920", "香港貿易"],
  ["hk-market", "hs-topic-1", "香港早期市場", "Hong Kong market 1900", "香港社會生活"],
  ["hk-airport", "hs-topic-1", "啟德機場", "Kai Tak airport Hong Kong historical", "香港交通"],
  ["cn-rail", "hs-topic-2", "中國早期鐵路", "China railway 1900", "中國現代化"],
  ["cn-shanghai", "hs-topic-2", "上海外灘早期景觀", "Shanghai Bund 1920", "中國城市發展"],
  ["cn-wuchang", "hs-topic-2", "武昌起義", "Wuchang uprising 1911", "辛亥革命"],
  ["cn-nanjing", "hs-topic-2", "南京國民政府", "Nanjing Nationalist government 1928", "民國政治"],
  ["cn-yangtze", "hs-topic-2", "長江航運", "Yangtze river steamship China 1900", "中國經濟"],
  ["cn-treaty", "hs-topic-2", "中國早期通商口岸", "China treaty port 1900", "中國與外國關係"],
  ["jp-rail", "hs-topic-3", "日本早期鐵路", "Japan railway Meiji", "日本現代化"],
  ["jp-tokyo", "hs-topic-3", "明治時期東京街景", "Tokyo street Meiji 1900", "日本城市發展"],
  ["jp-industry", "hs-topic-3", "日本早期工廠", "Japan factory Meiji textile", "日本工業化"],
  ["jp-diet", "hs-topic-3", "日本國會", "Imperial Diet Japan 1890", "日本政治發展"],
  ["jp-quake", "hs-topic-3", "關東大地震", "Great Kanto earthquake 1923", "日本社會"],
  ["jp-rebuild", "hs-topic-3", "戰後日本重建", "Japan reconstruction 1945 Tokyo", "日本戰後重建"],
  ["world-trenches", "hs-topic-4", "第一次世界大戰戰壕", "World War I trenches 1916", "第一次世界大戰"],
  ["world-versailles", "hs-topic-4", "巴黎和會與凡爾賽", "Treaty Versailles signing 1919", "巴黎和會"],
  ["world-depression", "hs-topic-4", "大蕭條時期美國", "Great Depression breadline 1930", "大蕭條"],
  ["world-berlin", "hs-topic-4", "柏林圍牆", "Berlin Wall 1961", "冷戰"],
  ["world-airlift", "hs-topic-4", "柏林空運", "Berlin airlift 1948", "冷戰"],
  ["world-unification", "hs-topic-4", "德國統一", "German reunification 1990 Berlin", "冷戰結束"],
  ["coop-league", "hs-topic-5", "國際聯盟會議", "League of Nations assembly Geneva", "國際聯盟"],
  ["coop-un-charter", "hs-topic-5", "聯合國憲章簽署", "United Nations Charter signing 1945", "聯合國"],
  ["coop-un-assembly", "hs-topic-5", "聯合國大會", "United Nations General Assembly 1946", "聯合國"],
  ["coop-who", "hs-topic-5", "世界衞生組織工作", "World Health Organization smallpox vaccination", "國際衞生合作"],
  ["coop-unesco", "hs-topic-5", "聯合國教科文組織", "UNESCO international cooperation 1950", "國際文化合作"],
  ["coop-europe", "hs-topic-5", "歐洲煤鋼共同體", "European Coal Steel Community 1952", "歐洲合作"],
];

export const HKDSE_ADDITIONAL_VISUAL_SEARCHES: readonly CuratedHistoricalVisualItem[] =
  searches.map(([id, topicId, title, searchQuery, sectionHint]) => ({
    id: `vis-search-${id}`,
    topicId,
    sectionHint,
    sourceType: "photo",
    titleZh: title,
    provenanceZh: "Wikimedia Commons 館藏搜尋",
    yearLabel: "年份待核對",
    visualSummaryZh: `搜尋${title}相關歷史圖像；實際內容須按檔案頁核對。`,
    suggestedDbqAngles: ["觀察圖像線索，並結合時代背景分析史料的用途和局限"],
    provider: "wikimedia",
    searchQuery,
    rightsNote: "搜尋建議並非已核實圖片；請核對實際檔案的內容、日期及授權。",
  }));
