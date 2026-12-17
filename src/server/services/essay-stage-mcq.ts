/**
 * 歷史論述題「分階段審題／大綱 AI 預先分析選擇題（MCQ）」服務。
 *
 * 設計目的：
 *   - 降低學生使用「審題拆解（unpack）」與「論綱建構（outline）」的門檻。
 *   - 針對每道子問題預先列出可能的作答方向（包括準確方向、多元合理立場，以及常見考場陷阱），
 *     讓學生點選後立即獲得解釋並把思考骨架填入草稿框，但絕不替學生撰寫整段正文。
 *   - 以 `essay_prompts.metadata_json.stageMcq` 按題目 ID 快取，同一題只需分析一次，
 *     後續所有學生打開即可即時點選，零等候亦不重複消耗 AI 配額。
 */
import { z } from "zod";

import {
  ESSAY_TYPE_LABELS,
  essayStageMcqItemSchema,
  essayStageMcqPackSchema,
  type EssayPromptTeacher,
  type EssayStageMcqItem,
  type EssayStageMcqPack,
} from "@/lib/essay-types";
import { getServerConfig, isDemoLlmMode } from "../config";
import { requestGeminiJsonCompletion, requestJsonCompletion, type ChatMessage } from "../llm/chat-client";
import { getCachedEssayStageMcq, saveEssayStageMcqCache } from "../repositories/essays";
import { categorizeLlmError, logLlmUsage } from "./llm-usage";

const llmMcqResponseSchema = z.object({
  items: z.array(essayStageMcqItemSchema).min(4).max(7),
});

function formatTimeSpanLabel(prompt: EssayPromptTeacher): string {
  const start = prompt.blueprint.timeBounds.startYear;
  const end = prompt.blueprint.timeBounds.endYear;
  if (start && end) return `${start}–${end} 年`;
  return prompt.timeSpan || "題目指定時期";
}

/**
 * 根據題目 `blueprint` 與 `studentHints` 建構確定性審題／大綱 MCQ（不洩露原始評改藍圖，亦作 AI 失敗後備）。
 */
