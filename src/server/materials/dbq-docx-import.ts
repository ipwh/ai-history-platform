/**
 * DOCX 資料題（DBQ）、短答／論述題、表格與圖片資產解析模組。
 *
 * 雙軌隔離原則（Hard Constraint）：
 * 1. 出版社題庫、模擬卷與歷屆試題（NJCDN / NJCLN / HNC / Hist_QB / 技能訓練館 /
 *    MockTest / 齡記 / 雅集 / 測驗卷 / 1741244675273）只寫入伺服器端
 *    `dbq_reference_samples` 與 `essay_reference_samples` 作 AI 生成與批改參照，
 *    絕對不可寫入學生可見之 `dbq_prompts` / `essay_prompts`。
 * 2. 只有校本自編教材（校本課業、小組討論、補充工作紙、額外補充工作紙、_論述題、
 *    第一學期測驗）可寫入 `dbq_prompts` / `essay_prompts`（預設草稿，待教師審核）
 *    及 `grading_calibration_samples`。
 * 3. 高中材料會過濾學校不教範圍（0 引言、3.2 東南亞、4.3.2 其他主要衝突）及默書檔。
 */
import { createHash } from "node:crypto";
import path from "node:path";
import JSZip from "jszip";
import mammoth from "mammoth";

import {
  DBQ_SUB_SKILL_LABELS,
  type DbqExamFormat,
  type DbqInquiryStep,
  type DbqScaffoldPrompt,
  type DbqSkill,
  type DbqSource,
  type DbqSourceTable,
  type DbqStage,
  type DbqStructuredMarkingPoint,
  type DbqSubQuestionTeacher,
  type DbqSubSkill,
} from "../../lib/dbq-types";
import {
  type EssayGradeBand,
  type EssayPromptStage,
  type EssayQuestionFormat,
  type EssaySampleDiagnosis,
  type EssayThemeScope,
  type EssayType,
} from "../../lib/essay-types";
import { detectExcludedSeniorScope } from "../services/essay-similarity";
import {
  inferEssayTypeFromPrompt,
  inferSeniorTopicsFromPrompt,
} from "../services/essay-reference-import";
import { parseDocx } from "./docx";
import { listDocxImagesInDocumentOrder } from "./docx-images";

/* ------------------------------------------------------------------ */
/* 路徑分類與隔離守門員                                                */
/* ------------------------------------------------------------------ */

const PUBLISHER_PATH_PATTERNS = [
  /njcdn/i,
  /njcln/i,
  /\bhnc\b/i,
  /hist_qb/i,
  /question\s*bank/i,
  /技能訓練館/,
  /mock\s*test/i,
  /模擬試卷/,
  /模擬試題/,
  /測驗卷/,
  /齡記/,
  /雅集/,
  /aristo/i,
  /lingkee/i,
  /1741244675273/,
  /歷史資料題[：:]/,
  /題庫/,
];

const SCHOOL_AUTHORED_PATTERNS = [
  /校本課業/,
  /小組討論/,
  /補充工作紙/,
  /額外補充工作紙/,
  /_論述題/,
  /論述題工作紙/,
  /第一學期測驗/,
  /校本練習/,
];

const NON_WORKSHEET_SKIP_PATTERNS = [
  /默書/,
  /課程指引/,
  /教學進度/,
  /評核分析/,
  /試卷分析/,
  /paper\s*[12]\s*分析/i,
  /0\s*引言/,
  /東南亞/,
  /其他主要衝突/,
  /4\.3\.2/,
  /3\.2/,
  /~\$/,
  /\/\._/,
  /^\._/,
];

export function isPublisherDocxPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  return PUBLISHER_PATH_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isSchoolAuthoredDocxPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  if (isPublisherDocxPath(normalized)) return false;
  return SCHOOL_AUTHORED_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function shouldSkipDocxPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  if (NON_WORKSHEET_SKIP_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
  if (detectExcludedSeniorScope(normalized).length > 0) return true;
  return false;
}

