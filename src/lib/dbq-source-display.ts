import { inferChartDataFromSource } from "./dbq-chart-inference";
import {
  computeImageTextStatus,
  stripInternalCalloutFields,
  verifyAndNormalizeImageTextCallouts,
} from "./dbq-image-terminology";
import { parseDelimitedTableText } from "./dbq-table-parser";
import type {
  DbqImageTextCallout,
  DbqSource,
  DbqSourceAuthenticity,
  DbqSourceChart,
  DbqSourceTable,
} from "./dbq-types";

const IMAGE_SOURCE_TYPES = new Set<DbqSource["sourceType"]>([
  "cartoon",
  "poster",
  "photo",
  "map",
]);

export interface DbqSourceDisplayPlan {
  effectiveSourceType: DbqSource["sourceType"];
  isImageSource: boolean;
  showImage: boolean;
  showImageFallbackNotice: boolean;
  showChart: boolean;
  showTable: boolean;
  showContent: boolean;
  showImageCaption: boolean;
  showImageTextTranslation: boolean;
  imageAltText: string;
  effectiveChartData: DbqSourceChart | null;
  effectiveTableData: DbqSourceTable | null;
}

const TEXT_EXCERPT_PROTECTION_RE =
  /海報文字|漫畫評論|漫畫研究|漫畫簡介|評論文章|報章評論/;
const CARTOON_SCENE_RE =
  /(?:^(?:【[^】]+】\s*)?(?:這幅|此幅|本幅|該幅)?(?:政治|時事|諷刺)?漫畫(?:中|內|描繪|繪有|畫著|顯示|呈現|刻畫))|(?:(?:漫畫|畫面)(?:中|內|上方|下方|背景|前景|中央|左側|右側)[，,：:\s]*(?:繪有|描繪|畫著|可見|站著|有一|代表|人物|港督|領袖))|(?:背景繪有|手持寫有|高舉「[^」]+」標語|手持「[^」]+」告示牌|寫著「[^」]+」的(?:雨傘|木牌|招牌|盾牌|旗幟|橫額))/;
const CARTOON_META_RE = /(?:政治|時事|諷刺|歷史|報章|政制改革)?漫畫/;
const POSTER_SCENE_RE =
  /(?:^(?:【[^】]+】\s*)?(?:這張|此張|本張|該張)?(?:宣傳|歷史)?海報(?:中|內|描繪|繪有|畫著|中央|上方|下方|印有))|(?:海報(?:中央|背景|上方|下方|畫面)(?:為|繪有|描繪|印有|寫有|寫著))/;
const POSTER_META_RE = /(?:宣傳|歷史|募債|徵兵|戰時|動員)?海報/;

/**
 * 偵測被模型誤標為 `text` 的政治漫畫或歷史海報描述（例如標題或內文已明確描繪漫畫／海報構圖）。
 * 針對引用海報／漫畫文字評論的純文字節錄（如「海報文字與創署宗旨」或「『……」引文）會維持不誤判。
 */
