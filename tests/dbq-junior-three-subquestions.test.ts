import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  ensureStarterDbqPrompts,
  getDbqPromptInternal,
  getPublishedDbqPromptForStudent,
} from "@/server/repositories/dbq";
import { STARTER_DBQ_PROMPTS } from "@/server/seed/dbq-starter-prompts";
import { generateDbqPromptDraft } from "@/server/services/dbq-generator";
import { freshTestDatabasePath } from "./test-database";

describe("初中 DBQ 擴充至 (a) 2 分 ＋ (b) 4 分 ＋ (c) 6 分（共 12 分）", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalLlmApiKey = process.env.LLM_API_KEY;
  const originalLlmBaseUrl = process.env.LLM_BASE_URL;
  const originalLlmModel = process.env.LLM_MODEL;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-junior-3sub");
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

  it("全部 60 題初中標準三階種子題皆具備 (a) 2 分、(b) 4 分、(c) 6 分（合共 12 分）及完整鷹架與評分要點，快練題目符 2+4＝6 分", () => {
    const juniorSeeds = STARTER_DBQ_PROMPTS.filter((p) => p.stage === "junior");
    const juniorStandardSeeds = juniorSeeds.filter((p) => (p.examFormat ?? "junior-exam") !== "junior-quick");
    const juniorQuickSeeds = juniorSeeds.filter((p) => p.examFormat === "junior-quick");
    expect(juniorStandardSeeds).toHaveLength(60);
    expect(juniorQuickSeeds.length).toBeGreaterThanOrEqual(1);

    for (const seed of juniorQuickSeeds) {
      expect(seed.subQuestions).toHaveLength(2);
      expect(seed.subQuestions.map((q) => q.marks)).toEqual([2, 4]);
      expect(seed.sources.length).toBeGreaterThanOrEqual(1);
      expect(seed.sources.length).toBeLessThanOrEqual(2);
    }

    for (const seed of juniorStandardSeeds) {
      expect(seed.subQuestions).toHaveLength(3);
      expect(seed.subQuestions.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
      expect(seed.subQuestions.map((q) => q.label)).toEqual(["(a)", "(b)", "(c)"]);
      expect(seed.subQuestions.map((q) => q.marks)).toEqual([2, 4, 6]);

      const q3 = seed.subQuestions[2];
      expect(q3.question.trim().length).toBeGreaterThan(15);
      expect(q3.skillHint.trim().length).toBeGreaterThan(10);
      expect(q3.markingPoints.length).toBeGreaterThanOrEqual(3);
      expect(q3.scaffold).toBeDefined();
      expect(q3.scaffold!.stepQuestions.length).toBeGreaterThanOrEqual(2);
      expect(q3.scaffold!.sentenceStarters.length).toBeGreaterThanOrEqual(2);

      if (seed.sources.length >= 2) {
        expect(q3.question).toContain("資料 A");
        expect(q3.question).toContain("資料 B");
      } else {
        expect(q3.question).toContain("資料 A");
      }
    }
  });

  it("ensureStarterDbqPrompts 會將舊資料庫中僅有 (a)+(b) 6 分的初中種子題冪等升級為 (a)+(b)+(c) 12 分", () => {
    ensureStarterDbqPrompts();

    const sampleIds = [
      "dbq-junior-t1-stone-age-civilisation",
      "dbq-junior-modern-europe",
      "dbq-junior-t12-cantopop-economy-clue",
    ];

    for (const id of sampleIds) {
      const current = getDbqPromptInternal(id)!;
      const legacyTwoSubs = current.subQuestions.slice(0, 2);
      getDb()
        .prepare("UPDATE dbq_prompts SET sub_questions_json = ? WHERE id = ?")
        .run(JSON.stringify(legacyTwoSubs), id);
      expect(
        JSON.parse(
          (
            getDb()
              .prepare("SELECT sub_questions_json FROM dbq_prompts WHERE id = ?")
              .get(id) as { sub_questions_json: string }
          ).sub_questions_json,
        ),
      ).toHaveLength(2);
    }

    ensureStarterDbqPrompts();

    for (const id of sampleIds) {
      const upgraded = getPublishedDbqPromptForStudent(id)!;
      expect(upgraded.subQuestions).toHaveLength(3);
      expect(upgraded.maxMarks).toBe(12);
      expect(upgraded.subQuestions.map((q) => q.marks)).toEqual([2, 4, 6]);
    }
  });

  it("初中 AI 即時出題在離線模擬與真實 LLM 模式下皆預設產生 2+4+6=12 分三道分題，缺 (c) 題時會自動重試補齊", async () => {
    const mockOutcome = await generateDbqPromptDraft({
      stage: "junior",
      topicId: "topic-5",
      skillType: "compare-sources",
      customFocus: "工業革命",
      useWebSources: false,
      actorEmail: "student:stu-jr-1",
      status: "published",
    });
    expect(mockOutcome.usedDemoFallback).toBe(true);
    expect(mockOutcome.prompt.maxMarks).toBe(12);
    expect(mockOutcome.prompt.subQuestions).toHaveLength(3);
    expect(mockOutcome.prompt.subQuestions.map((q) => q.marks)).toEqual([2, 4, 6]);
    expect(mockOutcome.prompt.subQuestions[2].label).toBe("(c)");

    process.env.LLM_PROVIDER = "deepseek";
    process.env.LLM_API_KEY = "test-ds-key";
    process.env.LLM_BASE_URL = "https://api.deepseek.com";
    process.env.LLM_MODEL = "deepseek-chat";

    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        // 首輪故意只回傳 2 道分題，應觸發重試補齊 (c) 題
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: "文藝復興與人文精神",
                    sources: [
                      {
                        label: "資料 A",
                        title: "人文主義筆記",
                        provenance: "改寫自史料",
                        sourceType: "text",
                        content:
                          "「人文主義強調人本身的價值與理性探索精神，重視古典文學與藝術研究，並主張透過教育培養具備判斷力與品格的公民，衝擊中世紀以神學為中心的思維方式。」",
                      },
                    ],
                    subQuestions: [
                      { label: "(a)", question: "根據資料 A 寫出人文主義焦點。", marks: 2, markingPoints: ["人的價值"] },
                      { label: "(b)", question: "說明這如何改變中世紀思想。", marks: 4, markingPoints: ["走出神學束縛"] },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: "文藝復興與人文精神",
                  sources: [
                    {
                      label: "資料 A",
                      title: "人文主義筆記",
                      provenance: "改寫自史料",
                      sourceType: "text",
                      content:
                        "「人文主義強調人本身的價值與理性探索精神，重視古典文學與藝術研究，並主張透過教育培養具備判斷力與品格的公民，衝擊中世紀以神學為中心的思維方式。」",
                    },
                  ],
                  subQuestions: [
                    { label: "(a)", question: "根據資料 A，寫出人文主義關注的兩項重點。", marks: 2, markingPoints: ["人的價值", "理性探索"] },
                    { label: "(b)", question: "參考資料 A 並結合所學，說明人文主義如何推動歐洲藝術或科學轉變。", marks: 4, markingPoints: ["寫實藝術與日心說"] },
                    {
                      label: "(c)",
                      question: "「文藝復興只影響少數歐洲菁英，對普通民眾生活改變有限。」你是否同意此說？參考資料 A，並就你所知，從正反兩面討論。",
                      marks: 6,
                      skillHint: "兼論初期菁英局限與印刷術普及後的長遠影響。",
                      markingPoints: ["援引資料 A", "分析菁英局限", "論證印刷術與長遠社會影響"],
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const llmOutcome = await generateDbqPromptDraft({
      stage: "junior",
      topicId: "topic-5",
      skillType: "clue-inference",
      useWebSources: false,
      actorEmail: "student:stu-jr-1",
      status: "published",
    });
    expect(calls).toBe(2);
    expect(llmOutcome.prompt.maxMarks).toBe(12);
    expect(llmOutcome.prompt.subQuestions).toHaveLength(3);
    expect(llmOutcome.prompt.subQuestions.map((q) => q.marks)).toEqual([2, 4, 6]);
  });
});