export function computePromptFingerprint(text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/[\s\u3000]+/g, "")
    .replace(/[，。！？；：「」『』（）()\[\]、,.;:!?'"]/g, "");
  return createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

/* ------------------------------------------------------------------ */
/* 課題、技能與題型推斷                                                */
/* ------------------------------------------------------------------ */

export function inferStageFromPathOrText(filePath: string, text = ""): DbqStage {
  const combined = `${filePath}\n${text.slice(0, 600)}`.replace(/\\/g, "/");
  if (/\/高中\/|中四|中五|中六|dse|hkdse|主題[甲乙]|hs-topic|雅集模擬|齡記.*評估/i.test(combined)) {
    return "senior";
  }
  return "junior";
}

export function inferJuniorTopicId(filePath: string, text = ""): string {
  const normalized = filePath.replace(/\\/g, "/");
  const topicNumMatch = normalized.match(/課題\s*(\d{1,2})/);
  if (topicNumMatch) {
    const num = Number(topicNumMatch[1]);
    if (num >= 1 && num <= 12) return `topic-${num}`;
  }
  const altNumMatch = normalized.match(/中[一二三].*?題\s*(\d{1,2})/);
  if (altNumMatch) {
    const num = Number(altNumMatch[1]);
    if (num >= 1 && num <= 12) return `topic-${num}`;
  }

  const probe = `${normalized}\n${text.slice(0, 1200)}`;
  if (/冷戰|美蘇|柏林危機|古巴飛彈|古巴導彈|韓戰|越戰|馬歇爾|鐵幕|北約|華約/.test(probe)) {
    return "topic-10";
  }
  if (/聯合國|國際合作|氣候變化|非政府組織|環保|維持和平/.test(probe)) {
    return "topic-11";
  }
  if (/日佔|淪陷|三年零八個月|香港成長|戰後香港|九七回歸|香港回歸|華人領袖|東華三院/.test(probe)) {
    return /19世紀末|鴉片戰爭|香港殖民/.test(probe) && !/日佔|戰後|回歸/.test(probe)
      ? "topic-8"
      : "topic-12";
  }
  if (/一戰|第一次世界大戰|巴黎和會|凡爾賽條約|二戰|第二次世界大戰|集體安全|經濟大衰退|法西斯|納粹|希特拉|猶太大屠殺/.test(probe)) {
    return "topic-9";
  }
  if (/美國革命|獨立宣言|西進運動|南北內戰|林肯|華盛頓|聯邦憲法/.test(probe)) {
    return "topic-7";
  }
  if (/殖民擴張|帝國主義|新帝國主義|瓜分非洲|白人的負擔/.test(probe)) {
    return "topic-6";
  }
  if (/文藝復興|宗教改革|馬丁路德|科學革命|啟蒙運動|工業革命|法國大革命/.test(probe)) {
    return "topic-5";
  }
  if (/早期香港|姓族|鄧氏|非物質文化遺產|長洲太平清醮/.test(probe)) {
    return "topic-4";
  }
  if (/伊斯蘭|穆罕默德|阿拉伯|歐亞文化交流|十字軍/.test(probe)) {
    return "topic-3";
  }
  if (/古希臘|雅典|斯巴達|古羅馬|中古歐洲|封建制度|基督宗教/.test(probe)) {
    return "topic-2";
  }
  if (/石器時代|尼羅河|古埃及|兩河流域/.test(probe)) {
    return "topic-1";
  }
  return "topic-9";
}

export function inferSeniorTopicAndTheme(
  filePath: string,
  text = "",
): { topicIds: string[]; curriculumTheme: EssayThemeScope } {
  const probe = `${filePath.replace(/\\/g, "/")}\n${text.slice(0, 1500)}`;
  const inferred = inferSeniorTopicsFromPrompt(probe);
  if (inferred.topicIds.length > 0 && !probe.includes("主題甲") && !probe.includes("主題乙")) {
    return inferred;
  }

  const topicIds = new Set<string>(inferred.topicIds);
  if (/香港|中港|本地發展|香港政制|經濟轉型/.test(probe)) topicIds.add("hs-topic-1");
  if (/中國|辛亥|五四|改革開放|共產黨|毛澤東|鄧小平|抗戰|內戰/.test(probe)) topicIds.add("hs-topic-2");
  if (/日本|明治|軍國主義|戰後日本|大正/.test(probe)) topicIds.add("hs-topic-3");
  if (/一戰|二戰|巴黎和會|凡爾賽|國聯|冷戰|美蘇|北約|歐盟|國際合作|聯合國/.test(probe)) {
    topicIds.add("hs-topic-4");
  }
  if (/歐洲|工業|法西斯|民族主義|殖民主義|現代化|社會福利/.test(probe)) {
    topicIds.add("hs-topic-5");
  }

  const ids = topicIds.size > 0 ? [...topicIds] : ["hs-topic-4"];
  const hasA = ids.some((id) => id === "hs-topic-1" || id === "hs-topic-2" || id === "hs-topic-3");
  const hasB = ids.some((id) => id === "hs-topic-4" || id === "hs-topic-5");
  const curriculumTheme: EssayThemeScope = hasA && hasB ? "AB" : hasA ? "A" : "B";
  return { topicIds: ids, curriculumTheme };
}

/** 過濾校本檔案內常見的跨課題錯貼區塊（例如課題7開首殘留課題5文藝復興、課題10殘留課題9集體安全） */
export function isBlockRelevantToTopic(topicId: string, blockText: string): boolean {
  const clean = blockText.trim();
  if (!clean) return false;
  if (topicId === "topic-7") {
    const mentionsTopic5 = /文藝復興|宗教改革|馬丁路德|啟蒙運動|科學革命|法國大革命|路易十六/.test(clean);
    const mentionsTopic7 = /美國|十三州|獨立宣言|西進|南北內戰|林肯|華盛頓|蓄奴|黑奴/.test(clean);
    if (mentionsTopic5 && !mentionsTopic7) return false;
  }
  if (topicId === "topic-10") {
    const mentionsTopic9 = /集體安全|國際聯盟|國聯|慕尼黑協定|綏靖政策|九一八事變/.test(clean);
    const mentionsTopic10 = /冷戰|美蘇|杜魯門|馬歇爾|柏林|北約|華約|古巴|韓戰|越戰|鐵幕|戈爾巴喬夫/.test(clean);
    if (mentionsTopic9 && !mentionsTopic10) return false;
  }
  return true;
}

export function inferDbqSubSkills(text: string): DbqSubSkill[] {
  const matched: DbqSubSkill[] = [];
  if (/漫畫|海報|插圖|圖畫|卡通|諷刺/.test(text)) matched.push("cartoon-reading");
  if (/統計|數據|圖表|表格|百分比|趨勢/.test(text)) matched.push("data-trend");
  if (/比較|異同|不同之處|相同之處|立場|態度|看法|同意與否/.test(text)) {
    matched.push("multi-perspective");
  }
  if (/假如你是|設身處地|書信|演講辭|代入|感想/.test(text)) matched.push("empathy-scenario");
  if (/局限|不足|可靠性|偏頗|客觀|多大程度|用處|有用/.test(text)) {
    matched.push("usefulness-limitation");
  }
  return matched;
}

export function inferPrimaryDbqSkill(
  subSkills: DbqSubSkill[],
  maxMarks: number,
  text = "",
): DbqSkill {
  if (subSkills.includes("usefulness-limitation") || /用處|局限|多大程度|是否同意/.test(text)) {
    return "source-evaluation";
  }
  if (subSkills.includes("multi-perspective") || /比較|異同|不同之處/.test(text)) {
    return "compare-sources";
  }
  if (maxMarks >= 6 || /就你所知|個人所知|結合歷史知識|除了資料/.test(text)) {
    return "source-and-knowledge";
  }
  return "clue-inference";
}

function inferSourceTypesFromText(text: string): DbqSource["sourceType"][] {
  const types = new Set<DbqSource["sourceType"]>();
  if (/漫畫|cartoon/i.test(text)) types.add("cartoon");
  if (/表\s*[一二三四A-Z1-9]|統計|數據|百分比|%/.test(text)) types.add("table");
  if (/演說|宣言|講話|演講|條約/.test(text)) types.add("speech");
  if (/地圖|路線圖|勢力範圍/.test(text)) types.add("map");
  if (/照片|圖片|相片/.test(text)) types.add("photo");
  if (/對話|訪問/.test(text)) types.add("dialogue");
  if (types.size === 0) types.add("text");
  return [...types];
}

function buildScaffoldForSubQuestion(
  question: string,
  subSkills: DbqSubSkill[],
  stage: DbqStage,
): DbqScaffoldPrompt | undefined {
  if (stage !== "junior") return undefined;
  const stepQuestions: string[] = [];
  let binaryChoicePrompt: string | undefined;
  const sentenceStarters: string[] = [];

  if (subSkills.includes("cartoon-reading")) {
    stepQuestions.push("先圈出漫畫中最誇張的人物、服飾、武器或文字標籤，再推想作者想諷刺或批評甚麼現象。");
    binaryChoicePrompt = "作者對漫畫主角主要持正面讚揚還是負面批評態度？試以畫中一個視覺線索作證。";
    sentenceStarters.push("根據資料中描繪的……，可見作者對……抱持（支持／批評）態度，因為……");
  } else if (subSkills.includes("multi-perspective")) {
    stepQuestions.push("分別找出兩項資料在目標、立場或結果上的關鍵詞，先列共通點再列差異。");
    binaryChoicePrompt = "兩項資料的核心觀點較接近「完全一致」，還是「方向相同但方法不同」？";
    sentenceStarters.push("相同點方面，兩項資料均顯示……；不同點方面，資料甲強調……，而資料乙則主張……");
  } else if (
    subSkills.includes("usefulness-limitation") ||
    /就你所知|個人所知|多大程度/.test(question)
  ) {
    stepQuestions.push("第一步：從資料中抽出兩項具體線索並標註資料編號；第二步：補上課本學過的背景事件作雙軌論證。");
    sentenceStarters.push("根據資料，……反映……；就我所知，當時還發生了……，可見……");
  } else {
    stepQuestions.push(`細讀題幹關鍵詞（「${question.slice(0, 18)}…」），先在資料找出對應句子，切忌整段照抄。`);
    sentenceStarters.push("從資料可見，……，這說明……");
  }

  return {
    stepQuestions,
    binaryChoicePrompt,
    sentenceStarters,
  };
}

function buildStructuredPointsFromRaw(
  rawPoints: string[],
  maxMarks: number,
  questionText: string,
  sourceLabels: string[],
): DbqStructuredMarkingPoint[] {
  if (rawPoints.length === 0) return [];
  const needsOwnKnowledge =
    maxMarks >= 6 || /就你所知|個人所知|結合歷史知識/.test(questionText);
  const perMark = Math.max(0.5, Math.round((maxMarks / rawPoints.length) * 2) / 2);
  return rawPoints.slice(0, 6).map((point, index) => {
    const isKnowledge = /個人所知|史實|背景|課本|外來知識|結合所學/.test(point);
    const isSource =
      /資料|漫畫|表格|引文|clue/i.test(point) || sourceLabels.some((lbl) => point.includes(lbl));
    const basis: DbqStructuredMarkingPoint["basis"] =
      isKnowledge && !isSource
        ? "knowledge"
        : isSource && !isKnowledge
          ? "source"
          : needsOwnKnowledge && index >= Math.floor(rawPoints.length / 2)
            ? "knowledge"
            : "synthesis";
    return {
      point,
      maxMarks: perMark,
      basis,
      ...(basis === "source" && sourceLabels.length > 0 ? { requiredSourceLabels: [sourceLabels[0]] } : {}),
    };
  });
}

/* ------------------------------------------------------------------ */
/* HTML 表格抽取（保留 <table border> 原貌供 DBQ 表格題展示）           */
/* ------------------------------------------------------------------ */

function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractHtmlTablesAsDbqTables(html: string): DbqSourceTable[] {
  const tables: DbqSourceTable[] = [];
  const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];

  for (const tableHtml of tableMatches) {
    const rowMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    const matrix: string[][] = [];
    for (const rowHtml of rowMatches) {
      const cellMatches = rowHtml.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) ?? [];
      const row = cellMatches.map((cell) => stripHtmlTags(cell));
      if (row.some((cell) => cell.length > 0)) {
        matrix.push(row);
      }
    }
    if (matrix.length < 2) continue;
    // 略過明顯係試卷「題號|資料|題目|分值|答案」結構表或單欄純外框表
    const headerJoined = matrix[0].join("|");
    if (/題號|評卷參考|評分準則|考生表現|Level/.test(headerJoined)) continue;
    if (matrix[0].length < 2) continue;

    const colCount = Math.max(...matrix.map((r) => r.length));
    const padRow = (r: string[]) => Array.from({ length: colCount }, (_, idx) => r[idx] ?? "");
    tables.push({
      headers: padRow(matrix[0]),
      rows: matrix.slice(1, 14).map(padRow),
    });
  }
  return tables;
}

