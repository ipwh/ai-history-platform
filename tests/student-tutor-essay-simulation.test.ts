import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ESSAY_TYPES,
  HKDSE_BAND_CAP_RULES,
  HKDSE_ESSAY_RUBRIC_CRITERIA,
  HKDSE_QUESTION_TYPE_RUBRIC_GUIDES,
} from "@/lib/essay-types";
import { DEFAULT_SOCRATIC_STARTERS } from "@/lib/micro-facts";
import { buildTutorSelfCheckSubmission } from "@/lib/tutor-response-format";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { ensureLearner } from "@/server/repositories/learners";
import {
  createEssaySubmission,
  ensureStarterEssayPrompts,
  findOrCreateEssayAttempt,
  getEssayPromptInternal,
  listPublishedEssayPromptsForStudent,
} from "@/server/repositories/essays";
import { STARTER_ESSAY_PROMPTS } from "@/server/seed/essay-starter-prompts";
import { detectExcludedSeniorScope } from "@/server/services/essay-similarity";
import {
  countDraftChars,
  detectOutOfRangeYears,
  evaluateEssaySubmission,
  serializeEssayDraftForReview,
} from "@/server/services/essay-feedback";
import { classifyTutorAnswerability } from "@/server/services/tutor-answerability";
import { resolveTutorReplyDepth } from "@/server/services/tutor-depth";
import type { TutorGrounding } from "@/server/services/tutor-grounding";
import { isTutorEvidenceQuestion, isUnclearTutorQuery } from "@/server/services/tutor-query";
import { freshTestDatabasePath } from "./test-database";

const EMPTY_CURRICULUM = { topics: [], sectionsByTopic: new Map() };

const EMPTY_GROUNDING: TutorGrounding = {
  status: "not-covered",
  topicId: null,
  topicTitle: null,
  sources: [],
  passages: [],
};

