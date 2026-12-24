import { describe, expect, it } from "vitest";

import { computeNiceAxisTicks } from "@/components/DbqSourceChart";
import type { DbqMediaItem, DbqPromptTeacher } from "@/lib/dbq-types";
import { canonicalHistoryTerm } from "@/lib/history-lexicon";
import { DBQ_STRATEGY_MICRO_CARDS } from "@/lib/history-scaffolds";
import { applyDbqSubCalibratedGuardrail } from "@/server/services/dbq-feedback";
import {
  backfillMissingImageTextTranslations,
  pickVerifiedMediaForSubSkills,
} from "@/server/services/dbq-generator";
import { sanitizeBandEnumTerms } from "@/server/services/essay-feedback";

function makeMedia(
  overrides: Partial<DbqMediaItem> & {
    id: string;
    sourceType: DbqMediaItem["sourceType"];
    title: string;
  },
): DbqMediaItem {
  return {
    stage: "senior",
    topicId: "hs-topic-2",
    provenance: "校本測試出處",
    yearLabel: "1978–2000",
    visualSummary: "測試摘要",
    assetId: null,
    imageUrl: null,
    tableData: null,
    chartData: null,
    sourceUrl: null,
    originType: "school-upload",
    verifiedForStudents: true,
    createdBy: "teacher",
    createdAt: "2026-12-24T00:00:00.000Z",
    updatedAt: "2026-12-24T00:00:00.000Z",
    ...overrides,
  };
}