/* ------------------------------------------------------------------ */
/* 1. 出版社「|」管線格式解析器（NJCDN 資料題 ／ NJCLN 論述題）       */
/* ------------------------------------------------------------------ */

export interface ParsedPipeDbqReference {
  stage: DbqStage;
  topicId: string;
  sectionIds: string[];
  skillType: DbqSkill;
  subSkills: DbqSubSkill[];
  sourceTypes: string[];
  markPattern: string;
  title: string;
  sampleSummary: string;
  structureNotes: string;
  promptFingerprint: string;
  originType: "publisher" | "past-paper";
  sourceFile: string;
}

export function parsePipeDbqDocx(
  text: string,
  options: { filePath: string; originType?: "publisher" | "past-paper" },
): ParsedPipeDbqReference[] {
  const filePath = options.filePath;
  const originType = options.originType ?? "publisher";
  const fileName = path.basename(filePath, path.extname(filePath));
  const stage = inferStageFromPathOrText(filePath, text);
  const defaultTopicId = stage === "senior" ? inferSeniorTopicAndTheme(filePath, text).topicIds[0] : inferJuniorTopicId(filePath, text);

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 偵測「|題號|資料|...」或含多個 | 分隔欄位的記錄
  const pipeRecords: string[] = [];
  let buffer = "";
  for (const line of lines) {
    const pipeCount = (line.match(/\|/g) ?? []).length;
    if (pipeCount >= 2 || /^\|/.test(line)) {
      if (buffer) pipeRecords.push(buffer);
      buffer = line;
    } else if (buffer) {
      buffer += `\n${line}`;
    }
  }
  if (buffer) pipeRecords.push(buffer);

  const results: ParsedPipeDbqReference[] = [];
  const seenFingerprints = new Set<string>();

  if (pipeRecords.length > 0) {
    for (let idx = 0; idx < pipeRecords.length; idx++) {
      const record = pipeRecords[idx];
      if (detectExcludedSeniorScope(record).length > 0) continue;
      const cells = record
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length < 2) continue;
      const joined = cells.join("\n");
      if (/^題號$|^題目$|^資料$/.test(cells[0]) && cells.length <= 5 && idx === 0) continue;

      const marksMatches = [...joined.matchAll(/（\s*(\d{1,2})\s*分\s*）|\(\s*(\d{1,2})\s*分\s*\)|(\d{1,2})\s*marks?/gi)];
      const marks = marksMatches
        .map((m) => Number(m[1] ?? m[2] ?? m[3]))
        .filter((n) => Number.isFinite(n) && n > 0 && n <= 20);
      const totalMarks = marks.reduce((sum, n) => sum + n, 0) || 8;
      const markPattern = marks.length > 0 ? marks.join("+") : `${totalMarks}`;

      const subSkills = inferDbqSubSkills(joined);
      const skillType = inferPrimaryDbqSkill(subSkills, Math.max(totalMarks, ...(marks.length ? marks : [4])));
      const sourceTypes = inferSourceTypesFromText(joined);
      const topicId = stage === "senior" ? inferSeniorTopicAndTheme(filePath, joined).topicIds[0] : inferJuniorTopicId(filePath, joined) || defaultTopicId;
      const fingerprint = computePromptFingerprint(joined.slice(0, 500));
      if (seenFingerprints.has(fingerprint)) continue;
      seenFingerprints.add(fingerprint);

      // 只保存結構摘要與命題模式，不將出版社完整文章題目公開予學生
      const questionLines = joined
        .split(/\n/)
        .filter((l) => /\？|\?|分\s*）|\(\d+\)/.test(l))
        .slice(0, 4)
        .map((l) => l.slice(0, 140));

      results.push({
        stage,
        topicId,
        sectionIds: [],
        skillType,
        subSkills,
        sourceTypes,
        markPattern,
        title: `${fileName} #${results.length + 1}`,
        sampleSummary:
          questionLines.join(" / ").slice(0, 400) ||
          joined.replace(/\s+/g, " ").slice(0, 260),
        structureNotes: `題型欄位：${sourceTypes.join("＋")}；配分模式：${markPattern}分；能力：${subSkills.join("、")}`,
        promptFingerprint: fingerprint,
        originType,
        sourceFile: fileName,
      });
    }
  }

  // 後備：非管線排版之出版社模擬卷 / 試題庫檔案（整份或按「資料題」分段萃摘要）
  if (results.length === 0 && text.trim().length >= 80 && detectExcludedSeniorScope(text).length === 0) {
    const blocks = text.split(/(?=第[一二三四五六七八九十\d]+\s*題|資料題\s*\d+|Question\s*\d+)/g).filter((b) => b.trim().length >= 60);
    const chosen = blocks.length > 0 ? blocks.slice(0, 12) : [text];
    for (const block of chosen) {
      if (detectExcludedSeniorScope(block).length > 0) continue;
      const marks = [...block.matchAll(/（\s*(\d{1,2})\s*分\s*）|\(\s*(\d{1,2})\s*分\s*\)/g)]
        .map((m) => Number(m[1] ?? m[2]))
        .filter((n) => Number.isFinite(n) && n > 0 && n <= 20);
      const subSkills = inferDbqSubSkills(block);
      const skillType = inferPrimaryDbqSkill(subSkills, marks.length ? Math.max(...marks) : 6);
      const sourceTypes = inferSourceTypesFromText(block);
      const fingerprint = computePromptFingerprint(block.slice(0, 500));
      if (seenFingerprints.has(fingerprint)) continue;
      seenFingerprints.add(fingerprint);

      results.push({
        stage,
        topicId: defaultTopicId,
        sectionIds: [],
        skillType,
        subSkills,
        sourceTypes,
        markPattern: marks.length > 0 ? marks.join("+") : "8",
        title: chosen.length > 1 ? `${fileName} (${results.length + 1})` : fileName,
        sampleSummary: block.replace(/\s+/g, " ").slice(0, 360),
        structureNotes: `來源文件：${fileName}；資料類型：${sourceTypes.join("＋")}；技能：${subSkills.join("、")}`,
        promptFingerprint: fingerprint,
        originType,
        sourceFile: fileName,
      });
    }
  }

  return results;
}

