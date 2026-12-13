/**
 * 題幹字數限制的迴歸測試：確保選擇題與填充題在提示詞及驗證層都有明確的簡潔上限。
 */
import { describe, expect, it } from "vitest";

import { buildUserPrompt, SYSTEM_PROMPT } from "@/server/llm/prompt";
import type { MaterialUnit, QuestionGenerationInput } from "@/server/llm/provider";
import {
  checkMcStem,
  FILL_STEM_HARD_MAX,
  FILL_STEM_TARGET_MAX,
  MC_STEM_HARD_MAX,
  MC_STEM_TARGET_MAX,
} from "@/server/llm/stem-length";
import { validateLlmQuestions } from "@/server/llm/validation";

const UNITS: MaterialUnit[] = [
  {
    blockId: "blk-1",
    sourceLocation: "教材 · 第 1 段",
    text: "1517年，德意志神學家馬丁路德發表《九十五條論證》，批評教會濫用贖罪券，宗教改革由此展開。",
  },
];

function mcPayload(stem: string) {
  return {
    questions: [
      {
        questionType: "mc",
        difficulty: "basic",
        question: stem,
        options: ["《九十五條論證》", "《權利法案》", "《人權宣言》", "《凡爾賽條約》"],
        correctAnswerIndex: 0,
        correctAnswer: "《九十五條論證》",
        explanation: "1517年馬丁路德發表《九十五條論證》批評贖罪券，宗教改革由此展開。",
        knowledgePoint: "宗教改革的開端",
        sourceExcerpt: "1517年，德意志神學家馬丁路德發表《九十五條論證》，批評教會濫用贖罪券",
        sourceBlockIds: ["blk-1"],
        gradingPoints: [],
      },
    ],
  };
}

describe("選擇題題幹字數檢查", () => {
  it("簡潔而清楚的題幹可以通過", () => {
    const check = checkMcStem("1517年，馬丁路德發表哪份文獻以批評教會濫用贖罪券？");
    expect(check.ok).toBe(true);
    expect(check.reason).toBeNull();
  });

  it("空白題幹會被拒絕", () => {
    const check = checkMcStem("   \n\t  ");
    expect(check.ok).toBe(false);
    expect(check.reason).toContain("空白");
  });

  it(`超過硬上限（${MC_STEM_HARD_MAX} 字）的選擇題題幹一律拒絕`, () => {
    const longStem = `${"1517年德意志神學家馬丁路德批評教會濫用贖罪券並展開宗教改革。".repeat(4)}他發表了哪份文獻？`;
    const check = checkMcStem(longStem);
    expect(check.ok).toBe(false);
    expect(check.reason).toContain(String(MC_STEM_HARD_MAX));
  });

  it("量度選擇題題幹長度前會先正規化空白及換行", () => {
    const padded = "  1517年，\n\n馬丁路德發表哪份文獻\t以批評教會濫用贖罪券？  ";
    expect(checkMcStem(padded).ok).toBe(true);
  });
});

describe("validateLlmQuestions 對題幹字數的把關", () => {
  it("丟棄超過硬上限的選擇題並說明上限字數", () => {
    const longStem = `${"1517年德意志神學家馬丁路德批評教會濫用贖罪券並展開宗教改革。".repeat(4)}他發表了哪份文獻？`;
    const result = validateLlmQuestions(mcPayload(longStem), {
      topicId: "topic-5",
      sectionId: "topic-5-renaissance-reformation",
      questionTypes: ["mc"],
      difficulty: "basic",
      origin: "material-ai",
      units: UNITS,
      now: "2026-01-01T00:00:00.000Z",
      idFor: (idx) => `q-${idx}`,
    });

    expect(result.accepted).toHaveLength(0);
    expect(result.discardedReasons.join(" ")).toContain(String(MC_STEM_HARD_MAX));
  });

  it("簡潔的選擇題可通過驗證", () => {
    const result = validateLlmQuestions(
      mcPayload("1517年，馬丁路德發表哪份文獻以批評教會濫用贖罪券？"),
      {
        topicId: "topic-5",
        sectionId: "topic-5-renaissance-reformation",
        questionTypes: ["mc"],
        difficulty: "basic",
        origin: "material-ai",
        units: UNITS,
        now: "2026-01-01T00:00:00.000Z",
        idFor: (idx) => `q-${idx}`,
      },
    );

    expect(result.accepted).toHaveLength(1);
  });
});

describe("出題提示詞包含題幹字數指引", () => {
  it("SYSTEM_PROMPT 與 buildUserPrompt 均載明選擇題與填充題字數上限", () => {
    const input: QuestionGenerationInput = {
      topicTitle: "課題5：近代歐洲的興起",
      sectionTitle: "宗教改革",
      questionTypes: ["mc", "fill"],
      difficulty: "basic",
      count: 2,
      materialUnits: UNITS,
    };

    const userPrompt = buildUserPrompt(input);
    expect(SYSTEM_PROMPT).toContain(String(MC_STEM_TARGET_MAX));
    expect(SYSTEM_PROMPT).toContain(String(MC_STEM_HARD_MAX));
    expect(SYSTEM_PROMPT).toContain(String(FILL_STEM_TARGET_MAX));
    expect(SYSTEM_PROMPT).toContain(String(FILL_STEM_HARD_MAX));

    expect(userPrompt).toContain(String(MC_STEM_TARGET_MAX));
    expect(userPrompt).toContain(String(MC_STEM_HARD_MAX));
    expect(userPrompt).toContain(String(FILL_STEM_TARGET_MAX));
    expect(userPrompt).toContain(String(FILL_STEM_HARD_MAX));
  });
});
