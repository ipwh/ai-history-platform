import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  DBQ_EXAM_FORMATS,
  DBQ_SUB_SKILLS,
  listDbqSourceLengthWarnings,
  normalizeDbqExamFormat,
  type DbqSourceType,
} from "@/lib/dbq-types";
import {
  ESSAY_QUESTION_FORMATS,
  ESSAY_QUESTION_FORMAT_SPECS,
  essayQuestionFormatDefaultMarks,
} from "@/lib/essay-types";
import { ensureStarterDbqPrompts, getDbqPromptInternal } from "@/server/repositories/dbq";
import { ensureStarterEssayPrompts } from "@/server/repositories/essays";
import { STARTER_DBQ_PROMPTS } from "@/server/seed/dbq-starter-prompts";
import { STARTER_ESSAY_PROMPTS } from "@/server/seed/essay-starter-prompts";
import {
  generateDbqPromptDraft,
  normalizeGeneratedDbqPayload,
} from "@/server/services/dbq-generator";
import { generateEssayPromptDraft } from "@/server/services/essay-generator";
import { freshTestDatabasePath } from "./test-database";

const sourceByType = (sourceType: DbqSourceType, index: number) => {
  const base = {
    label: "資料 A",
    title: `${sourceType} 測試史料`,
    provenance: "校本整理",
    content: "這是一則用於測試課程覆蓋的校本歷史資料內容，長度足以符合文字史料的建議範圍。",
    sourceType,
  };
  if (sourceType === "table") {
    return {
      ...base,
      tableData: { headers: ["年份", "數值"], rows: [["1950", "10"], ["1960", "20"]] },
    };
  }
  if (sourceType === "chart") {
    return {
      ...base,
      chartData: {
        chartType: "bar",
        categories: ["1950", "1960"],
        series: [{ name: "指數", values: [10, 20] }],
      },
    };
  }
  if (sourceType === "cartoon" || sourceType === "poster" || sourceType === "photo" || sourceType === "map") {
    return { ...base, imageAlt: `第 ${index} 幅${sourceType}的畫面描述` };
  }
  return base;
};