export interface ParsedPipeEssayReference {
  stage: EssayPromptStage;
  examYear: string;
  paperLabel: string;
  curriculumTheme: EssayThemeScope;
  topicIds: string[];
  essayType: EssayType;
  promptText: string;
  notes: string;
  rubricSummary: string;
  originType: "publisher" | "past-paper";
}

export function parsePipeEssayDocx(
  text: string,
  options: { filePath: string; originType?: "publisher" | "past-paper"; examYear?: string },
): ParsedPipeEssayReference[] {
  const filePath = options.filePath;
  const originType = options.originType ?? "publisher";
  const fileName = path.basename(filePath, path.extname(filePath));
  const stage: EssayPromptStage = inferStageFromPathOrText(filePath, text);
  const yearMatch = fileName.match(/(20\d{2})/);
  const examYear = options.examYear ?? (yearMatch ? yearMatch[1] : "");

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const records: string[] = [];
  let buf = "";
  for (const line of lines) {
    const pipeCount = (line.match(/\|/g) ?? []).length;
    if (pipeCount >= 1 || /^\d+[.、]/.test(line) || /^（?\d{1,2}分/.test(line)) {
      if (buf && (pipeCount >= 1 || /^\d+[.、]/.test(line))) {
        records.push(buf);
        buf = line;
      } else {
        buf = buf ? `${buf}\n${line}` : line;
      }
    } else if (buf) {
      buf += `\n${line}`;
    }
  }
  if (buf) records.push(buf);

  const results: ParsedPipeEssayReference[] = [];
  const seen = new Set<string>();

  const candidates = records.length > 0 ? records : text.split(/\n{2,}/);
  for (const raw of candidates) {
    if (detectExcludedSeniorScope(raw).length > 0) continue;
    const cells = raw.split("|").map((c) => c.trim()).filter(Boolean);
    const questionCandidate = (cells.find((c) => c.length >= 12 && (/\？|\?|「|試述|簡述|分析|解釋|同意/.test(c))) ?? cells[0] ?? raw)
      .replace(/^\d+[.、]\s*/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (questionCandidate.length < 12 || questionCandidate.length > 900) continue;
    if (/^(題號|課題|評分標準|參考答案)/.test(questionCandidate)) continue;

    const fp = computePromptFingerprint(questionCandidate);
    if (seen.has(fp)) continue;
    seen.add(fp);

    const marksMatch = raw.match(/（\s*(\d{1,2})\s*分\s*）|\(\s*(\d{1,2})\s*分\s*\)/);
    const marksStr = marksMatch ? `${marksMatch[1] ?? marksMatch[2]}分` : stage === "junior" ? "6-10分" : "15分";
    const essayType = inferEssayTypeFromPrompt(questionCandidate);

    let topicIds: string[];
    let curriculumTheme: EssayThemeScope = "B";
    if (stage === "senior") {
      const seniorInfo = inferSeniorTopicAndTheme(filePath, questionCandidate);
      topicIds = seniorInfo.topicIds;
      curriculumTheme = seniorInfo.curriculumTheme;
    } else {
      topicIds = [inferJuniorTopicId(filePath, questionCandidate)];
      curriculumTheme = "B";
    }

    const answerPreview = cells.length > 1 ? cells.slice(1).join(" / ").slice(0, 320) : "";

    results.push({
      stage,
      examYear,
      paperLabel: fileName.slice(0, 40),
      curriculumTheme,
      topicIds,
      essayType,
      promptText: questionCandidate,
      notes: `匯入自 ${fileName}（僅伺服器端 AI 生成／批改參照）`,
      rubricSummary: answerPreview
        ? `建議配分：${marksStr}；重點指標：${answerPreview}`
        : `建議配分：${marksStr}；題型：${essayType}`,
      originType,
    });
  }

  return results;
}

/* ------------------------------------------------------------------ */
/* 2. 校本 DBQ 工作紙與小組討論解析器（支援圖片與表格）                */
/* ------------------------------------------------------------------ */

export interface DocxExtractedImageInput {
  buffer: Buffer;
  mimeType: string;
  altText: string;
  fileName: string;
}

export interface ParsedSchoolDbqPrompt {
  title: string;
  stage: DbqStage;
  topicId: string;
  sectionIds: string[];
  skillType: DbqSkill;
  subSkills: DbqSubSkill[];
  examFormat: DbqExamFormat;
  difficulty: 1 | 2 | 3;
  inquirySteps?: DbqInquiryStep[];
  sources: DbqSource[];
  subQuestions: DbqSubQuestionTeacher[];
  rubricNotes: string;
  promptFingerprint: string;
  createdAssetIds: string[];
}

function mimeFromImageEntry(entryName: string): string {
  const ext = path.extname(entryName).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".gif") return "image/gif";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

function splitSourcesFromText(
  text: string,
  tables: DbqSourceTable[],
  imageAssets: { assetId: string; url: string; alt: string }[],
): DbqSource[] {
  const sourceHeaderRegex =
    /(?:^|\n)\s*((?:資料|來源)\s*(?:[A-Za-z一二三四五六甲乙丙丁戊]|\d+)[：:.\s]?[^\n]*)/g;
  const matches = [...text.matchAll(sourceHeaderRegex)];

  const rawSources: DbqSource[] = [];
  if (matches.length > 0) {
    for (let i = 0; i < matches.length && rawSources.length < 5; i++) {
      const start = (matches[i].index ?? 0) + matches[i][0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
      const header = matches[i][1].trim();
      const bodyRaw = text.slice(start, end);
      // 若包含明顯問題題號（例如 `1.` / `(a)`）則在問題開頭截斷資料正文
      const questionCut = bodyRaw.search(/\n\s*(?:問題|提問|討論問題|\(?\d+[.、）)]\s*|（[a-d一二三]）)/);
      const content = (questionCut > 30 ? bodyRaw.slice(0, questionCut) : bodyRaw)
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 1800);

      if (content.length < 15 && imageAssets.length <= i) continue;

      const labelMatch = header.match(/(?:資料|來源)\s*([A-Za-z一二三四五六甲乙丙丁戊\d]+)/);
      const label = labelMatch ? `資料 ${labelMatch[1]}` : `資料 ${rawSources.length + 1}`;
      const inferredTypes = inferSourceTypesFromText(`${header}\n${content}`);
      const table = inferredTypes.includes("table") && tables.length > 0 ? tables.shift() : undefined;
      const asset = imageAssets[rawSources.length];

      rawSources.push({
        label,
        title: header.slice(0, 80),
        provenance: header.slice(0, 80),
        content: content || (asset ? `（見配圖：${asset.alt || header}）` : header),
        sourceType: table ? "table" : asset ? "cartoon" : inferredTypes[0] ?? "text",
        ...(table ? { tableData: table } : {}),
        ...(asset
          ? {
              imageUrl: asset.url,
              imageAlt: asset.alt || header,
              imageCaption: asset.alt || header,
            }
          : {}),
      });
    }
  }

  // 若無顯式「資料A/甲」標題但有表格或長文本，保留第一份綜合作為資料甲
  if (rawSources.length === 0) {
    const firstPart = text
      .split(/\n\s*(?:問題|討論問題|1[.、])\s+/)[0]
      ?.trim()
      .slice(0, 1600);
    if ((firstPart && firstPart.length >= 40) || tables.length > 0 || imageAssets.length > 0) {
      const table = tables[0];
      const asset = imageAssets[0];
      rawSources.push({
        label: "資料 A",
        title: "校本閱讀資料",
        provenance: "校本教材摘錄",
        content: firstPart || "（請參照下方數據表或圖片資料作答）",
        sourceType: table ? "table" : asset ? "cartoon" : "text",
        ...(table ? { tableData: table } : {}),
        ...(asset
          ? {
              imageUrl: asset.url,
              imageAlt: asset.alt || "校本歷史圖片資料",
              imageCaption: asset.alt || "校本歷史圖片資料",
            }
          : {}),
      });
    }
  }

  return rawSources;
}

function extractSubQuestionsFromText(
  text: string,
  topicId: string,
  stage: DbqStage,
  sourceLabels: string[],
): DbqSubQuestionTeacher[] {
  // 尋找出現在問題區段後的各分題
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const subQuestions: DbqSubQuestionTeacher[] = [];

  for (let i = 0; i < lines.length && subQuestions.length < 6; i++) {
    const line = lines[i];
    if (!isBlockRelevantToTopic(topicId, line)) continue;

    // 匹配 (a) / a) / 1. / (1) / 問題1 等分題行，且須帶問號或分值或提問動詞
    const qMatch = line.match(
      /^(?:問題\s*)?(?:(\([a-e1-6]\)|[a-e]\)|[1-6][.、]|（[a-e一二三四]）))\s*(.+)$/i,
    );
    if (!qMatch) continue;
    const rawBody = qMatch[2].trim();
    const looksLikeQuestion =
      /\？|\?|（\s*\d{1,2}\s*分|\(\s*\d{1,2}\s*分|指出|解釋|比較|試說明|有多大程度|是否同意|為何|如何/.test(
        rawBody,
      );
    if (!looksLikeQuestion || rawBody.length < 8) continue;

    const marksMatch = rawBody.match(/（\s*(\d{1,2})\s*分\s*）|\(\s*(\d{1,2})\s*分\s*\)/);
    const marks = Math.min(15, Math.max(1, Number(marksMatch?.[1] ?? marksMatch?.[2] ?? (stage === "senior" ? 6 : 4))));
    const questionText = rawBody
      .replace(/（\s*\d{1,2}\s*分\s*）|\(\s*\d{1,2}\s*分\s*\)/g, "")
      .trim();

    // 向後收集 1-3 行參考答案／作答提示
    const markingPoints: string[] = [];
    for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
      const next = lines[j];
      if (/^(?:\([a-e1-6]\)|[a-e]\)|[1-6][.、]|資料|來源)/.test(next)) break;
      const ansMatch = next.match(/^(?:參考答案|答案|評分參考|作答提示|得分要點)[：:\s]*(.+)$/);
      if (ansMatch && ansMatch[1].trim().length >= 3) {
        markingPoints.push(...ansMatch[1].split(/[；;]/).map((s) => s.trim()).filter(Boolean));
      } else if (next.startsWith("•") || next.startsWith("-") || next.startsWith("－")) {
        markingPoints.push(next.replace(/^[•\-－]\s*/, "").trim());
      }
    }

    const subSkills = inferDbqSubSkills(questionText);
    const needsOwnKnowledge =
      marks >= 6 || /就你所知|個人所知|結合歷史知識/.test(questionText);
    const fallbackPoints =
      markingPoints.length > 0
        ? markingPoints.slice(0, 6)
        : [
            `準確引用${sourceLabels[0] ?? "資料"}中的具體線索回應提問`,
            needsOwnKnowledge
              ? "結合課本史實背景作雙軌闡述，避免只複述資料"
              : "以清晰史論句式直接回答題目關鍵字詞",
          ];

    const label = `(${String.fromCharCode(97 + subQuestions.length)})`;
    subQuestions.push({
      id: `q${subQuestions.length + 1}`,
      label,
      question: questionText.slice(0, 500),
      marks,
      skillHint: subSkills.map((s) => DBQ_SUB_SKILL_LABELS[s]).join("、"),
      subSkills,
      scaffold: buildScaffoldForSubQuestion(questionText, subSkills, stage),
      markingPoints: fallbackPoints,
      structuredMarkingPoints: buildStructuredPointsFromRaw(
        fallbackPoints,
        marks,
        questionText,
        sourceLabels,
      ),
      commonPitfalls: [
        "切忌直接大段抄錄資料原文而不作歸納或闡釋",
        ...(marks >= 6 ? ["高分題必須兼顧資料線索與個人所知史實"] : []),
      ],
    });
  }

  return subQuestions;
}

