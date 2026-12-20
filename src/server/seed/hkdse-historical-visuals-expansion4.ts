/**
 * HKDSE 歷史視覺史料第五階段擴充：Wikimedia Commons 公有領域／CC0 地圖索引。
 * 檔案頁授權與內容、年份仍須教師逐項核實，核實後才可供學生使用。
 */
import type { CuratedHistoricalVisualItem } from "./hkdse-historical-visuals";

type Conflict = "first-sino-japanese" | "russo-japanese" | "second-sino-japanese" | "chinese-civil";

interface MapRecord {
  id: string;
  conflict: Conflict;
  file: string;
  summaryNote?: string;
}

const conflictMetadata: Record<
  Conflict,
  { topicId: string; sectionHint: string; period: string; summary: string }
> = {
  "first-sino-japanese": {
    topicId: "hs-topic-2",
    sectionHint: "甲午中日戰爭與東亞局勢",
    period: "1894–1895 年戰事",
    summary:
      "呈現甲午中日戰爭相關戰場或地理位置。可分析地形、路線及戰局；須核對製圖時間與圖例。",
  },
  "russo-japanese": {
    topicId: "hs-topic-3",
    sectionHint: "日俄戰爭與日本的崛起",
    period: "1904–1905 年戰事",
    summary:
      "呈現日俄戰爭的戰場、兵力部署或海軍行動。可比較地理位置與戰事進展；部分地圖附有統計表，須一併辨讀。",
  },
  "second-sino-japanese": {
    topicId: "hs-topic-2",
    sectionHint: "抗日戰爭與日本侵華",
    period: "1937–1945 年戰事",
    summary:
      "呈現抗日戰爭的戰事、控制區或交通路線。注意製圖日期、政治名稱和圖例，並以其他史料互證。",
  },
  "chinese-civil": {
    topicId: "hs-topic-2",
    sectionHint: "國共內戰與政權轉移",
    period: "1927–1949 年",
    summary:
      "呈現國共內戰時期的軍事控制區或戰事進展。控制線可能概括複雜局勢，須配合地圖日期及其他史料。",
  },
};