describe("advanced simulation fixes", () => {
  it("computes clean integer axis ticks for small integer counts", () => {
    expect(computeNiceAxisTicks(0, 1, [0, 1, 1, 1])).toEqual({
      minVal: 0,
      maxVal: 2,
      tickValues: [0, 1, 2],
    });

    expect(computeNiceAxisTicks(0, 4, [0, 1, 2, 4])).toEqual({
      minVal: 0,
      maxVal: 4,
      tickValues: [0, 1, 2, 3, 4],
    });

    expect(computeNiceAxisTicks(0, 9, [0, 3, 6, 9])).toEqual({
      minVal: 0,
      maxVal: 9,
      tickValues: [0, 3, 6, 9],
    });

    const continuous = computeNiceAxisTicks(0, 100, [12.5, 45.2, 100]);
    expect(continuous.tickValues.length).toBeGreaterThanOrEqual(4);
    expect(continuous.minVal).toBe(0);
    expect(continuous.maxVal).toBeGreaterThanOrEqual(100);
    for (const v of continuous.tickValues) {
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it("matches DBQ micro-tip cards accurately for data-trend and source-evaluation questions", () => {
    expect(DBQ_STRATEGY_MICRO_CARDS["source-eval-balance"]).toBeDefined();

    const prompt: DbqPromptTeacher = {
      id: "dbq-sim-case2",
      stage: "senior",
      topicId: "hs-topic-2",
      sectionIds: [],
      skillType: "source-evaluation",
      title: "改革開放與中國現代化",
      sources: [
        {
          label: "資料 A",
          title: "1982–2000年大事表",
          provenance: "校本教材",
          content: "1984 開放沿海城市",
          sourceType: "table",
          tableData: {
            headers: ["年份", "舉措"],
            rows: [["1984", "開放十四個沿海城市"]],
          },
        },
        {
          label: "資料 B",
          title: "對外開放示意圖",
          provenance: "校本整理",
          content: "1982: 0, 1984: 1",
          sourceType: "chart",
          chartData: {
            chartType: "line",
            title: "新增舉措數目",
            unit: "項",
            categories: ["1982", "1984"],
            series: [{ name: "數目", values: [0, 1] }],
          },
        },
        {
          label: "資料 C",
          title: "馬丁·傑克斯訪問",
          provenance: "BBC 中文網，2009",
          content: "中國走出了獨特的現代化道路。",
          sourceType: "text",
        },
      ],
      subQuestions: [
        {
          id: "q-b",
          label: "(b)",
          question:
            "根據資料B，描述1982至2000年間中國對外開放與國際合作新增主要舉措數目的變化趨勢。你認為資料B能否充分反映中國對外開放的整體發展？試就資料B的性質加以解釋。",
          marks: 4,
          skillHint: "",
          markingPoints: ["指出 1982 年為 0 項，1984 年起為 1 項", "解釋僅計數量之局限"],
        },
        {
          id: "q-c",
          label: "(c)",
          question:
            "參考資料A、B及C，並就你所知，評估資料C在多大程度上能幫助我們理解1978年以後中國現代化的發展模式。",
          marks: 8,
          skillHint: "",
          markingPoints: ["有用性", "局限性", "個人史實"],
        },
      ],
      maxMarks: 12,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: "",
      updatedAt: "",
    };

    const guardedB = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q-b",
        label: "(b)",
        score: 1.5,
        maxMarks: 4,
        clueScore: 1.5,
        strengths: [],
        gaps: ["誤讀數據"],
        suggestion: "",
        referencePoints: [],
      },
      sub: prompt.subQuestions[0],
      prompt,
      answer: "根據資料B，數目由1982年的5項升至1990年的10項。",
      verbatim: false,
    });
    expect(guardedB.strategyTipKey).toBe("data-no-figure");

    const guardedC = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q-c",
        label: "(c)",
        score: 3,
        maxMarks: 8,
        clueScore: 1.5,
        knowledgeScore: 1.5,
        strengths: [],
        gaps: ["欠缺局限性分析"],
        suggestion: "",
        referencePoints: [],
      },
      sub: prompt.subQuestions[1],
      prompt,
      answer: "根據資料A、資料B及資料C，並就我所知1978年改革開放，資料C十分全面沒有局限。",
      verbatim: false,
    });
    expect(guardedC.strategyTipKey).toBe("source-eval-balance");
  });

  it("prioritizes verified chart items matching preferredDataFormat over plain tables", () => {
    const plainTable = makeMedia({
      id: "m-table",
      sourceType: "table",
      title: "1978–2000年中國改革大事表",
      tableData: { headers: ["年份", "事件"], rows: [["1978", "改革開放"]] },
    });
    const lineChart = makeMedia({
      id: "m-line",
      sourceType: "chart",
      title: "1952–2000年中國粗鋼年產量折線圖",
      chartData: {
        chartType: "line",
        title: "中國粗鋼產量",
        unit: "百萬公噸",
        categories: ["1952", "1978", "2000"],
        series: [{ name: "產量", values: [1.35, 31.78, 128.5] }],
      },
    });
    const barChart = makeMedia({
      id: "m-bar",
      sourceType: "chart",
      title: "1978–2000年中國貿易額棒形圖",
      chartData: {
        chartType: "bar",
        title: "貿易額",
        unit: "十億美元",
        categories: ["1978", "2000"],
        series: [{ name: "貿易額", values: [20, 474] }],
      },
    });

    const pickedLine = pickVerifiedMediaForSubSkills(
      [plainTable, barChart, lineChart],
      ["usefulness-limitation"],
      "中國改革開放",
      undefined,
      "line",
    );
    expect(pickedLine?.id).toBe("m-line");

    const pickedBar = pickVerifiedMediaForSubSkills(
      [plainTable, lineChart, barChart],
      ["data-trend"],
      "中國改革開放",
      undefined,
      "bar",
    );
    expect(pickedBar?.id).toBe("m-bar");
  });

  it("sanitizes leaked English band enum terms across essay feedback strings", () => {
    expect(sanitizeBandEnumTerms("即可望升至基礎穩健（D）甚至good（C）。")).toBe(
      "即可望升至基礎穩健（D）甚至表現良好（C）。",
    );
    expect(sanitizeBandEnumTerms("若達雙向均衡可獲 `excellent`（B–A）")).toBe(
      "若達雙向均衡可獲 表現優良（B–A）",
    );
    expect(sanitizeBandEnumTerms("維度屬 developing，仍需補強")).toBe(
      "維度屬 待建立，仍需補強",
    );
    expect(sanitizeBandEnumTerms("論點按評分準則封頂於 E 級，且屬 solid-basic。", true)).toBe(
      "論點有明顯改善空間，且屬 基礎穩健。",
    );
  });

  it("uses 九十五條論綱 as canonical HK term while still matching 九十五條論證 alias", () => {
    expect(canonicalHistoryTerm("九十五條論綱")).toBe("九十五條論綱");
    expect(canonicalHistoryTerm("九十五條論證")).toBe("九十五條論綱");
  });

  it("computes clean round ticks for large ranges like HK GDP per capita", () => {
    const ticks = computeNiceAxisTicks(0, 25000, [18000, 21000, 25000]);
    expect(ticks.minVal).toBe(0);
    expect(ticks.maxVal).toBeGreaterThanOrEqual(25000);
    for (const v of ticks.tickValues) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v % 1000).toBe(0);
    }
  });

  it("backfills missing English/foreign image text translations only when Vision succeeded", async () => {
    const baseSources = [
      {
        label: "資料 A",
        title: "1947年英國政治漫畫",
        provenance: "英國報章",
        content: "政治漫畫",
        sourceType: "cartoon" as const,
      },
      {
        label: "資料 B",
        title: "純中文海報",
        provenance: "中國海報",
        content: "中文海報",
        sourceType: "poster" as const,
        imageTextTranslation: "已有譯文",
      },
    ];
    const visionImages = [
      { label: "資料 A：1947年英國政治漫畫", mimeType: "image/jpeg" as const, base64: "abc" },
      { label: "資料 B：純中文海報", mimeType: "image/jpeg" as const, base64: "def" },
    ];
    const directives = [
      { slotIndex: 0, slotLabel: "資料 A", title: "1947年英國政治漫畫" },
      { slotIndex: 1, slotLabel: "資料 B", title: "純中文海報" },
    ];

    const calls: string[] = [];
    const filled = await backfillMissingImageTextTranslations({
      sources: baseSources,
      visionImages,
      usedVision: true,
      nonTextDirectives: directives,
      translateFn: async (_img, title) => {
        calls.push(title);
        return "Rest and Quiet：靜養休息\nFresh air and exercise：新鮮空氣與運動";
      },
    });
    expect(calls).toEqual(["1947年英國政治漫畫"]);
    expect(filled[0].imageTextTranslation).toContain("Rest and Quiet：靜養休息");
    expect(filled[1].imageTextTranslation).toBe("已有譯文");

    const skippedNoVision = await backfillMissingImageTextTranslations({
      sources: baseSources,
      visionImages,
      usedVision: false,
      nonTextDirectives: directives,
      translateFn: async () => "SHOULD NOT RUN",
    });
    expect(skippedNoVision[0].imageTextTranslation).toBeUndefined();

    const noneResult = await backfillMissingImageTextTranslations({
      sources: baseSources,
      visionImages,
      usedVision: true,
      nonTextDirectives: directives,
      translateFn: async () => "NONE",
    });
    expect(noneResult[0].imageTextTranslation).toBeUndefined();
  });
});
