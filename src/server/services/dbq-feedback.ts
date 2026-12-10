import {
  DBQ_SKILL_META,
  dbqFeedbackSchema,
  type DbqFeedback,
  type DbqPromptTeacher,
  type DbqSubFeedback,
  type DbqSubmissionRecord,
} from "../../lib/dbq-types";
import { getServerConfig, isDemoLlmMode } from "../config";
import { requestGeminiJsonCompletion, requestJsonCompletion } from "../llm/chat-client";
import { logLlmUsage } from "./llm-usage";

export interface EvaluateDbqOutcome {
  feedback: DbqFeedback;
  provider: "mock" | "llm" | "fallback";
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

/**
 * 提取評分要點中的關鍵概念詞，供離線示範及確定性備援評改核對。
 */
function extractKeyTokens(point: string): string[] {
  const cleaned = point
    .replace(/[（(][^）)]*[）)]/g, " ")
    .replace(/[，。、：；「」『』]/g, " ");
  const parts = cleaned
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  const tokens: string[] = [];
  for (const part of parts) {
    if (part.length <= 6) {
      tokens.push(part);
    } else {
      for (let i = 0; i <= part.length - 2; i += 2) {
        const gram = part.slice(i, i + 2);
        if (gram.length === 2) tokens.push(gram);
      }
    }
  }
  return Array.from(new Set(tokens)).slice(0, 12);
}

/**
 * 確定性本地 DBQ 評改（供 mock 模式、測試及 LLM 異常備援使用）。
 */
