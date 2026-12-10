import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  createDbqPrompt,
  createDbqSubmission,
  ensureStarterDbqPrompts,
  findOrCreateDbqAttempt,
  getDbqPromptInternal,
  getPublishedDbqPromptForStudent,
  listDbqPromptsForTeacher,
  listDbqSubmissions,
  listPublishedDbqPromptsForStudent,
  saveDbqAttemptDraft,
  updateDbqPrompt,
} from "@/server/repositories/dbq";
import { evaluateDbqSubmission } from "@/server/services/dbq-feedback";
import { freshTestDatabasePath } from "./test-database";

describe("DBQ 資料回應題工作坊", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;

  beforeEach(() => {
    closeDefaultDatabase();
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-workshop");
    process.env.LLM_PROVIDER = "mock";
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
  });

  it("種子題庫與資料隔離：學生端永不暴露評改要點與教師備註", () => {
    ensureStarterDbqPrompts();
    const allPrompts = listPublishedDbqPromptsForStudent("learner-dbq-1");
    expect(allPrompts.length).toBeGreaterThanOrEqual(6);
    expect(allPrompts.filter((p) => p.stage === "senior").length).toBeGreaterThanOrEqual(4);
    expect(allPrompts.filter((p) => p.stage === "junior").length).toBeGreaterThanOrEqual(2);

    for (const p of allPrompts) {
      expect("rubricNotes" in p).toBe(false);
      for (const sq of p.subQuestions) {
        expect("markingPoints" in sq).toBe(false);
      }
    }

    const single = getPublishedDbqPromptForStudent(allPrompts[0].id);
    expect(single).not.toBeNull();
    expect("rubricNotes" in single!).toBe(false);
    expect("markingPoints" in single!.subQuestions[0]).toBe(false);
  });

  it("草稿自動儲存、離線評改與版本遞增（V1 → V2）", async () => {
    ensureStarterDbqPrompts();
    const prompt = getDbqPromptInternal("dbq-senior-cold-war-iron-curtain");
    expect(prompt).not.toBeNull();

    const attempt = findOrCreateDbqAttempt("learner-dbq-2", prompt!.id);
    expect(attempt.status).toBe("draft");

    const saved = saveDbqAttemptDraft({
      attemptId: attempt.id,
      learnerId: "learner-dbq-2",
      answers: { q1: "根據資料 A，邱吉爾認為鐵幕已經拉下。" },
    });
    expect(saved?.answers.q1).toContain("鐵幕");

    const v1Outcome = await evaluateDbqSubmission({
      prompt: prompt!,
      answers: {
        q1: "根據資料 A，邱吉爾指出「鐵幕」已橫貫歐洲，東歐受蘇聯嚴密控制，英美須避免重蹈綏靖政策覆轍。",
        q2: "資料 A 有助反映西方反共立場。",
      },
    });
    expect(v1Outcome.provider).toBe("mock");
    expect(v1Outcome.feedback.subFeedbacks).toHaveLength(2);

    const sub1 = createDbqSubmission({
      attemptId: attempt.id,
      learnerId: "learner-dbq-2",
      promptId: prompt!.id,
      answers: { q1: "V1", q2: "V1" },
      feedback: v1Outcome.feedback,
    });
    expect(sub1.versionNo).toBe(1);

    const v2Outcome = await evaluateDbqSubmission({
      prompt: prompt!,
      answers: {
        q1: "根據資料 A，邱吉爾警告東歐受蘇聯控制且不可重蹈 1930 年代綏靖政策覆轍。",
        q2: "資料 A 是一手演說，有用性在於反映西方戒心與圍堵思維；局限性是邱吉爾立場反共且當時已卸任首相，忽略蘇聯戰後安全顧慮。",
      },
      previousSubmission: sub1,
    });
    const sub2 = createDbqSubmission({
      attemptId: attempt.id,
      learnerId: "learner-dbq-2",
      promptId: prompt!.id,
      answers: { q1: "V2", q2: "V2" },
      feedback: v2Outcome.feedback,
    });
    expect(sub2.versionNo).toBe(2);
    expect(listDbqSubmissions(attempt.id).map((s) => s.versionNo)).toEqual([2, 1]);
  });

  it("教師端可新增與停用校本 DBQ 題組", () => {
    const created = createDbqPrompt({
      title: "教師測試 DBQ",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "compare-sources",
      sources: [
        {
          label: "資料 A",
          title: "外交聲明",
          provenance: "1947 年檔案",
          content: "測試內容",
          sourceType: "text",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "試說明作者立場。",
          marks: 4,
          skillHint: "先點明立場",
          markingPoints: ["指出反對態度", "引用資料關鍵字"],
        },
      ],
      rubricNotes: "教師備註",
      status: "published",
      createdBy: "teacher@pochiu.edu.hk",
    });

    expect(listDbqPromptsForTeacher().some((p) => p.id === created.id)).toBe(true);
    expect(getPublishedDbqPromptForStudent(created.id)).not.toBeNull();

    updateDbqPrompt(created.id, { status: "disabled" });
    expect(getPublishedDbqPromptForStudent(created.id)).toBeNull();
  });
});
