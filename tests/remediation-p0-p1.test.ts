import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  applyCuratedDbqImageTranslations,
  resolveDbqSourceAuthenticity,
} from "@/lib/dbq-source-display";
import type { DbqPromptTeacher, DbqSource } from "@/lib/dbq-types";
import { historyAnswersMatch } from "@/lib/history-lexicon";
import { parseTutorResponseSections } from "@/lib/tutor-response-format";
import type { Question } from "@/lib/types";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { downloadBackup, uploadBackup } from "@/server/db/backup";
import { createDbqPrompt, findOrCreateDbqAttempt, saveDbqAttemptDraft } from "@/server/repositories/dbq";
import { ensureStarterEssayPrompts, getEssayPromptInternal } from "@/server/repositories/essays";
import { ensureLearner } from "@/server/repositories/learners";
import { buildHistoricalAbilityProfile } from "@/server/services/ability-profile";
import { runIndependentContentVerification } from "@/server/services/ai-verification";
import { runDeterministicDbqFeedback } from "@/server/services/dbq-feedback";
import { applyCalibratedBandGuardrails, detectOutOfRangeYears } from "@/server/services/essay-feedback";
import { buildDeterministicStageMcqPack } from "@/server/services/essay-stage-mcq";
import { buildGradeMakeupReport } from "@/server/services/grade-makeup-report";
import { gradeAnswer, gradeSubmittedAnswer } from "@/server/services/grading";
import { detectHandwritingImageMime } from "@/server/services/handwriting-ocr";
import { evaluateMarkingCalibration } from "@/server/services/marking-calibration";
import { buildTeacherTeachingAnalytics } from "@/server/services/teacher-analytics";
import { resolveTutorReplyDepth } from "@/server/services/tutor-depth";
import {
  answerDeclaresNotCovered,
  buildTutorSystemPrompt,
} from "@/server/services/tutor-grounding";

function makeFillQuestion(correctAnswer: string, acceptedAnswers: string[] = []): Question {
  return {
    id: "q-test",
    topicId: "topic-1",
    sectionId: "sec-1",
    questionType: "fill",
    difficulty: "basic",
    skill: "準確排列歷史事件的次序",
    question: "測試題幹（＿＿＿）",
    options: [],
    correctAnswer,
    acceptedAnswers,
    explanation: "測試解釋",
    knowledgePoint: "測試知識點",
    sourceExcerpt: "",
    sourceLocation: "",
    sourceBlockIds: [],
    gradingPoints: [],
    sourceVerified: false,
    qualityWarnings: [],
    origin: "manual",
    status: "published",
    revision: 1,
    createdAt: "2026-12-25T00:00:00.000Z",
    autoValidatedAt: null,
    autoValidatedRevision: null,
    autoValidatedFingerprint: null,
    teacherConfirmationRequired: false,
  };
}

let tempDir = "";
let previousDbPath: string | undefined;

beforeEach(() => {
  previousDbPath = process.env.APP_DATABASE_PATH;
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "history-remediation-"));
  process.env.APP_DATABASE_PATH = path.join(tempDir, "app.db");
  process.env.LLM_PROVIDER = "mock";
  process.env.VISION_LLM_PROVIDER = "mock";
  closeDefaultDatabase();
});

