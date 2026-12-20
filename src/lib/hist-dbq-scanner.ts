import type { DbqMediaOrigin, DbqSourceType, DbqStage } from "./dbq-types";

export type HistScanTrack =
  | "media-image"
  | "media-table"
  | "school-docx"
  | "publisher-ref-docx"
  | "skip";

export interface HistScanOptions {
  includeSchoolImages: boolean;
  includeSchoolDocx: boolean;
  includePublisherRefs: boolean;
  includeExhibitionPhotos: boolean;
}

export const DEFAULT_HIST_SCAN_OPTIONS: HistScanOptions = {
  includeSchoolImages: true,
  includeSchoolDocx: true,
  includePublisherRefs: true,
  includeExhibitionPhotos: false,
};

export interface HistScanInput {
  relativePath: string;
  size: number;
}

export interface HistClassifiedFile {
  relativePath: string;
  fileName: string;
  ext: string;
  size: number;
  track: HistScanTrack;
  skipReason?: string;
  stage: DbqStage;
  topicId: string;
  sourceType: DbqSourceType;
  title: string;
  provenance: string;
  yearLabel: string;
  originType: DbqMediaOrigin | "publisher" | "past-paper";
}

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const TABLE_EXTENSIONS = new Set([".csv", ".tsv"]);
const DOCX_EXTENSIONS = new Set([".docx"]);

const HIDDEN_OR_TEMP_PATTERN = /(^|\/)(~\$|\._|\.ds_store)/i;
const ADMIN_OR_STUDENT_WORK_PATTERN =
  /(^|\/)(其它文件|課業紀錄表封面|高階思維|佳作|習作簿答案)(\/|$)/;
const NON_DBQ_DOC_PATTERN =
  /默書|教學進度|課程指引|評核分析|試卷分析|paper\s*[12]\s*分析|論述題析論/i;
const EXCLUDED_SENIOR_SCOPE_PATTERN =
  /(^|\/)0\s*引言|0\s*引言|3\.2\s*東南亞|3\.2_seasia|東南亞|4\.3\.2|其他主要衝突/i;
const RANDOM_PHONE_IMAGE_PATTERN = /(^|\/)(whatsapp\s+image|pxl_2026)/i;
const EXHIBITION_PHOTO_PATTERN = /太古.*展覽|信望香港/i;

const ESSAY_ONLY_DOCX_PATTERN =
  /雅集書本論述題|論述題|essay|njcln|(?:^|[\s_-])pp2(?:[\s_.-]|$)|paper[_\s-]*2/i;
const PUBLISHER_REF_PATTERN =
  /wb\s*materials|aristo|雅集|齡記|lingkee|question\s*bank|模擬試題|模擬試卷|mock\s*test|njcdn|\bhnc\b|hist_qb|技能訓練館|1741244675273|dse歷屆試題|歷屆試題|past\s*paper|參考資料/i;
const PUBLISHER_REF_CONTENT_PATTERN =
  /wb\s*materials|aristo|雅集|齡記|lingkee|question\s*bank|模擬試題|模擬試卷|mock\s*test|njcdn|\bhnc\b|hist_qb|技能訓練館|dse歷屆試題|歷屆試題|past\s*paper/i;

export function isPublisherReferenceDocument(path: string, documentText = ""): boolean {
  return PUBLISHER_REF_PATTERN.test(path) || PUBLISHER_REF_CONTENT_PATTERN.test(documentText);
}

function normalizePath(rawPath: string): string {
  return rawPath.replace(/\\/g, "/").replace(/^\/+/, "");
}

function getBaseName(normalizedPath: string): string {
  const parts = normalizedPath.split("/");
  return parts[parts.length - 1] ?? normalizedPath;
}