export async function parseSchoolDbqDocx(
  buffer: Buffer,
  options: {
    filePath: string;
    saveImageAsset?: (img: DocxExtractedImageInput) => Promise<{ assetId: string; url: string }>;
  },
): Promise<ParsedSchoolDbqPrompt | null> {
  if (shouldSkipDocxPath(options.filePath)) return null;

  const fileName = path.basename(options.filePath, path.extname(options.filePath));
  const parsed = await parseDocx(buffer, fileName);
  const fullText = parsed.blocks
    .map((b) => b.text)
    .filter((t) => t && !t.includes("圖片內容未能自動擷取"))
    .join("\n");

  if (fullText.trim().length < 60) return null;
  if (detectExcludedSeniorScope(`${options.filePath}\n${fullText}`).length > 0) return null;

  const stage = inferStageFromPathOrText(options.filePath, fullText);
  const topicId =
    stage === "senior"
      ? inferSeniorTopicAndTheme(options.filePath, fullText).topicIds[0]
      : inferJuniorTopicId(options.filePath, fullText);

  // 過濾錯貼跨課題區塊
  const cleanedText = parsed.blocks
    .map((b) => b.text)
    .filter((t) => isBlockRelevantToTopic(topicId, t))
    .join("\n");

  // 取得 HTML 表格
  let tables: DbqSourceTable[] = [];
  try {
    const htmlRes = await mammoth.convertToHtml({ buffer });
    tables = extractHtmlTablesAsDbqTables(htmlRes.value ?? "");
  } catch {
    tables = [];
  }

  // 擷取並儲存 DOCX 內嵌圖片（漫畫／歷史照片／地圖）
  const savedAssets: { assetId: string; url: string; alt: string }[] = [];
  if (options.saveImageAsset) {
    try {
      const imageEntries = await listDocxImagesInDocumentOrder(buffer);
      if (imageEntries.length > 0) {
        const zip = await JSZip.loadAsync(buffer);
        for (const entryPath of imageEntries.slice(0, 4)) {
          const entry = zip.file(entryPath);
          if (!entry) continue;
          const imgBuffer = await entry.async("nodebuffer");
          // 過濾極小圖示／裝飾線（< 1.5KB）
          if (imgBuffer.length < 1500) continue;
          const mimeType = mimeFromImageEntry(entryPath);
          const alt = `${fileName} 資料圖片 ${savedAssets.length + 1}`;
          const saved = await options.saveImageAsset({
            buffer: imgBuffer,
            mimeType,
            altText: alt,
            fileName: path.basename(entryPath),
          });
          savedAssets.push({ ...saved, alt });
        }
      }
    } catch {
      // 圖片解析失敗時仍保留文字與表格題組
    }
  }

  const sources = splitSourcesFromText(cleanedText, tables, savedAssets);
  if (sources.length === 0) return null;

  const sourceLabels = sources.map((s) => s.label);
  const subQuestions = extractSubQuestionsFromText(cleanedText, topicId, stage, sourceLabels);
  if (subQuestions.length === 0) return null;

  const allSubSkills = [...new Set(subQuestions.flatMap((sq) => sq.subSkills ?? []))];
  const totalMarks = subQuestions.reduce((sum, sq) => sum + sq.marks, 0);
  const skillType = inferPrimaryDbqSkill(
    allSubSkills,
    Math.max(...subQuestions.map((q) => q.marks)),
    subQuestions.map((q) => q.question).join("\n"),
  );

  const examFormat: DbqExamFormat =
    stage === "senior"
      ? "senior-dse"
      : /bd|基礎|課業|練習/i.test(fileName)
        ? "junior-quick"
        : "junior-exam";

  // 高中小組討論多則資料自動生成逐步推論導引（InquirySteps）
  const inquirySteps: DbqInquiryStep[] | undefined =
    stage === "senior" && sources.length >= 2
      ? sources.slice(0, 4).map((src) => ({
          sourceLabel: src.label,
          question: `細讀${src.label}（${src.provenance}），摘錄一項最關鍵的事實或立場線索：`,
        }))
      : undefined;

  const promptFingerprint = computePromptFingerprint(
    `${fileName}|${sources.map((s) => s.content.slice(0, 80)).join("|")}|${subQuestions.map((q) => q.question).join("|")}`,
  );

  return {
    title: fileName.slice(0, 120),
    stage,
    topicId,
    sectionIds: [],
    skillType,
    subSkills: allSubSkills,
    examFormat,
    difficulty: examFormat === "junior-quick" ? 1 : totalMarks >= 12 ? 3 : 2,
    ...(inquirySteps ? { inquirySteps } : {}),
    sources,
    subQuestions,
    rubricNotes: `校本匯入自 ${fileName}（來源檔為校本教材，匯入預設為草稿待教師確認後發布）。`,
    promptFingerprint,
    createdAssetIds: savedAssets.map((a) => a.assetId),
  };
}