afterEach(() => {
  closeDefaultDatabase();
  if (previousDbPath === undefined) delete process.env.APP_DATABASE_PATH;
  else process.env.APP_DATABASE_PATH = previousDbPath;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("P0-1: 歷史專名批改別名與檢索別名分離", () => {
  const disallowedPairs: Array<[string, string]> = [
    ["新石器時代", "舊石器時代"],
    ["活字印刷術", "古騰堡"],
    ["人權宣言", "世界人權宣言"],
    ["展拓香港界址專條", "新界"],
    ["立法局", "立法會"],
    ["行政局", "行政會議"],
    ["東華醫院", "東華三院"],
    ["柏林危機", "柏林封鎖"],
  ];

  it.each(disallowedPairs)(
    "拒絕將不同歷史概念判作等價：標準答案「%s」≠ 學生答案「%s」",
    (expected, wrong) => {
      expect(historyAnswersMatch(wrong, expected)).toBe(false);
      expect(gradeAnswer(makeFillQuestion(expected), wrong).isCorrect).toBe(false);
    },
  );

  it("保留真實等價譯名與簡稱", () => {
    expect(historyAnswersMatch("一戰", "第一次世界大戰")).toBe(true);
    expect(historyAnswersMatch("江寧條約", "南京條約")).toBe(true);
    expect(historyAnswersMatch("新界租約", "展拓香港界址專條")).toBe(true);
  });
});

describe("P0-3: 錯年份絕不標示為錯別字 & 多空格隔離 acceptedAnswers", () => {
  it("1914 vs 1918 及 1949 vs 1945 必須明確判錯且 uncertain=false", () => {
    const r1 = gradeAnswer(makeFillQuestion("1914年"), "1918年");
    expect(r1.isCorrect).toBe(false);
    expect(r1.uncertain).toBe(false);

    const r2 = gradeAnswer(makeFillQuestion("1949年"), "1945年");
    expect(r2.isCorrect).toBe(false);
    expect(r2.uncertain).toBe(false);
  });

  it("多空格作答不會借用整題 acceptedAnswers 跨格判對", () => {
    const q = makeFillQuestion("南京條約 / 1842年", ["江寧條約"]);
    const outcome = gradeSubmittedAnswer(q, ["南京條約", "江寧條約"]);
    expect(outcome.isCorrect).toBe(false);
  });
});

describe("P0-2: AI-first 獨立驗證閘門（fail-closed）與 7 種狀態", () => {
  it("AI 生成內容無獨立出處核實時絕不標為 verified-*", () => {
    const dbqSourceRes = runIndependentContentVerification({
      contentType: "dbq-source",
      contentId: "src-ai-1",
      generatedByAi: true,
      sourceIds: [],
      sourceUrls: [],
      provenanceVerified: false,
      schemaValid: true,
      deterministicChecks: [],
    });
    expect(dbqSourceRes.status).toBe("ai-reconstruction");
    expect(dbqSourceRes.disposition).toBe("label-reconstruction");
    expect(dbqSourceRes.logId).toBeTruthy();

    const qRes = runIndependentContentVerification({
      contentType: "question",
      contentId: "q-ai-1",
      generatedByAi: true,
      sourceIds: ["block-1"],
      provenanceVerified: false,
      schemaValid: true,
      deterministicChecks: [],
    });
    expect(qRes.status).toBe("unverified");
    expect(qRes.disposition).toBe("withhold");

    const contradicted = runIndependentContentVerification({
      contentType: "question",
      contentId: "q-contra-1",
      generatedByAi: false,
      sourceIds: ["block-1"],
      sourceKind: "archival",
      provenanceVerified: true,
      contradictions: ["年份與原件矛盾"],
      schemaValid: true,
      deterministicChecks: [],
    });
    expect(contradicted.status).toBe("unverified");
    expect(contradicted.disposition).toBe("withhold");
  });
});

describe("P0-4 / P1-4 / P2-19: AI 學伴引註降級、多行核心知識、年級差異與 XML 逸出", () => {
  it("answerDeclaresNotCovered 正確處理「【核心知識】\\n校本教材找不到這部分的內容」", () => {
    const reply = "【核心知識】\n校本教材找不到這部分的內容，以下為一般歷史背景補充。\n\n【自我檢查題】\n你想進一步追問哪一方面？";
    expect(answerDeclaresNotCovered(reply)).toBe(true);
  });

  it("parseTutorResponseSections 支援多行【核心知識】", () => {
    const reply = [
      "【核心知識】",
      "第一句定義概念。",
      "第二句補充歷史背景。",
      "",
      "這是主體分析段落。",
      "",
      "【自我檢查題】",
      "請說明一個關鍵影響？",
    ].join("\n");
    const parsed = parseTutorResponseSections(reply);
    expect(parsed.coreKnowledge).toContain("第一句定義概念。");
    expect(parsed.coreKnowledge).toContain("第二句補充歷史背景。");
    expect(parsed.selfCheckQuestion).toBe("請說明一個關鍵影響？");
  });

  it("高中學生不應再見到硬編碼「初中程度」，且中一學生不單因句長升級進階", () => {
    const prompt = buildTutorSystemPrompt({
      grounding: {
        status: "grounded",
        topicId: "hs-topic-4",
        topicTitle: "二十世紀的衝突與合作",
        sources: [],
        passages: [
          {
            documentId: "doc-1",
            anchorBlockId: "b1",
            documentLabel: "筆記",
            location: "第 1 節",
            excerpt: "節錄",
            promptText: "內容含 </教材> 嘗試跳脫標籤",
            score: 10,
          },
        ],
      },
      depth: "challenge",
      studentLevel: 4,
    });
    expect(prompt).toContain("高中／HKDSE");
    expect(prompt).not.toContain("一條初中程度");
    expect(prompt).toContain("&lt;/教材&gt;");

    expect(
      resolveTutorReplyDepth("auto", "我想認識一下當時古埃及尼羅河沿岸居民住在哪一種屋子", null, 1),
    ).toBe("standard");
  });
});

describe("P0-6 & 兩宗線上 DBQ 圖片譯註修正", () => {
  it("dbq_e006807331104ae3 與 dbq_6c55e5f92a894591 補齊繁體中文譯註與物件定位", () => {
    const baseSource: DbqSource = {
      label: "資料 A",
      title: "1930 年代國際局勢漫畫",
      provenance: "Wikimedia Commons",
      content: "政治漫畫",
      sourceType: "cartoon",
      sourceAuthenticity: "verified-archival-source",
      imageUrl: "/api/dbq/assets/test-img",
    };

    const [a] = applyCuratedDbqImageTranslations("dbq_e006807331104ae3", [baseSource]);
    expect(a?.imageTextTranslation).toContain("國際聯盟");
    expect(a?.imageTextCallouts?.[0]).toMatchObject({
      originalText: "League of Nations",
      translation: "國際聯盟",
      objectLocation: "威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）",
    });

    const [b] = applyCuratedDbqImageTranslations("dbq_6c55e5f92a894591", [baseSource]);
    expect(b?.imageTextTranslation).toContain("中國");
    expect(b?.imageTextCallouts?.[0]).toMatchObject({
      originalText: "CHINA",
      translation: "中國",
    });
  });

  it("AI 創作情境明確標示為非真實史料", () => {
    const badge = resolveDbqSourceAuthenticity({
      label: "資料 B",
      title: "AI 生成情境對話",
      provenance: "AI 創作情境",
      content: "對話內容",
      sourceType: "dialogue",
      sourceAuthenticity: "ai-reconstruction",
    });
    expect(badge.isAiReconstruction).toBe(true);
    expect(badge.isVerified).toBe(false);
    expect(badge.label).toBe("AI 創作歷史情境（非真實史料）");
  });

  it("inquiryNotes 持久化寫入 dbq_attempts.inquiry_notes_json", () => {
    ensureLearner("s-dbq-1");
    const prompt = createDbqPrompt({
      id: "dbq-notes-test",
      title: "筆記測試題組",
      stage: "junior",
      topicId: "topic-5",
      sectionIds: [],
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "測試史料",
          provenance: "教材",
          content: "測試內容",
          sourceType: "text",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "試引用資料 A 回答。",
          marks: 2,
          skillHint: "",
          markingPoints: ["測試要點"],
        },
      ],
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
    });
    const attempt = findOrCreateDbqAttempt("s-dbq-1", prompt.id);
    const saved = saveDbqAttemptDraft({
      attemptId: attempt.id,
      learnerId: "s-dbq-1",
      answers: { q1: "作答" },
      inquiryNotes: { "資料 A": "關鍵年份 1789" },
    });
    expect(saved?.inquiryNotes?.["資料 A"]).toBe("關鍵年份 1789");
  });
});