export function inferCartoonOrPosterSourceType(
  source: Pick<
    DbqSource,
    "sourceType" | "title" | "provenance" | "content" | "imageAlt" | "imageCaption" | "tableData" | "chartData"
  >,
): "cartoon" | "poster" | null {
  if (source.sourceType === "cartoon" || source.sourceType === "poster") {
    return source.sourceType;
  }
  if (source.sourceType !== "text" || source.tableData || source.chartData) {
    return null;
  }
  if (TEXT_EXCERPT_PROTECTION_RE.test(source.title)) {
    return null;
  }

  const meta = `${source.title} ${source.provenance}`;
  const sceneText = `${source.imageAlt ?? ""}\n${source.content}`.trim();
  const startsWithQuote = /^[「『“"]/.test(source.content.trim());
  const hasVisualMeta = Boolean(source.imageCaption?.trim() || source.imageAlt?.trim());

  if (
    CARTOON_SCENE_RE.test(sceneText) ||
    (CARTOON_META_RE.test(meta) && (hasVisualMeta || !startsWithQuote))
  ) {
    return "cartoon";
  }

  if (
    POSTER_SCENE_RE.test(sceneText) ||
    (POSTER_META_RE.test(meta) && hasVisualMeta && !startsWithQuote)
  ) {
    return "poster";
  }

  return null;
}

function parseFullWidthPipeTableForDisplay(content: string): DbqSourceTable | null {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[｜|:\s-]+$/.test(l));
  if (lines.length < 2) return null;
  if (!lines.every((l) => l.includes("｜"))) return null;

  const rows = lines.map((l) =>
    l
      .replace(/^｜/, "")
      .replace(/｜$/, "")
      .split("｜")
      .map((cell) => cell.trim()),
  );
  const colCount = rows[0]?.length ?? 0;
  if (colCount < 2) return null;
  if (rows.some((r) => r.length !== colCount)) return null;

  return {
    headers: rows[0].map((h, i) => h || `欄 ${i + 1}`),
    rows: rows.slice(1),
  };
}

/**
 * 當 `sourceType` 為 `table` 且缺少結構化 `tableData` 時，嘗試從全形／半形分隔表、TSV/CSV 或
 * 整齊多行「標籤：內容」條列解析為結構化表格資料。
 */
export function inferTableDataFromSource(
  source: Pick<DbqSource, "sourceType" | "content" | "tableData" | "chartData">,
): DbqSourceTable | null {
  if (source.tableData && source.tableData.headers.length > 0 && source.tableData.rows.length > 0) {
    return source.tableData;
  }
  if (source.sourceType !== "table" || source.chartData) {
    return null;
  }

  const content = source.content.trim();
  if (!content) return null;

  const fullWidth = parseFullWidthPipeTableForDisplay(content);
  if (fullWidth && fullWidth.rows.length > 0) return fullWidth;

  const delimited = parseDelimitedTableText(content);
  if (delimited && delimited.rows.length > 0) return delimited;

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return null;

  const keyValueRows: [string, string][] = [];
  for (const line of lines) {
    const match = /^([^：:]{2,36})[：:]\s*(.+)$/.exec(line);
    if (!match) return null;
    keyValueRows.push([match[1].trim(), match[2].trim()]);
  }

  return {
    headers: ["項目", "內容"],
    rows: keyValueRows,
  };
}

/**
 * 統一決定學生作答介面中每一則 DBQ 史料的視覺呈現規則：
 * - 政治漫畫／圖像載入實圖時不顯示畫面分析 (`content`、`imageAlt`)；可顯示獨立的圖中文字譯註。
 * - 統計圖表／數據表只要可呈現圖表或表格，只顯示圖表／表格，絕不在下方附帶文字描述 (`content`)。
 */
export function resolveDbqSourceDisplay(
  source: DbqSource,
  options?: { imageFailed?: boolean },
): DbqSourceDisplayPlan {
  const effectiveSourceType = inferCartoonOrPosterSourceType(source) ?? source.sourceType;
  const isImageSource = IMAGE_SOURCE_TYPES.has(effectiveSourceType);
  const showImage = Boolean(source.imageUrl?.trim() && !options?.imageFailed);

  const effectiveTableData =
    source.tableData && source.tableData.headers.length > 0 && source.tableData.rows.length > 0
      ? source.tableData
      : source.sourceType === "table" && !source.chartData
        ? inferTableDataFromSource(source)
        : null;

  const effectiveChartData =
    source.chartData ??
    (showImage
      ? null
      : inferChartDataFromSource({
          ...source,
          tableData: effectiveTableData ?? undefined,
        }));

  const showChart = Boolean(effectiveChartData);
  const showTable = Boolean(
    effectiveTableData &&
      effectiveTableData.headers.length > 0 &&
      effectiveTableData.rows.length > 0,
  );
  const showImageFallbackNotice =
    !showImage &&
    !showChart &&
    (effectiveSourceType === "cartoon" || effectiveSourceType === "poster");

  let showContent: boolean;
  if (showChart || showTable) {
    showContent = false;
  } else if (isImageSource) {
    showContent = !showImage;
  } else {
    showContent = true;
  }

  const captionTrimmed = source.imageCaption?.trim() ?? "";
  const showImageCaption =
    effectiveSourceType === "cartoon"
      ? false
      : Boolean(captionTrimmed && captionTrimmed !== source.title.trim());

  return {
    effectiveSourceType,
    isImageSource,
    showImage,
    showImageFallbackNotice,
    showChart,
    showTable,
    showContent,
    showImageCaption,
    showImageTextTranslation: Boolean(isImageSource && showImage && source.imageTextTranslation?.trim()),
    imageAltText: source.title,
    effectiveChartData,
    effectiveTableData,
  };
}

