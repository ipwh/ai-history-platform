/**
 * DBQ 校本非文字史料 AI 讀圖＋文件脈絡自動核實服務。
 *
 * 運作方式：
 *   1. 針對含圖片的史料，讀取實際圖檔並附帶原檔名／路徑／DOCX 文件脈絡送交多模態視覺模型
 *      （`visionLlm`，Cloud Run 線上環境採 Vertex AI Gemini 3.8 Flash）；針對純數據表／圖表
 *      則送交 `visionLlm` 或主文字模型審閱。
 *   2. 同時判定：
 *      - 是否為適合作學生 DBQ 練習之乾淨歷史圖像／數據；
 *      - 是否誤含不教範圍（0 引言、3.2 東南亞、4.3.2 其他主要衝突）、標準答案／評分參考／紅字批改、
 *        校徽／純裝飾插圖／模糊空白圖，或學生個人資料；
 *      - 自動精準分類 `stage`（初中／高中）、`topicId`、`sourceType`，並以香港繁體中文重寫清晰標題、
 *        出處、年份及畫面重點摘要（供文字模型／無障礙對照）。
 *   3. 確定性安全護欄：任何負面旗標為 true 強制回傳 `reject`；低信心或找不到圖檔／未設視覺模型時
 *      一律保守標為 `needs-review`，絕不自動開放給學生。
 */
import { z } from "zod";

import {
  dbqImageTextCalloutSchema,
  dbqImageTextStatusSchema,
  dbqStageSchema,
  hasTitleYearConflict,
  isGenericMediaProvenance,
  isGenericOrMalformedYearLabel,
  isSuspiciousModernUploadYearLabel,
  type DbqImageTextCallout,
  type DbqMediaItem,
  type DbqSourceType,
  type DbqStage,
} from "@/lib/dbq-types";
import { getServerConfig, isDemoLlmMode } from "../config";
import {
  requestGeminiJsonCompletion,
  requestJsonCompletion,
  type ChatImageAttachment,
  type ChatMessage,
} from "../llm/chat-client";
import {
  getDbqAssetById,
  updateDbqMediaItem,
} from "../repositories/dbq";
import { deleteDbqMediaItemWithAssetCleanup } from "./dbq-asset-cleanup";
import { ALL_CURRICULUM_TOPICS } from "../seed/curriculum";
import { readStoredFile } from "../storage";
import { formatChartDataForPrompt, formatTableDataForPrompt } from "./dbq-media-helper";
import { categorizeLlmError, logLlmUsage } from "./llm-usage";

const MAX_VISION_IMAGE_BYTES = 5 * 1024 * 1024;

const VALID_TOPIC_MAP = new Map(ALL_CURRICULUM_TOPICS.map((t) => [t.id, t]));

const ALLOWED_MEDIA_SOURCE_TYPES = [
  "cartoon",
  "poster",
  "photo",
  "map",
  "table",
  "chart",
] as const;

const aiMediaReviewLlmSchema = z.object({
  decision: z.enum(["approve", "needs-review", "reject"]),
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
  reason: z.string().trim().min(2).max(240),
  stage: dbqStageSchema,
  topicId: z.string().trim().min(1),
  sourceType: z.enum(ALLOWED_MEDIA_SOURCE_TYPES),
  suggestedTitle: z.string().trim().min(2).max(150),
  suggestedProvenance: z.string().trim().min(2).max(180),
  suggestedYearLabel: z.string().trim().max(60).default(""),
  visualSummary: z.string().trim().max(600).default(""),
  imageTextStatus: dbqImageTextStatusSchema.optional(),
  imageTextCallouts: z.array(dbqImageTextCalloutSchema).max(30).optional(),
  imageTextTranslation: z.string().trim().max(1200).optional(),
  flags: z
    .object({
      isExcludedScope: z.boolean().default(false),
      isAnswerKeyOrTeacherOnly: z.boolean().default(false),
      isDecorativeOrIrrelevant: z.boolean().default(false),
      hasStudentPii: z.boolean().default(false),
    })
    .default({
      isExcludedScope: false,
      isAnswerKeyOrTeacherOnly: false,
      isDecorativeOrIrrelevant: false,
      hasStudentPii: false,
    }),
});

