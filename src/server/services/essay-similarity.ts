/**
 * 論述題原創性相似度檢核與校本課程範圍守衛。
 *
 * 目的：
 *   1. 教師提供公開試論述題作為 AI 參考時，必須確保生成的校本論述題不會直接照抄原題
 *      或僅作極微小的字面替換（守住考評局版權邊界）。
 *   2. 確保生成題幹不會落入本校高中課程不設的單元（3.2 東南亞、4.3.2 其他主要衝突）。
 */
import type { EssayReferenceSample } from "@/lib/essay-types";

export const ESSAY_SIMILARITY_WARNING_THRESHOLD = 0.5;

const EXCLUDED_SENIOR_SCOPE_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: "3.2 東南亞的現代化與蛻變（校本不設）", pattern: /東南亞的現代化|印尼獨立|越南獨立|菲律賓獨立|馬來亞獨立|蘇加諾|胡志明/ },
  { label: "4.3.2 其他主要衝突及爭取和平的努力（校本不設）", pattern: /以阿衝突|阿以衝突|巴勒斯坦問題|南非種族隔離|曼德拉|巴爾幹內戰|南斯拉夫解體/ },
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

function charNgrams(text: string, n: number): Set<string> {
  const grams = new Set<string>();
  if (text.length <= n) {
    if (text.length > 0) grams.add(text);
    return grams;
  }
  for (let i = 0; i <= text.length - n; i += 1) {
    grams.add(text.slice(i, i + n));
  }
  return grams;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/** 計算兩段論述題幹的綜合字面相似度（0–1，結合 2-gram 與 3-gram Jaccard） */
export function promptTextSimilarity(left: string, right: string): number {
  const a = normalizeText(left);
  const b = normalizeText(right);
  if (a.length === 0 || b.length === 0) return 0;
  if (a === b) return 1;
  const bi = jaccard(charNgrams(a, 2), charNgrams(b, 2));
  const tri = jaccard(charNgrams(a, 3), charNgrams(b, 3));
  return Number(((bi * 0.55 + tri * 0.45)).toFixed(3));
}

export interface SimilarityCheckResult {
  warning: boolean;
  maxScore: number;
  closestSampleId: string | null;
  closestPaperLabel: string | null;
}

export function checkPromptSimilarityAgainstReferences(
  promptText: string,
  references: readonly EssayReferenceSample[],
): SimilarityCheckResult {
  let maxScore = 0;
  let closestSampleId: string | null = null;
  let closestPaperLabel: string | null = null;

  for (const sample of references) {
    const score = promptTextSimilarity(promptText, sample.promptText);
    if (score > maxScore) {
      maxScore = score;
      closestSampleId = sample.id;
      closestPaperLabel = [sample.examYear, sample.paperLabel].filter(Boolean).join(" ") || sample.id;
    }
  }

  return {
    warning: maxScore >= ESSAY_SIMILARITY_WARNING_THRESHOLD,
    maxScore,
    closestSampleId,
    closestPaperLabel,
  };
}

/** 檢查題幹是否誤觸本校高中不設之課題範圍 */
export function detectExcludedSeniorScope(text: string): string[] {
  const hits: string[] = [];
  for (const rule of EXCLUDED_SENIOR_SCOPE_PATTERNS) {
    if (rule.pattern.test(text)) hits.push(rule.label);
  }
  return hits;
}
