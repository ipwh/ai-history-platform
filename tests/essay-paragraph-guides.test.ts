import { describe, expect, it } from "vitest";

import {
  composeGuidedParagraph,
  ESSAY_PARAGRAPH_GUIDES,
} from "@/lib/essay-paragraph-guides";
import { ESSAY_PARAGRAPH_KINDS } from "@/lib/essay-types";

describe("單段精練（PEEL／駁論）內置教學指南與步驟組裝", () => {
  it("所有六種段落類型均具備完整教學步驟、弱寫與高分對照範例及自檢清單", () => {
    for (const kind of ESSAY_PARAGRAPH_KINDS) {
      const guide = ESSAY_PARAGRAPH_GUIDES[kind];
      expect(guide).toBeDefined();
      expect(guide.kind).toBe(kind);
      expect(guide.title.trim().length).toBeGreaterThan(0);
      expect(guide.oneLineSummary.trim().length).toBeGreaterThan(0);
      expect(guide.targetLength.trim().length).toBeGreaterThan(0);
      expect(guide.steps.length).toBeGreaterThanOrEqual(3);

      for (const step of guide.steps) {
        expect(step.code.trim().length).toBeGreaterThan(0);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.explanation.trim().length).toBeGreaterThan(0);
        expect(step.placeholder.trim().length).toBeGreaterThan(0);
        expect(step.pitfall.trim().length).toBeGreaterThan(0);
        expect(step.sentenceStarters.length).toBeGreaterThanOrEqual(1);
      }

      expect(guide.workedExample.sampleQuestion.trim().length).toBeGreaterThan(0);
      expect(guide.workedExample.weakVersion.trim().length).toBeGreaterThan(0);
      expect(guide.workedExample.weakDiagnosis.trim().length).toBeGreaterThan(0);
      expect(guide.workedExample.strongSegments.length).toBeGreaterThanOrEqual(3);
      expect(guide.workedExample.strongTakeaway.trim().length).toBeGreaterThan(0);
      expect(guide.selfChecklist.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("peel 涵蓋 P / E / E / L 四步；rebuttal-comparison 涵蓋讓步、反方史實、量尺駁論與扣題四步", () => {
    const peel = ESSAY_PARAGRAPH_GUIDES.peel;
    expect(peel.joinMode).toBe("inline");
    expect(peel.steps.map((s) => s.code)).toEqual(["P", "E1", "E2", "L"]);
    expect(peel.steps[0].title).toContain("主題句");
    expect(peel.steps[1].title).toContain("史實");
    expect(peel.steps[2].title).toContain("推論");
    expect(peel.steps[3].title).toContain("扣題");

    const rebuttal = ESSAY_PARAGRAPH_GUIDES["rebuttal-comparison"];
    expect(rebuttal.joinMode).toBe("inline");
    expect(rebuttal.steps).toHaveLength(4);
    expect(rebuttal.steps[0].title).toContain("Concession");
    expect(rebuttal.steps[1].title).toContain("Counter-Evidence");
    expect(rebuttal.steps[2].title).toContain("Rebuttal");
    expect(rebuttal.steps[3].title).toContain("Link");
  });

  it("composeGuidedParagraph 在 inline 模式自動補句號、過濾空白、不加人工標籤且組合成單段", () => {
    const composed = composeGuidedParagraph(
      [
        "首先，蒸汽動力革新直接推動英國由農業社會轉向工業城市",
        "   ",
        "1769 年瓦特改良蒸汽機後，工廠與鐵路迅速普及。",
        "此舉大幅降低生產成本，迫使分散手工業淘汰並催生工人階級",
        "可見蒸汽革新是英國現代化的決定性動因",
      ],
      "inline",
    );

    expect(composed).toBe(
      "首先，蒸汽動力革新直接推動英國由農業社會轉向工業城市。1769 年瓦特改良蒸汽機後，工廠與鐵路迅速普及。此舉大幅降低生產成本，迫使分散手工業淘汰並催生工人階級。可見蒸汽革新是英國現代化的決定性動因。",
    );
    expect(composed).not.toContain("\n\n");
    expect(composed).not.toContain("【P】");
    expect(composed).not.toContain("【主題句】");
  });

  it("composeGuidedParagraph 在 paragraph 模式以雙換行分段並遵守 3000 字元上限", () => {
    const multiPara = composeGuidedParagraph(
      ["第一段引言立場", "第二段核心史實分析", "第三段總結"],
      "paragraph",
    );
    expect(multiPara).toBe("第一段引言立場。\n\n第二段核心史實分析。\n\n第三段總結。");

    const oversized = composeGuidedParagraph(
      ["這是一段非常詳細的歷史論述分析。".repeat(250)],
      "inline",
    );
    expect(oversized.length).toBeLessThanOrEqual(3000);
    expect(composeGuidedParagraph(["   ", ""], "inline")).toBe("");
  });
});