describe("學生實境模擬：AI 歷史學伴與論述自學 (Beta) 缺口驗證", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;

  beforeEach(() => {
    closeDefaultDatabase();
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("student-sim");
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

  it("學伴模擬：粵語短追問保留深度、DBQ/PEEL 提問不誤判離題、預設晶片可直接作答", () => {
    // 1. 粵語短追問保留上一輪進階深度
    expect(resolveTutorReplyDepth("auto", "仲有冇？", "advanced")).toBe("advanced");
    expect(resolveTutorReplyDepth("auto", "講多啲", "challenge")).toBe("challenge");

    // 2. 無上文時「仲有冇？」應進入澄清而非直接離題
    const bareFollowUp = classifyTutorAnswerability({
      message: "仲有冇？",
      curriculum: EMPTY_CURRICULUM,
      hasHistoryContext: false,
      unclear: isUnclearTutorQuery("仲有冇？", EMPTY_CURRICULUM, false),
      grounding: EMPTY_GROUNDING,
    });
    expect(bareFollowUp.state).toBe("D-needs-clarification");

    // 3. 學生直接問 DBQ 或 PEEL 寫作技巧不會被拒答為離題
    const dbqQuery = classifyTutorAnswerability({
      message: "DBQ點答？",
      curriculum: EMPTY_CURRICULUM,
      hasHistoryContext: false,
      unclear: isUnclearTutorQuery("DBQ點答？", EMPTY_CURRICULUM, false),
      grounding: EMPTY_GROUNDING,
    });
    expect(dbqQuery.state).not.toBe("out-of-scope");

    const peelQuery = classifyTutorAnswerability({
      message: "PEEL點寫？",
      curriculum: EMPTY_CURRICULUM,
      hasHistoryContext: false,
      unclear: isUnclearTutorQuery("PEEL點寫？", EMPTY_CURRICULUM, false),
      grounding: EMPTY_GROUNDING,
    });
    expect(peelQuery.state).not.toBe("out-of-scope");

    // 4. 預設蘇格拉底式提問晶片不含無上文指代詞
    for (const starter of DEFAULT_SOCRATIC_STARTERS) {
      const check = classifyTutorAnswerability({
        message: starter,
        curriculum: EMPTY_CURRICULUM,
        hasHistoryContext: false,
        unclear: isUnclearTutorQuery(starter, EMPTY_CURRICULUM, false),
        grounding: EMPTY_GROUNDING,
      });
      expect(check.state).not.toBe("D-needs-clarification");
      expect(check.state).not.toBe("out-of-scope");
    }

    // 5. 自我檢查答案含「沒有證據」前綴不會被錯誤當作依據查詢攔截（route.ts 層跳過）
    const selfCheckMsg = buildTutorSelfCheckSubmission("為甚麼會有冷戰？", "我認為沒有證據顯示蘇聯退讓。");
    expect(selfCheckMsg.startsWith("【自我檢查作答】")).toBe(true);
    expect(isTutorEvidenceQuestion("有冇課本根據？")).toBe(true);
  });

  it("論述模擬：140 題雙軌題庫自動補齊至既有資料庫、全課題與全題型覆蓋、防空論綱膨脹與批改準則", async () => {
    // 1. 模擬既有資料庫已存在部分論述題時，仍會補入全部 140 題（68 高中 + 72 初中）且涵蓋全 5 高中課題 × 6 大題型各 ≥ 2 題、零排除範圍誤觸
    expect(STARTER_ESSAY_PROMPTS.length).toBeGreaterThanOrEqual(140);
    const seniorStarter = STARTER_ESSAY_PROMPTS.filter((p) => (p.stage ?? "senior") === "senior");
    const juniorStarter = STARTER_ESSAY_PROMPTS.filter((p) => p.stage === "junior");
    expect(seniorStarter.length).toBeGreaterThanOrEqual(68);
    expect(juniorStarter.length).toBeGreaterThanOrEqual(72);
    expect(new Set(STARTER_ESSAY_PROMPTS.map((p) => p.id)).size).toBe(STARTER_ESSAY_PROMPTS.length);
    for (const tid of ["hs-topic-1", "hs-topic-2", "hs-topic-3", "hs-topic-4", "hs-topic-5"]) {
      const topicPrompts = seniorStarter.filter((p) => p.topicIds.includes(tid));
      expect(topicPrompts.length).toBeGreaterThanOrEqual(14);
      for (const etype of ESSAY_TYPES) {
        expect(topicPrompts.filter((p) => p.essayType === etype).length).toBeGreaterThanOrEqual(2);
      }
    }
    const coveredTypes = new Set(STARTER_ESSAY_PROMPTS.map((p) => p.essayType));
    for (const etype of ESSAY_TYPES) {
      expect(coveredTypes.has(etype)).toBe(true);
      expect(HKDSE_QUESTION_TYPE_RUBRIC_GUIDES[etype].highBandCriteria).toBeTruthy();
      expect(HKDSE_QUESTION_TYPE_RUBRIC_GUIDES[etype].capTrigger).toBeTruthy();
    }
    for (const promptItem of STARTER_ESSAY_PROMPTS) {
      expect(detectExcludedSeniorScope(`${promptItem.title}\n${promptItem.promptText}`)).toEqual([]);
    }

    const db = getDb();
    db.prepare(
      `INSERT INTO essay_prompts
       (id, title, prompt_text, language, curriculum_theme, topic_ids_json, section_ids_json,
        essay_type, time_span, student_hints_json, blueprint_json, reference_sample_ids_json,
        similarity_warning, max_similarity_score, origin, status, revision, created_by, created_at, updated_at)
       VALUES ('legacy-custom', '舊題目', '舊題幹', 'zh', 'A', '["hs-topic-1"]', '[]', 'factor-weighing',
               '1945–1997', '{}', '{}', '[]', 0, 0, 'teacher-authored', 'published', 1, 'teacher', '2026-01-01', '2026-01-01')`,
    ).run();

    const added = ensureStarterEssayPrompts();
    expect(added).toBe(STARTER_ESSAY_PROMPTS.length);
    const published = listPublishedEssayPromptsForStudent();
    expect(published.length).toBeGreaterThanOrEqual(STARTER_ESSAY_PROMPTS.length + 1);
    expect(HKDSE_ESSAY_RUBRIC_CRITERIA).toHaveLength(5);
    for (const row of HKDSE_ESSAY_RUBRIC_CRITERIA) {
      expect(row.upgradeTip).toBeTruthy();
    }
    expect(HKDSE_BAND_CAP_RULES.length).toBeGreaterThanOrEqual(6);

    // 2. 空白論綱／空白審題字數必須為 0，不應因模板字樣灌水
    expect(
      countDraftChars("outline", {
        thesis: "",
        outlinePoints: [
          { side: "pro", claim: "", evidence: "", comparisonNote: "" },
          { side: "con", claim: "", evidence: "", comparisonNote: "" },
        ],
        periodCoverageNote: "",
      }),
    ).toBe(0);
    expect(
      serializeEssayDraftForReview("outline", {
        thesis: "",
        outlinePoints: [{ side: "con", claim: "", evidence: "", comparisonNote: "" }],
        periodCoverageNote: "",
      }),
    ).toBe("");
    expect(countDraftChars("paragraph", { paragraphKind: "peel", paragraphText: "" })).toBe(0);

    // 3. 偵測 2001–2029 超出指定時限年份
    expect(detectOutOfRangeYears("例如 2008 年金融海嘯影響了香港。", { startYear: 1945, endYear: 1997 })).toEqual([
      2008,
    ]);

    // 4. V1 -> V2 修訂對照運作正常（V2 達 350 字以上且兼論唯一核心因素與其他對照因素）
    const learnerId = "school:s2026088@pochiu.edu.hk";
    ensureLearner(learnerId);
    const prompt = getEssayPromptInternal("essay-hs4-ww2-causes-weighing");
    expect(prompt).not.toBeNull();
    const attempt = findOrCreateEssayAttempt({
      learnerId,
      promptId: prompt!.id,
      stage: "full",
    });

    const v1 = await evaluateEssaySubmission({
      prompt: prompt!,
      stage: "full",
      draft: {
        fullEssayText:
          "1929 年經濟大蕭條令日本與德國經濟受創，加上希特勒於 1936 年進軍萊茵區與 1938 年簽署慕尼黑協定，最終於 1939 年入侵波蘭引發二戰。",
      },
      previousSubmission: null,
    });
    const sub1 = createEssaySubmission({
      attemptId: attempt.id,
      content: { fullEssayText: "v1" },
      wordCount: 75,
      feedback: v1.feedback,
      promptVersion: v1.promptVersion,
      provider: v1.provider,
      model: v1.model,
      tokensUsed: v1.tokensUsed,
    });

    const v2 = await evaluateEssaySubmission({
      prompt: prompt!,
      stage: "full",
      draft: {
        fullEssayText:
          "在導致 1939 年第二次世界大戰爆發的各項因素中，我認為希特勒的納粹德國外交侵略與擴張最為重要。\n\n" +
          "首先，從先決條件與直接行動來看，1919 年《凡爾賽條約》雖在德國埋下復仇種子，1929 年經濟大蕭條亦加劇社會動盪與失業潮，但兩者均屬背景或催化條件，本身並不會自動引發全面世界大戰。真正把危機一步步推向戰爭邊緣的，是希特勒於 1933 年後主動撕毀和約：包括退出國際聯盟、1935 年重行徵兵、1936 年重軍事化萊茵區、1938 年吞併奧地利並在《慕尼黑協定》後奪取蘇台德區，最終在 1939 年 8 月簽署《蘇德互不侵犯條約》並於 9 月入侵波蘭。相比之下，英法綏靖政策與國際聯盟在 1931 年九一八事變及 1935 年意大利入侵阿比西尼亞中的無力表現，雖屬縱容侵略的重要輔助因素，卻只是被動回應軸心國的擴張。\n\n" +
          "總括而言，貫穿 1919 至 1939 年歐洲與亞太危機升級的關鍵，仍以德國的侵略擴張行動最為直接決定性；其餘經濟與外交因素則構成次要的促成與縱容條件，單靠和約不滿或經濟衰退並不足以單獨引爆全面世界大戰。",
      },
      previousSubmission: sub1,
    });
    expect(v2.feedback.revisionComparisonNote).toBeTruthy();
    expect(v2.feedback.bandCapReasons).toEqual([]);
  });
});