export interface DbqMediaAiReviewOutcome {
  id: string;
  decision: "approve" | "needs-review" | "reject";
  confidence: "high" | "medium" | "low";
  reason: string;
  flags: {
    isExcludedScope: boolean;
    isAnswerKeyOrTeacherOnly: boolean;
    isDecorativeOrIrrelevant: boolean;
    hasStudentPii: boolean;
  };
  provider: string;
  model: string | null;
  updated: boolean;
  deleted: boolean;
  item: DbqMediaItem | null;
}

function buildCurriculumCatalogText(): string {
  return ALL_CURRICULUM_TOPICS.map(
    (t) => `- ${t.id}｜${t.level === 4 ? "高中 S4–S6" : `初中 S${t.level}`}｜${t.title}`,
  ).join("\n");
}

function buildReviewMessages(
  item: DbqMediaItem,
  attachment: ChatImageAttachment | null,
): ChatMessage[] {
  const systemPrompt = [
    "你是香港中學歷史科資深科主任，專責審核準備開放給中一至中六學生作 DBQ（資料回應題）練習的圖像與統計數據素材。",
    "請同時細看附帶圖像（如有）與現有檔名／出處／文件脈絡，依下列校本規則作出審核並只輸出單一合法 JSON 物件：",
    "",
    "【可用校本課題清單（topicId 必須嚴格選自以下其一）】",
    buildCurriculumCatalogText(),
    "",
    "【必須設為 reject（flags 設 true）的情況】",
    "1. isExcludedScope = true：屬於學校不教授之高中單元——「0 引言：現代世界的孕育」、「3.2 東南亞的現代化與蛻變」（如越南、印尼、馬來西亞、新加坡、菲律賓、東盟地圖或統計）、「4.3.2 其他主要衝突」（如中東以阿衝突、南非種族隔離）；或內容完全不屬上述任何課題。",
    "2. isAnswerKeyOrTeacherOnly = true：圖片明顯是教師評分參考、標準答案、紅筆批改頁、選擇題答案表，或含「Suggested Answer／評卷參考」字樣。",
    "3. isDecorativeOrIrrelevant = true：純屬學校標誌、版面裝飾邊框、小圖示、空白／全黑／過度模糊無法辨識文字的圖片，或無歷史教學價值的活動花絮照片。",
    "4. hasStudentPii = true：含學生姓名、學號、成績表、點名紙或學生個人正面照。",
    "",
    "【應設為 approve（confidence = high）的情況】",
    "- 畫面清晰、屬歷史地圖、政治漫畫、歷史海報、歷史相片或統計表格／圖表，且與上述校本課題相符、不含答案與學生私隱。",
    "- 請仔細閱讀圖像中所有可見文字、標題、年份、報刊雜誌名（如《Punch》、英國報章、蘇聯雜誌等）、漫畫家簽名、地圖圖例與歷史線索，並以香港繁體中文建議標題、出處、年份及客觀摘要。",
    "- `suggestedProvenance` **嚴禁**輸出「校本教材」「校本考試卷」「校本教學圖像」「校本工作紙」「DOCX」「Screenshots」等校內檔名或無意義標籤；請依三層優先次序填寫：(1) 圖像本身或圖旁說明明確可見的年份／刊物／作者（例如「1935年英國雜誌政治漫畫」「1939年4月英國報章政治漫畫」）；(2) 可明確辨識的經典歷史漫畫／海報／相片／地圖出處；(3) 若畫面無具體刊物名，以客觀歷史時期與媒介描述（例如「1930年代歐洲政治漫畫」「20世紀初香港歷史照片」），絕不虛構不確定細節。",
    "- `sourceType` 分類指引：`cartoon` **僅限**具諷刺／幽默／評論性質的政治漫畫；古物／裝備示意圖、歷史復原插畫、課本圖解與文物相片請分類為 `photo`，歷史地圖分類為 `map`，切勿將教學示意圖標為 `cartoon`。",
    "- `suggestedYearLabel` 請使用簡潔標準格式（例如 `1936`、`1939年4月`、`1914–1918`、`1930年代`，無可辨識年份則留空），嚴禁輸出 `date QS:` 或現代上載／截圖年份。",
    "- `visualSummary`（<=260字）須客觀交代畫面主要人物、符號／標籤、對話或標題文字及歷史背景，供 DBQ 生成器準確描述圖片與命題。",
    "- 如圖片含可辨識的英文或其他外文文字，請同時在 `imageTextCallouts` 逐項列出香港歷史科繁體中文譯名，並設 `imageTextStatus` 為 `complete` 或 `partial-uncertain`；若圖中**只有中文或沒有外文文字**，請設 `imageTextStatus` 為 `no-foreign-text` 並留空 `imageTextCallouts`。",
    "",
    "【應設為 needs-review 的情況】",
    "- 圖像模糊、課題不明、來源或年代有矛盾，或有可見的異常編輯痕跡時，設為 `needs-review` 並在 reason 說明可見疑點。",
    "- 單憑圖像不能證明其真偽、原始來源、年代或使用授權；不要聲稱已驗證這些事項。資訊不足時請明確提醒教師查證。",
    "",
    "只輸出單一合法 JSON（勿加 Markdown 標記）：",
    "{",
    '  "decision": "approve | needs-review | reject",',
    '  "confidence": "high | medium | low",',
    '  "reason": "簡明一句說明判定原因（繁體中文，<=120字）",',
    '  "stage": "junior | senior",',
    '  "topicId": "必須吻合上方清單之 id",',
    '  "sourceType": "cartoon | poster | photo | map | table | chart",',
    '  "suggestedTitle": "清晰香港繁體中文史料標題",',
    '  "suggestedProvenance": "精簡歷史出處說明（禁用校本教材／校本考試卷／DOCX／Screenshots）",',
    '  "suggestedYearLabel": "年份或時期（如 1936、1939年4月、1945–1991，無則留空）",',
    '  "visualSummary": "客觀簡述圖像主要人物、符號標籤、標題／對話文字及歷史背景（<=260字）",',
    '  "imageTextStatus": "complete | partial-uncertain | no-foreign-text",',
    '  "imageTextCallouts": [{"originalText": "...", "translation": "...", "objectLocation": "具體位置", "confidence": "high"}],',
    '  "flags": { "isExcludedScope": false, "isAnswerKeyOrTeacherOnly": false, "isDecorativeOrIrrelevant": false, "hasStudentPii": false }',
    "}",
  ].join("\n");

  const dataBlocks: string[] = [];
  if (item.tableData) dataBlocks.push(formatTableDataForPrompt(item.tableData));
  if (item.chartData) dataBlocks.push(formatChartDataForPrompt(item.chartData));

  const userPrompt = [
    "請審核以下 DBQ 候選素材：",
    `- 目前階段：${item.stage}（${item.stage === "senior" ? "高中" : "初中"}）`,
    `- 目前歸類課題：${item.topicId}`,
    `- 目前類型：${item.sourceType}`,
    `- 原始標題／檔名：${item.title}`,
    `- 原始出處／路徑提示：${item.provenance}`,
    item.yearLabel ? `- 年份標籤：${item.yearLabel}` : "",
    item.visualSummary ? `- 文件脈絡／現有摘要：${item.visualSummary}` : "",
    dataBlocks.length > 0 ? `- 結構化數據內容：\n${dataBlocks.join("\n\n")}` : "",
    attachment
      ? "請同時閱讀附帶圖像內的標題、圖例、文字標籤與畫面線索，作出判定並回傳 JSON。"
      : "此素材為結構化數據／表格，請依其欄位與文件脈絡作出判定並回傳 JSON。",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: userPrompt,
      ...(attachment ? { images: [attachment] } : {}),
    },
  ];
}