export interface DbqSourceAuthenticityBadge {
  status: DbqSourceAuthenticity;
  label: string;
  disclosure: string | null;
  isAiReconstruction: boolean;
  isVerified: boolean;
}

/**
 * 統一決定學生介面上的史料真實性標籤與揭露聲明。
 * AI 生成情境／漫畫永不得標示為真實一手史料。
 */
export function resolveDbqSourceAuthenticity(source: DbqSource): DbqSourceAuthenticityBadge {
  const raw = source.sourceAuthenticity;
  const prov = `${source.provenance} ${source.title}`;
  const looksAi =
    raw === "ai-reconstruction" ||
    /AI\s*創作|AI\s*生成|非真實史料|情境重構/.test(prov);

  if (looksAi) {
    return {
      status: "ai-reconstruction",
      label: "AI 創作歷史情境（非真實史料）",
      disclosure:
        "此素材由 AI 輔助創作以輔助理解歷史情境，並非真實一手歷史文件或當時漫畫；不可作為評估史料真偽、原作者意圖或真實歷史輿論的依據。",
      isAiReconstruction: true,
      isVerified: false,
    };
  }
  if (raw === "verified-archival-source") {
    return {
      status: "verified-archival-source",
      label: "真實歷史史料（已核實）",
      disclosure: null,
      isAiReconstruction: false,
      isVerified: true,
    };
  }
  if (raw === "verified-published-source") {
    return {
      status: "verified-published-source",
      label: "真實歷史史料（已核實）",
      disclosure: null,
      isAiReconstruction: false,
      isVerified: true,
    };
  }
  if (raw === "verified-textbook-adaptation") {
    return {
      status: "verified-textbook-adaptation",
      label: "已核實教材改編",
      disclosure: "此史料改編自已核實教學資料或出版物，非檔案原件逐字影印。",
      isAiReconstruction: false,
      isVerified: true,
    };
  }
  if (raw === "rejected") {
    return {
      status: "rejected",
      label: "已退回素材",
      disclosure: "此素材未能通過核實，暫不適合作為正式評核史料。",
      isAiReconstruction: false,
      isVerified: false,
    };
  }
  return {
    status: raw ?? "unverified",
    label: "待核實史料",
    disclosure: "此史料尚未完成獨立出處核實，請配合教材與其他史料審慎查證。",
    isAiReconstruction: false,
    isVerified: false,
  };
}

interface CuratedImageTranslationRule {
  originalText: string;
  translation: string;
  objectLocation: string;
  translationLine: string;
  confidence: "high" | "medium" | "low";
  textRole: DbqImageTextCallout["textRole"];
  boundingBox?: DbqImageTextCallout["boundingBox"];
  ocrConfidence: "high" | "medium" | "low";
  translationConfidence: "high" | "medium" | "low";
  translationSource: "curated";
  verificationStatus: "verified-translation";
}