/* ------------------------------------------------------------------ */
/* 3. 校本論述題與 A/B/C/D 分級範文／批改校正樣本解析器                */
/* ------------------------------------------------------------------ */

export interface ParsedCalibrationDraft {
  kind: "dbq" | "essay";
  stage: EssayPromptStage;
  topicId: string;
  promptTitle: string;
  essayType?: EssayType;
  targetBandOrScore: EssayGradeBand;
  sampleText: string;
  teacherCommentary: string;
  keyFlaws: string[];
  originType: "school-authored";
  sourceFile: string;
}

export interface ParsedSchoolEssayDraft {
  stage: EssayPromptStage;
  title: string;
  promptText: string;
  curriculumTheme: EssayThemeScope;
  topicIds: string[];
  essayType: EssayType;
  questionFormat: EssayQuestionFormat;
  maxMarks: number;
  sampleDiagnosis?: EssaySampleDiagnosis;
  calibrations: ParsedCalibrationDraft[];
  promptFingerprint: string;
}

function mapGradeLetterToBand(raw: string): EssayGradeBand {
  const upper = raw.toUpperCase();
  if (upper.includes("A") || upper.includes("甲") || upper.includes("5**")) return "excellent";
  if (upper.includes("B") || upper.includes("乙") || upper.includes("4")) return "good";
  if (upper.includes("C") || upper.includes("丙") || upper.includes("3")) return "solid-basic";
  return "needs-improvement";
}

