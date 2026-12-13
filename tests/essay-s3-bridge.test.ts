import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ESSAY_JUNIOR_FEEDBACK_DISCLAIMER, ESSAY_TYPES } from "@/lib/essay-types";
import {
  ESSAY_BRIDGE_STAGES,
  essayAccessState,
  essayModeForUser,
  isStageAllowedInMode,
} from "@/lib/essay-access";
import type { SessionUser } from "@/lib/types";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  ensureStarterEssayPrompts,
  getEssayPromptInternal,
  listPublishedEssayPromptsForStudent,
} from "@/server/repositories/essays";
import { CURRICULUM_TOPICS, flatSectionSeeds } from "@/server/seed/curriculum";
import { evaluateEssaySubmission } from "@/server/services/essay-feedback";
import { generateEssayPromptDraft } from "@/server/services/essay-generator";
import { freshTestDatabasePath } from "./test-database";

function makeStudent(className: string, rosterVerified = true): SessionUser {
  return {
    email: "s2026099@pochiu.edu.hk",
    name: "測試同學",
    role: "student",
    learnerId: "school:s2026099@pochiu.edu.hk",
    rosterVerified,
    pictureUrl: null,
    className,
    studentNumber: "09",
  };
}

describe("初中論述自學模式（中一至中三）權限驗證與初中課題隔離", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalGoogleId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleSecret = process.env.GOOGLE_CLIENT_SECRET;
  const originalSchoolDomains = process.env.AUTH_SCHOOL_DOMAINS;

  beforeEach(() => {
    closeDefaultDatabase();
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("essay-s3-bridge");
    process.env.LLM_PROVIDER = "mock";
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalAuthSecret;
    if (originalGoogleId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleId;
    if (originalGoogleSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalGoogleSecret;
    if (originalSchoolDomains === undefined) delete process.env.AUTH_SCHOOL_DOMAINS;
    else process.env.AUTH_SCHOOL_DOMAINS = originalSchoolDomains;
  });

  it("維持既有 essayAccessState 行為不變，同時為已核對中一至中三生開放初中論述自學（s3-bridge）模式", () => {
    const s1 = makeStudent("1B", true);
    expect(essayAccessState(s1)).toBe("junior-restricted");
    expect(essayModeForUser(s1)).toBe("s3-bridge");

    const s2 = makeStudent("2C", true);
    expect(essayAccessState(s2)).toBe("junior-restricted");
    expect(essayModeForUser(s2)).toBe("s3-bridge");

    const s3 = makeStudent("3A", true);
    expect(essayAccessState(s3)).toBe("junior-restricted");
    expect(essayModeForUser(s3)).toBe("s3-bridge");

    expect(essayModeForUser(makeStudent("1B", false))).toBe("denied");
    expect(essayModeForUser(makeStudent("2C", false))).toBe("denied");
    expect(essayModeForUser(makeStudent("3A", false))).toBe("denied");

    const s5 = makeStudent("5A", true);
    expect(essayModeForUser(s5)).toBe("full");
  });

  it("s3-bridge 只容許 unpack 與 paragraph，禁用 outline 與 full", () => {
    expect([...ESSAY_BRIDGE_STAGES]).toEqual(["unpack", "paragraph"]);
    expect(isStageAllowedInMode("unpack", "s3-bridge")).toBe(true);
    expect(isStageAllowedInMode("paragraph", "s3-bridge")).toBe(true);
    expect(isStageAllowedInMode("outline", "s3-bridge")).toBe(false);
    expect(isStageAllowedInMode("full", "s3-bridge")).toBe(false);
    expect(isStageAllowedInMode("full", "full")).toBe(true);
  });

  it("初中示範論述題庫覆蓋中一至中三全數 12 個課題 × 6 大題型零空白，按課題順序排列且所有分節均有效", () => {
    ensureStarterEssayPrompts();
    const juniorPrompts = listPublishedEssayPromptsForStudent("learner-jr", "junior");
    const seniorPrompts = listPublishedEssayPromptsForStudent("learner-jr", "senior");
    expect(juniorPrompts.length).toBeGreaterThanOrEqual(72);
    expect(seniorPrompts.length).toBeGreaterThanOrEqual(68);
    expect(juniorPrompts.every((p) => p.stage === "junior")).toBe(true);
    expect(seniorPrompts.every((p) => p.stage === "senior")).toBe(true);

    // 覆蓋中一至中三全部 12 個課題（topic-1 至 topic-12），每課至少 6 題且 6 大題型各至少 1 題
    for (let i = 1; i <= 12; i += 1) {
      const topicPrompts = juniorPrompts.filter((p) => p.topicIds.includes(`topic-${i}`));
      expect(topicPrompts.length).toBeGreaterThanOrEqual(6);
      for (const etype of ESSAY_TYPES) {
        expect(topicPrompts.some((p) => p.essayType === etype)).toBe(true);
      }
    }

    // 依課程自然順序（topic-1 起）排列
    const firstTopicNum = Number(/(\d+)$/.exec(juniorPrompts[0]?.topicIds[0] ?? "")?.[1] ?? 0);
    expect(firstTopicNum).toBe(1);

    const topicMap = new Map(CURRICULUM_TOPICS.map((t) => [t.id, t]));
    for (const prompt of juniorPrompts) {
      const validSections = new Set<string>();
      for (const tid of prompt.topicIds) {
        const topic = topicMap.get(tid);
        expect(topic).toBeDefined();
        for (const s of flatSectionSeeds(topic!.sections)) {
          validSections.add(s.id);
        }
      }
      for (const sid of prompt.sectionIds) {
        expect(validSections.has(sid)).toBe(true);
      }
    }
  });

  it("AI 論述出題與回饋支援初中課題，並拒絕階段與課題不匹配", async () => {
    const juniorDraft = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-9"],
      essayType: "factor-weighing",
      customFocus: "薩拉熱窩事件與同盟制度",
      actorEmail: "student:learner-jr-ai",
      status: "published",
      enforceDistributableMaterialsOnly: true,
    });
    expect(juniorDraft.prompt.stage).toBe("junior");
    expect(juniorDraft.prompt.topicIds).toEqual(["topic-9"]);

    const s1Draft = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-1"],
      essayType: "factor-weighing",
      customFocus: "尼羅河定期氾濫與古埃及農業",
      actorEmail: "student:learner-s1-ai",
      status: "published",
      enforceDistributableMaterialsOnly: true,
    });
    expect(s1Draft.prompt.stage).toBe("junior");
    expect(s1Draft.prompt.topicIds).toEqual(["topic-1"]);

    await expect(
      generateEssayPromptDraft({
        stage: "junior",
        topicIds: ["hs-topic-1"],
        essayType: "factor-weighing",
        actorEmail: "student:learner-jr-ai",
      }),
    ).rejects.toThrow(/初中課題/);

    await expect(
      generateEssayPromptDraft({
        stage: "senior",
        topicIds: ["topic-9"],
        essayType: "factor-weighing",
        actorEmail: "teacher@pochiu.edu.hk",
      }),
    ).rejects.toThrow(/高中課題/);

    const s1PromptTeacher = getEssayPromptInternal(s1Draft.prompt.id)!;
    const s1FeedbackOutcome = await evaluateEssaySubmission({
      prompt: s1PromptTeacher,
      stage: "paragraph",
      draft: {
        paragraphKind: "peel",
        paragraphText:
          "我同意尼羅河的定期氾濫為古埃及帶來肥沃黑土與穩定灌溉水源，加上天然沙漠屏障減少外敵入侵，促進農業定居與城市興盛。",
      },
      previousSubmission: null,
    });
    expect(s1FeedbackOutcome.feedback.disclaimer).toBe(ESSAY_JUNIOR_FEEDBACK_DISCLAIMER);
    expect(s1FeedbackOutcome.feedback.estimatedBand).toBeNull();

    const promptTeacher = getEssayPromptInternal(juniorDraft.prompt.id)!;
    const feedbackOutcome = await evaluateEssaySubmission({
      prompt: promptTeacher,
      stage: "paragraph",
      draft: {
        paragraphKind: "peel",
        paragraphText:
          "我同意同盟制度是第一次世界大戰爆發的關鍵推手。例如三國同盟與三國協約使歐洲列強互相牽制，令 1914 年薩拉熱窩事件迅速演變為全歐大戰。",
      },
      previousSubmission: null,
    });
    expect(feedbackOutcome.feedback.disclaimer).toBe(ESSAY_JUNIOR_FEEDBACK_DISCLAIMER);
    expect(feedbackOutcome.feedback.estimatedBand).toBeNull();
  });

  it("API 路由隔離：已登入中一至中三學生只可存取／生成初中論述題及審題／單段練習，存取高中題或論綱／全文回傳 403", async () => {
    process.env.AUTH_SECRET = "test-secret-0123456789abcdefghijklmnop";
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    process.env.AUTH_SCHOOL_DOMAINS = "pochiu.edu.hk";

    const { encodeSession, SESSION_COOKIE } = await import("@/server/auth/session");
    const s1User = makeStudent("1A", true);
    const s3User = makeStudent("3B", true);
    const s1Cookie = `${SESSION_COOKIE}=${encodeURIComponent(encodeSession(s1User))}`;
    const s3Cookie = `${SESSION_COOKIE}=${encodeURIComponent(encodeSession(s3User))}`;

    const promptsRoute = await import("@/app/api/essay/prompts/route");
    const s1ListRes = await promptsRoute.GET(
      new Request("http://localhost/api/essay/prompts", { headers: { cookie: s1Cookie } }),
    );
    expect(s1ListRes.status).toBe(200);
    const s1ListBody = (await s1ListRes.json()) as {
      essayMode: string;
      studentLevel: number | null;
      prompts: { id: string; stage: string }[];
    };
    expect(s1ListBody.essayMode).toBe("s3-bridge");
    expect(s1ListBody.studentLevel).toBe(1);
    expect(s1ListBody.prompts.length).toBeGreaterThanOrEqual(16);
    expect(s1ListBody.prompts.every((p) => p.stage === "junior")).toBe(true);

    const listRes = await promptsRoute.GET(
      new Request("http://localhost/api/essay/prompts", { headers: { cookie: s3Cookie } }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      essayMode: string;
      studentLevel: number | null;
      prompts: { id: string; stage: string }[];
    };
    expect(listBody.essayMode).toBe("s3-bridge");
    expect(listBody.studentLevel).toBe(3);
    expect(listBody.prompts.length).toBeGreaterThanOrEqual(16);
    expect(listBody.prompts.every((p) => p.stage === "junior")).toBe(true);

    const generateRoute = await import("@/app/api/essay/generate/route");
    const badGenRes = await generateRoute.POST(
      new Request("http://localhost/api/essay/generate", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s1Cookie },
        body: JSON.stringify({
          topicIds: ["hs-topic-1"],
          essayType: "factor-weighing",
        }),
      }),
    );
    expect(badGenRes.status).toBe(400);

    const s1GenRes = await generateRoute.POST(
      new Request("http://localhost/api/essay/generate", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s1Cookie },
        body: JSON.stringify({
          topicIds: ["topic-1"],
          essayType: "factor-weighing",
          customFocus: "尼羅河定期氾濫",
        }),
      }),
    );
    expect(s1GenRes.status).toBe(201);
    const s1GenBody = (await s1GenRes.json()) as { prompt: { stage: string; topicIds: string[] } };
    expect(s1GenBody.prompt.stage).toBe("junior");
    expect(s1GenBody.prompt.topicIds).toEqual(["topic-1"]);

    const okGenRes = await generateRoute.POST(
      new Request("http://localhost/api/essay/generate", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s3Cookie },
        body: JSON.stringify({
          topicIds: ["topic-10"],
          essayType: "factor-weighing",
          customFocus: "冷戰起源",
        }),
      }),
    );
    expect(okGenRes.status).toBe(201);
    const okGenBody = (await okGenRes.json()) as { prompt: { stage: string; topicIds: string[] } };
    expect(okGenBody.prompt.stage).toBe("junior");
    expect(okGenBody.prompt.topicIds).toEqual(["topic-10"]);

    const detailRoute = await import("@/app/api/essay/prompts/[promptId]/route");
    const forbiddenDetail = await detailRoute.GET(
      new Request("http://localhost/api/essay/prompts/essay-hs1-hk-political-change", {
        headers: { cookie: s1Cookie },
      }),
      { params: Promise.resolve({ promptId: "essay-hs1-hk-political-change" }) },
    );
    expect(forbiddenDetail.status).toBe(403);

    const attemptsRoute = await import("@/app/api/essay/attempts/route");
    const forbiddenAttempt = await attemptsRoute.POST(
      new Request("http://localhost/api/essay/attempts", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s1Cookie },
        body: JSON.stringify({
          promptId: "essay-hs1-hk-political-change",
          stage: "unpack",
        }),
      }),
    );
    expect(forbiddenAttempt.status).toBe(403);

    const forbiddenStage = await attemptsRoute.POST(
      new Request("http://localhost/api/essay/attempts", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s1Cookie },
        body: JSON.stringify({
          promptId: "essay-jr-t1-nile-civilisation",
          stage: "full",
        }),
      }),
    );
    expect(forbiddenStage.status).toBe(403);

    const allowedAttempt = await attemptsRoute.POST(
      new Request("http://localhost/api/essay/attempts", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: s1Cookie },
        body: JSON.stringify({
          promptId: "essay-jr-t1-nile-civilisation",
          stage: "unpack",
        }),
      }),
    );
    expect(allowedAttempt.status).toBe(201);
  });

  it("初中古代與近代課題生成預設採用對應時代，不誤套 1900–1997", async () => {
    const ancient = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-1"],
      essayType: "watershed",
      customFocus: "農耕定居生活",
      actorEmail: "student:learner-jr-ancient",
      status: "published",
    });
    expect(ancient.prompt.timeSpan).not.toContain("1900");
    expect(ancient.prompt.blueprint.timeBounds.startYear).toBeNull();

    const renaissance = await generateEssayPromptDraft({
      stage: "junior",
      topicIds: ["topic-5"],
      essayType: "comparison",
      customFocus: "文藝復興與啟蒙運動",
      actorEmail: "student:learner-jr-t5",
      status: "published",
    });
    expect(renaissance.prompt.timeSpan).toBe("14 至 19 世紀");
    expect(renaissance.prompt.blueprint.timeBounds).toEqual({ startYear: 1350, endYear: 1850 });
  });
});