const VALTMAN_1978_CURATED_RULES: CuratedImageTranslationRule[] = [
  {
    originalText: "CHINA",
    translation: "中國",
    objectLocation: "漫畫右側噴火龍背上的英文標籤",
    translationLine: "CHINA：中國（標示於漫畫右側噴火龍背上）",
    confidence: "high",
    textRole: "object-label",
    boundingBox: { x: 0.66, y: 0.14, width: 0.24, height: 0.22 },
    ocrConfidence: "high",
    translationConfidence: "high",
    translationSource: "curated",
    verificationStatus: "verified-translation",
  },
  {
    originalText: "Valtman'78",
    translation: "瓦爾特曼 1978 年署名（漫畫家簽名）",
    objectLocation: "漫畫右下角署名方框",
    translationLine: "Valtman'78：瓦爾特曼 1978 年署名（漫畫右下角）",
    confidence: "high",
    textRole: "caption",
    boundingBox: { x: 0.80, y: 0.89, width: 0.18, height: 0.09 },
    ocrConfidence: "high",
    translationConfidence: "high",
    translationSource: "curated",
    verificationStatus: "verified-translation",
  },
];

const CURATED_DBQ_IMAGE_TRANSLATIONS: Readonly<Record<string, CuratedImageTranslationRule[]>> = {
  dbq_e006807331104ae3: [
    {
      originalText: "League of Nations",
      translation: "國際聯盟",
      objectLocation: "威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）",
      translationLine: "League of Nations：國際聯盟（標示於威爾遜遞向和平鴿的粗大橄欖枝主幹／樹幹狀枝幹）",
      confidence: "high",
      textRole: "object-label",
      boundingBox: { x: 0.44, y: 0.36, width: 0.25, height: 0.14 },
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
  dbq_6c55e5f92a894591: VALTMAN_1978_CURATED_RULES,
};

function normalizeTranslationKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[「」『』“”"'`’]/g, "")
    .replace(/\s+/g, " ");
}

function normalizeCompactText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s：:，,。．.；;、（）()「」『』“”"'`’—–\-•*]+/g, "");
}

function confidenceRank(level?: "high" | "medium" | "low"): number {
  if (level === "high") return 3;
  if (level === "medium") return 2;
  if (level === "low") return 1;
  return 0;
}

function calloutQualityScore(c: DbqImageTextCallout): number {
  return (
    (c.translationSource === "curated" ? 100 : c.translationSource === "manual" ? 120 : 10) +
    confidenceRank(c.verificationStatus === "verified-translation" ? "high" : c.ocrConfidence ?? c.confidence) * 10 +
    confidenceRank(c.translationConfidence ?? c.confidence) * 5 +
    Math.min(c.objectLocation.length, 40) * 0.1
  );
}

/**
 * 單一真實來源（Single Source of Truth）：統一整理 DBQ 圖像文字譯註供學生端史料卡、
 * 燈箱及 API 序列化共用，避免 `imageTextTranslation` 與 `imageTextCallouts` 重複顯示同一標籤。
 *
 * 規則：
 *   - 相同 `originalText` 且相同 `objectLocation` 的 callout 合併，保留來源權威度與置信度較高者。
 *   - 同一 `originalText` 但明確位於不同物件位置（如左／右兩處 `CHINA`）則予以保留。
 *   - `imageTextTranslation` 拆行後，凡已涵蓋於任一 callout 的 `originalText` 或 `translation` 的行會自動略過，
 *     僅保留尚未結構化的舊資料行（legacy-only），確保舊資料相容且絕不重複顯示。
 */
export function resolveDbqImageTranslationDisplay(
  source: Pick<DbqSource, "imageTextTranslation" | "imageTextCallouts">,
): {
  callouts: DbqImageTextCallout[];
  residualTranslationLines: string[];
  hasAnyTranslation: boolean;
} {
  const dedupedCallouts: DbqImageTextCallout[] = [];
  const calloutIndexByExactKey = new Map<string, number>();

  for (const callout of source.imageTextCallouts ?? []) {
    const origKey = normalizeTranslationKey(callout.originalText);
    const locKey = normalizeTranslationKey(callout.objectLocation);
    if (!origKey) continue;
    const exactKey = `${origKey}||${locKey}`;
    const existingIdx = calloutIndexByExactKey.get(exactKey);
    if (existingIdx !== undefined) {
      if (calloutQualityScore(callout) > calloutQualityScore(dedupedCallouts[existingIdx])) {
        dedupedCallouts[existingIdx] = callout;
      }
      continue;
    }
    calloutIndexByExactKey.set(exactKey, dedupedCallouts.length);
    dedupedCallouts.push(callout);
  }

  const rawLines = (source.imageTextTranslation ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[•*\-–—]\s*/, "").trim())
    .filter((line) => line.length > 0);

  const seenLines = new Set<string>();
  const residualTranslationLines: string[] = [];

  for (const line of rawLines) {
    const compactLine = normalizeCompactText(line);
    if (!compactLine || seenLines.has(compactLine)) continue;
    seenLines.add(compactLine);

    const coveredByCallout = dedupedCallouts.some((c) => {
      const compactOrig = normalizeCompactText(c.originalText);
      const compactTrans = normalizeCompactText(c.translation);
      return (
        (compactOrig.length > 0 && compactLine.includes(compactOrig)) ||
        (compactTrans.length >= 2 && compactLine.includes(compactTrans))
      );
    });
    if (!coveredByCallout) {
      residualTranslationLines.push(line);
    }
  }

  return {
    callouts: dedupedCallouts,
    residualTranslationLines,
    hasAnyTranslation: dedupedCallouts.length > 0 || residualTranslationLines.length > 0,
  };
}