export function buildDeterministicStageMcqPack(
  prompt: EssayPromptTeacher,
): EssayStageMcqPack {
  const spanLabel = formatTimeSpanLabel(prompt);
  const startY = prompt.blueprint.timeBounds.startYear;
  const endY = prompt.blueprint.timeBounds.endYear;
  const typeLabel = ESSAY_TYPE_LABELS[prompt.essayType];
  const targetLabel = prompt.blueprint.factorCategories.targetLabel || "題目核心主角／指定因素";
  const targetExamples = prompt.blueprint.factorCategories.targetExamples.slice(0, 3).join("、");
  const otherLabel = prompt.blueprint.factorCategories.otherLabel || "其他對照因素／背景條件";
  const otherExamples = prompt.blueprint.factorCategories.otherExamples.slice(0, 3).join("、");
  const yardstickHint =
    prompt.blueprint.comparisonCriteriaHints[0] ||
    "先決條件 vs. 催化劑／影響持續時間／覆蓋層面廣度";

  const items: EssayStageMcqItem[] = [
    {
      fieldKey: "commandWord",
      question: "本題屬於哪一種指令問法與核心要求？",
      multiSelect: false,
      options: [
        {
          id: "cmd-correct",
          label: `${typeLabel}：必須表明明確立場並作雙向權衡比較`,
          insertText: `${typeLabel}：須先訂明立場，並就核心主角與對照面作雙向比較。`,
          kind: "recommended",
          explanation: "準確扣緊題型指令，避免只單邊羅列史實而失比較分。",
        },
        {
          id: "cmd-trap-narrative",
          label: "純史實敘述題：按年份順序列出所有課本事件即可",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！DSE 及中學論述題重「因果分析與比較判斷」，純流水帳敘事一般難達合格以上。",
        },
        {
          id: "cmd-trap-one-side",
          label: "單邊申論題：只須全力證明題目立場正確，不必提反方",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！除極少數純直述題外，漏寫他因或延續面會觸發架構上限。",
        },
      ],
    },
    {
      fieldKey: "timeSpanCheck",
      question: "動筆前應鎖定哪一個時期範圍與分期分段？",
      multiSelect: false,
      options: [
        {
          id: "time-correct",
          label: `嚴守「${spanLabel}」，並分段覆蓋前期與後期變化`,
          insertText: `${spanLabel}（分為前期鋪墊與後期轉折／成果兩至三段覆蓋）`,
          kind: "recommended",
          explanation: "確保全時期都有史實呼應，不會「只寫頭十年、漏寫後段」。",
        },
        {
          id: "time-trap-early",
          label: startY
            ? `重點寫 ${startY - 20} 年之前的遠古背景即可，指定年份後可略過`
            : "只集中寫最早期的起源背景即可",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！過度著墨時限之前的背景會導致偏題或時段覆蓋不足。",
        },
        {
          id: "time-trap-late",
          label: endY
            ? `可延伸寫至 ${endY + 15} 年之後的當代事件作主要論據`
            : "可自由延伸至時限之後的現代發展作核心論據",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！超時限史實不可作為主要論據（只宜於結語作一句歷史餘韻）。",
        },
      ],
    },
    {
      fieldKey: "keyTermsDefinition",
      question: "核心概念與因素分類應如何界定（防歸類錯置）？",
      multiSelect: false,
      options: [
        {
          id: "term-correct",
          label: `界定「${targetLabel}」與「${otherLabel}」兩類邊界，不互相混淆`,
          insertText: `題目主角（${targetLabel}）：${targetExamples || "核心變革"}；其他對照範疇（${otherLabel}）：${otherExamples || "外在與結構因素"}。`,
          kind: "recommended",
          explanation: "開首清晰劃界能防止把外部催化劑誤算為題目主角或重覆計分。",
        },
        {
          id: "term-trap-mix",
          label: "所有相關歷史事件都屬於同一類，不需在引言界定邊界",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！未能釐清核心詞定義易導致整篇文章焦點模糊，甚至張冠李戴。",
        },
      ],
    },
    {
      fieldKey: "stance",
      question: "你計劃採取哪一個立場切入？（開放題，三種方向皆可拿高分）",
      multiSelect: false,
      options: [
        {
          id: "stance-agree",
          label: "大程度上同意／核心因素主導（承認他因但論證主角更具決定性）",
          insertText: `很大程度上同意：${targetLabel}起決定性主導作用，其他因素（如${otherLabel}）僅屬輔助或催化。`,
          kind: "valid-stance",
          explanation: "可行高分立場！寫作時須以具體比較準則證明主角為何「更關鍵」。",
        },
        {
          id: "stance-disagree",
          label: "小程度上同意／不同意（論證其他因素或延續面更具關鍵影響）",
          insertText: `只在小程度上同意：雖然${targetLabel}帶來表面衝擊，但真正起決定作用的是${otherLabel}。`,
          kind: "valid-stance",
          explanation: "可行高分立場！寫作時須先交代主角作用，再以充足史實反超論證他因更重要。",
        },
        {
          id: "stance-nuanced",
          label: "分階段／分層面立場（前期由一方主導，後期轉由另一方推進）",
          insertText: "部分同意（視乎時期／層面而定）：前期主要受核心因素推動，後期則因條件轉變而出現不同主導力量。",
          kind: "valid-stance",
          explanation: "細緻高階立場！能有效兼顧時間跨度前後期變化，避免非黑即白。",
        },
        {
          id: "stance-trap-fence",
          label: "騎牆模稜兩可：「兩者都非常重要，各有道理」而不下主次判斷",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！論述題切忌「各打五十大板」卻不說明誰主誰次，否則論證層次會被壓低。",
        },
      ],
    },
    {
      fieldKey: "yardstick",
      question: "打算採用哪一把「比較準則（評量量尺）」貫穿全文？",
      multiSelect: false,
      options: [
        {
          id: "yard-primary",
          label: `準則一：${yardstickHint}`,
          insertText: `比較準則：以「${yardstickHint}」衡量各因素之主次重要性。`,
          kind: "recommended",
          explanation: "把比較準則貫穿每段段尾，是拿取 Level 4–5 的關鍵技巧。",
        },
        {
          id: "yard-scope",
          label: "準則二：影響層面廣度（牽動政治、經濟及社會結構的全面性）與不可逆轉度",
          insertText: "比較準則：衡量何者觸發更廣泛且不可逆轉的政治、經濟及社會結構轉型。",
          kind: "valid-stance",
          explanation: "清晰可比較的標準！適合用於比較長遠構造因素與短期導火線。",
        },
        {
          id: "yard-trap-none",
          label: "不設比較準則，每段各自寫一個原因便可",
          insertText: "",
          kind: "pitfall",
          explanation: "陷阱！缺少比較準則會變成「平行羅列因素」，在 DSE 評分準則難以突破中游分數。",
        },
      ],
    },
    {
      fieldKey: "otherFactorsPlanned",
      question: "必須納入哪些對照面向以免出現「單邊論證」缺口？",
      multiSelect: true,
      options: [
        {
          id: "other-alt",
          label: `${otherLabel}${otherExamples ? `（例：${otherExamples}）` : ""}`,
          insertText: `對照他因：${otherLabel}${otherExamples ? `（如 ${otherExamples}）` : ""}`,
          kind: "recommended",
          explanation: "對照核心以外的結構條件或外部因素，令權衡更有說服力。",
        },
        ...(prompt.blueprint.requiresContinuityCounter
          ? [
              {
                id: "other-continuity",
                label: "延續面／局限面（即使經歷轉折，有哪些舊制度或矛盾仍然延續？）",
                insertText: "延續與局限：檢視轉折事件過後仍然延續的結構特徵或未解決矛盾。",
                kind: "recommended" as const,
                explanation: "分水嶺題必考「轉變 vs. 延續」雙軌對照，漏寫延續面會被大幅封頂。",
              },
            ]
          : []),
        ...(prompt.blueprint.requiresMultiCountryRegionalScope
          ? [
              {
                id: "other-multi",
                label: "跨國／多地區個案對照（避免只舉單一國家孤證）",
                insertText: "多國／地區對照：選取至少兩個代表國家或地區互相比對驗證。",
                kind: "recommended" as const,
                explanation: "區域型題目必須涵蓋多個國家個案，切忌只寫單一國家史實。",
              },
            ]
          : []),
        {
          id: "other-balanced-summary",
          label: "正反／短期與長遠影響評估（為結語扣緊主旨鋪路）",
          insertText: "正反與短長期評估：補充對照角度及局限，並與主立場呼應。",
          kind: "valid-stance",
          explanation: "有助令文章尾段及結語形成完整閉環。",
        },
      ],
    },
    {
      fieldKey: "outlineAngles",
      question: "大綱可先勾選 2–3 個切入角度建立段落骨幹（點選自動填入論點卡，再自行補充史實）：",
      multiSelect: true,
      options: [
        {
          id: "ang-target",
          label: `核心主線：${targetLabel}${targetExamples ? `（如 ${targetExamples}）` : ""}`,
          insertText: `就${targetLabel}而言，它直接推動了相關時期的核心演變（請補上具體史實與比較句）`,
          kind: "valid-stance",
          explanation: "直接回應題目指定焦點，宜放在首個主體段或核心段。",
        },
        {
          id: "ang-other",
          label: `對照角度：${otherLabel}${otherExamples ? `（如 ${otherExamples}）` : ""}`,
          insertText: `另一方面，${otherLabel}亦發揮重要作用，但與核心因素相比仍存在先後或深淺之別（請補上史實）`,
          kind: "valid-stance",
          explanation: "建立對照段，配合比較準則權衡誰主誰次。",
        },
        {
          id: "ang-econ-soc",
          label: "結構與民生維度：經濟轉型、社會階層與思潮變化",
          insertText: "從經濟與社會結構層面來看，長期的生活與思潮轉變構成深層推力（請補上具體數據或政策史實）",
          kind: "valid-stance",
          explanation: "跨維度分析能提升歷史論證的立體感與層次。",
        },
        {
          id: "ang-ext",
          label: prompt.blueprint.requiresContinuityCounter
            ? "延續與局限角度：舊有格局或遺留問題的持續影響"
            : "外部環境與時代催化：國際局勢或關鍵人物／危機的觸發",
          insertText: prompt.blueprint.requiresContinuityCounter
            ? "然而，從延續面觀察，原有格局與深層問題並未因該事件即時消失（請補上後期延續史實）"
            : "外在環境與關鍵歷史轉折為變革提供契機，發揮催化加速作用（請補上年份與事件）",
          kind: "valid-stance",
          explanation: "協助你在有限時間內完成前後照應的平衡大綱。",
        },
      ],
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    source: "blueprint",
    items,
  };
}

/**
 * 取得或按題目藍圖生成「分階段審題／大綱 MCQ 引導」（結果快取於伺服器端 metadata_json）。
 */
export async function getOrGenerateEssayStageMcq(
  prompt: EssayPromptTeacher,
): Promise<EssayStageMcqPack> {
  const cached = getCachedEssayStageMcq(prompt.id);
  if (cached) return cached;

  const config = getServerConfig();
  if (
    isDemoLlmMode(config) ||
    !config.llm.configured ||
    !config.llm.apiKey ||
    !config.llm.baseUrl ||
    !config.llm.model
  ) {
    const deterministic = buildDeterministicStageMcqPack(prompt);
    saveEssayStageMcqCache(prompt.id, deterministic);
    return deterministic;
  }

  const startedAt = Date.now();
  const systemPrompt = [
    "你是香港中學歷史科資深教師，專責為論述題設計「分階段審題與大綱選擇題（MCQ）思考鷹架」。",
    "嚴格規則：",
    "1. 一律使用香港繁體中文書面語。",
    "2. 絕不可替學生寫出完整論述段落或完整答案；options[].insertText 只能是簡短的「審題備忘／立場方向／論點骨幹提示句（≤ 55 字）」，讓學生選取後自行補寫具體史實與論證。",
    "3. 必須同時涵蓋 7 個 fieldKey：commandWord, timeSpanCheck, keyTermsDefinition, stance, yardstick, otherFactorsPlanned, outlineAngles。",
    "4. 每個 fieldKey 提供 3–4 個具體且緊扣本題史實背景的選項：知識檢核類（commandWord/timeSpanCheck/keyTermsDefinition）須包含 1 個 `recommended` ＋ 1–2 個學生常犯的 `pitfall` 陷阱；立場與比較準則類（stance/yardstick）須提供多個合理的 `valid-stance`（包括同意、不同意或折衷）＋ 1 個 `pitfall`（如騎牆無比較）；otherFactorsPlanned 與 outlineAngles 設 `multiSelect: true`，提供多個切入角度讓學生選配。",
    "5. 只回傳單一合法 JSON 物件：{ items: [{ fieldKey, question, multiSelect, options: [{ id, label, insertText, kind, explanation }] }] }。",
  ].join("\n");

  const userPrompt = [
    `題目：${prompt.title}`,
    `完整題幹：${prompt.promptText}`,
    `適用階段：${prompt.stage === "junior" ? "初中" : "高中 DSE"}｜題型：${ESSAY_TYPE_LABELS[prompt.essayType]}`,
    `指定時期：${formatTimeSpanLabel(prompt)}`,
    `重點因素參考：目標=${prompt.blueprint.factorCategories.targetLabel}（${prompt.blueprint.factorCategories.targetExamples.join("、")}）；對照=${prompt.blueprint.factorCategories.otherLabel}（${prompt.blueprint.factorCategories.otherExamples.join("、")}）`,
    `比較準則提示：${prompt.blueprint.comparisonCriteriaHints.join("；") || "主次重要性／影響深遠度"}`,
    `常見誤區：${prompt.blueprint.commonPitfalls.join("；") || "單邊論證、缺比較準則、超時限"}`,
    "請為以上題目輸出 7 個階段子問題的 MCQ 思考引導 JSON。",
  ].join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  try {
    const llmOptions = {
      apiKey: config.llm.apiKey,
      baseUrl: config.llm.baseUrl,
      model: config.llm.model,
      timeoutMs: Math.max(config.llm.requestTimeoutMs, 45_000),
      maxTokens: Math.min(config.llm.maxTokens ?? 4096, 4096),
      thinking: config.llm.thinking,
      reasoningEffort: config.llm.reasoningEffort,
      emptyContentRetries: config.llm.emptyContentRetries,
      temperature: 0.35,
    };
    const res =
      config.llm.provider === "gemini"
        ? await requestGeminiJsonCompletion(llmOptions, messages)
        : await requestJsonCompletion(llmOptions, messages, "essay-stage-mcq");

    const parsed = llmMcqResponseSchema.safeParse(res.data);
    if (!parsed.success) {
      throw new Error("AI 生成的審題 MCQ 結構不符");
    }

    const pack = essayStageMcqPackSchema.parse({
      generatedAt: new Date().toISOString(),
      source: "ai",
      items: parsed.data.items,
    });
    saveEssayStageMcqCache(prompt.id, pack);
    logLlmUsage({
      requestType: "essay-generation",
      provider: config.llm.provider,
      model: config.llm.model,
      topicId: prompt.topicIds[0] ?? null,
      success: true,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: res.usage,
      errorType: null,
    });
    return pack;
  } catch (error) {
    console.warn("[essay-stage-mcq] LLM generation failed, falling back to deterministic:", error);
    logLlmUsage({
      requestType: "essay-generation",
      provider: config.llm.provider,
      model: config.llm.model,
      topicId: prompt.topicIds[0] ?? null,
      success: false,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: null,
      errorType: categorizeLlmError(error),
    });
    const deterministic = buildDeterministicStageMcqPack(prompt);
    saveEssayStageMcqCache(prompt.id, deterministic);
    return deterministic;
  }
}
