/**
 * 教師端：參照公開試命題風格 × 校本高中 10 份筆記，生成原創 DSE 論述題與評量藍圖草稿。
 *
 * 嚴格規則：
 *   1. 生成結果一律為 `status = 'draft'`，必須經歷史科教師審批才可發布給學生。
 *   2. 公開試參考樣本僅供萃取設問結構、時間跨度設計與評量深度，禁止照抄或微調原題；
 *      生成後自動執行字面相似度檢核（`checkPromptSimilarityAgainstReferences`）。
 *   3. 史實依據與錨點段落來自已匯入的校本高中筆記，並遵守校本範圍（排除 3.2 東南亞、
 *      4.3.2 其他主要衝突）。
 */
import { z } from "zod";

import {
  ESSAY_TYPE_LABELS,
  essayBlueprintSchema,
  essayStudentHintsSchema,
  type EssayBlueprint,
  type EssayPromptTeacher,
  type EssayReferenceSample,
  type EssayStudentHints,
  type EssayThemeScope,
  type EssayType,
} from "@/lib/essay-types";
import { getServerConfig, isDemoLlmMode } from "../config";
import { getDb } from "../db/connection";
import { requestGeminiJsonCompletion, requestJsonCompletion, type ChatMessage } from "../llm/chat-client";
import {
  createEssayPrompt,
  getEssayReferenceSamplesByIds,
  listEssayReferenceSamples,
} from "../repositories/essays";
import { seniorLearningFocusText, seniorLearningGoalsText } from "../seed/senior-curriculum-focus";
import { SENIOR_CURRICULUM_TOPICS } from "../seed/senior-curriculum";
import {
  checkPromptSimilarityAgainstReferences,
  detectExcludedSeniorScope,
} from "./essay-similarity";
import { categorizeLlmError, logLlmUsage } from "./llm-usage";

const generatedDraftPayloadSchema = z.object({
  title: z.string().trim().min(4).max(80),
  promptText: z.string().trim().min(12).max(400),
  timeSpan: z.string().trim().min(2).max(60),
  studentHints: essayStudentHintsSchema,
  blueprint: essayBlueprintSchema,
});

export interface GenerateEssayDraftInput {
  topicIds: string[];
  sectionIds?: string[];
  essayType: EssayType;
  referenceSampleIds?: string[];
  customFocus?: string;
  actorEmail: string;
}

export interface GenerateEssayDraftOutcome {
  prompt: EssayPromptTeacher;
  usedDemoFallback: boolean;
  warnings: string[];
}

interface MaterialSnippet {
  id: string;
  topicId: string;
  sectionId: string | null;
  text: string;
}

function loadSeniorMaterialSnippets(topicIds: string[], sectionIds: string[]): MaterialSnippet[] {
  if (topicIds.length === 0) return [];
  const db = getDb();
  const topicPlaceholders = topicIds.map(() => "?").join(", ");
  const params: string[] = [...topicIds];
  let sectionClause = "";
  if (sectionIds.length > 0) {
    sectionClause = ` AND mb.section_id IN (${sectionIds.map(() => "?").join(", ")})`;
    params.push(...sectionIds);
  }

  const rows = db
    .prepare(
      `SELECT mb.id, mb.topic_id, mb.section_id, mb.text
       FROM material_blocks mb
       INNER JOIN material_documents md ON md.id = mb.document_id
       WHERE mb.topic_id IN (${topicPlaceholders})
         ${sectionClause}
         AND md.kind <> 'question-bank'
         AND length(trim(mb.text)) >= 20
       ORDER BY mb.sort_order ASC
       LIMIT 120`,
    )
    .all(...params) as unknown as {
    id: string;
    topic_id: string;
    section_id: string | null;
    text: string;
  }[];

  // 均勻抽樣最多 24 段，覆蓋前中後時期
  const limit = 24;
  if (rows.length <= limit) {
    return rows.map((row) => ({
      id: row.id,
      topicId: row.topic_id,
      sectionId: row.section_id,
      text: row.text.trim().slice(0, 220),
    }));
  }
  const step = rows.length / limit;
  const sampled: MaterialSnippet[] = [];
  for (let i = 0; i < limit; i += 1) {
    const row = rows[Math.min(rows.length - 1, Math.floor(i * step))];
    sampled.push({
      id: row.id,
      topicId: row.topic_id,
      sectionId: row.section_id,
      text: row.text.trim().slice(0, 220),
    });
  }
  return sampled;
}