export function runDeterministicDbqFeedback(input: {
  prompt: DbqPromptTeacher;
  answers: Record<string, string>;
}): DbqFeedback {
  const { prompt, answers } = input;
  const subFeedbacks: DbqSubFeedback[] = [];

  for (const sub of prompt.subQuestions) {
    const answer = (answers[sub.id] ?? "").trim();
    const normAnswer = normalizeText(answer);
    const hitPoints: string[] = [];
    const missedPoints: string[] = [];

    for (const point of sub.markingPoints) {
      const tokens = extractKeyTokens(point);
      const hits = tokens.filter((t) => normAnswer.includes(t.toLowerCase())).length;
      if (answer.length >= 15 && hits >= 2) {
        hitPoints.push(point);
      } else {
        missedPoints.push(point);
      }
    }

    const totalPts = Math.max(1, sub.markingPoints.length);
    const pointRatio = hitPoints.length / totalPts;
    const lengthBonus = answer.length >= 45 ? 0.25 : answer.length >= 18 ? 0.1 : 0;
    const rawScore = answer.length < 6 ? 0 : Math.min(sub.marks, Math.round((pointRatio * 0.75 + lengthBonus) * sub.marks * 2) / 2);

    const hasSourceCue = /資料|引文|指出|反映|可見|「/.test(answer);
    const hasKnowledgeCue = /年|史實|因為|由於|例如|因此|影響|然而/.test(answer);

    const clueScore = Math.min(
      Math.ceil(sub.marks * 0.5),
      Math.round(((hasSourceCue ? 0.6 : 0.2) * pointRatio + (hasSourceCue ? 0.4 : 0)) * Math.ceil(sub.marks * 0.5) * 2) / 2,
    );
    const knowledgeScore = Math.max(0, Math.round((rawScore - clueScore) * 2) / 2);

    const strengths: string[] = [];
    if (hitPoints.length > 0) {
      strengths.push(`已涵蓋部分核心要點（命中 ${hitPoints.length}/${totalPts} 項）。`);
    }
    if (hasSourceCue) {
      strengths.push("作答有意識地引用資料或說明推論依據。");
    }
    if (strengths.length === 0) {
      strengths.push("已嘗試作答並切入問題方向。");
    }

    const gaps: string[] = [];
    if (answer.length < 15) {
      gaps.push("作答篇幅過短，未能展開具體歷史論據與推論。");
    }
    if (!hasSourceCue) {
      gaps.push("未見明確引用資料字眼或線索（建議加上「根據資料 A…」或直接引錄關鍵句）。");
    }
    if (
      (prompt.skillType === "source-and-knowledge" || sub.question.includes("就你所知")) &&
      !hasKnowledgeCue
    ) {
      gaps.push("「就你所知」部分史實補充不足，建議加入具體年份、人物或事件印證。");
    }
    if (missedPoints.length > 0) {
      gaps.push(`尚可補充要點：${missedPoints[0]}`);
    }

    const suggestion =
      missedPoints.length > 0
        ? `建議按「${DBQ_SKILL_META[prompt.skillType].shortLabel}」步驟補寫：先點出資料線索，再補入「${missedPoints[0]}」。`
        : "方向正確！可再檢查史實年份與用語準確度，令表達更凝練。";

    subFeedbacks.push({
      subQuestionId: sub.id,
      label: sub.label,
      score: rawScore,
      maxMarks: sub.marks,
      clueScore,
      knowledgeScore,
      argumentScore: rawScore,
      strengths,
      gaps,
      suggestion,
      referencePoints: sub.markingPoints,
    });
  }

  const totalScore = Math.round(subFeedbacks.reduce((s, item) => s + item.score, 0) * 2) / 2;
  const maxScore = Math.max(1, prompt.maxMarks);
  const ratio = totalScore / maxScore;

  const summary =
    ratio >= 0.75
      ? `表現穩健（預估 ${totalScore}／${maxScore} 分）：能有效結合資料線索與歷史知識回應提問。`
      : ratio >= 0.45
        ? `初具雛形（預估 ${totalScore}／${maxScore} 分）：已掌握部分方向，建議按各分題「缺口與改進」補充資料引證或個人史實。`
        : `仍有較大提升空間（預估 ${totalScore}／${maxScore} 分）：建議先重讀資料關鍵句，按答題提示逐點擴充作答。`;

  const revisionTasks = subFeedbacks
    .filter((s) => s.score < s.maxMarks)
    .map((s) => `修改 ${s.label} 題：${s.suggestion}`);

  return {
    summary,
    totalScore,
    maxScore,
    subFeedbacks,
    overallStrengths: subFeedbacks.flatMap((s) => s.strengths).slice(0, 3),
    revisionTasks:
      revisionTasks.length > 0
        ? revisionTasks
        : ["嘗試精簡字句，確保每個論點均同時具備資料引證與準確史實。"],
    disclaimer: "此評分與回饋由 AI 輔助生成，僅供校本自學參考，並非香港考評局正式評分。",
  };
}

