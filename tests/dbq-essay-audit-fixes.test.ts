import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DBQ_SUB_SKILLS,
  formatSourceProvenanceLine,
  inferDbqSubSkills,
  type DbqMediaItem,
  type DbqPromptTeacher,
} from "../src/lib/dbq-types";
import {
  ESSAY_JUNIOR_RECOMMENDED_TYPES,
  compatibleEssayQuestionFormats,
  type EssayPromptTeacher,
} from "../src/lib/essay-types";
import { closeDefaultDatabase, getDb } from "../src/server/db/connection";
import { resolveDbqSourceDisplay } from "../src/lib/dbq-source-display";
import { applyDbqSubCalibratedGuardrail } from "../src/server/services/dbq-feedback";
import {
  normalizeGeneratedDbqPayload,
  pickVerifiedMediaForSubSkills,
} from "../src/server/services/dbq-generator";
import { applyCalibratedBandGuardrails } from "../src/server/services/essay-feedback";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  deduplicateDbqMediaLibrary,
  isAssetInVerifiedMediaLibrary,
  listDbqMediaItems,
} from "../src/server/repositories/dbq";
import {
  isMaterialEligibleForCrossStageTopic,
  relatedStageTopicPairs,
} from "../src/server/seed/stage-overlap";
import { freshTestDatabasePath } from "./test-database";