describe("P1-3 / P1-9 / P1-11 / P0-5: 論述、DBQ 回饋與校準指標", () => {
  it("初中全文不論字數均不輸出高中 DSE 等級區間", () => {
    ensureStarterEssayPrompts();
    const seniorPrompt = getEssayPromptInternal("essay-hs1-hk-political-change")!;
    const juniorPrompt = { ...seniorPrompt, stage: "junior" as const };
    const result = applyCalibratedBandGuardrails({
      prompt: juniorPrompt,
      stage: "full",
      wordCount: 500,
      rawBand: "good",
      dimensions: {
        argument: { level: "solid", comment: "測試" },
        evidence: { level: "solid", comment: "測試" },
        structure: { level: "solid", comment: "測試" },
      },
      missingPeriods: [],
      missingDimensions: [],
      suspectedInjection: false,
      predominantlyEnglish: false,
      flags: {
        offTopic: false,
        severeAnachronismOrConceptMisclassification: false,
        missingOtherFactorsComparison: true,
        missingContinuityCounter: false,
        dualSuperlativeUnclear: false,
        singleCountryOnly: false,
        missingRequiredDimension: false,
        onlyEarlyPeriodCovered: false,
        weakOrImmatureComparison: false,
        lacksSpecificEvidenceInCounter: false,
      },
    });
    expect(result.estimatedBand).toBeNull();
    expect(result.bandCapReasons).toEqual([]);
  });

  it("detectOutOfRangeYears 支援 1800 年以前的年代檢查", () => {
    const out = detectOutOfRangeYears("事件在 1450 年發生，後來在 1600 年延續。", {
      startYear: 1500,
      endYear: 1550,
    });
    expect(out).toContain(1450);
    expect(out).toContain(1600);
  });

  it("確定性 stageMcq 不外洩藍圖 targetExamples", () => {
    ensureStarterEssayPrompts();
    const prompt = getEssayPromptInternal("essay-hs1-hk-political-change")!;
    const pack = buildDeterministicStageMcqPack(prompt);
    const serialized = JSON.stringify(pack);
    for (const ex of prompt.blueprint.factorCategories.targetExamples) {
      if (ex.trim().length >= 3) {
        expect(serialized).not.toContain(ex);
      }
    }
  });

  it("DBQ 空泛連接詞不可充當個人史實", () => {
    const prompt: DbqPromptTeacher = {
      id: "dbq-cue-test",
      title: "史實檢核",
      stage: "senior",
      topicId: "hs-topic-4",
      sectionIds: [],
      skillType: "source-and-knowledge",
      sources: [
        {
          label: "資料 A",
          title: "短摘錄",
          provenance: "測試",
          content: "條約改變了國際形勢。",
          sourceType: "text",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "參考資料 A 並就你所知，解釋其影響。",
          marks: 8,
          skillHint: "",
          markingPoints: ["引用資料 A", "結合史實"],
        },
      ],
      maxMarks: 8,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: "2026-12-25T00:00:00.000Z",
      updatedAt: "2026-12-25T00:00:00.000Z",
    };
    const fb = runDeterministicDbqFeedback({
      prompt,
      answers: { q1: "根據資料 A，因為出現了轉變，由於如此，因此影響很大，然而情況複雜。" },
      mode: "mock",
    });
    expect(fb.subFeedbacks[0]!.score).toBeLessThanOrEqual(4);
  });

  it("無教師樣本時 marking-calibration 誠實回報 NOT_CALIBRATED", () => {
    const empty = evaluateMarkingCalibration([]);
    expect(empty.calibrationStatus).toBe("NOT_CALIBRATED");
    expect(empty.isTeacherEquivalent).toBe(false);
    expect(empty.maeNormalized).toBeNull();
  });
});