const records: readonly MapRecord[] = [
  {
    id: "sino1-yalu-1895",
    conflict: "first-sino-japanese",
    file: "File:Yalu battle map 1895.gif",
  },
  {
    id: "sino1-atlas-1910",
    conflict: "first-sino-japanese",
    file: "File:1910 Atlas of the Sino-Japanese War (25 rare folding maps) - Geographicus - SinoJapanese-japan-1910.jpg",
  },
  {
    id: "sino1-operations",
    conflict: "first-sino-japanese",
    file: "File:Operations of the China-Japan War.png",
  },
  {
    id: "sino1-jiuliancheng",
    conflict: "first-sino-japanese",
    file: "File:Battle of jiuliancheng plan.jpg",
  },
  {
    id: "sino1-theater-1894-5",
    conflict: "first-sino-japanese",
    file: "File:Theater of operations, Japan-China War, 1894-5 LOC 85693596.jpg",
    summaryNote:
      "檔案頁說明這是地形圖，並非軍事行動圖；只宜用作定位背景，不可視為戰局證據。",
  },
  {
    id: "sino1-yalu-1894",
    conflict: "first-sino-japanese",
    file: "File:Map of Battle of the Yalu River (1894).jpg",
  },
  {
    id: "russo-port-arthur",
    conflict: "russo-japanese",
    file: "File:Map of Port Arthur.png",
  },
  {
    id: "russo-third-army",
    conflict: "russo-japanese",
    file: "File:Map of the Advancement of the Japanese 3rd Army.jpg",
  },
  {
    id: "russo-port-arthur-encirclement",
    conflict: "russo-japanese",
    file: "File:Map of the Encirclement of Port Arthur.jpg",
  },
  {
    id: "russo-yalu-crossing",
    conflict: "russo-japanese",
    file: "File:Map of the Battle of Yalu River.jpg",
  },
  {
    id: "russo-nanshan",
    conflict: "russo-japanese",
    file: "File:Map of the Battle of Nanshan.jpg",
  },
  {
    id: "russo-battlefields",
    conflict: "russo-japanese",
    file: "File:Battlefields in the Russo Japanese War.jpg",
  },
  {
    id: "russo-military-strength",
    conflict: "russo-japanese",
    file: "File:Military Strength in the Russo Japanese War.jpg",
  },
  {
    id: "russo-yalu-cheremisov",
    conflict: "russo-japanese",
    file: "File:Battle of Yalu River Cheremisov map 5.jpg",
  },
  {
    id: "russo-nanshan-cheremisov",
    conflict: "russo-japanese",
    file: "File:Battle of Nanshan Cheremisov map 8.jpg",
  },
  {
    id: "russo-telissu-1",
    conflict: "russo-japanese",
    file: "File:Battle of Telissu map1.jpg",
  },
  {
    id: "russo-telissu-2",
    conflict: "russo-japanese",
    file: "File:Battle of Telissu map2.jpg",
  },
  {
    id: "russo-russian-fleet-route",
    conflict: "russo-japanese",
    file: "File:Map illustrating the general course taken by the Russian fleet during the battel.jpg",
  },
  {
    id: "russo-port-arthur-shelling",
    conflict: "russo-japanese",
    file: "File:Jap-Rus Image11.jpg",
  },
  {
    id: "russo-theater-of-operations",
    conflict: "russo-japanese",
    file: "File:Jap-Rus Image7.jpg",
  },
  {
    id: "russo-liaoyang",
    conflict: "russo-japanese",
    file: "File:Map-of-Liao-Yang.jpg",
  },
  {
    id: "russo-port-arthur-early-20c",
    conflict: "russo-japanese",
    file: "File:Map of Port Arthur (early 20th Century).jpg",
  },
  {
    id: "russo-port-arthur-encyclopedia",
    conflict: "russo-japanese",
    file: "File:EB1911 Russo-Japanese War - Port Arthur.jpg",
  },
  {
    id: "russo-mukden-encyclopedia",
    conflict: "russo-japanese",
    file: "File:EB1911 Russo-Japanese War - Mukden.jpg",
  },
  {
    id: "russo-far-east-1904",
    conflict: "russo-japanese",
    file: "File:Map of the Far East, 1904.jpg",
  },
  {
    id: "russo-liaodong-1904",
    conflict: "russo-japanese",
    file: "File:Liaodong Peninsula 1904.jpg",
  },
  {
    id: "russo-port-arthur-march-1904",
    conflict: "russo-japanese",
    file: "File:Port Artur 1MAR1904.jpg",
  },
  {
    id: "russo-mukden-1904",
    conflict: "russo-japanese",
    file: "File:Mukden SEP1904 Rus-Jap War.jpg",
  },
  {
    id: "sino2-japanese-occupation",
    conflict: "second-sino-japanese",
    file: "File:Japanese Occupation 1940.PNG",
  },
  {
    id: "sino2-japanese-plan-1941",
    conflict: "second-sino-japanese",
    file: "File:Japanese plan for china - December 1941.jpg",
  },
  {
    id: "sino2-india-china-transport",
    conflict: "second-sino-japanese",
    file: "File:India China transportation - 1942-1943.jpg",
  },
  {
    id: "sino2-ichigo-plan-1944",
    conflict: "second-sino-japanese",
    file: "File:Japanese Ichigo Plan - April 1944.jpg",
  },
  {
    id: "sino2-salween-campaign",
    conflict: "second-sino-japanese",
    file: "File:The Salween campaign - 11 May-30 June 1944.jpg",
  },
  {
    id: "sino2-end-salween-campaign",
    conflict: "second-sino-japanese",
    file: "File:End of the Salween campaign - 3 Nov 1944-27 Jan 1945.jpg",
  },
  {
    id: "sino2-chihchiang-campaign",
    conflict: "second-sino-japanese",
    file: "File:The Chihchiang campaign - 8 April-7 June 1945.jpg",
  },
  {
    id: "sino2-china-situation-1944",
    conflict: "second-sino-japanese",
    file: "File:China situation Oct1944.jpg",
  },
  {
    id: "sino2-ichigo-map",
    conflict: "second-sino-japanese",
    file: "File:Ichigo plan.jpg",
  },
  {
    id: "sino2-hukawng-valley",
    conflict: "second-sino-japanese",
    file: "File:Situation map of Hukawng Valley.jpg",
  },
  {
    id: "sino2-india-burma-theater",
    conflict: "second-sino-japanese",
    file: "File:Map of India Burma Theatre.jpg",
  },
  {
    id: "sino2-nanjing-regime",
    conflict: "second-sino-japanese",
    file: "File:Nanjing republic 1940-1945.png",
  },
  {
    id: "sino2-end-wwii",
    conflict: "second-sino-japanese",
    file: "File:Situation at the End of World War Two.PNG",
  },
  {
    id: "sino2-control-1941",
    conflict: "second-sino-japanese",
    file: "File:Second Sino-Japanese War WW2.png",
  },
  {
    id: "sino2-china-proper-1944",
    conflict: "second-sino-japanese",
    file: "File:China Proper 1944.png",
  },
  {
    id: "sino2-claimed-control",
    conflict: "second-sino-japanese",
    file: "File:Japanese claimed zones.png",
  },
  {
    id: "sino2-actual-control",
    conflict: "second-sino-japanese",
    file: "File:Japanese zones of control.png",
  },
  {
    id: "sino2-drives-1937",
    conflict: "second-sino-japanese",
    file: "File:Major Japanese drives in 1937.jpg",
  },
  {
    id: "sino2-shanghai-1937",
    conflict: "second-sino-japanese",
    file: "File:Battle of Shanghai, September-November 1937 - Austrian map.jpg",
  },
  {
    id: "sino2-lincheng-1938",
    conflict: "second-sino-japanese",
    file: "File:Battle of Lincheng, 1938 - Austrian map.jpg",
  },
  {
    id: "sino2-tianyuan-1937",
    conflict: "second-sino-japanese",
    file: "File:Map of northeast China, autumn 1937 - battle of Tianyuan.jpg",
  },
  {
    id: "civil-china-1948",
    conflict: "chinese-civil",
    file: "File:Cina1948.JPG",
  },
  {
    id: "civil-warlords-1929",
    conflict: "chinese-civil",
    file: "File:Militarists China 1929.jpg",
  },
  {
    id: "civil-offensive-apr-oct-1949",
    conflict: "chinese-civil",
    file: "File:Communist Offensives April - October 1949.PNG",
  },
  {
    id: "civil-offensive-sep-nov-1948",
    conflict: "chinese-civil",
    file: "File:Communist Offensives September through November 1948.PNG",
  },
  {
    id: "civil-offensive-nov-1948-jan-1949",
    conflict: "chinese-civil",
    file: "File:Communist Offensives November 1948 - January 1949.PNG",
  },
  {
    id: "civil-nationalist-retreat-to-vietnam",
    conflict: "chinese-civil",
    file: "File:國軍入越形勢圖(1949年上旬).JPG",
  },
  {
    id: "civil-northeast-control-1946",
    conflict: "chinese-civil",
    file: "File:Northeast China- Areas of Politico.Military Control, August 1, 1946 - DPLA - a512c77f1f63a793712231e8ca58afa9.jpg",
  },
  {
    id: "civil-north-control-1945-46",
    conflict: "chinese-civil",
    file: "File:North China Areas of Politico-Military Control - DPLA - 38139702ef980d427886291c13766ab8.jpg",
  },
  {
    id: "civil-communist-areas-1945-47",
    conflict: "chinese-civil",
    file: "File:China Communist Controlled Areas, 1945-1947 - DPLA - fcf9e57e32bee59c1519defdd8d46e43.jpg",
  },
  {
    id: "civil-communist-china-1949",
    conflict: "chinese-civil",
    file: "File:Communist China 14 December 1949 - DPLA - 96c46fc755f7c2c9d8637659fe17a37f.jpg",
  },
  {
    id: "civil-north-control-1946",
    conflict: "chinese-civil",
    file: "File:North China Areas of Politico-Military Control, August 1, 1946 - DPLA - 55ee2dccb421f94c6b1329ea19f83362.jpg",
  },
];

export const HKDSE_EXPANSION4_HISTORICAL_VISUALS: readonly CuratedHistoricalVisualItem[] =
  records.map((record) => {
    const metadata = conflictMetadata[record.conflict];
    const fileName = record.file.slice("File:".length);

    return {
      id: `vis-file-exp4-${record.id}`,
      topicId: metadata.topicId,
      sectionHint: metadata.sectionHint,
      sourceType: "map",
      titleZh: `歷史地圖：「${fileName}」`,
      provenanceZh: "Wikimedia Commons 公有領域／CC0 檔案索引",
      yearLabel: metadata.period,
      visualSummaryZh: record.summaryNote
        ? `${record.summaryNote} ${metadata.summary}`
        : metadata.summary,
      suggestedDbqAngles: [
        "辨認圖例、地點與行軍或控制區，說明地理位置對事件的影響。",
        "配合其他文字或數據史料，評估地圖重建戰局的用途與限制。",
      ],
      provider: "wikimedia",
      searchQuery: record.file,
      rightsNote:
        "Wikimedia Commons 檔案頁標示 Public domain 或 CC0；教師仍須核對香港適用授權、檔案內容及原始製圖年份。",
    };
  });
