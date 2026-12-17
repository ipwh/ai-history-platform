import type { EssayDraft, EssayOutlinePoint, EssayStage } from "@/lib/essay-types";

export interface EssayStageTransferInput {
  unpack?: EssayDraft | null;
  outline?: EssayDraft | null;
  paragraph?: EssayDraft | null;
}

export interface EssayStageTransferResult {
  text: string;
  paragraphs: string[];
  sourceStages: Exclude<EssayStage, "full">[];
  paragraphCount: number;
}

const MAX_FULL_ESSAY_CHARS = 12000;
const FIELD_END_PUNCT_RE = /[。！？，、；：.,;:!?]$/;
const SENTENCE_END_PUNCT_RE = /[。！？.!?;；…]$/;
const ASCII_SENTENCE_END_RE = /[.!?]$/;
const ASCII_ALNUM_START_RE = /^[A-Za-z0-9]/;
const COMPARE_STRIP_RE = /[\s\u3000。，、；：？！「」『』（）()[\]【】《》〈〉.,;:!?'"`~—–\-_/\\]+/g;

function cleanInlineField(raw?: string | null): string {
  if (!raw) return "";
  const lines = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return "";

  let acc = lines[0];
  for (let i = 1; i < lines.length; i += 1) {
    const next = lines[i];
    if (FIELD_END_PUNCT_RE.test(acc)) {
      if (ASCII_SENTENCE_END_RE.test(acc) && ASCII_ALNUM_START_RE.test(next)) {
        acc += ` ${next}`;
      } else {
        acc += next;
      }
    } else {
      acc += `；${next}`;
    }
  }
  return acc.trim();
}

function joinSentences(parts: string[]): string {
  const cleaned = parts.map((part) => part.trim()).filter((part) => part.length > 0);
  if (cleaned.length === 0) return "";

  const normalized = cleaned.map((part) =>
    SENTENCE_END_PUNCT_RE.test(part) ? part : `${part}。`,
  );

  let result = normalized[0];
  for (let i = 1; i < normalized.length; i += 1) {
    const next = normalized[i];
    if (ASCII_SENTENCE_END_RE.test(result) && ASCII_ALNUM_START_RE.test(next)) {
      result += ` ${next}`;
    } else {
      result += next;
    }
  }
  return result;
}

function splitParagraphs(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter((para) => para.length > 0);
}

function normalizeForCompare(text: string): string {
  return text.replace(COMPARE_STRIP_RE, "").toLowerCase();
}

function buildBigrams(normText: string): string[] {
  if (normText.length < 2) return [];
  const grams: string[] = [];
  for (let i = 0; i < normText.length - 1; i += 1) {
    grams.push(normText.slice(i, i + 2));
  }
  return grams;
}

function computeBigramOverlapRatio(haystackNorm: string, needleNorm: string): number {
  const grams = buildBigrams(needleNorm);
  if (grams.length === 0) return 0;
  let hits = 0;
  for (const gram of grams) {
    if (haystackNorm.includes(gram)) hits += 1;
  }
  return hits / grams.length;
}

function containsCoreOverlap(haystack: string, needle: string): boolean {
  const normHaystack = normalizeForCompare(haystack);
  const normNeedle = normalizeForCompare(needle);
  if (!normHaystack || !normNeedle) return false;
  if (normHaystack.includes(normNeedle)) return true;
  if (normNeedle.length >= 8) {
    return computeBigramOverlapRatio(normHaystack, normNeedle) >= 0.5;
  }
  return false;
}

function outlinePointOverlapScore(paragraphText: string, point: EssayOutlinePoint): number {
  const normPara = normalizeForCompare(paragraphText);
  if (!normPara) return 0;

  const normClaim = normalizeForCompare(point.claim);
  if (normClaim.length >= 8 && normPara.includes(normClaim)) {
    return 1;
  }

  const combinedNorm = normalizeForCompare(
    [point.claim, point.evidence, point.comparisonNote].filter(Boolean).join(""),
  );
  if (!combinedNorm) return 0;
  if (normPara.includes(combinedNorm)) return 1;
  return computeBigramOverlapRatio(normPara, combinedNorm);
}

/**
 * 將階段一（審題）、階段二（論綱）、階段三（單段精練）已填寫的內容整合、去重並自動分段，
 * 轉移至階段四（限時完整論述）作答框。純從學生已填內容組裝，絕不加入虛構文字或佔位標籤。
 */
export function buildFullEssayDraftFromStages(
  input: EssayStageTransferInput,
): EssayStageTransferResult {
  const unpack = input.unpack ?? undefined;
  const outline = input.outline ?? undefined;
  const paragraph = input.paragraph ?? undefined;

  const usedStages = new Set<Exclude<EssayStage, "full">>();
  const paragraphs: string[] = [];

  const stage3Paragraphs = splitParagraphs(paragraph?.paragraphText);
  const stage3Kind = paragraph?.paragraphKind ?? "rebuttal-comparison";
  const stage3JoinedText = stage3Paragraphs.join("\n\n");
  let stage3Placed = false;

  // A. 引言段（Paragraph 1）
  if (stage3Paragraphs.length > 0 && stage3Kind === "intro") {
    paragraphs.push(...stage3Paragraphs);
    usedStages.add("paragraph");
    stage3Placed = true;
  } else {
    const introParts: string[] = [];
    const thesis = cleanInlineField(outline?.thesis);
    const stance = cleanInlineField(unpack?.stance);
    const keyTerms = cleanInlineField(unpack?.keyTermsDefinition);
    const yardstick = cleanInlineField(unpack?.yardstick);

    if (thesis) {
      introParts.push(thesis);
      usedStages.add("outline");
      if (keyTerms && !containsCoreOverlap(thesis, keyTerms)) {
        introParts.push(keyTerms);
        usedStages.add("unpack");
      }
      if (yardstick && !containsCoreOverlap(introParts.join(""), yardstick)) {
        introParts.push(yardstick);
        usedStages.add("unpack");
      }
    } else {
      if (stance) {
        introParts.push(stance);
        usedStages.add("unpack");
      }
      if (keyTerms && (!stance || !containsCoreOverlap(stance, keyTerms))) {
        introParts.push(keyTerms);
        usedStages.add("unpack");
      }
      if (yardstick && !containsCoreOverlap(introParts.join(""), yardstick)) {
        introParts.push(yardstick);
        usedStages.add("unpack");
      }
    }

    if (introParts.length > 0) {
      paragraphs.push(joinSentences(introParts));
    }
  }

  // B. 主體論證段（階段二論點卡 ＋ 階段三精練段）
  const rawOutlineCards = (outline?.outlinePoints ?? [])
    .map((pt) => {
      const claim = cleanInlineField(pt.claim);
      const evidence = cleanInlineField(pt.evidence);
      const comparisonNote = cleanInlineField(pt.comparisonNote);
      return {
        point: pt,
        side: pt.side,
        claim,
        evidence,
        comparisonNote,
      };
    })
    .filter((card) => card.claim || card.evidence || card.comparisonNote);

  if (rawOutlineCards.length > 0) {
    usedStages.add("outline");
  }

  const bodyEntries: { side: EssayOutlinePoint["side"]; paragraphs: string[] }[] =
    rawOutlineCards.map((card) => ({
      side: card.side,
      paragraphs: [joinSentences([card.claim, card.evidence, card.comparisonNote])],
    }));

  if (stage3Paragraphs.length > 0 && !stage3Placed) {
    const compatibleSides: EssayOutlinePoint["side"][] =
      stage3Kind === "peel"
        ? ["pro", "dimension"]
        : stage3Kind === "rebuttal-comparison"
          ? ["con"]
          : ["pro", "con", "dimension"];

    let bestIndex = -1;
    let bestScore = 0;
    for (let i = 0; i < rawOutlineCards.length; i += 1) {
      const card = rawOutlineCards[i];
      if (!compatibleSides.includes(card.side)) continue;
      const score = outlinePointOverlapScore(stage3JoinedText, card.point);
      if (score >= 0.45 && score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    if (bestIndex >= 0) {
      bodyEntries[bestIndex] = {
        side: bodyEntries[bestIndex].side,
        paragraphs: [...stage3Paragraphs],
      };
    } else if (stage3Kind === "peel") {
      const firstConIndex = bodyEntries.findIndex((entry) => entry.side === "con");
      const newEntry = { side: "pro" as const, paragraphs: [...stage3Paragraphs] };
      if (firstConIndex >= 0) {
        bodyEntries.splice(firstConIndex, 0, newEntry);
      } else {
        bodyEntries.push(newEntry);
      }
    } else {
      const newSide: EssayOutlinePoint["side"] =
        stage3Kind === "rebuttal-comparison" ? "con" : "pro";
      bodyEntries.push({ side: newSide, paragraphs: [...stage3Paragraphs] });
    }

    usedStages.add("paragraph");
    stage3Placed = true;
  }

  for (const entry of bodyEntries) {
    paragraphs.push(...entry.paragraphs);
  }

  // C. 階段一 otherFactorsPlanned 補位（反方／對照面向）
  const hasConCard = rawOutlineCards.some((card) => card.side === "con");
  const hasStage3Rebuttal = stage3Paragraphs.length > 0 && stage3Kind === "rebuttal-comparison";
  if (!hasConCard && !hasStage3Rebuttal && unpack?.otherFactorsPlanned) {
    const otherLines = unpack.otherFactorsPlanned
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (otherLines.length > 0) {
      for (const line of otherLines) {
        paragraphs.push(joinSentences([line]));
      }
      usedStages.add("unpack");
    }
  }

  // D. 階段一最後後備（僅填寫了時間跨度或指令詞時）
  if (paragraphs.length === 0) {
    const fallbackParts = [
      cleanInlineField(unpack?.timeSpanCheck),
      cleanInlineField(unpack?.commandWord),
    ].filter((part) => part.length > 0);
    if (fallbackParts.length > 0) {
      paragraphs.push(joinSentences(fallbackParts));
      usedStages.add("unpack");
    }
  }

  let text = paragraphs.join("\n\n");
  if (text.length > MAX_FULL_ESSAY_CHARS) {
    text = text.slice(0, MAX_FULL_ESSAY_CHARS).trimEnd();
  }

  const finalParagraphs = text ? splitParagraphs(text) : [];
  const stageOrder: Exclude<EssayStage, "full">[] = ["unpack", "outline", "paragraph"];
  const sourceStages = stageOrder.filter((stage) => usedStages.has(stage));

  return {
    text,
    paragraphs: finalParagraphs,
    sourceStages,
    paragraphCount: finalParagraphs.length,
  };
}