describe("DBQ 與論述題課程／題型覆蓋修正", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalLlmApiKey = process.env.LLM_API_KEY;
  const originalLlmBaseUrl = process.env.LLM_BASE_URL;
  const originalLlmModel = process.env.LLM_MODEL;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-essay-coverage");
    process.env.LLM_PROVIDER = "mock";
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_MODEL;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalLlmApiKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = originalLlmApiKey;
    if (originalLlmBaseUrl === undefined) delete process.env.LLM_BASE_URL;
    else process.env.LLM_BASE_URL = originalLlmBaseUrl;
    if (originalLlmModel === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = originalLlmModel;
  });

  it("DBQ 種子題庫覆蓋 4 種擬卷規格、5 個微技能、3–4 則資料組合及對話史料，並逐步混合數據資料", () => {
    const seeds = STARTER_DBQ_PROMPTS;
    expect(new Set(seeds.map((s) => s.examFormat))).toEqual(new Set(DBQ_EXAM_FORMATS));

    for (const seed of seeds) {
      expect(seed.examFormat).toBeDefined();
      expect(seed.subSkills?.length ?? 0).toBeGreaterThan(0);
      expect(seed.subQuestions.every((q) => (q.subSkills?.length ?? 0) > 0)).toBe(true);
    }

    const formatCounts: Record<string, number> = {};
    for (const seed of seeds) {
      formatCounts[seed.examFormat!] = (formatCounts[seed.examFormat!] ?? 0) + 1;
    }
    expect(formatCounts["inquiry-multi"]).toBeGreaterThanOrEqual(3);
    expect(formatCounts["junior-quick"]).toBeGreaterThanOrEqual(3);

    const upgraded = seeds.find((s) => s.id === "dbq-senior-hs1-new-towns-housing");
    expect(upgraded?.sources).toHaveLength(3);
    expect(upgraded?.sources.some((src) => src.sourceType === "table")).toBe(true);
    expect(seeds.flatMap((s) => s.sources).filter((src) => src.provenanceMeta?.year).length).toBeGreaterThan(50);

    const subSkillSet = new Set(seeds.flatMap((s) => s.subSkills ?? []));
    for (const subSkill of DBQ_SUB_SKILLS) {
      expect(subSkillSet.has(subSkill)).toBe(true);
    }

    const quick = seeds.find((s) => s.examFormat === "junior-quick");
    expect(quick).toBeDefined();
    expect(quick!.subQuestions.map((q) => q.marks)).toEqual([2, 4]);
    expect(quick!.sources.length).toBeLessThanOrEqual(2);

    const multi = seeds.find((s) => s.examFormat === "inquiry-multi");
    expect(multi).toBeDefined();
    expect(multi!.sources).toHaveLength(4);
    expect(multi!.subQuestions.map((q) => q.marks)).toEqual([2, 3, 4, 6]);
    expect(multi!.inquirySteps).toHaveLength(4);
    expect(new Set(multi!.sources.map((s) => s.sourceType)).size).toBeGreaterThanOrEqual(3);
    expect(multi!.sources.some((s) => s.sourceType === "dialogue")).toBe(true);

    const allSourceTypes = new Set(seeds.flatMap((s) => s.sources.map((src) => src.sourceType)));
    for (const expected of ["text", "speech", "table", "chart", "cartoon", "dialogue"] as const) {
      expect(allSourceTypes.has(expected)).toBe(true);
    }
  });

  it("DBQ 正規化保留全部 9 種資料類型，並就過短資料發出長度警示", () => {
    const allTypes: DbqSourceType[] = [
      "text",
      "cartoon",
      "poster",
      "table",
      "speech",
      "map",
      "photo",
      "chart",
      "dialogue",
    ];
    for (const [index, sourceType] of allTypes.entries()) {
      const normalized = normalizeGeneratedDbqPayload(
        {
          title: "資料類型覆蓋測試題",
          sources: [sourceByType(sourceType, index)],
          subQuestions: [
            { label: "(a)", question: "根據資料 A，指出一項歷史線索。", marks: 2, markingPoints: ["線索"] },
            { label: "(b)", question: "就你所知，說明資料 A 的歷史背景。", marks: 4, markingPoints: ["背景"] },
          ],
        },
        { stage: "junior", skillType: "clue-inference", examFormat: "junior-quick" },
      ) as { sources: { sourceType: string }[] };
      expect(normalized.sources[0]?.sourceType).toBe(sourceType);
    }

    const warnings = listDbqSourceLengthWarnings([
      {
        label: "資料 A",
        title: "過短資料",
        provenance: "校本整理",
        content: "太短。",
        sourceType: "text",
      },
    ]);
    expect(warnings.some((w) => w.includes("資料 A") && w.includes("低於建議下限"))).toBe(true);

    const normalWarnings = listDbqSourceLengthWarnings([
      {
        label: "資料 A",
        title: "正常長度資料",
        provenance: "校本整理",
        content: "這是一則長度適中的文字史料節錄，內容包含具體歷史事件、時間背景及不同人物的立場與回應，足以支持學生引證作答；同時說明政策推動的背景、推行過程中的爭議，以及不同群體對措施成效的評價與局限。",
        sourceType: "text",
      },
    ]);
    expect(normalWarnings).toEqual([]);
  });

  it("DBQ 生成器會依 examFormat 產出 junior-quick（2+4）及 inquiry-multi（4 資料＋4 分題＋探究步驟）", async () => {
    expect(normalizeDbqExamFormat("junior", "inquiry-multi")).toBe("junior-exam");
    expect(normalizeDbqExamFormat("senior", "junior-quick")).toBe("senior-dse");
    expect(normalizeDbqExamFormat("senior", "inquiry-multi")).toBe("inquiry-multi");

    const quick = await generateDbqPromptDraft({
      stage: "junior",
      topicId: "topic-9",
      skillType: "clue-inference",
      examFormat: "junior-quick",
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });
    expect(quick.prompt.examFormat).toBe("junior-quick");
    expect(quick.prompt.subQuestions.map((q) => q.marks)).toEqual([2, 4]);
    expect(quick.prompt.maxMarks).toBe(6);

    const multi = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "source-and-knowledge",
      examFormat: "inquiry-multi",
      useWebSources: false,
      preferNonTextFromLibrary: false,
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });
    expect(multi.prompt.examFormat).toBe("inquiry-multi");
    expect(multi.prompt.sources).toHaveLength(4);
    expect(multi.prompt.subQuestions).toHaveLength(4);
    expect(multi.prompt.subQuestions.map((q) => q.marks)).toEqual([2, 3, 4, 6]);
    expect(multi.prompt.maxMarks).toBe(15);
    expect(multi.prompt.inquirySteps).toHaveLength(4);
    expect(new Set(multi.prompt.sources.map((s) => s.sourceType)).size).toBeGreaterThanOrEqual(3);
    expect(multi.prompt.subQuestions.every((q) => (q.subSkills?.length ?? 0) > 0)).toBe(true);
  });

  it("論述題種子題庫覆蓋全部 6 種 questionFormat，且 maxMarks 與題式一致", () => {
    const seeds = STARTER_ESSAY_PROMPTS;
    expect(new Set(seeds.map((s) => s.questionFormat))).toEqual(new Set(ESSAY_QUESTION_FORMATS));

    for (const seed of seeds) {
      expect(seed.stage).toBeDefined();
      expect(seed.questionFormat).toBeDefined();
      expect(ESSAY_QUESTION_FORMAT_SPECS[seed.questionFormat!].stage).toBe(seed.stage);
      expect(seed.maxMarks).toBe(essayQuestionFormatDefaultMarks(seed.questionFormat!));
    }

    const seniorMarks = new Set(
      seeds.filter((s) => s.stage === "senior").map((s) => s.maxMarks),
    );
    expect(seniorMarks).toEqual(new Set([25]));
    expect(seeds.some((s) => s.questionFormat === "empathy-writing")).toBe(true);
    expect(seeds.some((s) => s.questionFormat === "junior-short")).toBe(true);
    expect(seeds.some((s) => s.questionFormat === "junior-structured")).toBe(true);
    expect(seeds.some((s) => s.questionFormat === "two-part")).toBe(true);
    expect(seeds.some((s) => s.questionFormat === "direct-discussion")).toBe(true);
  });

  it("種子題庫的 examFormat、questionFormat、maxMarks、subSkills 及 inquirySteps 會寫入資料庫", () => {
    ensureStarterDbqPrompts();
    const multi = getDbqPromptInternal("dbq-hkdse-inquiry-hs4-cold-war");
    expect(multi?.examFormat).toBe("inquiry-multi");
    expect(multi?.inquirySteps).toHaveLength(4);
    expect(multi?.subSkills?.length).toBeGreaterThan(0);
    expect(multi?.subQuestions.some((q) => (q.subSkills?.length ?? 0) > 0)).toBe(true);

    const quick = getDbqPromptInternal("dbq-junior-quick-t9-ww1-clue");
    expect(quick?.examFormat).toBe("junior-quick");
    expect(quick?.maxMarks).toBe(6);
    expect(quick?.subQuestions.map((q) => q.marks)).toEqual([2, 4]);

    ensureStarterEssayPrompts();
    const row = getDb()
      .prepare("SELECT metadata_json FROM essay_prompts WHERE id = ?")
      .get("essay-hs2-china-reform-two-part") as { metadata_json: string } | undefined;
    expect(row).toBeDefined();
    const meta = JSON.parse(row!.metadata_json);
    expect(meta.questionFormat).toBe("two-part");
    expect(meta.maxMarks).toBe(25);

    const empathy = getDb()
      .prepare("SELECT metadata_json FROM essay_prompts WHERE id = ?")
      .get("essay-jr-t12-hk-1945-empathy-letter") as { metadata_json: string } | undefined;
    expect(JSON.parse(empathy!.metadata_json)).toEqual({
      questionFormat: "empathy-writing",
      maxMarks: 8,
    });
  });

  it("論述題生成器會按 questionFormat 設定分數並輸出對應題幹", async () => {
    const formatCounts: Record<string, number> = {};
    for (const seed of STARTER_ESSAY_PROMPTS) {
      const key = seed.questionFormat!;
      formatCounts[key] = (formatCounts[key] ?? 0) + 1;
    }
    expect(formatCounts["empathy-writing"]).toBeGreaterThanOrEqual(3);
    expect(formatCounts["two-part"]).toBeGreaterThanOrEqual(3);
    expect(formatCounts["direct-discussion"]).toBeGreaterThanOrEqual(3);

    const juniorShort = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-12"],
      essayType: "event-significance",
      questionFormat: "junior-short",
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });
    expect(juniorShort.prompt.questionFormat).toBe("junior-short");
    expect(juniorShort.prompt.maxMarks).toBe(6);

    const seniorTwoPart = await generateEssayPromptDraft({
      stage: "senior",
      topicIds: ["hs-topic-2"],
      essayType: "watershed",
      questionFormat: "two-part",
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });
    expect(seniorTwoPart.prompt.questionFormat).toBe("two-part");
    expect(seniorTwoPart.prompt.maxMarks).toBe(25);
    expect(seniorTwoPart.prompt.promptText).toMatch(/（1）|\(1\)|第一部分|兩部分|第（1）部分/);

    const juniorEmpathy = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-12"],
      essayType: "event-significance",
      questionFormat: "empathy-writing",
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });
    expect(juniorEmpathy.prompt.questionFormat).toBe("empathy-writing");
    expect(juniorEmpathy.prompt.maxMarks).toBe(8);
  });

  it("生成 DBQ 史料過短時會自動重試，並保留結構化 provenanceMeta", async () => {
    process.env.LLM_PROVIDER = "deepseek";
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_BASE_URL = "https://api.deepseek.com";
    process.env.LLM_MODEL = "deepseek-chat";

    const shortPayload = {
      title: "史料長度重試測試",
      sources: [
        {
          label: "資料 A",
          title: "1920 年代香港工業節錄",
          provenance: "校本改寫自 1920 年代工業概況",
          provenanceMeta: { author: "香港商會", year: "1920 年代", purpose: "報告工業發展" },
          sourceType: "text",
          content: "香港工業迅速發展，工廠數目增加。",
        },
        {
          label: "資料 B",
          title: "同時期報章評述",
          provenance: "改寫自當時報章",
          sourceType: "text",
          content:
            "當時報章指出，本地華商積極投資紡織與塑膠工業，並拓展海外市場，帶動就業與出口增長，但工人待遇及工廠安全仍有待改善，政府亦開始關注工廠條例與勞工保障問題。",
        },
      ],
      subQuestions: [
        { label: "(a)", question: "根據資料 A，指出香港工業發展的一項特徵。", marks: 3, markingPoints: ["工廠增加"] },
        { label: "(b)", question: "比較資料 A 與資料 B 的觀點。", marks: 4, markingPoints: ["比較"] },
        { label: "(c)", question: "參考資料並就你所知，評析香港工業發展。", marks: 8, markingPoints: ["史實"] },
      ],
    };
    const validPayload = {
      ...shortPayload,
      sources: [
        {
          ...shortPayload.sources[0],
          content:
            "1920 年代香港工業迅速發展，工廠數目及投資額持續增加，紡織、製衣與塑膠等輕工業逐步成為本地經濟的重要支柱，帶動就業與出口增長，並促進碼頭、銀行及保險等相關服務業發展。",
        },
        shortPayload.sources[1],
      ],
    };
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      const payload = calls === 1 ? shortPayload : validPayload;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(payload) } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-1",
      skillType: "source-evaluation",
      useWebSources: false,
      actorEmail: "student:length-retry",
      status: "published",
    });
    expect(calls).toBe(2);
    expect(outcome.usedDemoFallback).toBe(false);
    expect(outcome.prompt.sources[0].provenanceMeta).toEqual({
      author: "香港商會",
      year: "1920 年代",
      purpose: "報告工業發展",
    });
  });
});