export async function parseSchoolEssayDocx(
  buffer: Buffer,
  options: { filePath: string },
): Promise<ParsedSchoolEssayDraft | null> {
  if (shouldSkipDocxPath(options.filePath)) return null;

  const fileName = path.basename(options.filePath, path.extname(options.filePath));
  const parsed = await parseDocx(buffer, fileName);
  const stage: EssayPromptStage = inferStageFromPathOrText(options.filePath, parsed.blocks.map((b) => b.text).join("\n"));

  const juniorTopicId = stage === "junior" ? inferJuniorTopicId(options.filePath, fileName) : "hs-topic-4";
  const cleanedBlocks = parsed.blocks
    .map((b) => b.text.trim())
    .filter((t) => t.length > 0 && isBlockRelevantToTopic(juniorTopicId, t));
  const fullText = cleanedBlocks.join("\n");
  if (fullText.length < 40) return null;
  if (detectExcludedSeniorScope(`${options.filePath}\n${fullText}`).length > 0) return null;

  // 抽出題幹：尋找帶問號、雙引號或「試評估／你是否同意／試討論／試述」的行
  const promptLine =
    cleanedBlocks.find(
      (line) =>
        line.length >= 16 &&
        line.length <= 450 &&
        (/\？|\?/.test(line) || /試分析|試述|解釋你的答案|同意嗎|有多大程度|評論|假如你是/.test(line)) &&
        !/^(?:等級|Level|評語|範文|學生|參考答案)/i.test(line),
    ) ?? cleanedBlocks[0].slice(0, 300);

  const essayType = inferEssayTypeFromPrompt(promptLine);
  const { topicIds, curriculumTheme } =
    stage === "senior"
      ? inferSeniorTopicAndTheme(options.filePath, `${fileName}\n${promptLine}`)
      : { topicIds: [juniorTopicId], curriculumTheme: "B" as const };

  let questionFormat: EssayQuestionFormat = "standard";
  let maxMarks = stage === "senior" ? 15 : 8;
  if (stage === "junior") {
    if (/假如你是|書信|演講辭|同理心/.test(promptLine)) {
      questionFormat = "empathy-writing";
      maxMarks = 8;
    } else if (/（\s*[4-7]\s*分\s*）/.test(promptLine)) {
      questionFormat = "junior-short";
      maxMarks = 6;
    } else {
      questionFormat = "junior-structured";
      maxMarks = 10;
    }
  } else if (/\([a-b]\)|第一部分|兩部分/.test(promptLine)) {
    questionFormat = "two-part";
  } else if (!/「.*」/.test(promptLine) && /討論|分析|比較|評估/.test(promptLine)) {
    questionFormat = "direct-discussion";
  }

  // 解析等級 A / B / C / D 學生範文與評語作為校正樣本
  const calibrations: ParsedCalibrationDraft[] = [];
  const sampleMarkers = [...fullText.matchAll(/(?:^|\n)\s*(?:等級|Level|水準|樣本)\s*([A-D甲乙丙丁1-5*＋+]+)[：:\s（(]?([^\n）)]*)[）)]?/gi)];
  for (let i = 0; i < sampleMarkers.length && calibrations.length < 6; i++) {
    const start = (sampleMarkers[i].index ?? 0) + sampleMarkers[i][0].length;
    const end = i + 1 < sampleMarkers.length ? (sampleMarkers[i + 1].index ?? fullText.length) : fullText.length;
    const rawBlock = fullText.slice(start, end).trim();
    if (rawBlock.length < 30) continue;

    const commentIdx = rawBlock.search(/\n\s*(?:教師評語|評語|評分說明|評鑑|總評)[：:]/);
    const excerpt = (commentIdx > 20 ? rawBlock.slice(0, commentIdx) : rawBlock.slice(0, 1200)).trim();
    const comment = (commentIdx > 20 ? rawBlock.slice(commentIdx) : "校本論述範文評級參考樣本").trim().slice(0, 800);
    const rawLevel = sampleMarkers[i][1];
    const band = mapGradeLetterToBand(rawLevel);
    const cleanedComment = comment.replace(/^(?:教師評語|評語)[：:\s]*/, "").trim();

    calibrations.push({
      kind: "essay",
      stage,
      topicId: topicIds[0],
      promptTitle: promptLine.slice(0, 120),
      essayType,
      targetBandOrScore: band,
      sampleText: excerpt,
      teacherCommentary: `${sampleMarkers[i][2]?.trim() ? `等級 ${rawLevel}（${sampleMarkers[i][2].trim()}）：` : `等級 ${rawLevel}：`}${comment}`,
      keyFlaws:
        band === "needs-improvement" || band === "solid-basic"
          ? [cleanedComment.slice(0, 120) || "史實論證與比較深度不足"]
          : [],
      originType: "school-authored",
      sourceFile: fileName,
    });
  }

  // 若有「由你做閱卷員」病文樣本（例如 C/D 級短文配教師評語）
  const weakCal = calibrations.find(
    (c) => c.targetBandOrScore === "needs-improvement" || c.targetBandOrScore === "solid-basic",
  );
  const sampleDiagnosis: EssaySampleDiagnosis | undefined = weakCal
    ? {
        label: "校本習作診斷示例",
        bandLabel: weakCal.targetBandOrScore,
        excerpt: weakCal.sampleText.slice(0, 600),
        flaws: [
          "史實舉例或因果扣題仍有不足",
          weakCal.teacherCommentary.slice(0, 140),
        ].filter(Boolean),
        upgradeKey:
          "下筆時應先界定關鍵詞，每段以主題句扣題，再用具體年份／條約／人物史實支撐，並比較相對重要性。",
      }
    : undefined;

  return {
    stage,
    title: fileName.slice(0, 120),
    promptText: promptLine.slice(0, 900),
    curriculumTheme,
    topicIds,
    essayType,
    questionFormat,
    maxMarks,
    ...(sampleDiagnosis ? { sampleDiagnosis } : {}),
    calibrations,
    promptFingerprint: computePromptFingerprint(promptLine),
  };
}