function defaultFlags() {
  return {
    isExcludedScope: false,
    isAnswerKeyOrTeacherOnly: false,
    isDecorativeOrIrrelevant: false,
    hasStudentPii: false,
  };
}

export async function reviewAndApplyDbqMediaItem(
  item: DbqMediaItem,
  options: {
    autoApprove?: boolean;
    autoDeleteRejected?: boolean;
    fixGenericMetadata?: boolean;
  } = {},
): Promise<DbqMediaAiReviewOutcome> {
  const autoApprove = options.autoApprove ?? true;
  const autoDeleteRejected = options.autoDeleteRejected ?? false;
  const fixGenericMetadata = options.fixGenericMetadata ?? false;
  const config = getServerConfig();

  let attachment: ChatImageAttachment | null = null;
  if (item.assetId) {
    const asset = getDbqAssetById(item.assetId);
    if (!asset) {
      return {
        id: item.id,
        decision: "needs-review",
        confidence: "low",
        reason: "找不到對應圖片資產紀錄，請教師手動檢查。",
        flags: defaultFlags(),
        provider: "guardrail",
        model: null,
        updated: false,
        deleted: false,
        item,
      };
    }
    const bytes = await readStoredFile(asset.storageLocator);
    if (!bytes || bytes.byteLength === 0) {
      return {
        id: item.id,
        decision: "needs-review",
        confidence: "low",
        reason: "無法讀取圖片檔案內容（可能尚未寫入儲存層），暫保留待核實。",
        flags: defaultFlags(),
        provider: "guardrail",
        model: null,
        updated: false,
        deleted: false,
        item,
      };
    }
    if (bytes.byteLength > MAX_VISION_IMAGE_BYTES) {
      return {
        id: item.id,
        decision: "needs-review",
        confidence: "low",
        reason: "圖片檔案超過 5 MB 視覺模型上限，請教師手動核實或壓縮後重試。",
        flags: defaultFlags(),
        provider: "guardrail",
        model: null,
        updated: false,
        deleted: false,
        item,
      };
    }
    attachment = {
      mimeType: asset.mimeType || "image/png",
      base64: bytes.toString("base64"),
      label: item.title,
    };
  }

  const useVisionEngine =
    Boolean(attachment) ||
    (config.visionLlm.configured && Boolean(config.visionLlm.baseUrl && config.visionLlm.model));

  if (attachment && (!config.visionLlm.configured || !config.visionLlm.baseUrl || !config.visionLlm.model)) {
    return {
      id: item.id,
      decision: "needs-review",
      confidence: "low",
      reason: "尚未設定多模態視覺模型（visionLlm），未能讀圖自動核實。",
      flags: defaultFlags(),
      provider: "guardrail",
      model: null,
      updated: false,
      deleted: false,
      item,
    };
  }

  if (!attachment && !useVisionEngine && isDemoLlmMode(config)) {
    return {
      id: item.id,
      decision: "needs-review",
      confidence: "low",
      reason: "目前處於離線示範模式（未設 AI 模型），暫保留待核實。",
      flags: defaultFlags(),
      provider: "mock",
      model: null,
      updated: false,
      deleted: false,
      item,
    };
  }

  const messages = buildReviewMessages(item, attachment);
  const startedAt = Date.now();
  const targetProvider = useVisionEngine ? config.visionLlm.provider : config.llm.provider;
  const targetModel = useVisionEngine ? config.visionLlm.model : config.llm.model;

  try {
    const completion = useVisionEngine
      ? await (() => {
          const v = config.visionLlm;
          const vOpts = {
            apiKey: v.apiKey ?? "",
            baseUrl: v.baseUrl!,
            model: v.model!,
            authMode:
              v.provider === "vertex-gemini"
                ? ("vertex-adc" as const)
                : ("api-key" as const),
            timeoutMs: Math.max(config.llm.requestTimeoutMs, 60_000),
            maxTokens: 1536,
            thinking: null,
            reasoningEffort: null,
            emptyContentRetries: config.llm.emptyContentRetries,
            temperature: 0.1,
          };
          return v.provider === "openai-compatible"
            ? requestJsonCompletion(vOpts, messages, "dbq-media-ai-review-vision")
            : requestGeminiJsonCompletion(vOpts, messages);
        })()
      : await (() => {
          const opts = {
            apiKey: config.llm.apiKey!,
            baseUrl: config.llm.baseUrl!,
            model: config.llm.model!,
            timeoutMs: Math.max(config.llm.requestTimeoutMs, 60_000),
            maxTokens: 1536,
            thinking: config.llm.thinking,
            reasoningEffort: config.llm.reasoningEffort,
            emptyContentRetries: config.llm.emptyContentRetries,
            temperature: 0.1,
          };
          return config.llm.provider === "gemini"
            ? requestGeminiJsonCompletion(opts, messages)
            : requestJsonCompletion(opts, messages, "dbq-media-ai-review");
        })();

    const parsed = aiMediaReviewLlmSchema.safeParse(completion.data);
    if (!parsed.success) {
      throw new Error(
        `AI 審核回應格式不正確：${parsed.error.issues
          .map((i) => `${i.path.join(".")} ${i.message}`)
          .join("；")}`,
      );
    }

    logLlmUsage({
      requestType: "dbq-feedback",
      provider: targetProvider,
      model: targetModel,
      topicId: item.topicId,
      success: true,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: completion.usage,
      errorType: null,
    });

    const data = parsed.data;
    const validTopic = VALID_TOPIC_MAP.get(data.topicId);
    const resolvedTopicId = validTopic ? validTopic.id : item.topicId;
    const resolvedStage: DbqStage = validTopic
      ? validTopic.id.startsWith("hs-topic-")
        ? "senior"
        : "junior"
      : item.stage;

    const anyNegativeFlag =
      data.flags.isExcludedScope ||
      data.flags.isAnswerKeyOrTeacherOnly ||
      data.flags.isDecorativeOrIrrelevant ||
      data.flags.hasStudentPii;

    let finalDecision = data.decision;
    if (anyNegativeFlag) {
      finalDecision = "reject";
    } else if (!validTopic && finalDecision === "approve") {
      finalDecision = "needs-review";
    } else if (finalDecision === "approve" && data.confidence === "low") {
      finalDecision = "needs-review";
    }

    if (finalDecision === "reject" && autoDeleteRejected) {
      const deleted = await deleteDbqMediaItemWithAssetCleanup(item.id);
      return {
        id: item.id,
        decision: "reject",
        confidence: data.confidence,
        reason: data.reason,
        flags: data.flags,
        provider: targetProvider,
        model: targetModel,
        updated: false,
        deleted,
        item: null,
      };
    }

    const nextSourceType: DbqSourceType =
      item.tableData || item.chartData
        ? data.sourceType === "chart" || data.sourceType === "table"
          ? data.sourceType
          : item.sourceType
        : data.sourceType === "table" || data.sourceType === "chart"
          ? item.sourceType
          : data.sourceType;

    const nextVerified =
      finalDecision === "reject"
        ? false
        : item.verifiedForStudents
          ? true
          : finalDecision === "approve" && autoApprove
            ? true
            : item.verifiedForStudents;

    const shouldUpdateProvenance =
      fixGenericMetadata &&
      finalDecision !== "reject" &&
      isGenericMediaProvenance(item.provenance) &&
      Boolean(data.suggestedProvenance.trim()) &&
      !isGenericMediaProvenance(data.suggestedProvenance);

    const isBadExistingYear =
      isGenericOrMalformedYearLabel(item.yearLabel) ||
      isSuspiciousModernUploadYearLabel(item.yearLabel);

    const rawSuggestedYear = data.suggestedYearLabel.trim();
    const cleanSuggestedYear =
      Boolean(rawSuggestedYear) &&
      !isGenericOrMalformedYearLabel(rawSuggestedYear) &&
      !isSuspiciousModernUploadYearLabel(rawSuggestedYear)
        ? rawSuggestedYear
        : "";

    const hasHighConfidenceYearConflict =
      data.confidence === "high" &&
      Boolean(cleanSuggestedYear) &&
      hasTitleYearConflict(cleanSuggestedYear, item.yearLabel);

    const shouldUpdateYearLabel =
      fixGenericMetadata &&
      finalDecision !== "reject" &&
      (isBadExistingYear || hasHighConfidenceYearConflict) &&
      cleanSuggestedYear !== item.yearLabel;

    const cachedCallouts: DbqImageTextCallout[] | null =
      data.imageTextCallouts && data.imageTextCallouts.length > 0
        ? data.imageTextCallouts
            .filter((c) => c.originalText.trim().length > 0)
            .map((c) => ({
              ...c,
              translationSource: c.translationSource ?? ("vision-model" as const),
            }))
        : null;
    const cachedTranslation =
      cachedCallouts && cachedCallouts.length > 0
        ? cachedCallouts
            .map((c) => `${c.originalText}：${c.translation}${c.objectLocation ? `（${c.objectLocation}）` : ""}`)
            .join("\n")
            .slice(0, 1200)
        : data.imageTextTranslation?.trim() || null;
    const cachedStatus =
      data.imageTextStatus ??
      (cachedCallouts && cachedCallouts.length > 0
        ? cachedCallouts.some((c) => c.confidence === "low")
          ? "partial-uncertain"
          : "complete"
        : undefined);

    const updatedItem = updateDbqMediaItem(item.id, {
      stage: resolvedStage,
      topicId: resolvedTopicId,
      sourceType: nextSourceType,
      title: data.suggestedTitle,
      ...(shouldUpdateProvenance ? { provenance: data.suggestedProvenance.trim() } : {}),
      ...(shouldUpdateYearLabel ? { yearLabel: cleanSuggestedYear } : {}),
      visualSummary: data.visualSummary || item.visualSummary,
      verifiedForStudents: nextVerified,
      ...(finalDecision !== "reject" && cachedStatus !== undefined
        ? { imageTextStatus: cachedStatus }
        : {}),
      ...(finalDecision !== "reject" && cachedCallouts !== null
        ? { imageTextCallouts: cachedCallouts }
        : {}),
      ...(finalDecision !== "reject" && cachedTranslation !== null
        ? { imageTextTranslation: cachedTranslation }
        : {}),
    });

    return {
      id: item.id,
      decision: finalDecision,
      confidence: data.confidence,
      reason: data.reason,
      flags: data.flags,
      provider: targetProvider,
      model: targetModel,
      updated: Boolean(updatedItem),
      deleted: false,
      item: updatedItem ?? item,
    };
  } catch (error) {
    console.warn("[dbq-media-ai-review] review failed:", error);
    logLlmUsage({
      requestType: "dbq-feedback",
      provider: targetProvider,
      model: targetModel,
      topicId: item.topicId,
      success: false,
      durationMs: Math.max(0, Date.now() - startedAt),
      usage: null,
      errorType: categorizeLlmError(error),
    });

    return {
      id: item.id,
      decision: "needs-review",
      confidence: "low",
      reason: `AI 讀圖審核暫時失敗（${error instanceof Error ? error.message : "未知錯誤"}），請稍後重試。`,
      flags: defaultFlags(),
      provider: targetProvider,
      model: targetModel,
      updated: false,
      deleted: false,
      item,
    };
  }
}
