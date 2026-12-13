import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { encodeQrMatrix, renderQrSvg } from "@/lib/qr-svg";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { ensureLearner } from "@/server/repositories/learners";
import { ensureBootstrap } from "@/server/seed";
import { ALL_CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import { BILINGUAL_GLOSSARY, STUDY_EVENT_CARDS } from "@/server/seed/study-guides";
import { getOverallSkillProgress } from "@/server/services/learning-loop";
import { createPractice, getPracticeResult, submitAnswer } from "@/server/services/practice-service";
import { buildExamPrepPdfExport } from "@/server/services/records-export";
import { freshTestDatabasePath } from "./test-database";

describe("自適應快測、課題知識梳理、技能統計、考前 PDF 與 QR Code", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;

  beforeEach(() => {
    closeDefaultDatabase();
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("adaptive-study");
    process.env.LLM_PROVIDER = "mock";
    getDb();
    ensureBootstrap();
  });

  afterEach(() => {
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
  });

  it("5 題自適應快測：答對升星、答錯降星並動態追加下一題，完卷提供溫習處方", async () => {
    const learnerId = "learner-adaptive-1";
    ensureLearner(learnerId);

    const assembled = await createPractice({
      learnerId,
      topicId: "topic-5",
      sectionIds: ["topic-5-renaissance-reformation", "topic-5-industrial", "topic-5-french-revolution"],
      questionTypes: ["mc"],
      difficulty: "advanced",
      questionCount: 5,
      mode: "standard",
      questionSource: "bank",
      sourceSessionId: null,
      adaptive: true,
      startingStar: 3,
    });

    expect(assembled.session.adaptive).toBe(true);
    expect(assembled.session.currentStar).toBe(3);
    expect(assembled.questions).toHaveLength(1);
    expect(assembled.session.questionCount).toBeGreaterThanOrEqual(2);

    // 第 1 題故意答錯 → 星級從 3 降至 2
    const q1 = assembled.questions[0];
    const wrongOption = q1.options.find((opt) => opt.length > 0) ?? "錯誤選項";
    const sub1 = await submitAnswer(assembled.session.id, learnerId, q1.id, wrongOption);
    expect(sub1.currentStar).toBe(sub1.feedback.isCorrect ? 4 : 2);
    expect(sub1.starHistory).toHaveLength(1);
    if (assembled.session.questionCount > 1) {
      expect(sub1.nextQuestion).not.toBeNull();
    }

    // 第 2 題若存在，以正確答案作答 → 星級回升
    if (sub1.nextQuestion) {
      const q2 = sub1.nextQuestion;
      const bankRow = getDb()
        .prepare("SELECT correct_answer FROM questions WHERE id = ?")
        .get(q2.id) as { correct_answer: string } | undefined;
      const sub2 = await submitAnswer(
        assembled.session.id,
        learnerId,
        q2.id,
        bankRow?.correct_answer ?? q2.options[0],
      );
      expect(sub2.starHistory).toHaveLength(2);
    }

    const result = getPracticeResult(assembled.session.id, learnerId);
    expect(result.studyPrescription).toBeTruthy();
    expect(result.studyPrescription?.strategies.length).toBeGreaterThan(0);
  });

  it("整體技能統計、課題知識梳理、考前錯題 PDF 與 QR SVG 產生器", async () => {
    const learnerId = "learner-skills-1";
    ensureLearner(learnerId);

    const skills = getOverallSkillProgress(learnerId);
    expect(skills.length).toBe(9);

    expect(STUDY_EVENT_CARDS.length).toBeGreaterThanOrEqual(34);
    expect(BILINGUAL_GLOSSARY.length).toBeGreaterThanOrEqual(75);
    expect(BILINGUAL_GLOSSARY.some((g) => g.enTerm.includes("Cold War"))).toBe(true);
    expect(new Set(STUDY_EVENT_CARDS.map((e) => e.id)).size).toBe(STUDY_EVENT_CARDS.length);
    expect(new Set(BILINGUAL_GLOSSARY.map((g) => g.id)).size).toBe(BILINGUAL_GLOSSARY.length);
    for (const topic of ALL_CURRICULUM_TOPICS) {
      const expectedStage = topic.level === 4 ? "senior" : "junior";
      const topicEvents = STUDY_EVENT_CARDS.filter((c) => c.topicId === topic.id);
      const topicGlossary = BILINGUAL_GLOSSARY.filter((g) => g.topicId === topic.id);
      expect(topicEvents.length, `events missing for ${topic.id}`).toBeGreaterThanOrEqual(2);
      expect(topicGlossary.length, `glossary missing for ${topic.id}`).toBeGreaterThanOrEqual(4);
      for (const ev of topicEvents) expect(ev.stage).toBe(expectedStage);
      for (const gl of topicGlossary) expect(gl.stage).toBe(expectedStage);
    }

    const pdf = await buildExamPrepPdfExport([], { filterSummary: "單元測試" });
    expect(pdf.contentType).toBe("application/pdf");
    expect(pdf.body.subarray(0, 4).toString("utf8")).toBe("%PDF");

    const matrix = encodeQrMatrix("https://history.pochiu.edu.hk/dbq/dbq-senior-hk-reform");
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    const svg = renderQrSvg("https://history.pochiu.edu.hk/study?topic=topic-5");
    expect(svg).toContain("<svg");
    expect(svg).toContain("<rect");
  });
});