function makeMedia(overrides: Partial<DbqMediaItem> & { id: string; sourceType: DbqMediaItem["sourceType"]; title: string }): DbqMediaItem {
  const now = new Date().toISOString();
  return {
    stage: "senior",
    topicId: "hs-topic-4",
    provenance: "Wikimedia Commons",
    yearLabel: "1919 年",
    visualSummary: "歷史圖像",
    assetId: `asset_${overrides.id}`,
    imageUrl: `/api/dbq/assets/asset_${overrides.id}`,
    tableData: null,
    chartData: null,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${overrides.id}.jpg`,
    originType: "wikimedia-public-domain",
    verifiedForStudents: true,
    createdBy: "teacher",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("DBQ & Essay curriculum audit fixes", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;

  beforeEach(() => {
    closeDefaultDatabase();
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-essay-audit-fixes");
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
  });

  it("supports new HKDSE/junior DBQ sub-skills and infers them accurately", () => {
    expect(DBQ_SUB_SKILLS).toContain("change-continuity");
    expect(DBQ_SUB_SKILLS).toContain("language-argument");
    expect(DBQ_SUB_SKILLS).toContain("author-purpose");

    expect(
      inferDbqSubSkills({ question: "比較 1920 與 1939 年間國際局勢的轉變與延續。" }),
    ).toContain("change-continuity");
    expect(
      inferDbqSubSkills({ question: "分別就用語及論據兩方面，解釋作者對該條約的態度。" }),
    ).toContain("language-argument");
    expect(
      inferDbqSubSkills({ question: "作者製作這份海報的目的是甚麼？" }),
    ).toContain("author-purpose");
  });

  it("deduplicates author and year when formatting DBQ provenance line", () => {
    expect(
      formatSourceProvenanceLine("改寫自威爾遜1918年演說", { author: "威爾遜", year: "1918" }),
    ).toBe("改寫自威爾遜1918年演說");

    expect(
      formatSourceProvenanceLine("校本歷史科教學筆記（1919–1939）", { year: "1919" }),
    ).toBe("校本歷史科教學筆記（1919–1939）");

    expect(
      formatSourceProvenanceLine("改寫自戰後報章評述", { author: "倫敦泰晤士報", year: "1948" }),
    ).toBe("倫敦泰晤士報，1948｜改寫自戰後報章評述");
  });

  it("prevents conflicting essay type and question format combinations", () => {
    expect(compatibleEssayQuestionFormats("senior", "factor-weighing")).not.toContain(
      "direct-discussion",
    );
    expect(compatibleEssayQuestionFormats("senior", "extent-evaluation")).not.toContain(
      "direct-discussion",
    );
    expect(compatibleEssayQuestionFormats("senior", "event-significance")).toContain(
      "direct-discussion",
    );
    expect(compatibleEssayQuestionFormats("junior", "comparison")).toEqual([
      "junior-short",
      "junior-structured",
      "empathy-writing",
    ]);
    expect(ESSAY_JUNIOR_RECOMMENDED_TYPES).toContain("comparison");
  });

  it("prioritizes cartoons and posters over photos in pickVerifiedMediaForSubSkills", () => {
    const photo = makeMedia({
      id: "m-photo",
      sourceType: "photo",
      title: "1919 年巴黎和會會場照片",
      visualSummary: "巴黎和會三巨頭",
    });
    const poster = makeMedia({
      id: "m-poster",
      sourceType: "poster",
      title: "1919 年巴黎和會宣傳海報",
      visualSummary: "巴黎和會動員海報",
    });
    const cartoon = makeMedia({
      id: "m-cartoon",
      sourceType: "cartoon",
      title: "1919 年巴黎和會諷刺漫畫",
      visualSummary: "巴黎和會政治漫畫",
    });

    const picked = pickVerifiedMediaForSubSkills([photo, poster, cartoon], undefined, "巴黎和會");
    expect(picked?.sourceType).toBe("cartoon");

    const pickedPoster = pickVerifiedMediaForSubSkills([photo, poster], undefined, "巴黎和會");
    expect(pickedPoster?.sourceType).toBe("poster");

    // 當 customFocus 與既有漫畫毫無關聯時，不得強行配搭跨時代漫畫
    expect(
      pickVerifiedMediaForSubSkills([cartoon], undefined, "冷戰與古巴導彈危機"),
    ).toBeNull();

    // 若只有照片符合 customFocus，不應被無關的漫畫搶位
    const cubaPhoto = makeMedia({
      id: "m-cuba-photo",
      sourceType: "photo",
      title: "1962 年古巴導彈危機偵察照片",
      visualSummary: "冷戰與古巴導彈危機期間美軍拍攝的蘇聯導彈基地照片",
    });
    expect(
      pickVerifiedMediaForSubSkills([cartoon, cubaPhoto], undefined, "冷戰與古巴導彈危機")?.id,
    ).toBe("m-cuba-photo");

    // 同一學生近期已用過的漫畫應被略過，改選另一則相關素材
    const cartoon2 = makeMedia({
      id: "m-cartoon-2",
      sourceType: "cartoon",
      title: "1919 年凡爾賽和會諷刺漫畫",
      visualSummary: "巴黎和會另一則政治漫畫",
    });
    expect(
      pickVerifiedMediaForSubSkills(
        [cartoon, cartoon2],
        undefined,
        "巴黎和會",
        undefined,
        undefined,
        { titles: new Set([cartoon.title]) },
      )?.id,
    ).toBe("m-cartoon-2");
  });

  it("deduplicates media library rows and removes mismatched Arizona bridge photo", () => {
    const uniqueUrl = "https://commons.wikimedia.org/wiki/File:Test_Dup_Cartoon_Unique.png";
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "photo",
      title: "Test Dup Cartoon A",
      provenance: "Wikimedia",
      sourceUrl: uniqueUrl,
      verifiedForStudents: false,
    });
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "Test Dup Cartoon 中文標題",
      provenance: "Wikimedia",
      sourceUrl: uniqueUrl,
      verifiedForStudents: false,
    });
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "1919 年《Punch》「橋上的缺口」（The Gap in the Bridge）",
      provenance: "Wikimedia",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Black_Gap_bridge_(Greenlee_Co,_AZ)_from_NW_1.JPG",
      verifiedForStudents: false,
    });

    const result = deduplicateDbqMediaLibrary();
    expect(result.removedCount).toBeGreaterThanOrEqual(2);
    expect(result.removedMismatchedCount).toBeGreaterThanOrEqual(1);

    const remaining = listDbqMediaItems({ topicId: "hs-topic-4", limit: 200 });
    const dupMatches = remaining.filter((item) => item.sourceUrl === uniqueUrl);
    expect(dupMatches).toHaveLength(1);
    expect(dupMatches[0].sourceType).toBe("cartoon");
    expect(
      remaining.some((item) =>
        (item.sourceUrl ?? "").includes("Black_Gap_bridge_(Greenlee_Co,_AZ)"),
      ),
    ).toBe(false);
  });

  it("does not trigger cartoon micro-card for photos or data micro-card for text sub-questions", () => {
    const photoPrompt: DbqPromptTeacher = {
      id: "dbq_test_photo",
      title: "文藝復興測試",
      stage: "junior",
      topicId: "topic-5",
      sectionIds: [],
      skillType: "source-and-knowledge",
      subSkills: ["cartoon-reading"],
      sources: [
        {
          label: "資料 A",
          title: "宗教畫作",
          provenance: "十五世紀畫作",
          sourceType: "photo",
          content: "描繪宗教場景的文藝復興油畫。",
        },
        {
          label: "資料 B",
          title: "人文主義節錄",
          provenance: "十五世紀著作",
          sourceType: "text",
          content: "人天生具有理性與自由意志。",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 A，指出畫作展現的寫實元素。",
          marks: 2,
          skillHint: "",
          markingPoints: ["寫實比例"],
        },
        {
          id: "q3",
          label: "(c)",
          question: "結合資料 A、資料 B 及所學，討論文藝復興的轉變。",
          marks: 6,
          skillHint: "",
          markingPoints: ["從神本走向人本"],
        },
      ],
      maxMarks: 8,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: "",
      updatedAt: "",
    };

    const guardedPhoto = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q3",
        label: "(c)",
        score: 5,
        maxMarks: 6,
        clueScore: 2.5,
        knowledgeScore: 2.5,
        strengths: [],
        gaps: ["可補充人物例子"],
        suggestion: "補充達文西等人物",
        referencePoints: ["從神本走向人本"],
      },
      sub: photoPrompt.subQuestions[1],
      prompt: photoPrompt,
      answer: "根據資料 A 及資料 B，文藝復興既保留宗教題材，也強調人的理性與價值。",
      verbatim: false,
    });
    expect(guardedPhoto.strategyTipKey).not.toBe("cartoon-missing-analogy");
    expect(guardedPhoto.strategyTipKey).not.toBe("cartoon-no-visual-clue");

    const textPlusNonNumericTablePrompt: DbqPromptTeacher = {
      ...photoPrompt,
      id: "dbq_test_table",
      subSkills: ["data-trend"],
      sources: [
        {
          label: "資料 A",
          title: "國際局勢摘要",
          provenance: "校本筆記",
          sourceType: "table",
          tableData: { headers: ["面向", "內容"], rows: [["極權興起", "德國與意大利"]] },
          content: "摘要表",
        },
        {
          label: "資料 B",
          title: "演說節錄",
          provenance: "1918 年演說",
          sourceType: "speech",
          content: "我主張建立公開外交與集體安全。",
        },
      ],
      subQuestions: [
        {
          id: "q2",
          label: "(b)",
          question: "根據資料 B，解釋演說者的態度。",
          marks: 4,
          skillHint: "",
          markingPoints: ["理想主義"],
        },
      ],
      maxMarks: 4,
    };

    const guardedSpeech = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q2",
        label: "(b)",
        score: 3.5,
        maxMarks: 4,
        clueScore: 3.5,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: ["理想主義"],
      },
      sub: textPlusNonNumericTablePrompt.subQuestions[0],
      prompt: textPlusNonNumericTablePrompt,
      answer: "根據資料 B，演說者抱持理想主義態度，主張公開外交。",
      verbatim: false,
    });
    expect(guardedSpeech.strategyTipKey).not.toBe("data-no-figure");
  });

  it("caps essay band at needs-improvement when two or more dimensions are developing", () => {
    const prompt: EssayPromptTeacher = {
      id: "essay_test_cap",
      title: "測試論述",
      promptText: "評估工業化與人口增長對戰後香港都市化的相對重要性。",
      language: "zh",
      stage: "senior",
      curriculumTheme: "A",
      topicIds: ["hs-topic-1"],
      sectionIds: [],
      essayType: "factor-weighing",
      questionFormat: "standard",
      maxMarks: 25,
      timeSpan: "1945–1997",
      studentHints: { timeSpanHint: "", keyConcepts: [], thinkingAngles: [], comparisonTip: "" },
      origin: "school-starter",
      status: "published",
      revision: 1,
      updatedAt: "",
      blueprint: {
        timeBounds: { startYear: 1945, endYear: 1997 },
        requiredPeriods: [],
        requiredDimensions: [],
        factorCategories: {
          targetLabel: "人口增長",
          targetExamples: [],
          otherLabel: "工業化",
          otherExamples: [],
          boundaryWarnings: [],
        },
        requiresOtherFactorsComparison: true,
        requiresContinuityCounter: false,
        requiresSingleSuperlative: false,
        requiresMultiCountryRegionalScope: false,
        comparisonCriteriaHints: [],
        keyFactsChecklist: [],
        commonPitfalls: [],
        anchorBlockIds: [],
      },
      referenceSampleIds: [],
      similarityWarning: false,
      maxSimilarityScore: 0,
      createdBy: "teacher",
      createdAt: "",
      lastReviewDecision: null,
      lastReviewActor: null,
      lastReviewedAt: null,
    };

    const res = applyCalibratedBandGuardrails({
      stage: "full",
      wordCount: 420,
      prompt,
      rawBand: "solid-basic",
      dimensions: {
        argument: { level: "developing", comment: "" },
        evidence: { level: "developing", comment: "" },
        structure: { level: "emerging", comment: "" },
      },
      flags: {
        offTopic: false,
        missingOtherFactorsComparison: false,
        missingContinuityCounter: false,
        dualSuperlativeUnclear: false,
        missingRequiredDimension: false,
        singleCountryOnly: false,
        severeAnachronismOrConceptMisclassification: false,
        weakOrImmatureComparison: false,
        onlyEarlyPeriodCovered: false,
        lacksSpecificEvidenceInCounter: false,
      },
      missingPeriods: [],
      missingDimensions: [],
      suspectedInjection: false,
      predominantlyEnglish: false,
    });

    expect(res.estimatedBand).toBe("needs-improvement");
    expect(res.bandCapReasons.some((r) => r.includes("待建立"))).toBe(true);
  });

  it("shares overlapping DBQ media across junior and senior stages with scope guardrails", () => {
    const topic9Pairs = relatedStageTopicPairs("junior", "topic-9");
    expect(topic9Pairs.some((p) => p.stage === "senior" && p.topicId === "hs-topic-4")).toBe(true);

    const topic10Pairs = relatedStageTopicPairs("junior", "topic-10");
    expect(topic10Pairs.some((p) => p.stage === "senior" && p.topicId === "hs-topic-4")).toBe(true);

    const topic11Pairs = relatedStageTopicPairs("junior", "topic-11");
    expect(topic11Pairs.some((p) => p.stage === "senior" && p.topicId === "hs-topic-5")).toBe(true);

    const topic12Pairs = relatedStageTopicPairs("junior", "topic-12");
    expect(topic12Pairs.some((p) => p.stage === "senior" && p.topicId === "hs-topic-1")).toBe(true);

    // WWI/WWII cartoon is eligible for topic-9, but Cold War item is NOT
    expect(
      isMaterialEligibleForCrossStageTopic("topic-9", {
        topicId: "hs-topic-4",
        title: "1919 年凡爾賽條約政治漫畫",
        yearLabel: "1919 年",
      }),
    ).toBe(true);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-9", {
        topicId: "hs-topic-4",
        title: "1962 年古巴導彈危機偵察照片",
        yearLabel: "1962 年",
      }),
    ).toBe(false);

    // EU integration cartoon is excluded from junior topic-11 (UN/global cooperation)
    expect(
      isMaterialEligibleForCrossStageTopic("topic-11", {
        topicId: "hs-topic-5",
        title: "歐洲共同市場英國抉擇漫畫",
        yearLabel: "1961 年",
      }),
    ).toBe(false);

    // Verified media asset is accessible for both junior and senior students via asset guard
    const asset = createDbqAssetRecord({
      promptId: null,
      storageLocator: "tmp/verified-cross-stage.png",
      mimeType: "image/png",
      altText: "1919 年政治漫畫",
    });
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "跨階段核實漫畫",
      provenance: "Wikimedia Commons",
      yearLabel: "1919 年",
      assetId: asset.id,
      verifiedForStudents: true,
    });
    expect(isAssetInVerifiedMediaLibrary(asset.id)).toBe(true);
  });

  it("expands 資料 A 至 D ranges, avoids dummy SVG chart below real images, and caps inquirySteps at 4", () => {
    // 1. No synthetic SVG chart inferred under a real schematic image
    const plan = resolveDbqSourceDisplay({
      label: "資料 A",
      title: "戰後日本經濟發展階段示意圖",
      provenance: "校本教材",
      sourceType: "photo",
      imageUrl: "/api/dbq/assets/dbqimg_real",
      content: "1945–1952 經濟重建、1952–1973 高度增長、1973–1990 穩定增長、1990–2000 負增長。",
    });
    expect(plan.showImage).toBe(true);
    expect(plan.showChart).toBe(false);

    // 2. inquirySteps caps at 4 and recognizes combined labels like "資料 C 及資料 D"
    const normalized = normalizeGeneratedDbqPayload(
      {
        title: "日本戰後經濟多史料探究",
        sources: [
          { label: "資料 A", title: "A", provenance: "出處A", sourceType: "text", content: "內容甲".repeat(30) },
          { label: "資料 B", title: "B", provenance: "出處B", sourceType: "text", content: "內容乙".repeat(30) },
          { label: "資料 C", title: "C", provenance: "出處C", sourceType: "speech", content: "我們主張改革".repeat(15) },
          { label: "資料 D", title: "D", provenance: "出處D", sourceType: "dialogue", content: "甲：經濟發展。乙：貿易立國。".repeat(8) },
        ],
        subQuestions: [
          { id: "q1", label: "(a)", question: "根據資料 A，簡述重點。", marks: 2, markingPoints: ["重點"] },
          { id: "q2", label: "(b)", question: "根據資料 B，說明趨勢。", marks: 3, markingPoints: ["趨勢"] },
          { id: "q3", label: "(c)", question: "比較資料 C 與 D。", marks: 4, markingPoints: ["異同"] },
          { id: "q4", label: "(d)", question: "結合資料 A 至 D 及所知評論。", marks: 6, markingPoints: ["評論"] },
        ],
        inquirySteps: [
          { sourceLabel: "資料 A", question: "階段？" },
          { sourceLabel: "資料 B", question: "增長？" },
          { sourceLabel: "資料 C 及資料 D", question: "異同？" },
          { sourceLabel: "資料 A 至 D", question: "綜合立場？" },
        ],
      },
      { stage: "senior", skillType: "compare-sources", examFormat: "inquiry-multi" },
    ) as { inquirySteps?: unknown[] };
    expect(normalized.inquirySteps).toHaveLength(4);

    // 3. "資料 A 至 D" range guardrail detects omitted Source D
    const multiPrompt: DbqPromptTeacher = {
      id: "dbq_multi_range",
      title: "多史料範圍測試",
      stage: "senior",
      topicId: "hs-topic-3",
      sectionIds: [],
      skillType: "compare-sources",
      sources: [
        { label: "資料 A", title: "A", provenance: "出處", sourceType: "text", content: "內容 A" },
        { label: "資料 B", title: "B", provenance: "出處", sourceType: "text", content: "內容 B" },
        { label: "資料 C", title: "C", provenance: "出處", sourceType: "text", content: "內容 C" },
        { label: "資料 D", title: "D", provenance: "出處", sourceType: "text", content: "內容 D" },
      ],
      subQuestions: [
        {
          id: "q4",
          label: "(d)",
          question: "結合資料 A 至 D 及個人所知，加以評論。",
          marks: 6,
          skillHint: "",
          markingPoints: ["結合四則資料及個人所知"],
        },
      ],
      maxMarks: 6,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: "",
      updatedAt: "",
    };
    const guardedMulti = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q4",
        label: "(d)",
        score: 6,
        maxMarks: 6,
        clueScore: 3,
        knowledgeScore: 3,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: [],
      },
      sub: multiPrompt.subQuestions[0],
      prompt: multiPrompt,
      answer: "根據資料 A、資料 B 及資料 C，並就我所知，1950 年韓戰特需推動了日本經濟增長。",
      verbatim: false,
    });
    expect(guardedMulti.score).toBeLessThanOrEqual(4.5);
    expect(guardedMulti.strategyTipKey).toBe("missing-second-source");
  });
});