export async function evaluateDbqSubmission(input: {
  prompt: DbqPromptTeacher;
  answers: Record<string, string>;
  previousSubmission?: DbqSubmissionRecord | null;
}): Promise<EvaluateDbqOutcome> {
  const config = getServerConfig();
  if (
    isDemoLlmMode(config) ||
    !config.llm.apiKey ||
    !config.llm.baseUrl ||
    !config.llm.model
  ) {
    return {
      feedback: runDeterministicDbqFeedback({ prompt: input.prompt, answers: input.answers }),
      provider: "mock",
    };
  }
  const llmOptions = {
    apiKey: config.llm.apiKey,
    baseUrl: config.llm.baseUrl,
    model: config.llm.model,
    timeoutMs: config.llm.requestTimeoutMs,
    maxTokens: 2500,
    temperature: 0.2,
  };

  const skillMeta = DBQ_SKILL_META[input.prompt.skillType];
  const systemPrompt = [
    "你是香港中學歷史科資深教師，專責批改資料回應題（DBQ）。請以繁體中文（香港書面語）評改學生作答。",
    `本題組主要訓練技能：${skillMeta.label}（${skillMeta.dseFocus}）。`,
    "評改原則：",
    "1. 按各分題的參考評分要點逐一比對，分開檢視「資料線索引用」與「個人史實／推論」是否平衡。",
    "2. 若學生只抄寫資料而無推論，或只背史實而無引用資料，必須扣分並明確指出。",
    "3. 只輸出嚴格符合 JSON 結構的物件，不要加入額外解釋或 Markdown 程式碼區塊。",
  ].join("\n");

  const sourcesText = input.prompt.sources
    .map((s) => `【${s.label}：${s.title}】（${s.provenance}）\n${s.content}`)
    .join("\n\n");

  const questionsText = input.prompt.subQuestions
    .map((q) => {
      const ans = (input.answers[q.id] ?? "").trim() || "（學生未作答）";
      return [
        `分題 ${q.label}（ID: ${q.id}，滿分 ${q.marks} 分）：${q.question}`,
        `教師評改要點：${q.markingPoints.join("；")}`,
        `<<<學生作答開始>>>\n${ans}\n<<<學生作答結束>>>`,
      ].join("\n");
    })
    .join("\n\n");

  const userPrompt = [
    `題組標題：${input.prompt.title}`,
    `教師評核備註：${input.prompt.rubricNotes || "無"}`,
    `先前版本分數：${input.previousSubmission ? `${input.previousSubmission.totalScore}/${input.previousSubmission.maxScore}` : "首次提交"}`,
    "\n--- 歷史資料 ---\n" + sourcesText,
    "\n--- 分題與學生作答 ---\n" + questionsText,
    "\n請回傳 JSON，格式為：{ summary, totalScore, maxScore, subFeedbacks: [{ subQuestionId, label, score, maxMarks, clueScore, knowledgeScore, argumentScore, strengths, gaps, suggestion, referencePoints }], overallStrengths, revisionTasks }。",
  ].join("\n");

  const startedAt = Date.now();
  try {
    const messages = [
      { role: "system" as const, content: systemPrompt },
      { role: "user" as const, content: userPrompt },
    ];
    const result =
      config.llm.provider === "gemini"
        ? await requestGeminiJsonCompletion(llmOptions, messages)
        : await requestJsonCompletion(llmOptions, messages, "dbq-feedback");

    logLlmUsage({
      requestType: "essay-feedback",
      provider: config.llm.provider,
      model: config.llm.model,
      topicId: input.prompt.topicId,
      success: true,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: result.usage,
      errorType: null,
    });

    const parsed = dbqFeedbackSchema.safeParse(result.data);
    if (parsed.success) {
      const normalizedSubs = input.prompt.subQuestions.map((sub) => {
        const matched = parsed.data.subFeedbacks.find((f) => f.subQuestionId === sub.id);
        if (!matched) {
          return {
            subQuestionId: sub.id,
            label: sub.label,
            score: 0,
            maxMarks: sub.marks,
            strengths: [],
            gaps: ["未能擷取該題評分，請檢查作答內容後再試。"],
            suggestion: sub.skillHint,
            referencePoints: sub.markingPoints,
          };
        }
        return {
          ...matched,
          maxMarks: sub.marks,
          score: Math.max(0, Math.min(sub.marks, matched.score)),
          referencePoints:
            matched.referencePoints.length > 0 ? matched.referencePoints : sub.markingPoints,
        };
      });
      const totalScore =
        Math.round(normalizedSubs.reduce((acc, item) => acc + item.score, 0) * 2) / 2;
      return {
        feedback: {
          ...parsed.data,
          totalScore,
          maxScore: Math.max(1, input.prompt.maxMarks),
          subFeedbacks: normalizedSubs,
          disclaimer:
            parsed.data.disclaimer ||
            "此評分與回饋由 AI 輔助生成，僅供校本自學參考，並非香港考評局正式評分。",
        },
        provider: "llm",
      };
    }
  } catch (err) {
    console.warn("[dbq-feedback] LLM evaluation failed, falling back to deterministic:", err);
  }

  return {
    feedback: runDeterministicDbqFeedback({ prompt: input.prompt, answers: input.answers }),
    provider: "fallback",
  };
}
