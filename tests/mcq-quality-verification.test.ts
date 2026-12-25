import { describe, expect, it } from "vitest";

import {
  chronologyGivenAwayReason,
  chronologyOptionsLeakReason,
} from "../src/server/llm/chronology-stem";
import {
  MCQ_QUALITY_DIMENSIONS,
  verifyMcqQuality,
} from "../src/server/llm/mcq-verifier";
import { buildSystemPrompt } from "../src/server/llm/prompt";
import { checkQuestionQuality } from "../src/server/llm/question-quality";
import {
  MCQ_QUALITY_DATASET,
  MCQ_QUALITY_DATASET_VERSION,
} from "./fixtures/mcq-quality-dataset";

describe(`MCQ Quality Dataset (${MCQ_QUALITY_DATASET_VERSION}) & Verifier`, () => {
  it("declares 12 quality dimensions and keeps all synthetic fixtures explicitly marked", () => {
    expect(MCQ_QUALITY_DIMENSIONS).toHaveLength(12);
    expect(MCQ_QUALITY_DATASET.length).toBeGreaterThanOrEqual(16);
    for (const fixture of MCQ_QUALITY_DATASET) {
      expect(fixture.reviewStatus).toBe("synthetic-test");
      expect(fixture.reviewStatus).not.toBe("teacher-approved");
    }
  });

  for (const fixture of MCQ_QUALITY_DATASET) {
    it(`[${fixture.id}] evaluates to expected status=${fixture.expectedStatus}`, () => {
      const result = verifyMcqQuality(
        {
          question: fixture.stem,
          options: fixture.options,
          correctAnswer: fixture.correctAnswer,
          explanation: fixture.explanation,
          sourceExcerpt: fixture.sourceExcerpt,
        },
        {
          units: fixture.units,
          stage: fixture.stage,
          topicTitle: fixture.topic,
        },
      );

      expect(result.status).toBe(fixture.expectedStatus);
      if (fixture.expectedFindingCode) {
        expect(result.findings.some((f) => f.code === fixture.expectedFindingCode)).toBe(true);
      }

      // 驗證 Fail-Closed：rejected 或 pending-verification 絕不可在閘門取得 pass
      if (fixture.expectedStatus !== "pass" && fixture.expectedFindingCode !== "unsupported-year" && fixture.expectedFindingCode !== "missing-source-excerpt" && fixture.expectedFindingCode !== "answer-leak-in-stem" && fixture.expectedFindingCode !== "option-overlap") {
        const gate = checkQuestionQuality(
          {
            questionType: "mc",
            question: fixture.stem,
            options: fixture.options,
            correctAnswer: fixture.correctAnswer,
            explanation: fixture.explanation,
            sourceExcerpt: fixture.sourceExcerpt,
            sourceBlockIds: fixture.units.map((u) => u.blockId),
          },
          fixture.units,
          undefined,
          { stage: fixture.stage },
        );
        expect(gate.outcome).not.toBe("pass");
      }
    });
  }

  it("detects trailing parenthetical years in chronology stems while allowing ordering pure years", () => {
    const leak = chronologyGivenAwayReason(
      "試按時間先後次序排列：楊慕琦方案（1946年）、六七暴動（1967年）、中英聯合聲明（1984年）。",
    );
    expect(leak).not.toBeNull();
    expect(leak).toContain("1946年");

    const pureYears = chronologyGivenAwayReason("按年代順序排列以下年份：公元前221年、1842年、1997年。");
    expect(pureYears).toBeNull();
  });

  it("detects year leaks inside chronology MC options", () => {
    const leak = chronologyOptionsLeakReason(
      "試按時序排列以下香港事件。",
      [
        "1946年楊慕琦方案 → 1967年暴動",
        "1967年暴動 → 1946年楊慕琦方案",
      ],
    );
    expect(leak).not.toBeNull();
    expect(leak).toContain("選項");
  });

  it("includes explicit stem-precision and stage-differentiation rules in buildSystemPrompt", () => {
    const juniorPrompt = buildSystemPrompt("junior");
    const seniorPrompt = buildSystemPrompt("senior");

    expect(juniorPrompt).toContain("禁止雙重否定");
    expect(juniorPrompt).toContain("模糊字眼");
    expect(juniorPrompt).toContain("淺白清晰");
    expect(seniorPrompt).toContain("二十世紀");
    expect(seniorPrompt).toContain("提問焦點與選項類型必須一致");
  });
});
