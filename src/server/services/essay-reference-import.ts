/**
 * 教師端公開試參考試題文字擷取與解析工具。
 *
 * 支援：
 *   1. 純文字批次貼上（自動拆分編號論述題 1.–7.）；
 *   2. DOCX（mammoth）與 PDF（unpdf）文字擷取；
 *   3. 偵測純掃描版 PDF（如考評局掃描試卷無內嵌文字層時，如實回報並提示教師貼上題幹
 *      或改用已 OCR 的 PDF／DOCX，不偽造內容）。
 */
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

import type { EssayThemeScope, EssayType } from "@/lib/essay-types";
import { SENIOR_CURRICULUM_TOPICS } from "../seed/senior-curriculum";

export interface ParsedReferenceDraft {
  paperLabel: string;
  promptText: string;
  essayType: EssayType;
  topicIds: string[];
  curriculumTheme: EssayThemeScope;
}

export function inferEssayTypeFromPrompt(text: string): EssayType {
  if (/分水嶺|轉捩點|轉變與延續|轉變和延續|watershed/i.test(text)) return "watershed";
  if (/比較.*異同|異同|比較.*和|compare/i.test(text)) return "comparison";
  if (/最重要.*角色|扮演.*角色|最重要的因素|most important role/i.test(text)) return "role-weighing";
  if (/選擇以下其中一項|對該地區發展的重要性|對.*發展的重要性/.test(text) && !/多大程度|有多重要|是否同意/.test(text)) {
    return "event-significance";
  }
  if (/多大程度|有多重要|to what extent|how important/i.test(text)) return "extent-evaluation";
  return "factor-weighing";
}

export function inferSeniorTopicsFromPrompt(text: string): {
  topicIds: string[];
  curriculumTheme: EssayThemeScope;
} {
  const matched: string[] = [];
  const topicKeywords: Record<string, RegExp> = {
    "hs-topic-1": /香港|港英|轉口|工業發展|新市鎮|基本法|中英聯合聲明|楊慕琦|葛量洪|麥理浩/,
    "hs-topic-2": /中國|清末新政|辛亥革命|五四|南京政府|毛澤東|大躍進|文革|文化大革命|改革開放|鄧小平|國共/,
    "hs-topic-3": /日本|明治|軍國主義|盟軍佔領|三藩市條約|福田主義|中曾根|經濟奇蹟/,
    "hs-topic-4": /歐洲|一次大戰|第一次世界大戰|二次大戰|第二次世界大戰|巴黎和會|凡爾賽|國際聯盟|1929|冷戰|美蘇|波斯尼亞|九一八|韓戰|古巴/,
    "hs-topic-5": /聯合國|歐洲經濟統合|歐盟|馬歇爾|世衛|世界衛生組織|環境|醫療|京都|人口|資源|國際協作/,
  };

  for (const topic of SENIOR_CURRICULUM_TOPICS) {
    const pattern = topicKeywords[topic.id];
    if (pattern?.test(text)) matched.push(topic.id);
  }

  const finalTopicIds = matched.length > 0 ? matched : ["hs-topic-1"];
  const hasA = finalTopicIds.some((id) => ["hs-topic-1", "hs-topic-2", "hs-topic-3"].includes(id));
  const hasB = finalTopicIds.some((id) => ["hs-topic-4", "hs-topic-5"].includes(id));
  const curriculumTheme: EssayThemeScope = hasA && hasB ? "AB" : hasB ? "B" : "A";
  return { topicIds: finalTopicIds, curriculumTheme };
}

/** 將貼上或擷取的多題公開試文字拆分成結構化參考候選 */
export function parseReferenceQuestionsFromText(rawText: string): ParsedReferenceDraft[] {
  const cleaned = rawText.replace(/\r\n?/g, "\n").trim();
  if (cleaned.length === 0) return [];

  // 以行首「1.」「2.」「第1題」等切分多題
  const blocks = cleaned
    .split(/\n(?=\s*(?:第?\s*[1-9]\s*[題\.、\)]|[1-9]\s*[\.、\)]))/g)
    .map((part) => part.trim())
    .filter((part) => part.length >= 12);

  const candidates = blocks.length > 0 ? blocks : [cleaned];
  const results: ParsedReferenceDraft[] = [];

  for (let i = 0; i < candidates.length; i += 1) {
    const block = candidates[i]
      .replace(/^\s*(?:第?\s*(\d+)\s*[題\.、\)]\s*)/, "")
      .replace(/（\s*25\s*分\s*）|\(\s*25\s*分\s*\)/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (block.length < 12) continue;

    const numMatch = candidates[i].match(/^\s*第?\s*(\d+)\s*[題\.、\)]/);
    const paperLabel = numMatch ? `卷二 Q${numMatch[1]}` : `卷二 Q${i + 1}`;
    const inferred = inferSeniorTopicsFromPrompt(block);
    results.push({
      paperLabel,
      promptText: block,
      essayType: inferEssayTypeFromPrompt(block),
      topicIds: inferred.topicIds,
      curriculumTheme: inferred.curriculumTheme,
    });
  }

  return results;
}

export async function extractTextFromReferenceUpload(
  fileName: string,
  buffer: Buffer,
): Promise<{ text: string; scannedPdfDetected: boolean }> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { text: buffer.toString("utf8"), scannedPdfDetected: false };
  }
  if (lower.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value.trim(), scannedPdfDetected: false };
  }
  if (lower.endsWith(".pdf")) {
    const proxy = await getDocumentProxy(new Uint8Array(buffer));
    const extracted = await extractText(proxy, { mergePages: true });
    const text = (Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text).trim();
    return {
      text,
      scannedPdfDetected: text.length < 25,
    };
  }
  throw new Error("目前只支援上載 .pdf、.docx 或 .txt 檔案");
}