function getExtLower(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

function stripExt(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function getParentFolderName(normalizedPath: string): string {
  const parts = normalizedPath.split("/").filter(Boolean);
  if (parts.length <= 1) return "校本史料";
  return parts[parts.length - 2] ?? "校本史料";
}

function extractYearLabel(text: string): string {
  const rangeMatch = /\b(1[789]\d{2}|20[0-2]\d)\s*[-–—~]\s*(1[789]\d{2}|20[0-2]\d)\b/.exec(
    text,
  );
  if (rangeMatch) return `${rangeMatch[1]}-${rangeMatch[2]}`;
  const singleMatch = /\b(1[789]\d{2}|20[0-2]\d)\b/.exec(text);
  return singleMatch ? singleMatch[1] : "";
}

export function inferHistStageFromPath(normalizedPath: string): DbqStage {
  if (/(^|\/)初中(\/|$)|中一|中二|中三|\b[sf][123]\b|njcdn|njcln/i.test(normalizedPath)) {
    return "junior";
  }
  if (
    /(^|\/)高中(\/|$)|中四|中五|中六|dse|hkdse|主題[甲乙]|hs-topic|雅集|齡記|aristo|\bhnc\b|hist_qb|question\s*bank|模擬試題|theme\s*[ab]/i.test(
      normalizedPath,
    )
  ) {
    return "senior";
  }
  return "junior";
}

export function inferHistJuniorTopicId(normalizedPath: string): string {
  const topicNumMatch = /課題\s*(\d{1,2})/.exec(normalizedPath);
  if (topicNumMatch) {
    const num = Number(topicNumMatch[1]);
    if (num >= 1 && num <= 12) return `topic-${num}`;
  }
  const tCodeMatch = /(?:^|[_/\s-])t(\d{1,2})(?:[_/\s.-]|$)/i.exec(normalizedPath);
  if (tCodeMatch) {
    const num = Number(tCodeMatch[1]);
    if (num >= 1 && num <= 12) return `topic-${num}`;
  }

  if (/冷戰|美蘇|柏林|古巴|韓戰|越戰/.test(normalizedPath)) return "topic-10";
  if (/聯合國|國際合作/.test(normalizedPath)) return "topic-11";
  if (/香港成長|戰後香港|九七回歸|太古|信望香港/.test(normalizedPath)) return "topic-12";
  if (/早期香港|直至二十世紀初香港|鼠疫|太平山街/.test(normalizedPath)) return "topic-8";
  if (/一戰|一次大戰|二戰|二次大戰|世界大戰|塹壕戰|德雷斯頓|poland/i.test(normalizedPath)) {
    return "topic-9";
  }
  if (/美國/.test(normalizedPath)) return "topic-7";
  if (/殖民擴張|帝國主義/.test(normalizedPath)) return "topic-6";
  if (/近代歐洲|文藝復興|宗教改革|啟蒙|工業革命/.test(normalizedPath)) return "topic-5";
  if (/伊斯蘭/.test(normalizedPath)) return "topic-3";
  if (/古希臘|古羅馬|中古歐洲|歐洲文明/.test(normalizedPath)) return "topic-2";
  if (/人類的需要|古埃及|石器時代/.test(normalizedPath)) return "topic-1";
  return "topic-9";
}

export function inferHistSeniorTopicId(normalizedPath: string): string {
  const themeAMapMatch = /theme\s*a-p(\d+)/i.exec(normalizedPath);
  if (themeAMapMatch) {
    const page = Number(themeAMapMatch[1]);
    if (page >= 150 && page <= 299) return "hs-topic-2";
    if (page >= 300) return "hs-topic-3";
    return "hs-topic-1";
  }
  const themeBMapMatch = /theme\s*b-p(\d+)/i.exec(normalizedPath);
  if (themeBMapMatch) {
    const page = Number(themeBMapMatch[1]);
    if (page >= 160) return "hs-topic-5";
    return "hs-topic-4";
  }

  if (/(^|\/)(1\.?[12]?[\s_]|1\s*香港|引言及主題甲.*1\.)|香港/.test(normalizedPath)) {
    return "hs-topic-1";
  }
  if (/(^|\/)(2\.?[12]?[\s_]|2\s*中國)|中國/.test(normalizedPath)) {
    return "hs-topic-2";
  }
  if (/(^|\/)(3\.?1?[\s_]|3\s*日本)|日本/.test(normalizedPath)) {
    return "hs-topic-3";
  }
  if (/(^|\/)(5\.?[12]?[\s_]|5\s*協作)|經濟.*協作|社會及文化.*協作/.test(normalizedPath)) {
    return "hs-topic-5";
  }
  if (/(^|\/)(4\.?[123]?[\s_]|4\s*主要衝突)|一戰|二戰|冷戰|超級大國|衝突/.test(normalizedPath)) {
    return "hs-topic-4";
  }
  return "hs-topic-4";
}

function buildImageTitle(normalizedPath: string, fileName: string): string {
  const base = stripExt(fileName).trim();
  const themeMapMatch = /^(Theme\s*[AB]-p\d+[a-z]?)-map(?:-C)?$/i.exec(base);
  if (themeMapMatch) {
    const parent = getParentFolderName(normalizedPath)
      .replace(/^\d+\s*/, "")
      .trim();
    return `${parent} 地圖（${themeMapMatch[1]}）`.slice(0, 150);
  }
  return base.slice(0, 150);
}

function inferImageSourceType(normalizedPath: string, fileName: string): DbqSourceType {
  const combined = `${normalizedPath}\n${fileName}`;
  if (/地圖|\bmap\b|版圖/i.test(combined)) return "map";
  if (/漫畫|cartoon/i.test(combined)) return "cartoon";
  if (/海報|poster|宣傳畫/i.test(combined)) return "poster";
  return "photo";
}

export function classifyHistDbqFile(
  input: HistScanInput,
  options: HistScanOptions = DEFAULT_HIST_SCAN_OPTIONS,
): HistClassifiedFile {
  const normalizedPath = normalizePath(input.relativePath);
  const fileName = getBaseName(normalizedPath);
  const ext = getExtLower(fileName);
  const parentFolder = getParentFolderName(normalizedPath);
  const stage = inferHistStageFromPath(normalizedPath);
  const topicId =
    stage === "senior"
      ? inferHistSeniorTopicId(normalizedPath)
      : inferHistJuniorTopicId(normalizedPath);
  const yearLabel = extractYearLabel(fileName);
  const cleanTitle = stripExt(fileName).trim() || fileName;

  const skipped = (skipReason: string): HistClassifiedFile => ({
    relativePath: normalizedPath,
    fileName,
    ext,
    size: input.size,
    track: "skip",
    skipReason,
    stage,
    topicId,
    sourceType: "photo",
    title: cleanTitle,
    provenance: `校本資料（${parentFolder}）`,
    yearLabel,
    originType: "school-upload",
  });

  if (HIDDEN_OR_TEMP_PATTERN.test(normalizedPath)) {
    return skipped("系統隱藏檔或暫存檔");
  }

  if (ext === ".xlsx" || ext === ".xls") {
    return skipped("學生名單／行政試算表（自動排除）");
  }

  if (
    !IMAGE_EXTENSIONS.has(ext) &&
    !TABLE_EXTENSIONS.has(ext) &&
    !DOCX_EXTENSIONS.has(ext)
  ) {
    return skipped("非 DBQ 支援檔案格式");
  }

  if (ADMIN_OR_STUDENT_WORK_PATTERN.test(normalizedPath)) {
    return skipped("行政文件、課業封面或學生佳作（自動排除）");
  }

  if (NON_DBQ_DOC_PATTERN.test(normalizedPath)) {
    return skipped("默書、教學進度或評核分析（非 DBQ 素材）");
  }

  if (EXCLUDED_SENIOR_SCOPE_PATTERN.test(normalizedPath)) {
    return skipped("學校不教範圍（0 引言／3.2 東南亞／4.3.2 其他主要衝突）");
  }

  if (IMAGE_EXTENSIONS.has(ext)) {
    if (RANDOM_PHONE_IMAGE_PATTERN.test(normalizedPath)) {
      return skipped("通訊軟體或手機隨拍圖片（自動排除）");
    }

    if (EXHIBITION_PHOTO_PATTERN.test(normalizedPath)) {
      if (!options.includeExhibitionPhotos) {
        return skipped("太古展覽實拍照片（可在選項中勾選納入）");
      }
      return {
        relativePath: normalizedPath,
        fileName,
        ext,
        size: input.size,
        track: "media-image",
        stage: "junior",
        topicId: "topic-8",
        sourceType: "photo",
        title: `太古「信望香港」展覽照片（${cleanTitle}）`.slice(0, 150),
        provenance: "校本展覽歷史照片（太古「信望香港 信望未來」展覽）",
        yearLabel,
        originType: "school-upload",
      };
    }

    if (!options.includeSchoolImages) {
      return skipped("未勾選匯入校本圖片與地圖");
    }

    const sourceType = inferImageSourceType(normalizedPath, fileName);
    const title = buildImageTitle(normalizedPath, fileName);
    const provenance =
      sourceType === "map"
        ? `${stage === "senior" ? "高中" : "初中"}教學地圖（${parentFolder}）`
        : `校本教學圖像（${parentFolder}）`;

    return {
      relativePath: normalizedPath,
      fileName,
      ext,
      size: input.size,
      track: "media-image",
      stage,
      topicId,
      sourceType,
      title,
      provenance,
      yearLabel,
      originType: "school-upload",
    };
  }

  if (TABLE_EXTENSIONS.has(ext)) {
    if (!options.includeSchoolImages) {
      return skipped("未勾選匯入校本圖片與數據表");
    }
    return {
      relativePath: normalizedPath,
      fileName,
      ext,
      size: input.size,
      track: "media-table",
      stage,
      topicId,
      sourceType: "table",
      title: cleanTitle.slice(0, 150),
      provenance: `校本統計數據表（${parentFolder}）`,
      yearLabel,
      originType: "school-upload",
    };
  }

  // .docx 分類：純論述題排除 -> 出版社／模擬卷參考庫 -> 校本 DBQ 工作紙
  if (ESSAY_ONLY_DOCX_PATTERN.test(normalizedPath)) {
    return skipped("純論述題檔案（不屬 DBQ 素材）");
  }

  if (isPublisherReferenceDocument(normalizedPath)) {
    if (!options.includePublisherRefs) {
      return skipped("出版社題庫／模擬試卷（未勾選匯入參考庫）");
    }
    const isPastPaper =
      /(dse歷屆試題|past\s*paper|歷屆)/i.test(normalizedPath) &&
      !/雅集|齡記|mock|模擬/i.test(normalizedPath);
    return {
      relativePath: normalizedPath,
      fileName,
      ext,
      size: input.size,
      track: "publisher-ref-docx",
      stage,
      topicId,
      sourceType: "text",
      title: cleanTitle.slice(0, 150),
      provenance: isPastPaper ? "歷屆公開試參考題目" : `出版社題庫參考（${parentFolder}）`,
      yearLabel,
      originType: isPastPaper ? "past-paper" : "publisher",
    };
  }

  if (!options.includeSchoolDocx) {
    return skipped("未勾選從校本 DOCX 擷取圖片與表格");
  }

  return {
    relativePath: normalizedPath,
    fileName,
    ext,
    size: input.size,
    track: "school-docx",
    stage,
    topicId,
    sourceType: "photo",
    title: cleanTitle.slice(0, 150),
    provenance: `校本教材（${parentFolder}）`,
    yearLabel,
    originType: "docx-import",
  };
}

export function classifyHistDbqFiles(
  inputs: readonly HistScanInput[],
  options: HistScanOptions = DEFAULT_HIST_SCAN_OPTIONS,
): HistClassifiedFile[] {
  return inputs.map((item) => classifyHistDbqFile(item, options));
}