function resolveThemeScope(topicIds: string[]): EssayThemeScope {
  const hasA = topicIds.some((id) => ["hs-topic-1", "hs-topic-2", "hs-topic-3"].includes(id));
  const hasB = topicIds.some((id) => ["hs-topic-4", "hs-topic-5"].includes(id));
  if (hasA && hasB) return "AB";
  return hasB ? "B" : "A";
}

function buildGeneratorMessages(input: {
  topicIds: string[];
  essayType: EssayType;
  references: EssayReferenceSample[];
  snippets: MaterialSnippet[];
  customFocus?: string;
}): ChatMessage[] {
  const focusSummary = input.topicIds
    .map((id) => seniorLearningFocusText(id))
    .filter(Boolean)
    .join("\n\n");

  const refBlock =
    input.references.length > 0
      ? input.references
          .map(
            (ref, idx) =>
              `參考樣本 ${idx + 1}（${ref.examYear || "公開試"} ${ref.paperLabel}｜${ESSAY_TYPE_LABELS[ref.essayType]}）：\n題幹風格參考：${ref.promptText}${ref.notes ? `\n命題觀察：${ref.notes}` : ""}`,
          )
          .join("\n\n")
      : "（未指定特定公開試樣本，請按 HKDSE 歷史科卷二 25 分論述題標準命題。）";

  const materialBlock =
    input.snippets.length > 0
      ? input.snippets.map((s) => `[${s.id}] ${s.text}`).join("\n")
      : "（目前該課題尚未匯入筆記段落，請僅依課程學習重點設計框架，並避免編造特定課本頁碼。）";

  const systemPrompt = [
    "你是香港中學文憑試（HKDSE）歷史科資深科主任，負責為中四至中六中文組設計原創校本論述題（卷二 25 分制）及伺服器端評量藍圖。",
    "必須嚴格遵守以下規則：",
    "1. 一律使用香港繁體中文書面語，不得出現簡體字或粵語口語。",
    "2. 若提供公開試參考樣本，只能借鑑其「提問結構、時間跨度設計、比較維度與考核深度」，絕對不可照抄原題或只替換少數詞語。",
    "3. 嚴守本校課程範圍：不可涉及「3.2 東南亞的現代化與蛻變」或「4.3.2 其他主要衝突（如以阿衝突、南非種族隔離）」。",
    "4. `studentHints` 只可提供審題方向與思考面向，絕不可包含標準答案或得分結論。",
    "5. `blueprint` 須完整填寫：起迄年份 `timeBounds`、必涵蓋時期 `requiredPeriods`、必答面向 `requiredDimensions`、因素歸類邊界 `factorCategories`（防學生歸類錯置）、是否要求比較其他因素 `requiresOtherFactorsComparison`（開放式重大事件對地區重要性題設 false，其餘評價／比較題設 true）、分水嶺延續檢查 `requiresContinuityCounter`、最高級單一主角檢查 `requiresSingleSuperlative`、地區多國視野檢查 `requiresMultiCountryRegionalScope`、比較準則建議 `comparisonCriteriaHints`、核心史實清單 `keyFactsChecklist`、常見失分陷阱 `commonPitfalls`。",
    "6. 只回傳單一合法 JSON 物件（不要加 Markdown 標記），格式為：{ title, promptText, timeSpan, studentHints, blueprint }。",
  ].join("\n");

  const userPrompt = [
    `目標題型：${input.essayType}（${ESSAY_TYPE_LABELS[input.essayType]}）`,
    `高中課程學習目標：\n${seniorLearningGoalsText()}`,
    `目標課題學習重點：\n${focusSummary || input.topicIds.join("、")}`,
    input.customFocus?.trim() ? `教師指定切入焦點：${input.customFocus.trim()}` : "",
    `公開試命題風格參考（僅供結構參考，禁止照抄）：\n${refBlock}`,
    `校本高中筆記段落節錄（供對齊史實及用語）：\n${materialBlock}`,
    "請輸出符合上述 JSON 格式的原創校本論述題與評量藍圖草稿。",
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}

function buildMockGeneratedDraft(input: {
  topicIds: string[];
  essayType: EssayType;
  snippets: MaterialSnippet[];
  customFocus?: string;
}): {
  title: string;
  promptText: string;
  timeSpan: string;
  studentHints: EssayStudentHints;
  blueprint: EssayBlueprint;
} {
  const topicTitles = input.topicIds
    .map((id) => SENIOR_CURRICULUM_TOPICS.find((t) => t.id === id)?.title ?? id)
    .join("與");
  const focus = input.customFocus?.trim();

  const promptByType: Record<EssayType, string> = {
    "factor-weighing": `「在二十世紀有關時期，${focus || topicTitles}的演變主要由外在國際環境所推動。」你是否同意此說？參考相關歷史發展，解釋你的看法。`,
    "extent-evaluation": `在多大程度上，${focus || "政府政策"}促成了二十世紀${topicTitles}的蛻變？參考相關時期的歷史發展，解釋你的看法。`,
    watershed: `在多大程度上，特定轉捩年份構成了二十世紀${focus || topicTitles}發展的分水嶺？參考前後期的轉變與延續，解釋你的看法。`,
    "role-weighing": `討論在二十世紀有關時期，推動${focus || topicTitles}發展的最重要角色或力量。`,
    "event-significance": `討論${focus || "主要歷史事件"}對二十世紀有關時期該地區多國發展的重要性。`,
    comparison: `比較二十世紀相關時期${focus || topicTitles}在現代化或國際互動方面的異同，並解釋造成差異的主要原因。`,
  };

  const isEventOnly = input.essayType === "event-significance";
  return {
    title: `${focus || topicTitles}（${ESSAY_TYPE_LABELS[input.essayType]}草稿）`.slice(0, 72),
    promptText: promptByType[input.essayType],
    timeSpan: "1900–1997（請教師依實際考點調整）",
    studentHints: {
      timeSpanHint: "請先圈出題目起迄年份，並將該時期分成前後兩至三個階段作答。",
      keyConcepts: ["相對重要性", "轉變與延續", "校本史實佐證"],
      thinkingAngles: [
        "先界定題目核心概念與評量量尺",
        isEventOnly ? "從政治、經濟、社會／外交多面向及多國視野分析" : "同時考量題目核心因素與其他關鍵因素，並以明確準則比較",
      ],
      comparisonTip: isEventOnly
        ? "切忌只集中談單一國家或重複單一因果鏈，宜兼顧地區內多個國家的發展。"
        : "切忌只寫單邊史實或空口宣稱「相比之下更重要」，應運用量尺、先決條件或影響時長比較。",
    },
    blueprint: {
      timeBounds: { startYear: 1900, endYear: 1997 },
      requiredPeriods: ["前期階段（請教師細化年份）", "後期階段（請教師細化年份）"],
      requiredDimensions: isEventOnly
        ? ["政治", "經濟", "外交／軍事"]
        : ["題目核心因素", "其他對照因素"],
      factorCategories: {
        targetLabel: "題目核心因素",
        targetExamples: ["請教師依校本筆記補充 2–3 項具體史實"],
        otherLabel: isEventOnly ? "" : "其他關鍵因素",
        otherExamples: isEventOnly ? [] : ["請教師依校本筆記補充 2–3 項對照因素"],
        boundaryWarnings: ["留意區分內在因素與外在因素，避免概念歸類錯置。"],
      },
      requiresOtherFactorsComparison: !isEventOnly,
      requiresContinuityCounter: input.essayType === "watershed",
      requiresSingleSuperlative: input.essayType === "role-weighing",
      requiresMultiCountryRegionalScope: isEventOnly || input.essayType === "comparison",
      comparisonCriteriaHints: ["量尺界定法", "先決條件法", "影響時長與廣度法"],
      keyFactsChecklist: input.snippets.slice(0, 4).map((s) => s.text.slice(0, 60)),
      commonPitfalls: [
        "只寫單一時期而遺漏指定時段的前段或後段。",
        isEventOnly ? "只談單一國家的發展而忽略整個地區。" : "只列史實而未比較相對重要性。",
      ],
      anchorBlockIds: input.snippets.slice(0, 6).map((s) => s.id),
    },
  };
}

export async function generateEssayPromptDraft(
  input: GenerateEssayDraftInput,
): Promise<GenerateEssayDraftOutcome> {
  const validTopicIds = input.topicIds.filter((id) =>
    SENIOR_CURRICULUM_TOPICS.some((topic) => topic.id === id),
  );
  if (validTopicIds.length === 0) {
    throw new Error("請至少選擇一個有效的高中課題（hs-topic-1 至 hs-topic-5）");
  }

  const sectionIds = input.sectionIds ?? [];
  const selectedReferences = getEssayReferenceSamplesByIds(input.referenceSampleIds ?? []);
  const allReferences = listEssayReferenceSamples();
  const snippets = loadSeniorMaterialSnippets(validTopicIds, sectionIds);
  const config = getServerConfig();
  const warnings: string[] = [];

  let draftData: {
    title: string;
    promptText: string;
    timeSpan: string;
    studentHints: EssayStudentHints;
    blueprint: EssayBlueprint;
  };
  let usedDemoFallback = false;

  if (isDemoLlmMode(config)) {
    usedDemoFallback = true;
    draftData = buildMockGeneratedDraft({
      topicIds: validTopicIds,
      essayType: input.essayType,
      snippets,
      customFocus: input.customFocus,
    });
    warnings.push("目前未設定外部 AI 金鑰，已以本地示範模式建立草稿，請教師按校本筆記微調題幹與藍圖。");
  } else {
    const started = Date.now();
    const messages = buildGeneratorMessages({
      topicIds: validTopicIds,
      essayType: input.essayType,
      references: selectedReferences,
      snippets,
      customFocus: input.customFocus,
    });

    try {
      const options = {
        apiKey: config.llm.apiKey!,
        baseUrl: config.llm.baseUrl!,
        model: config.llm.model!,
        timeoutMs: Math.max(config.llm.requestTimeoutMs, 60_000),
        maxTokens: Math.min(config.llm.maxTokens ?? 4096, 4096),
        thinking: config.llm.thinking,
        reasoningEffort: config.llm.reasoningEffort,
        emptyContentRetries: config.llm.emptyContentRetries,
        temperature: 0.4,
      };
      const result =
        config.llm.provider === "gemini"
          ? await requestGeminiJsonCompletion(options, messages)
          : await requestJsonCompletion(options, messages, config.llm.provider);

      const parsed = generatedDraftPayloadSchema.safeParse(result.data);
      if (!parsed.success) {
        throw new Error(
          `AI 回傳的論述題草稿格式未符合要求：${parsed.error.issues
            .map((issue) => `${issue.path.join(".")} ${issue.message}`)
            .join("；")}`,
        );
      }

      logLlmUsage({
        requestType: "essay-generation",
        provider: config.llm.provider,
        model: config.llm.model,
        topicId: validTopicIds[0] ?? null,
        success: true,
        durationMs: Date.now() - started,
        usage: result.usage,
        errorType: null,
      });

      draftData = {
        ...parsed.data,
        blueprint: {
          ...parsed.data.blueprint,
          anchorBlockIds:
            parsed.data.blueprint.anchorBlockIds.length > 0
              ? parsed.data.blueprint.anchorBlockIds
              : snippets.slice(0, 6).map((s) => s.id),
        },
      };
    } catch (error) {
      logLlmUsage({
        requestType: "essay-generation",
        provider: config.llm.provider,
        model: config.llm.model,
        topicId: validTopicIds[0] ?? null,
        success: false,
        durationMs: Date.now() - started,
        usage: null,
        errorType: categorizeLlmError(error),
      });
      if (!config.llm.allowMockFallback) throw error;
      usedDemoFallback = true;
      draftData = buildMockGeneratedDraft({
        topicIds: validTopicIds,
        essayType: input.essayType,
        snippets,
        customFocus: input.customFocus,
      });
      warnings.push("AI 生成暫時未能完成，已改以本地草稿模板建立，請教師審閱修改。");
    }
  }

  const similarity = checkPromptSimilarityAgainstReferences(draftData.promptText, allReferences);
  if (similarity.warning) {
    warnings.push(
      `生成題幹與參考公開試樣本（${similarity.closestPaperLabel}）字面相似度達 ${Math.round(
        similarity.maxScore * 100,
      )}%，請教師改寫措辭後才核准發布。`,
    );
  }

  const excludedHits = detectExcludedSeniorScope(
    `${draftData.title} ${draftData.promptText} ${draftData.blueprint.keyFactsChecklist.join(" ")}`,
  );
  if (excludedHits.length > 0) {
    warnings.push(`偵測到可能涉及校本不設範圍（${excludedHits.join("、")}），請教師核對後再發布。`);
  }

  const prompt = createEssayPrompt({
    title: draftData.title,
    promptText: draftData.promptText,
    curriculumTheme: resolveThemeScope(validTopicIds),
    topicIds: validTopicIds,
    sectionIds,
    essayType: input.essayType,
    timeSpan: draftData.timeSpan,
    studentHints: draftData.studentHints,
    blueprint: draftData.blueprint,
    referenceSampleIds: selectedReferences.map((sample) => sample.id),
    similarityWarning: similarity.warning,
    maxSimilarityScore: similarity.maxScore,
    origin: "ai-reference-draft",
    status: "draft",
    createdBy: input.actorEmail,
  });

  return { prompt, usedDemoFallback, warnings };
}
