import { describe, expect, it } from "vitest";

import {
  chronologyGivenAwayReason,
  chronologyOptionsLeakReason,
} from "../src/server/llm/chronology-stem";
import {
  buildDeterministicMcqPrecheck,
  buildSemanticVerifierPrompt,
  MCQ_QUALITY_DIMENSIONS,
  reconcileMcqVerification,
  verifyMcqQuality,
} from "../src/server/llm/mcq-verifier";
import { buildSystemPrompt } from "../src/server/llm/prompt";
import { checkQuestionQuality } from "../src/server/llm/question-quality";
import {
  MCQ_QUALITY_DATASET,
  MCQ_QUALITY_DATASET_VERSION,
} from "./fixtures/mcq-quality-dataset";

describe(`MCQ Quality Dataset (${MCQ_QUALITY_DATASET_VERSION}) & Verifier`, () => {
  it("declares 12 quality dimensions and keeps all synthetic fixtures explicitly marked", () => {
    expect(MCQ_QUALITY_DIMENSIONS).toHaveLength(12);
    expect(MCQ_QUALITY_DATASET.length).toBeGreaterThanOrEqual(16);
    for (const fixture of MCQ_QUALITY_DATASET) {
      expect(fixture.reviewStatus).toBe("synthetic-test");
      expect(fixture.reviewStatus).not.toBe("teacher-approved");
    }
  });

  for (const fixture of MCQ_QUALITY_DATASET) {
    it(`[${fixture.id}] evaluates to expected status=${fixture.expectedStatus}`, () => {
      const result = verifyMcqQuality(
        {
          question: fixture.stem,
          options: fixture.options,
          correctAnswer: fixture.correctAnswer,
          explanation: fixture.explanation,
          sourceExcerpt: fixture.sourceExcerpt,
        },
        {
          units: fixture.units,
          stage: fixture.stage,
          topicTitle: fixture.topic,
        },
      );

      expect(result.status).toBe(fixture.expectedStatus);
      if (fixture.expectedFindingCode) {
        expect(result.findings.some((f) => f.code === fixture.expectedFindingCode)).toBe(true);
      }

      // 驗證 Fail-Closed：rejected 或 pending-verification 絕不可在閘門取得 pass
      if (fixture.expectedStatus !== "pass" && fixture.expectedFindingCode !== "unsupported-year" && fixture.expectedFindingCode !== "missing-source-excerpt" && fixture.expectedFindingCode !== "answer-leak-in-stem" && fixture.expectedFindingCode !== "option-overlap") {
        const gate = checkQuestionQuality(
          {
            questionType: "mc",
            question: fixture.stem,
            options: fixture.options,
            correctAnswer: fixture.correctAnswer,
            explanation: fixture.explanation,
            sourceExcerpt: fixture.sourceExcerpt,
            sourceBlockIds: fixture.units.map((u) => u.blockId),
          },
          fixture.units,
          undefined,
          { stage: fixture.stage },
        );
        expect(gate.outcome).not.toBe("pass");
      }
    });
  }

  it("detects trailing parenthetical years in chronology stems while allowing ordering pure years", () => {
    const leak = chronologyGivenAwayReason(
      "試按時間先後次序排列：楊慕琦方案（1946年）、六七暴動（1967年）、中英聯合聲明（1984年）。",
    );
    expect(leak).not.toBeNull();
    expect(leak).toContain("1946年");

    const pureYears = chronologyGivenAwayReason("按年代順序排列以下年份：公元前221年、1842年、1997年。");
    expect(pureYears).toBeNull();
  });

  it("detects year leaks inside chronology MC options", () => {
    const leak = chronologyOptionsLeakReason(
      "試按時序排列以下香港事件。",
      [
        "1946年楊慕琦方案 → 1967年暴動",
        "1967年暴動 → 1946年楊慕琦方案",
      ],
    );
    expect(leak).not.toBeNull();
    expect(leak).toContain("選項");
  });

  it("includes explicit stem-precision and stage-differentiation rules in buildSystemPrompt", () => {
    const juniorPrompt = buildSystemPrompt("junior");
    const seniorPrompt = buildSystemPrompt("senior");

    expect(juniorPrompt).toContain("禁止雙重否定");
    expect(juniorPrompt).toContain("模糊字眼");
    expect(juniorPrompt).toContain("淺白清晰");
    expect(seniorPrompt).toContain("二十世紀");
    expect(seniorPrompt).toContain("提問焦點與選項類型必須一致");
  });

  it("flags live DeepSeek-style verbatim textbook stem pastes (live-junior-j1-1) as excessive-verbatim / revise", () => {
    const units = [
      {
        blockId: "j1",
        sourceLocation: "live-eval",
        text: "新石器時代的人類開始磨製石器，並學會農耕及畜牧，過着定居生活；舊石器時代則主要使用打製石器，依賴採集與狩獵為生。",
      },
    ];
    const result = checkQuestionQuality(
      {
        questionType: "mc",
        question:
          "新石器時代的人類開始磨製石器，並學會農耕及畜牧，過着定居生活；舊石器時代則主要使用打製石器，依賴採集與狩獵為生。新石器時代人類的生活方式與舊石器時代相比，主要轉變是甚麼？",
        options: [
          "由使用打製石器、依賴採集與狩獵，轉為磨製石器、農耕畜牧及定居生活",
          "由使用磨製石器、依賴採集與狩獵，轉為打製石器、農耕畜牧及定居生活",
          "由使用打製石器、農耕畜牧及定居生活，轉為磨製石器、依賴採集與狩獵",
          "由使用磨製石器、農耕畜牧及定居生活，轉為打製石器、依賴採集與狩獵",
        ],
        correctAnswer: "由使用打製石器、依賴採集與狩獵，轉為磨製石器、農耕畜牧及定居生活",
        explanation: "新石器時代由採集狩獵轉為農耕畜牧並定居生活，石器亦由打製變為磨製。",
        sourceExcerpt: "新石器時代的人類開始磨製石器，並學會農耕及畜牧，過着定居生活",
        sourceBlockIds: ["j1"],
      },
      units,
      undefined,
      { stage: "junior" },
    );

    expect(result.issues.some((i) => i.code === "excessive-verbatim")).toBe(true);
    expect(result.outcome).toBe("revise");
  });

  it("blocks live DeepSeek-style unique cause-clause stem leaks (live-junior-j3-1) as answer-in-stem / reject", () => {
    const units = [
      {
        blockId: "j3",
        sourceLocation: "live-eval",
        text: "十八世紀中葉工業革命首先在英國展開，蒸汽機的改良與廣泛應用促使工廠制度興起，城市人口急劇增加，但亦帶來童工與環境污染問題。",
      },
    ];
    const result = checkQuestionQuality(
      {
        questionType: "mc",
        question:
          "十八世紀中葉工業革命首先在英國展開，蒸汽機的改良與廣泛應用促使工廠制度興起，並帶來童工與環境污染問題。下列哪一項最能解釋工廠制度在英國興起的原因？",
        options: [
          "蒸汽機的改良與廣泛應用，使生產集中於工廠進行",
          "城市人口急劇增加，使農村勞動力大量湧入城市工廠",
          "童工與環境污染問題出現，促使政府設立工廠制度",
          "十八世紀中葉英國首先展開工業革命，帶動工廠制度興起",
        ],
        correctAnswer: "蒸汽機的改良與廣泛應用，使生產集中於工廠進行",
        explanation: "教材說明蒸汽機的改良與廣泛應用促使工廠制度興起。",
        sourceExcerpt: "蒸汽機的改良與廣泛應用促使工廠制度興起",
        sourceBlockIds: ["j3"],
      },
      units,
      undefined,
      { stage: "junior" },
    );

    expect(result.issues.some((i) => i.code === "answer-in-stem" && i.severity === "blocking")).toBe(true);
    expect(result.ok).toBe(false);
    expect(result.outcome).toBe("reject");
  });

  it("allows legitimate short-context MCQs (live-senior-s3-1, live-senior-s1-1) without false positives", () => {
    const s3Units = [
      {
        blockId: "s3",
        sourceLocation: "live-eval",
        text: "1947年美國推出馬歇爾計劃，向戰後西歐國家提供經濟援助，協助復興工業與貿易，同時藉改善民生防止共產主義在西歐擴散。蘇聯則拒絕參加並批評該計劃干預歐洲事務。",
      },
    ];
    const s3 = checkQuestionQuality(
      {
        questionType: "mc",
        question: "1947年美國推出馬歇爾計劃，向戰後西歐國家提供經濟援助。美國推出該計劃的目的為何？",
        options: [
          "協助西歐復興工業與貿易，並防止共產主義在西歐擴散",
          "協助西歐重建軍隊，並阻止蘇聯在東歐建立共產政權",
          "協助西歐恢復農業生產，並促使蘇聯參加歐洲經濟合作",
          "協助西歐發展重工業，並推動歐洲各國建立關稅同盟",
        ],
        correctAnswer: "協助西歐復興工業與貿易，並防止共產主義在西歐擴散",
        explanation: "馬歇爾計劃旨在協助西歐復興經濟並遏制共產主義擴散。",
        sourceExcerpt: "協助復興工業與貿易，同時藉改善民生防止共產主義在西歐擴散。",
        sourceBlockIds: ["s3"],
      },
      s3Units,
      undefined,
      { stage: "senior" },
    );
    expect(s3.issues.some((i) => i.code === "excessive-verbatim")).toBe(false);
    expect(s3.issues.some((i) => i.code === "answer-in-stem")).toBe(false);
    expect(s3.outcome).toBe("pass");

    const s1Units = [
      {
        blockId: "s1",
        sourceLocation: "live-eval",
        text: "1919年簽訂的《凡爾賽條約》規定德國須承擔戰爭責任、賠償巨額賠款並裁減軍備。1920年成立的國際聯盟旨在透過集體安全維持世界和平，但因缺乏美國參與及本身沒有武裝力量，難以制裁侵略行為。",
      },
    ];
    const s1 = checkQuestionQuality(
      {
        questionType: "mc",
        question: "1920年成立的國際聯盟旨在透過集體安全維持世界和平，但為何難以制裁侵略行為？",
        options: [
          "國際聯盟缺乏美國參與，而且本身沒有武裝力量",
          "國際聯盟成員國拒絕繳付會費，而且總部設於日內瓦",
          "國際聯盟只准歐洲國家加入，而且沒有設立大會",
          "國際聯盟由戰敗國德國主導，而且沒有制定盟約",
        ],
        correctAnswer: "國際聯盟缺乏美國參與，而且本身沒有武裝力量",
        explanation: "國際聯盟因欠缺美國加入且無武裝力量，未能有效執行集體安全。",
        sourceExcerpt: "因缺乏美國參與及本身沒有武裝力量，難以制裁侵略行為。",
        sourceBlockIds: ["s1"],
      },
      s1Units,
      undefined,
      { stage: "senior" },
    );
    expect(s1.issues.some((i) => i.code === "excessive-verbatim")).toBe(false);
    expect(s1.issues.some((i) => i.code === "answer-in-stem")).toBe(false);
    expect(s1.outcome).toBe("pass");
  });

  it("precomputes authoritative deterministic counts for Grok false-positive cases mcq-q-04 & mcq-q-17 and forbids recounting", () => {
    const q04 = MCQ_QUALITY_DATASET.find((f) => f.id === "mcq-q-04-senior-institution-valid")!;
    const q17 = MCQ_QUALITY_DATASET.find((f) => f.id === "mcq-q-17-senior-comparison-valid")!;

    const p04 = buildDeterministicMcqPrecheck(
      {
        question: q04.stem,
        options: q04.options,
        correctAnswer: q04.correctAnswer,
        explanation: q04.explanation,
        sourceExcerpt: q04.sourceExcerpt,
      },
      { units: q04.units, stage: q04.stage },
    );
    expect(p04.sourceExcerptCharCount).toBe(25);
    expect(p04.excerptMeetsMinLength).toBe(true);
    expect(p04.isChronologyOrderingQuestion).toBe(false);
    expect(p04.containsHistoricalYears).toBe(true);
    expect(p04.deterministicStatus).toBe("pass");

    const prompt04 = buildSemanticVerifierPrompt(
      {
        question: q04.stem,
        options: q04.options,
        correctAnswer: q04.correctAnswer,
        explanation: q04.explanation,
        sourceExcerpt: q04.sourceExcerpt,
      },
      p04,
      { stage: q04.stage, topic: q04.topic },
    );
    expect(prompt04.systemPrompt).toContain("嚴禁自行重新計算中文字數");
    expect(prompt04.userPrompt).toContain('"sourceExcerptCharCount": 25');
    expect(prompt04.userPrompt).toContain('"isChronologyOrderingQuestion": false');

    const p17 = buildDeterministicMcqPrecheck(
      {
        question: q17.stem,
        options: q17.options,
        correctAnswer: q17.correctAnswer,
        explanation: q17.explanation,
        sourceExcerpt: q17.sourceExcerpt,
      },
      { units: q17.units, stage: q17.stage },
    );
    expect(p17.sourceExcerptCharCount).toBe(33);
    expect(p17.excerptMeetsMinLength).toBe(true);
    expect(p17.isChronologyOrderingQuestion).toBe(false);
    expect(p17.containsHistoricalYears).toBe(true);
    expect(p17.deterministicStatus).toBe("pass");
  });

  it("enforces fail-closed disagreement handling matrix and never auto-publishes solely on dual pass", () => {
    const detRejectSemPass = reconcileMcqVerification("rejected", "pass");
    expect(detRejectSemPass.finalStatus).toBe("rejected");
    expect(detRejectSemPass.disagreement).toBe(true);
    expect(detRejectSemPass.autoPublishPermitted).toBe(false);

    const detPassSemReject = reconcileMcqVerification("pass", "rejected");
    expect(detPassSemReject.finalStatus).toBe("rejected");
    expect(detPassSemReject.disagreement).toBe(true);
    expect(detPassSemReject.autoPublishPermitted).toBe(false);

    const detPassSemPending = reconcileMcqVerification("pass", "pending-verification");
    expect(detPassSemPending.finalStatus).toBe("pending-verification");
    expect(detPassSemPending.disagreement).toBe(true);
    expect(detPassSemPending.autoPublishPermitted).toBe(false);

    const bothPass = reconcileMcqVerification("pass", "pass");
    expect(bothPass.finalStatus).toBe("eligible-for-review");
    expect(bothPass.disagreement).toBe(false);
    expect(bothPass.autoPublishPermitted).toBe(false);
  });

  it("allows a clean question on the same industrial-revolution factory-system objective as live-junior-j3-1", () => {
    const units = [
      {
        blockId: "j3",
        sourceLocation: "live-eval",
        text: "十八世紀中葉工業革命首先在英國展開，蒸汽機的改良與廣泛應用促使工廠制度興起，城市人口急劇增加，但亦帶來童工與環境污染問題。",
      },
    ];
    const clean = checkQuestionQuality(
      {
        questionType: "mc",
        question: "十八世紀中葉英國工業革命期間，哪一項技術突破直接推動工廠制度興起？",
        options: [
          "蒸汽機的改良與廣泛應用",
          "活字印刷術在歐洲普及",
          "指南針應用於遠洋航海",
          "鐵器農具取代青銅農具",
        ],
        correctAnswer: "蒸汽機的改良與廣泛應用",
        explanation: "蒸汽機提供穩定動力，使生產得以集中於工廠進行。",
        sourceExcerpt: "蒸汽機的改良與廣泛應用促使工廠制度興起",
        sourceBlockIds: ["j3"],
      },
      units,
      undefined,
      { stage: "junior" },
    );
    expect(clean.issues.some((i) => i.code === "answer-in-stem")).toBe(false);
    expect(clean.issues.some((i) => i.code === "excessive-verbatim")).toBe(false);
    expect(clean.outcome).toBe("pass");
  });

  it("填充題攔截題幹重複出現 ≥3 字專名（如「塞拉耶佛」→「塞拉耶佛事件」），不誤殺短國名", () => {
    const fbqUnits = [
      {
        blockId: "fbq-sarajevo",
        sourceLocation: "課題9 · 第1段",
        text: "1914年奧匈皇儲斐迪南大公於塞拉耶佛被暗殺，即塞拉耶佛事件，成為第一次世界大戰的導火線。",
      },
      {
        blockId: "fbq-us",
        sourceLocation: "課題7 · 第1段",
        text: "十八世紀後期北美十三州反抗英國統治，爆發美國革命。",
      },
    ];

    const leaked = checkQuestionQuality(
      {
        questionType: "fill",
        question: "奧匈皇儲斐迪南大公於塞拉耶佛被暗殺，觸發＿＿＿，成為第一次世界大戰的導火線。",
        options: [],
        correctAnswer: "塞拉耶佛事件",
        explanation: "皇儲被暗殺事件本身即稱為塞拉耶佛事件。",
        sourceExcerpt: "1914年奧匈皇儲斐迪南大公於塞拉耶佛被暗殺，即塞拉耶佛事件",
        sourceBlockIds: ["fbq-sarajevo"],
      },
      fbqUnits,
    );
    expect(leaked.issues.some((i) => i.code === "answer-in-stem" && i.severity === "blocking")).toBe(
      true,
    );

    const shortPrefix = checkQuestionQuality(
      {
        questionType: "fill",
        question: "十八世紀後期北美十三州對英國統治不滿，最終爆發＿＿＿（2字國名+革命）。",
        options: [],
        correctAnswer: "美國革命",
        explanation: "北美殖民地人民為反抗英國統治而爆發美國革命。",
        sourceExcerpt: "十八世紀後期北美十三州反抗英國統治，爆發美國革命。",
        sourceBlockIds: ["fbq-us"],
      },
      fbqUnits,
    );
    expect(shortPrefix.issues.some((i) => i.code === "answer-in-stem")).toBe(false);
  });
});