/**
 * 針對已確認需補充外文標籤中譯的指定 DBQ 題組，非破壞性地補齊繁體中文譯註與物件定位標記
 * （保留原圖及原有英文文字，並以結構化 callout 為單一來源去重舊譯註與重複位置）。
 * 同時對所有題組執行香港歷史科標準譯名規範化、計算 `imageTextStatus`，並移除內部審核欄位 `reviewerNote`。
 */
const NO_FOREIGN_TEXT_DBQ_ASSETS = new Set<string>([
  "dbqimg_e29c311b6cb44c1b", // 1922年東亞銀行純繁體中文報章商業廣告，不含外文標籤
]);

const CURATED_DBQ_ASSET_TRANSLATIONS: Readonly<Record<string, CuratedImageTranslationRule[]>> = {
  dbqimg_a87739a54fa04352: VALTMAN_1978_CURATED_RULES,
  dbqimg_0300f89e446a4c01: [
    {
      originalText: "U.N. NUCLEAR WATCHDOG",
      translation: "聯合國核武監察機構",
      objectLocation: "小狗頸上名牌",
      translationLine: "U.N. NUCLEAR WATCHDOG：聯合國核武監察機構（小狗頸上名牌）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "IRAN",
      translation: "伊朗",
      objectLocation: "大型惡犬身上標籤",
      translationLine: "IRAN：伊朗（大型惡犬身上標籤）",
      confidence: "high",
      textRole: "entity-name",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "Cox & Forkum ©2004",
      translation: "Cox & Forkum 2004年漫畫署名",
      objectLocation: "漫畫角落署名處",
      translationLine: "Cox & Forkum ©2004：Cox & Forkum 2004年漫畫署名（漫畫角落署名處）",
      confidence: "high",
      textRole: "footnote",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
  dbqimg_66c77086cf6641fd: [
    {
      originalText: "LEAGUE OF NATIONS",
      translation: "國際聯盟",
      objectLocation: "威爾遜遞給白鴿的巨型橄欖枝上",
      translationLine: "LEAGUE OF NATIONS：國際聯盟（威爾遜遞給白鴿的巨型橄欖枝上）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "OVERWEIGHTED.",
      translation: "負擔過重。",
      objectLocation: "漫畫下方標題",
      translationLine: "OVERWEIGHTED.：負擔過重。（漫畫下方標題）",
      confidence: "high",
      textRole: "caption",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
  dbqimg_f5f14431138f4bcf: [
    {
      originalText: "CUTTING IT OFF.",
      translation: "剪掉它。",
      objectLocation: "漫畫標題／下方英文圖說",
      translationLine: "CUTTING IT OFF.：剪掉它。（漫畫標題／下方英文圖說）",
      confidence: "high",
      textRole: "caption",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "CHINA",
      translation: "中國",
      objectLocation: "人物衣袍／帽飾標籤",
      translationLine: "CHINA：中國（人物衣袍／帽飾標籤）",
      confidence: "high",
      textRole: "entity-name",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "Despotism",
      translation: "專制統治",
      objectLocation: "被剪下的辮子標籤",
      translationLine: "Despotism：專制統治（被剪下的辮子標籤）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "SELF-GOVERNMENT",
      translation: "自治／共和自治",
      objectLocation: "剪刀刃身標籤",
      translationLine: "SELF-GOVERNMENT：自治／共和自治（剪刀刃身標籤）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
  dbqimg_bfa9d3635676470e: [
    {
      originalText: "INDUSTRIALIZED COUNTRY",
      translation: "工業化國家",
      objectLocation: "左側工廠煙囪及污染排放處",
      translationLine: "INDUSTRIALIZED COUNTRY：工業化國家（左側工廠煙囪及污染排放處）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "DEVELOPING COUNTRY",
      translation: "發展中國家",
      objectLocation: "右側較小工廠或發展中國家區域",
      translationLine: "DEVELOPING COUNTRY：發展中國家（右側較小工廠或發展中國家區域）",
      confidence: "high",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "CAGLECARTOONS.COM",
      translation: "Cagle Cartoons 漫畫版權署名",
      objectLocation: "漫畫邊緣署名處",
      translationLine: "CAGLECARTOONS.COM：Cagle Cartoons 漫畫版權署名（漫畫邊緣署名處）",
      confidence: "high",
      textRole: "footnote",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
  dbqimg_22b9e01069344050: [
    {
      originalText: "The Unspeakable Turk.",
      translation: "難以言喻的土耳其人（當時西方諷刺鄂圖曼帝國的慣用語）",
      objectLocation: "漫畫標題／下方英文圖說",
      translationLine: "The Unspeakable Turk.：難以言喻的土耳其人（當時西方諷刺鄂圖曼帝國的慣用語）",
      confidence: "high",
      textRole: "caption",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
    {
      originalText: "DEUTSCHLAND UEBER ALLES.",
      translation: "德意志高於一切（德國國歌首句，漫畫中用以諷刺德國的軍事野心）",
      objectLocation: "漫畫框內德文標語",
      translationLine: "DEUTSCHLAND UEBER ALLES.：德意志高於一切（德國國歌首句，漫畫中用以諷刺德國的軍事野心）",
      confidence: "high",
      textRole: "caption",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    },
  ],
};

function resolveSourceAssetId(source: DbqSource): string | null {
  if (source.assetId?.trim()) return source.assetId.trim();
  const match = /\/api\/dbq\/assets\/(dbqimg_[a-z0-9]+)/i.exec(source.imageUrl ?? "");
  return match ? match[1]! : null;
}

export function applyCuratedDbqImageTranslations(
  promptId: string,
  sources: DbqSource[],
): DbqSource[] {
  const promptRules = CURATED_DBQ_IMAGE_TRANSLATIONS[promptId] ?? [];

  return sources.map((source) => {
    const assetId = resolveSourceAssetId(source);
    const assetRules = assetId ? (CURATED_DBQ_ASSET_TRANSLATIONS[assetId] ?? []) : [];
    const rules = [...promptRules, ...assetRules];
    const effectiveType = inferCartoonOrPosterSourceType(source) ?? source.sourceType;
    const isVisual = IMAGE_SOURCE_TYPES.has(effectiveType) || Boolean(source.imageUrl?.trim());
    if (!isVisual) return source;

    const existingCallouts: DbqImageTextCallout[] = source.imageTextCallouts ?? [];
    const mergedCallouts: DbqImageTextCallout[] = [...existingCallouts];
    for (const rule of rules) {
      const ruleOrigKey = normalizeTranslationKey(rule.originalText);
      const curatedEntry: DbqImageTextCallout = {
        originalText: rule.originalText,
        translation: rule.translation,
        objectLocation: rule.objectLocation,
        confidence: rule.confidence,
        textRole: rule.textRole,
        ...(rule.boundingBox ? { boundingBox: rule.boundingBox } : {}),
        ocrConfidence: rule.ocrConfidence,
        translationConfidence: rule.translationConfidence,
        translationSource: rule.translationSource,
        verificationStatus: rule.verificationStatus,
      };
      // 以已核對之 curated 規則覆蓋相同 originalText 的舊有／模糊位置 callout（避免同時顯示兩個 League of Nations）
      const matchingIndices = mergedCallouts
        .map((c, idx) => (normalizeTranslationKey(c.originalText) === ruleOrigKey ? idx : -1))
        .filter((idx) => idx >= 0);

      if (matchingIndices.length === 0) {
        mergedCallouts.push(curatedEntry);
      } else {
        const keepIdx = matchingIndices[0];
        const existingExact = mergedCallouts[keepIdx];
        // 若已有教師手動編輯版本則保留；否則以已核實 curated 規則取代過時位置或低權威項目
        if (existingExact.translationSource !== "manual") {
          mergedCallouts[keepIdx] = curatedEntry;
        }
        // 移除同一個 originalText 的多餘重複項目（若為 curated 單一已知標籤）
        for (let i = matchingIndices.length - 1; i >= 1; i -= 1) {
          mergedCallouts.splice(matchingIndices[i], 1);
        }
      }
    }

    const rawYear = source.provenanceMeta?.year?.match(/\b(1[5-9]\d{2}|20[0-2]\d)\b/)?.[1];
    const terminologyContext = {
      ...(rawYear ? { year: Number(rawYear) } : {}),
      provenance: source.provenance,
      title: source.title,
    };
    const normalizedCallouts =
      mergedCallouts.length > 0
        ? stripInternalCalloutFields(
            verifyAndNormalizeImageTextCallouts(mergedCallouts, terminologyContext),
          )
        : undefined;

    // 保留尚未被 callout 涵蓋的舊版純文字譯註行，避免遺失 legacy 資料亦不重複已結構化標籤
    const display = resolveDbqImageTranslationDisplay({
      imageTextTranslation: source.imageTextTranslation,
      imageTextCallouts: normalizedCallouts,
    });
    const nextTranslationLines = [
      ...display.callouts.map((c) => {
        const matchedRule = rules.find(
          (r) =>
            normalizeTranslationKey(r.originalText) === normalizeTranslationKey(c.originalText) &&
            normalizeTranslationKey(r.objectLocation) === normalizeTranslationKey(c.objectLocation),
        );
        return matchedRule
          ? matchedRule.translationLine
          : `${c.originalText}：${c.translation}${c.objectLocation ? `（${c.objectLocation}）` : ""}`;
      }),
      ...display.residualTranslationLines,
    ];

    const nextSource: DbqSource = {
      ...source,
      imageTextTranslation: nextTranslationLines.length > 0 ? nextTranslationLines.join("\n") : undefined,
      ...(normalizedCallouts && normalizedCallouts.length > 0 ? { imageTextCallouts: normalizedCallouts } : {}),
    };

    if (
      assetId &&
      NO_FOREIGN_TEXT_DBQ_ASSETS.has(assetId) &&
      nextTranslationLines.length === 0 &&
      (!normalizedCallouts || normalizedCallouts.length === 0)
    ) {
      return { ...nextSource, imageTextStatus: "no-foreign-text" };
    }

    const imageTextStatus = computeImageTextStatus(nextSource);
    return imageTextStatus ? { ...nextSource, imageTextStatus } : nextSource;
  });
}