describe("P1-6 / 能力剖析 / 教師分析 / 安全上傳 / 備份", () => {
  it("buildGradeMakeupReport 在 creditedDays 為空陣列時不拋出 SQL 語法錯誤", () => {
    const db = getDb();
    const report = buildGradeMakeupReport(db, {
      formLevel: "4",
      lastWeekFrom: "2026-12-14",
      lastWeekTo: "2026-12-18",
      creditedDays: [],
      countedDays: [],
      mondayDate: "2026-12-21",
    });
    expect(Array.isArray(report.rows)).toBe(true);
    expect(() =>
      buildGradeMakeupReport(db, {
        formLevel: "4",
        lastWeekFrom: "2026-12-14",
        lastWeekTo: "2026-12-18",
        creditedDays: ["2026-12-21; DROP TABLE learners"],
        countedDays: [],
        mondayDate: "2026-12-21",
      }),
    ).toThrow(/Invalid date format/);
  });

  it("能力剖析嚴格排除缺技能標籤題目，並提供教師分析低樣本標示", () => {
    ensureLearner("s-prof-1");
    const db = getDb();
    db.prepare(
      `INSERT OR REPLACE INTO topics (id, title, level, sort_order, description, published, created_at, updated_at)
       VALUES ('topic-1', '人類的誕生', 1, 1, '測試', 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT OR REPLACE INTO sections (id, topic_id, title, sort_order, match_keywords_json, created_at, updated_at)
       VALUES ('sec-1', 'topic-1', '史前時期', 1, '[]', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT INTO practice_sessions (id, learner_id, topic_id, section_ids_json, question_types_json, difficulty, mode, question_count, origin, created_at)
       VALUES ('ps-prof-1', 's-prof-1', 'topic-1', '["sec-1"]', '["mc"]', 'basic', 'standard', 1, 'bank', '2026-12-25T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT INTO questions (id, topic_id, section_id, question_type, difficulty, skill, question, options_json, correct_answer, accepted_answers_json, explanation, knowledge_point, source_excerpt, source_location, source_block_ids_json, grading_points_json, origin, status, revision, teacher_confirmation_required, created_at)
       VALUES ('q-blank-skill', 'topic-1', 'sec-1', 'mc', 'basic', NULL, '無技能', '["A","B"]', 'A', '[]', '解釋', '史前', '', '', '[]', '[]', 'manual', 'published', 1, 0, '2026-12-25T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT INTO attempts (id, session_id, learner_id, question_id, answer, auto_graded, is_correct, answered_at, question_revision)
       VALUES ('att-1', 'ps-prof-1', 's-prof-1', 'q-blank-skill', 'A', 1, 1, '2026-12-25T00:01:00.000Z', 1)`,
    ).run();

    const profile = buildHistoricalAbilityProfile("s-prof-1");
    expect(profile.excludedBlankSkillAttempts).toBeGreaterThanOrEqual(1);
    expect(profile.levels.find((l) => l.level === "L1")?.confidence).toBe("insufficient");

    const analytics = buildTeacherTeachingAnalytics();
    expect(analytics.totals.objectiveAttempts).toBeGreaterThanOrEqual(1);
    expect(analytics.misunderstoodTopics.every((t) => t.lowSample)).toBe(true);
  });

  it("手寫 OCR 上傳檔 magic byte 檢查採 fail-closed", () => {
    const fakeHtml = Buffer.from("<html><script>alert(1)</script></html>");
    expect(detectHandwritingImageMime(fakeHtml, "image/png", "note.png")).toBeNull();
  });

  it("備份還原驗證 SQLite 完整性並拒絕損毀檔案，上傳使用 ifGenerationMatch", async () => {
    const dest = path.join(tempDir, "restored.db");
    const corrupt = gzipSync(Buffer.from("NOT A SQLITE DATABASE"));
    await expect(
      downloadBackup(
        {
          enabled: true,
          bucket: "test-bucket",
          prefix: "history",
          intervalSeconds: 300,
          minSpacingSeconds: 60,
          restoreOnStart: true,
          preferCloud: true,
        },
        dest,
        {
          tokenProvider: async () => "fake-token",
          fetchImpl: async () =>
            new Response(corrupt, {
              status: 200,
              headers: { "x-goog-generation": "42" },
            }),
        },
      ),
    ).rejects.toThrow();
    expect(fs.existsSync(dest)).toBe(false);

    // 合法資料庫下載並記錄 generation，再上傳應帶上 ifGenerationMatch=42，遇 412 失敗不重試
    const validDbPath = path.join(tempDir, "valid.db");
    const validDb = new DatabaseSync(validDbPath);
    validDb.exec("CREATE TABLE t (id INTEGER PRIMARY KEY); INSERT INTO t VALUES (1);");
    validDb.close();
    const validBytes = gzipSync(fs.readFileSync(validDbPath));

    const dl = await downloadBackup(
      {
        enabled: true,
        bucket: "test-bucket",
        prefix: "history",
        intervalSeconds: 300,
        minSpacingSeconds: 60,
        restoreOnStart: true,
        preferCloud: true,
      },
      dest,
      {
        tokenProvider: async () => "fake-token",
        fetchImpl: async () =>
          new Response(validBytes, {
            status: 200,
            headers: { "x-goog-generation": "42" },
          }),
      },
    );
    expect(dl.downloaded).toBe(true);

    let seenUrl = "";
    await expect(
      uploadBackup(
        {
          enabled: true,
          bucket: "test-bucket",
          prefix: "history",
          intervalSeconds: 300,
          minSpacingSeconds: 60,
          restoreOnStart: true,
          preferCloud: true,
        },
        dest,
        {
          tokenProvider: async () => "fake-token",
          fetchImpl: async (input) => {
            seenUrl = String(input);
            return new Response("precondition failed", { status: 412 });
          },
        },
      ),
    ).rejects.toThrow(/HTTP 412/);
    expect(seenUrl).toContain("ifGenerationMatch=42");
  });
});
