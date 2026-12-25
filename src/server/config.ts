/**
 * 伺服器端設定。所有敏感資料（API key）只會由環境變數讀取，
 * 而且只在此伺服器端模組中使用，不會傳到前端。
 */
import path from "node:path";

import {
  EXPLANATION_HOLD_POLICIES,
  type ExplanationHoldPolicy,
} from "./quality/explanation-quality";
import {
  DEFAULT_TUTOR_WEB_ALLOWLIST,
  normalizeTutorWebAllowlist,
} from "./services/tutor-web-allowlist";
import {
  TUTOR_WEB_DEFAULT_BUDGET_MS,
  TUTOR_WEB_MAX_BUDGET_MS,
  TUTOR_WEB_MODES,
  type TutorWebMode,
  type TutorWebSupplementConfig,
} from "./services/tutor-web-supplement";
import { parseTutorWebSearchProvider } from "./services/tutor-web-search-provider";
import {
  TUTOR_EXPANSION_DEFAULT_BUDGET_MS,
  TUTOR_EXPANSION_HARD_MAX_TERMS,
  TUTOR_EXPANSION_MAX_BUDGET_MS,
  type TutorQueryExpansionConfig,
} from "./services/tutor-query-expansion";

/**
 * 教材匯入後的自動開放政策（見 `ServerConfig.materialAutoOpenPolicy`）。
 *
 *   - `lesson-content`：匯入課文／筆記後自動確認使用授權並開放給學生（擁有者指示）；
 *   - `off`：回復逐份人手確認。
 */
export const MATERIAL_AUTO_OPEN_POLICIES = ["lesson-content", "off"] as const;
export type MaterialAutoOpenPolicy = (typeof MATERIAL_AUTO_OPEN_POLICIES)[number];

export type LlmProviderName = "mock" | "openai-compatible" | "deepseek" | "gemini";
export type VisionLlmProviderName = "gemini" | "vertex-gemini" | "openai-compatible" | "none";
export type OcrProviderName = "none" | "tesseract" | "google-vision";

export interface ServerConfig {
  databasePath: string;
  uploadsDir: string;
  materialsDir: string;
  /** 檔案儲存 provider（本機 local／未來 Cloud Storage gcs） */
  storage: {
    provider: "local" | "gcs";
    /** Cloud Storage bucket（只在 STORAGE_PROVIDER=gcs 時使用） */
    gcsBucket: string | null;
  };
  llm: {
    provider: LlmProviderName;
    /** 是否已具備真實 provider 所需的憑證 */
    configured: boolean;
    apiKey: string | null;
    baseUrl: string | null;
    model: string | null;
    requestTimeoutMs: number;
    /** 未設定憑證時是否允許回退到本地示範生成 */
    allowMockFallback: boolean;
    /** 單次回應的 token 上限（null = 不傳送）；JSON 模式建議設定，避免 JSON 被中途截斷 */
    maxTokens: number | null;
    /** 思考模式（只適用於支援的 provider，例如 DeepSeek）；null = 使用 API 預設值 */
    thinking: "enabled" | "disabled" | null;
    /** 思考強度（只在思考模式開啟時傳送） */
    reasoningEffort: string | null;
    /** 回應內容為空時額外重試次數（DeepSeek JSON 模式偶爾會回傳空內容） */
    emptyContentRetries: number;
    /** 是否以 AI 按語意批改填充題及短答題（沒有真實 provider 時自動停用） */
    gradingEnabled: boolean;
  };
  /** 專責處理手寫 OCR 與 DBQ 睇圖出題／批改之多模態視覺副引擎 */
  visionLlm: {
    configured: boolean;
    provider: VisionLlmProviderName;
    apiKey: string | null;
    baseUrl: string | null;
    model: string | null;
  };
  /** 學生名冊（Google Sheet／CSV）設定 */
  roster: RosterConfig;
  auth: AuthConfig;
  ocr: {
    provider: OcrProviderName;
    /** 本機 OCR 的語言包 */
    languages: string;
    /** 語言資料快取目錄 */
    cachePath: string;
    /** 語言資料來源（可指向本機 tessdata 目錄） */
    langPath: string | null;
    /** 版面分析模式（tesseract PSM）；11 = SPARSE_TEXT，適合散佈文字的圖表 */
    pageSegMode: string;
    /** 可接受的最少有效字元數（過濾雜訊） */
    minChars: number;
    /** 可接受的最低平均信心度（0-1） */
    minConfidence: number;
    /** Google Cloud Vision 的 API key 及端點 */
    apiKey: string | null;
    baseUrl: string;
    /** 單張圖片 OCR 逾時 */
    imageTimeoutMs: number;
    /** 每次 OCR 最多處理的圖片數（避免一次執行過久） */
    maxImagesPerRun: number;
    /** 執行 OCR 的最長時間（毫秒） */
    runTimeoutMs: number;
  };
  /** 示範模式是否自動發布本地示範生成的題目（正式環境應設為 false） */
  autoPublishMockQuestions: boolean;
  /**
   * 是否讓通過**自動品質驗證**的題目立即供學生自學（Sprint 7.8，預設開啟）。
   *
   * 學生自學不應等待教師逐題預先批准；改以自動品質閘門（question-quality.ts）把關，
   * 教師覆核成為事後補救。自動驗證紀錄與人工覆核紀錄分開保存，不會互相冒充。
   */
  autoPublishValidatedQuestions: boolean;
  /**
   * 解釋未達標的題目是否暫緩派發（產品政策，預設 `off`）。
   *
   * 由環境變數 `EXPLANATION_HOLD_POLICY` 設定；可選值見
   * `src/server/quality/explanation-quality.ts` 的 `EXPLANATION_HOLD_POLICIES`。
   *
   * 為甚麼預設關閉：本題庫 1,875 題的解釋全部屬「佔位文字」或「只列答案」，一旦啟用
   * `placeholder`，學生幾乎沒有題目可練習。是否接受這個取捨屬產品決定，因此做成可
   * 配置而非硬編碼。設定後 `describeConfigIssues()` 會提出警告並顯示影響範圍。
   */
  explanationHoldPolicy: ExplanationHoldPolicy;
  /**
   * 教材匯入後是否自動開放給學生使用（AI 即時出題的教材依據）。
   *
   * 由環境變數 `MATERIAL_AUTO_OPEN_POLICY` 設定（2026-10-21 擁有者指示：
   * 「往後自動開放所有教材，讓用家順利使用 AI 生成題目自學」）。
   *
   *   - `lesson-content`（預設）：匯入課文／筆記後自動完成「使用授權確認 + 開放」，
   *     學生可即時以此教材出題；`rights_confirmed_by` 會如實記錄為
   *     `owner-policy:auto-open-all-materials`（不是假裝某位教師逐份確認）。
   *   - `off`：回復逐份人手確認（舊行為）。
   *
   * 兩者都**不會**開放校內試題檔（`kind = 'question-bank'`，含題目與答案），
   * 亦**不會**自動為檔名標示教師版／答案的材料完成「內容安全覆核」——
   * 那一項是「是否已逐段核對答案沒有外洩」，由機器代答就是偽造紀錄，
   * 因此仍要求管理員人手確認（fail-closed）。
   */
  materialAutoOpenPolicy: MaterialAutoOpenPolicy;
  /**
   * 學伴的白名單網頁補充（**預設關閉**）。
   *
   * 預設關閉時零外網請求，行為與加入此設定之前完全一致。啟用後，學伴回答前會以
   * 白名單網站（見 `services/tutor-web-allowlist.ts`）的短摘錄作補充，並在 API 及
   * 介面與校本教材分開標示。外網補充**不取代**教材依據，亦不改動每日次數：
   * 它依附在主回答之上，只在日額及 `generation` 預留通過後才執行。
   */
  webSupplement: TutorWebSupplementConfig;
  /**
   * 學伴提問的語意改寫（LLM query expansion，2026-11-02，**預設開啟**）。
   *
   * 只在字詞檢索已確定找不到教材（`not-covered`）時，才請模型把學生用語改寫成
   * 教材用語並重試檢索。正常提問零額外呼叫、零額外延遲；失敗提問最多多等
   * `budgetMs`（預設 2.5 秒），逾時即放棄並保留「未找到教材依據」的標示。
   *
   * 由 `TUTOR_QUERY_EXPANSION_ENABLED`（預設 true）、`TUTOR_QUERY_EXPANSION_BUDGET_MS`
   * 及 `TUTOR_QUERY_EXPANSION_MAX_TERMS` 設定；關閉後行為與加入此功能前完全一致。
   * 使用者的決定（2026-11-02）：預設開啟，見 services/tutor-query-expansion.ts。
   */
  tutorQueryExpansion: TutorQueryExpansionConfig;
  /** AI 用量上限（避免個別帳戶或整體用量失控） */
  aiLimits: AiLimitConfig;
  /** 高中 DSE 論述題自學功能設定 */
  essay: EssayConfig;
  /** 資料庫備份（把 SQLite 檔案備份到 Cloud Storage，令容器重建後仍保留資料） */
  backup: BackupConfig;
  maxUploadBytes: number;
  /** 伺服器端寫入的最大教材段落數，避免超大文件拖垮服務 */
  maxBlocksPerDocument: number;
  /** 啟用 GCS 鏡像時，本機 /tmp DBQ 圖片快取上限（bytes）；0 代表不設限 */
  dbqAssetCacheMaxBytes: number;
}

export interface EssayConfig {
  /**
   * 允許使用 DSE 論述題自學功能的班別（例如 `4A,4B,5A,6A`）。
   * 空陣列代表預設開放予名冊內全部中四至中六（4/5/6 年級）學生。
   */
  allowedClasses: string[];
}

/**
 * AI 用量上限設定。
 *
 * 每次 AI 出題及每次 AI 批改都會在**呼叫模型之前**同步寫入一筆用量記錄，
 * 因此上限是以「已保留的用量」計算：同一時間的並行請求不會因為同時通過檢查而超額
 * （單一程序 + 同步 SQLite 寫入，檢查與保留之間不會被其他請求插入）。
 *
 * 預設值為保守的防濫用上限，**並非**平台擁有者核准的預算；真正的成本上限
 * 仍須由擁有者按實際用量及預算決定（見 README「AI 用量上限」）。
 */
export interface AiLimitConfig {
  /** 是否啟用（設 false 只作記錄，不拒絕請求） */
  enabled: boolean;
  /** 統計用的時間窗（分鐘） */
  windowMinutes: number;
  /** 每位學習者在時間窗內最多可觸發的 AI 出題次數 */
  generationsPerLearner: number;
  /** 每位學習者在時間窗內最多可觸發的 AI 批改次數 */
  gradingsPerLearner: number;
  /** 所有使用者合計在時間窗內最多可觸發的 AI 出題次數 */
  generationsGlobal: number;
  /** 所有使用者合計在時間窗內最多可觸發的 AI 批改次數 */
  gradingsGlobal: number;
  /** 每位高中學習者在時間窗內最多可觸發的論述自學回饋次數 */
  essayFeedbackPerLearner: number;
  /** 所有高中使用者合計在時間窗內最多可觸發的論述自學回饋次數 */
  essayFeedbackGlobal: number;
}

/** 學生登入（學校 Google Workspace 帳戶）設定 */
export interface AuthConfig {  /** 是否已具備啟用登入所需的憑證 */
  enabled: boolean;
  /** 未登入時可否使用學生功能（true = 必須登入才可使用練習功能） */
  requireSignIn: boolean;
  googleClientId: string | null;
  googleClientSecret: string | null;
  /** 工作階段 cookie 的簽署密鑰；未設定時會使用 data/ 內的隨機密鑰檔 */
  secret: string | null;
  /** OAuth 重新導向 URI；未設定時依請求的來源網址自動產生 */
  redirectUri: string | null;
  /**
   * 工作階段有效期（小時）。
   * 這是「名冊移除」後仍可繼續使用的最長時間：名冊成員只在登入時核對，
   * 之後由 cookie 證明身分；角色及名單變更則會即時重新判定（見 revalidateSessionUser）。
   * 預設 720 小時（30 天）；學校如要縮短撤銷窗口可調低（例如 8 小時）。
   */
  sessionTtlHours: number;
  /** 校內網域（完整標籤比對，例如 pochiu.edu.hk） */
  schoolDomains: string[];
  /** 一律視為教師的電郵（供教師使用非校內網域帳戶時使用） */
  teacherEmails: string[];
  /** 一律視為管理員的電郵（管理員擁有教師的全部功能，另可管理教材及系統設定） */
  adminEmails: string[];
  /**
   * 校內網域但學號形式（s + 7 位數字）不符，且不在 AUTH_TEACHER_EMAILS／
   * AUTH_ADMIN_EMAILS 及學生名冊內的帳戶，**實際生效**的身分。
   *
   * Sprint 6 起固定為 `"student"`：**網域本身不再授予教職員權限**。
   *
   * 原因：舊行為（校內非學號形式一律視為教師）是 fail-open 的。只要有任何學生的帳戶
   * 是別名（例如 `chan.tai.ming@pochiu.edu.hk`）又不在學生名冊內，該學生就會取得
   * 教師權限，可讀取**全部**學生的練習記錄。這個風險無法用「請小心」解決，因此改為
   * 只有明確列在 `AUTH_TEACHER_EMAILS` 的帳戶才可取得教師權限。
   *
   * `AUTH_IN_DOMAIN_ROLE` 及 `AUTH_ALLOW_LEGACY_IN_DOMAIN_TEACHER` 仍然會被讀取，
   * 但**只用於產生 error 級設定警示**（見 config-diagnostics.ts），不再影響角色判定。
   */
  inDomainRole: "student";
  /** 舊政策變數仍被設定（僅用於提示，已不影響角色判定） */
  legacyInDomainTeacherConfigured: boolean;
  /**
   * 教師權限來源（Sprint 7.2）：
   *
   *   - `allowlist`（預設）：只有 `AUTH_TEACHER_EMAILS` 內的帳戶是教師。
   *   - `school-domain`：**擁有者授權的暫時政策**——`AUTH_STAFF_DOMAINS` 所列校內網域中，
   *     已通過 Google 驗證、且**不是**學號形式（`^s[0-9]+$`）的帳戶可取得教師權限，
   *     令全校教職員都能使用教師介面，毋須逐一列出。
   *
   * 這**不是**最小權限政策：教師介面可讀取全部學生的練習記錄，並可覆核及發布題目。
   * 停用方式：把 `AUTH_STAFF_ACCESS_POLICY` 設回 `allowlist`（或移除該變數），並以
   * `AUTH_TEACHER_EMAILS` 明確列出教師。
   *
   * 舊的 `AUTH_IN_DOMAIN_ROLE`／`AUTH_ALLOW_LEGACY_IN_DOMAIN_TEACHER` 已棄用且**完全無效**，
   * 只會產生 error 級設定警示，永不授予權限。
   */
  staffAccessPolicy: StaffAccessPolicy;
  /** 暫時政策允許的教職員網域（完整標籤比對，例如 `pochiu.edu.hk`） */
  staffDomains: string[];
}

/** 教師權限來源：明確名單，或擁有者授權的暫時「校內網域教職員」政策 */
export type StaffAccessPolicy = "allowlist" | "school-domain";

/**
 * 資料庫備份設定。
 *
 * Cloud Run 的容器檔案系統是暫時性的，因此把 SQLite 資料庫（以內建的
 * `db.backup()` 產生一致快照）定期上傳到 Cloud Storage，並在啟動時還原。
 * 這讓題庫、教材段落及學生練習記錄可以跨重新部署保留，且完全在 Google Cloud 內。
 */
export interface BackupConfig {
  /** 是否啟用（設定了 BACKUP_BUCKET 即啟用） */
  enabled: boolean;
  /** Cloud Storage bucket 名稱（不含 gs:// 前綴） */
  bucket: string | null;
  /** bucket 內的物件前置路徑 */
  prefix: string;
    /** 備份間隔（秒）；0 = 不設間隔 */
  intervalSeconds: number;
    /**
     * 偵測到資料有變更時，兩次備份之間的最短間隔（秒）。
     * 令使用期間的資料遺失窗口縮短，同時避免每個請求都備份。
     */
    minSpacingSeconds: number;
  /** 啟動時是否由 Cloud Storage 還原資料庫 */
  restoreOnStart: boolean;
  /** 還原時以雲端版本為準（即使本機已有資料庫）；預設只在本機沒有資料庫時還原 */
  preferCloud: boolean;
}

export type RosterSource = "none" | "csv" | "file" | "sheets-api";
/**
 * 學生名冊設定（Google Sheet 內的班別、學號、姓名及電郵）。
 *
 * 名冊只是「誰可以使用本網站」的白名單／補充資料來源：
 *   1. 學生仍然以學校 Google Workspace 帳戶登入（不在此儲存任何密碼）。
 *   2. 名冊內的學生會取得班別及學號，方便教師核對。
 *   3. enforce = true 時，名冊以外的學生帳戶不可登入。
 */
export interface RosterConfig {
  /** 是否啟用名冊（未設定任何來源時自動為 false） */
  enabled: boolean;
  /** 名冊以外的學生可否登入（false = 拒絕） */
  enforce: boolean;
  source: RosterSource;
  /** Google Sheet 檔案 ID（source = sheets-api 時必須） */
  spreadsheetId: string | null;
  /** 工作表名稱（CSV 匯出或 sheets-api 預設範圍都會用到；null = 第一張工作表） */
  sheetName: string | null;
  /** sheets-api 讀取的 A1 範圍（未設定時由 sheetName 推導） */
  range: string | null;
  /** CSV 網址（例如 Google Sheet「發布到網絡」或 gviz CSV 匯出網址） */
  csvUrl: string | null;
  /** 本機 CSV 檔案路徑（離線或測試用） */
  filePath: string | null;
  /** 服務帳戶 JSON（可直接放內容，或放檔案路徑）；未設定時會嘗試 GOOGLE_APPLICATION_CREDENTIALS */
  serviceAccountJson: string | null;
  /** 名冊快取時間（秒） */
  cacheTtlSeconds: number;
  /** 名冊來源暫時無法讀取時是否仍允許登入（預設 false：拒絕，避免未授權帳戶進入） */
  failOpen: boolean;
  /**
   * 只開放指定班別（例如 1,2,3,4,5,6 代表中一至中六）。
   * classPrefixes 以「開頭」比對（1 會接受 1A、1B、1C、1D）；classes 以完全相等比對。
   * 兩者皆為空時不設限。
   */
  scope: {
    classPrefixes: string[];
    classes: string[];
  };  /** 欄位名稱覆寫（未設定時自動偵測常見中文／英文欄名） */
  columns: {
    email: string | null;
    studentNumber: string | null;
    className: string | null;
    name: string | null;
  };
}

/** AUTH_SECRET（工作階段 cookie 的簽署密鑰）要求的最短長度 */
export const MIN_AUTH_SECRET_LENGTH = 32;

const DEFAULT_TIMEOUT_MS = 45_000;
/** 學生帳號所屬的預設校內網域（保良局蔡繼有中學） */
const DEFAULT_SCHOOL_DOMAIN = "pochiu.edu.hk";
const DEFAULT_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const DEFAULT_MAX_BLOCKS = 4_000;
const DEFAULT_DBQ_ASSET_CACHE_MAX_BYTES = 256 * 1024 * 1024;
const DEFAULT_OCR_IMAGE_TIMEOUT_MS = 60_000;
const DEFAULT_OCR_MAX_IMAGES = 150;
const DEFAULT_OCR_RUN_TIMEOUT_MS = 15 * 60 * 1000;

function readEnv(name: string): string | null {
  const value = process.env[name];
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = readEnv(name);
  if (raw === null) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** 讀取非負整數；0 為合法值（用於「不設間隔」這類設定） */
function readNonNegativeInt(name: string, fallback: number): number {
  const raw = readEnv(name);
  if (raw === null) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readBoolean(name: string, fallback: boolean): boolean {  const raw = readEnv(name);
  if (raw === null) return fallback;
  return ["1", "true", "yes", "on"].includes(raw.toLowerCase());
}

/**
 * 讀取「解釋未達標是否暫緩派發」的政策值。
 *
 * 空白或未設定 → `off`（維持現行行為）。無效值 → `off`，並由
 * `describeConfigIssues()` 產生 error 級警示，避免設定打錯字而靜默變成封鎖全部題目。
 */
function readExplanationHoldPolicy(): ExplanationHoldPolicy {
  const raw = readEnv("EXPLANATION_HOLD_POLICY");
  if (raw === null) return "off";
  const normalised = raw.toLowerCase();
  return (EXPLANATION_HOLD_POLICIES as readonly string[]).includes(normalised)
    ? (normalised as ExplanationHoldPolicy)
    : "off";
}

/**
 * 讀取「教材匯入後是否自動開放給學生」的政策值。
 *
 * 未設定或空白 → `lesson-content`（2026-10-21 擁有者指示：自動開放所有教材）。
 * 無效值 → `lesson-content` 會令學生看不到教材，因此無效值一律回 `lesson-content`
 * 以符合指示，並由 `describeConfigIssues()` 產生 warning 說明設定值不被識別。
 */
function readMaterialAutoOpenPolicy(): MaterialAutoOpenPolicy {
  const raw = readEnv("MATERIAL_AUTO_OPEN_POLICY");
  if (raw === null) return "lesson-content";
  const normalised = raw.toLowerCase();
  return (MATERIAL_AUTO_OPEN_POLICIES as readonly string[]).includes(normalised)
    ? (normalised as MaterialAutoOpenPolicy)
    : "lesson-content";
}

/** 讀取正整數；可設為 off／none／0 表示不使用（回傳 null） */function readOptionalPositiveInt(name: string, fallback: number | null): number | null {
  const raw = readEnv(name);
  if (raw === null) return fallback;
  if (["off", "none", "0", "false"].includes(raw.toLowerCase())) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** 讀取以逗號、分號、直線或空白分隔的清單，並移除重複及空白項目 */
function readList(name: string, fallback: string[] = []): string[] {
  const raw = readEnv(name);
  if (raw === null) return fallback;
  return [
    ...new Set(
      raw
        .split(/[,;|\s]+/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

function readProviderName(): LlmProviderName {
  const raw = (readEnv("LLM_PROVIDER") ?? "mock").toLowerCase();
  if (raw === "deepseek") {
    return "deepseek";
  }
  if (raw === "openai" || raw === "openai-compatible" || raw === "openai_compatible") {
    return "openai-compatible";
  }
  if (raw === "gemini" || raw === "google" || raw === "vertex") {
    return "gemini";
  }
  return "mock";
}

/**
 * LLM API key：DeepSeek 優先用 DEEPSEEK_API_KEY，Gemini 優先用 GEMINI_API_KEY，
 * 其餘相容 API 用 LLM_API_KEY；三者都可使用 LLM_API_KEY 作為通用後備。
 */
function readLlmApiKey(provider: LlmProviderName): string | null {
  if (provider === "deepseek") {
    return readEnv("DEEPSEEK_API_KEY") ?? readEnv("LLM_API_KEY");
  }
  if (provider === "gemini") {
    return readEnv("GEMINI_API_KEY") ?? readEnv("GOOGLE_API_KEY") ?? readEnv("LLM_API_KEY");
  }
  return readEnv("LLM_API_KEY");
}

const DEFAULT_BASE_URLS: Record<Exclude<LlmProviderName, "mock">, string> = {
  deepseek: "https://api.deepseek.com",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  "openai-compatible": "https://api.openai.com/v1",
};

const DEFAULT_MODELS: Record<Exclude<LlmProviderName, "mock">, string> = {
  deepseek: "deepseek-flash",
  gemini: "gemini-2.5-flash",
  "openai-compatible": "gpt-4o-mini",
};

const DEFAULT_VERTEX_VISION_MODEL = "gemini-3.8-flash";

function readVisionLlmConfig(primary: {
  provider: LlmProviderName;
  apiKey: string | null;
  baseUrl: string | null;
  model: string | null;
}): ServerConfig["visionLlm"] {
  if (primary.provider === "gemini" && primary.apiKey !== null) {
    return {
      configured: true,
      provider: "gemini",
      apiKey: primary.apiKey,
      baseUrl: primary.baseUrl,
      model: primary.model,
    };
  }
  if (primary.provider === "openai-compatible" && primary.apiKey !== null) {
    return {
      configured: true,
      provider: "openai-compatible",
      apiKey: primary.apiKey,
      baseUrl: primary.baseUrl,
      model: primary.model,
    };
  }

  const visionProvider = readEnv("VISION_LLM_PROVIDER")?.toLowerCase();
  const vertexProject = readEnv("VERTEX_PROJECT_ID") ?? readEnv("GOOGLE_CLOUD_PROJECT");
  if (visionProvider === "vertex" || vertexProject !== null) {
    const project = vertexProject;
    const location = readEnv("VERTEX_LOCATION") ?? "global";
    const host =
      location === "global"
        ? "https://aiplatform.googleapis.com"
        : `https://${location}-aiplatform.googleapis.com`;
    const baseUrl = project
      ? `${host}/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google`
      : null;
    const model = readEnv("VISION_LLM_MODEL") ?? DEFAULT_VERTEX_VISION_MODEL;
    return {
      configured: Boolean(project && baseUrl),
      provider: "vertex-gemini",
      apiKey: null,
      baseUrl,
      model,
    };
  }

  const geminiSidecarKey = readEnv("GEMINI_API_KEY");
  if (geminiSidecarKey !== null) {
    return {
      configured: true,
      provider: "gemini",
      apiKey: geminiSidecarKey,
      baseUrl: readEnv("VISION_LLM_BASE_URL") ?? DEFAULT_BASE_URLS.gemini,
      model: readEnv("VISION_LLM_MODEL") ?? DEFAULT_VERTEX_VISION_MODEL,
    };
  }

  return {
    configured: false,
    provider: "none",
    apiKey: null,
    baseUrl: null,
    model: null,
  };
}

/** 未有設定時，DeepSeek 單次回應的 token 上限（充足而不會浪費；可用 LLM_MAX_TOKENS 調整） */
const DEFAULT_MAX_TOKENS = 8_192;

/**
 * 思考模式設定（DeepSeek 的思考模式預設為開啟且強度為 high）。
 *
 * 出題屬於「按提供的教材段落作結構化生成」，毋須思維鏈，因此 DeepSeek 預設關閉思考模式，
 * 可大幅減少延遲與輸出費用；如要改用思考模式可設 LLM_THINKING=enabled。
 * 其他 provider 未設定時不傳送此參數（避免不相容的參數導致 API 錯誤）。
 */
function readThinkingMode(provider: LlmProviderName): "enabled" | "disabled" | null {
  const raw = readEnv("LLM_THINKING")?.toLowerCase();
  if (raw === undefined || raw === null || raw === "default") {
    return provider === "deepseek" ? "disabled" : null;
  }
  if (["enabled", "on", "true"].includes(raw)) return "enabled";
  if (["disabled", "off", "false", "none"].includes(raw)) return "disabled";
  return provider === "deepseek" ? "disabled" : null;
}

/**
 * OCR provider 的預設值：
 * 已設定 Google Cloud Vision key → google-vision；否則使用本機 tesseract OCR。
 * 可用 OCR_PROVIDER=none 完全關閉。
 */
function readOcrProviderName(): OcrProviderName {
  const raw = readEnv("OCR_PROVIDER")?.toLowerCase();
  if (raw === "none" || raw === "off" || raw === "disabled") return "none";
  if (raw === "google" || raw === "google-vision" || raw === "vision") return "google-vision";
  if (raw === "tesseract" || raw === "local") return "tesseract";
  const hasVisionKey = readEnv("OCR_API_KEY") !== null;
  return hasVisionKey ? "google-vision" : "tesseract";
}

/**
 * 舊的「校內網域 = 教師」政策是否仍被設定。
 *
 * Sprint 6 起**不再影響角色判定**（只用於提示）。保留讀取是為了讓曾經設定過的部署
 * 得到明確的 error 級警示，而不是靜默地令教師失去權限而無人察覺。
 */
function readLegacyInDomainTeacherConfigured(): boolean {
  const raw = readEnv("AUTH_IN_DOMAIN_ROLE")?.toLowerCase();
  const legacyFlag = readBoolean("AUTH_ALLOW_LEGACY_IN_DOMAIN_TEACHER", false);
  return raw === "teacher" || raw === "staff" || legacyFlag;
}

/**
 * 教師權限來源（Sprint 7.2）。
 *
 * 預設 `allowlist`（fail-closed）。只有明確設定 `AUTH_STAFF_ACCESS_POLICY=school-domain`
 * 才會啟用擁有者授權的暫時政策；其他值（包括拼錯）一律當作 `allowlist`，
 * 並由設定診斷提出警示，避免「以為已啟用」或意外擴權。
 */
function readStaffAccessPolicy(): StaffAccessPolicy {
  const raw = (readEnv("AUTH_STAFF_ACCESS_POLICY") ?? "").trim().toLowerCase();
  if (raw === "school-domain") return "school-domain";
  return "allowlist";
}

/**
 * AI 用量上限。預設為保守的防濫用值（並非擁有者核准的預算）。
 * 未設定時使用這些值；設為 0 代表不設限（不建議，只供本機測試）。
 */
function readAiLimits(): AiLimitConfig {
  return {
    enabled: readBoolean("AI_LIMITS_ENABLED", true),
    windowMinutes: readPositiveInt("AI_LIMIT_WINDOW_MINUTES", 60),
    generationsPerLearner: readNonNegativeInt("AI_GENERATIONS_PER_LEARNER", 30),
    gradingsPerLearner: readNonNegativeInt("AI_GRADINGS_PER_LEARNER", 300),
    generationsGlobal: readNonNegativeInt("AI_GENERATIONS_GLOBAL", 600),
    gradingsGlobal: readNonNegativeInt("AI_GRADINGS_GLOBAL", 3000),
    essayFeedbackPerLearner: readNonNegativeInt("AI_ESSAY_FEEDBACK_PER_LEARNER", 12),
    essayFeedbackGlobal: readNonNegativeInt("AI_ESSAY_FEEDBACK_GLOBAL", 240),
  };
}

/** 讀取名冊來源：未指定時依已提供的設定自動判斷 */
function readRosterSource(hasSheet: boolean, hasCsv: boolean, hasFile: boolean): RosterSource {
  const raw = readEnv("STUDENT_ROSTER_SOURCE")?.toLowerCase();
  if (raw === "none" || raw === "off" || raw === "disabled") return "none";
  if (raw === "csv" || raw === "sheet-csv" || raw === "published-csv") return "csv";
  if (raw === "file" || raw === "local" || raw === "csv-file") return "file";
  if (raw === "sheets-api" || raw === "api" || raw === "google-sheets") return "sheets-api";
  if (hasCsv) return "csv";
  if (hasSheet) return "sheets-api";
  if (hasFile) return "file";
  return "none";
}

function readRosterConfig(): RosterConfig {  const csvUrl = readEnv("STUDENT_ROSTER_CSV_URL");
  const filePath = readEnv("STUDENT_ROSTER_FILE");
  const spreadsheetId = readEnv("STUDENT_ROSTER_SHEET_ID");
  const source = readRosterSource(spreadsheetId !== null, csvUrl !== null, filePath !== null);
  const enabled = source === "none" ? false : readBoolean("STUDENT_ROSTER_ENABLED", true);

  return {
    enabled,
    enforce: readBoolean("STUDENT_ROSTER_ENFORCE", enabled),
    source,
    spreadsheetId,
    sheetName: readEnv("STUDENT_ROSTER_SHEET_NAME"),
    range: readEnv("STUDENT_ROSTER_RANGE"),
    csvUrl,
    filePath,
    serviceAccountJson:
      readEnv("STUDENT_ROSTER_SERVICE_ACCOUNT_JSON") ?? readEnv("GOOGLE_APPLICATION_CREDENTIALS"),
    cacheTtlSeconds: readPositiveInt("STUDENT_ROSTER_CACHE_TTL_SECONDS", 600),
    failOpen: readBoolean("STUDENT_ROSTER_FAIL_OPEN", false),
    scope: {
      classPrefixes: readList("STUDENT_ROSTER_CLASS_PREFIXES"),
      classes: readList("STUDENT_ROSTER_CLASSES"),
    },
    columns: {
      email: readEnv("STUDENT_ROSTER_COLUMN_EMAIL"),
      studentNumber: readEnv("STUDENT_ROSTER_COLUMN_STUDENT_NUMBER"),
      className: readEnv("STUDENT_ROSTER_COLUMN_CLASS"),
      name: readEnv("STUDENT_ROSTER_COLUMN_NAME"),
    },
  };
}

/** 讀取資料庫備份設定：未設定 BACKUP_BUCKET 時不啟用 */
function readBackupConfig(): BackupConfig {
  const bucket = readEnv("BACKUP_BUCKET")?.replace(/^gs:\/\//, "").replace(/\/+$/, "") ?? null;
  const rawPrefix = readEnv("BACKUP_PREFIX") ?? "history";
  return {
    enabled: bucket !== null && readBoolean("BACKUP_ENABLED", true),
    bucket,
    prefix: rawPrefix.replace(/^\/+|\/+$/g, ""),
    // 0 = 不設間隔（只在啟動及關機時備份；用於除錯或極低流量情境）
    intervalSeconds: readNonNegativeInt("BACKUP_INTERVAL_SECONDS", 300),
    minSpacingSeconds: readNonNegativeInt("BACKUP_MIN_SPACING_SECONDS", 60),
    restoreOnStart: readBoolean("BACKUP_RESTORE_ON_START", true),
    preferCloud: readBoolean("BACKUP_PREFER_CLOUD", false),
  };
}

/**
 * 讀取外網補充策略（`TUTOR_WEB_MODE`）。
 *
 * 未設定時：關閉 → `off`；已開啟 → `not-covered-only`（教材命中就不抓網，見
 * `TUTOR_WEB_MODES` 的說明）。無效值回退到上述預設，並由 `describeConfigIssues()`
 * 產生 warning，避免打錯字而靜默改變行為。
 */
function readTutorWebMode(enabled: boolean): TutorWebMode {
  const fallback: TutorWebMode = enabled ? "not-covered-only" : "off";
  const raw = readEnv("TUTOR_WEB_MODE");
  if (raw === null) return fallback;
  const value = raw.trim().toLowerCase();
  if ((TUTOR_WEB_MODES as readonly string[]).includes(value)) return value as TutorWebMode;
  return fallback;
}

/**
 * 讀取學伴「白名單網頁補充」設定。
 *
 * **預設整項關閉**（`TUTOR_WEB_SUPPLEMENT_ENABLED` 未設定即 false）：關閉時學伴
 * 不會發出任何外網請求，行為與加入此功能前一致。
 *
 * - `TUTOR_WEB_ALLOWLIST`：逗號分隔 host（不含協議）。未設定時使用程式碼內的預設
 *   白名單；設定後**完全取代**預設值（不是追加），方便科組逐項收窄範圍。
 * - `maxSources`／`maxCharsPerSource` 有硬上限：即使環境變數寫成很大的數字，
 *   也不會令提示詞被外網內容淹沒（見 services/tutor-web-supplement.ts）。
 * - `TUTOR_WEB_BLOCKED_TOPICS`：命中即不做外網（敏感課題由科組自行增設）。
 * - `TUTOR_WEB_TOPIC_ALLOWLIST`：非空時只對列出的課題做外網（正面清單，較窄）。
 * - `TUTOR_WEB_BUDGET_MS`：搜尋＋抓取的整體預算（預設 1.5 秒、硬上限 2 秒）；
 *   超時即放棄外網，令主回答首字不會被外網拖慢。
 * - `TUTOR_WEB_SEARCH_ENDPOINT`（自訂代理）與 `TUTOR_WEB_SEARCH_PROVIDER`
 *   （第三方搜尋 API 薄包裝）**二選一**，端點優先；兩者皆空＝不做搜尋。
 *   ⚠️ 使用第三方 provider 即代表**學生提問會送到該第三方**，屬擁有者決定。
 */
function readWebSupplementConfig(): TutorWebSupplementConfig {
  const enabled = readBoolean("TUTOR_WEB_SUPPLEMENT_ENABLED", false);
  const rawAllowlist = readEnv("TUTOR_WEB_ALLOWLIST");
  const allowlist =
    rawAllowlist === null
      ? normalizeTutorWebAllowlist(DEFAULT_TUTOR_WEB_ALLOWLIST)
      : normalizeTutorWebAllowlist(rawAllowlist.split(/[,;|\s]+/));
  const configuredHints = readList("TUTOR_WEB_SEARCH_SITE_HINTS");
  /**
   * 未設定 `TUTOR_WEB_SEARCH_SITE_HINTS` 時，以白名單首 4 個 host 作提示。
   *
   * 原因（2026-11-06 以真實 API 核對）：第三方搜尋引擎對中文提問會回傳大量共筆百科／
   * 內容農場，全部被白名單丟棄，結果恒為「沒有外部參考」。加上少量 `site:` 後，
   * 中文提問也能命中已核准網站。只用 4 個是為 DeepSeek 的 128 字符查詢上限預留空間。
   */
  const siteHints = configuredHints.length > 0 ? configuredHints : allowlist.slice(0, 4);
  /**
   * 主要搜尋來源（2026-11-06 擁有者決定）：**預設 Brave**。
   *
   * Google Programmable Search 分支已移除（學校 Workspace 停用該服務，無法建立 cx；
   * 且 Custom Search JSON API 已於 2027-01-01 停止）。未設定時直接用 Brave；
   * 沒有 Brave key 時不會有主要來源，會由後備 DeepSeek 接手。
   */
  const providerName = parseTutorWebSearchProvider(readEnv("TUTOR_WEB_SEARCH_PROVIDER")) ?? "brave";
  /**
   * 後備搜尋來源（2026-11-06 擁有者決定：Brave → DeepSeek）。
   *
   * 未設定 `TUTOR_WEB_SEARCH_FALLBACK_PROVIDER` 而主要來源是 Brave 時，預設使用
   * DeepSeek：平台已為學伴設定 DeepSeek API key，因此「Brave 未接好、免費額度用完或
   * 被限流（401／402／403／429）」時仍會有外部參考，不需要額外申請憑證。
   * 設為 `none` 可明確關閉後備。
   */
  const rawFallback = readEnv("TUTOR_WEB_SEARCH_FALLBACK_PROVIDER");
  const fallbackName =
    rawFallback === null
      ? providerName === "brave"
        ? "deepseek"
        : null
      : parseTutorWebSearchProvider(rawFallback);

  const provider = {
    provider: providerName,
    apiKey: readEnv("TUTOR_WEB_SEARCH_API_KEY"),
    siteHints,
    baseUrl: readEnv("TUTOR_WEB_SEARCH_BASE_URL"),
    fallback:
      fallbackName === null
        ? null
        : {
            provider: fallbackName,
            apiKey:
              readEnv("TUTOR_WEB_SEARCH_FALLBACK_API_KEY") ??
              (fallbackName === "deepseek" ? readLlmApiKey("deepseek") : null),
            siteHints,
            baseUrl: readEnv("TUTOR_WEB_SEARCH_FALLBACK_BASE_URL"),
            fallback: null,
          },
  };
  return {
    enabled,
    mode: readTutorWebMode(enabled),
    allowlist,
    topicAllowlist: readList("TUTOR_WEB_TOPIC_ALLOWLIST"),
    maxSources: Math.min(readPositiveInt("TUTOR_WEB_MAX_SOURCES", 2), 5),
    maxCharsPerSource: Math.min(readPositiveInt("TUTOR_WEB_MAX_CHARS_PER_SOURCE", 600), 2_000),
    fetchTimeoutMs: readPositiveInt("TUTOR_WEB_FETCH_TIMEOUT_MS", 4_000),
    budgetMs: Math.min(
      readPositiveInt("TUTOR_WEB_BUDGET_MS", TUTOR_WEB_DEFAULT_BUDGET_MS),
      TUTOR_WEB_MAX_BUDGET_MS,
    ),
    blockedTopicIds: readList("TUTOR_WEB_BLOCKED_TOPICS"),
    searchEndpoint: readEnv("TUTOR_WEB_SEARCH_ENDPOINT"),
    provider,
  };
}

/**
 * 讀取學伴「語意改寫」設定（2026-11-02 擁有者決定：**預設開啟**）。
 *
 * 只在字詞檢索已確定找不到教材（`not-covered`）時才呼叫模型，把學生用語改寫成
 * 教材用語並重試檢索；正常提問零額外請求、零額外延遲。
 *
 * - `TUTOR_QUERY_EXPANSION_ENABLED`（預設 true）：設為 false 即完全回退舊行為。
 * - `TUTOR_QUERY_EXPANSION_BUDGET_MS`（預設 2.5 秒、硬上限 5 秒）：逾時即放棄改寫，
 *   令主回答首字不會被改寫拖慢。
 * - `TUTOR_QUERY_EXPANSION_MAX_TERMS`（預設 6、硬上限 10）：拆詞過多會令無關段落命中。
 */
function readTutorQueryExpansionConfig(): TutorQueryExpansionConfig {
  return {
    enabled: readBoolean("TUTOR_QUERY_EXPANSION_ENABLED", true),
    budgetMs: Math.min(
      readPositiveInt("TUTOR_QUERY_EXPANSION_BUDGET_MS", TUTOR_EXPANSION_DEFAULT_BUDGET_MS),
      TUTOR_EXPANSION_MAX_BUDGET_MS,
    ),
    maxTerms: Math.min(
      readPositiveInt("TUTOR_QUERY_EXPANSION_MAX_TERMS", 6),
      TUTOR_EXPANSION_HARD_MAX_TERMS,
    ),
  };
}

export function getServerConfig(): ServerConfig {
  const projectRoot = process.cwd();
  const provider = readProviderName();
  const legacyInDomainTeacherConfigured = readLegacyInDomainTeacherConfigured();

  const apiKey = readLlmApiKey(provider);

  const baseUrl =
    provider === "mock"
      ? null
      : (readEnv("LLM_BASE_URL") ?? DEFAULT_BASE_URLS[provider]);

  const model =
    provider === "mock" ? null : (readEnv("LLM_MODEL") ?? DEFAULT_MODELS[provider]);

  const ocrProvider = readOcrProviderName();
  const ocrApiKey = readEnv("OCR_API_KEY");

  const googleClientId = readEnv("GOOGLE_CLIENT_ID");
  const googleClientSecret = readEnv("GOOGLE_CLIENT_SECRET");

  return {
    databasePath: resolveDatabasePath(),
    uploadsDir: readEnv("APP_UPLOADS_DIR") ?? path.join(projectRoot, "data", "uploads"),
    materialsDir: readEnv("APP_MATERIALS_DIR") ?? path.join(projectRoot, "materials"),
    storage: {
      provider: readEnv("STORAGE_PROVIDER")?.toLowerCase() === "gcs" ? "gcs" : "local",
      gcsBucket: readEnv("GCS_BUCKET"),
    },
    llm: {
      provider,
      configured: provider === "mock" ? false : apiKey !== null,
      apiKey,
      baseUrl,
      model,
      requestTimeoutMs: readPositiveInt("LLM_TIMEOUT_MS", DEFAULT_TIMEOUT_MS),
      allowMockFallback: readBoolean("LLM_ALLOW_MOCK_FALLBACK", true),
      maxTokens:
        provider === "mock"
          ? null
          : readOptionalPositiveInt(
              "LLM_MAX_TOKENS",
              provider === "deepseek" ? DEFAULT_MAX_TOKENS : null,
            ),
      thinking: provider === "mock" ? null : readThinkingMode(provider),
      reasoningEffort: readEnv("LLM_REASONING_EFFORT"),
      emptyContentRetries: readPositiveInt("LLM_EMPTY_RETRIES", 1),
      gradingEnabled: provider !== "mock" && readBoolean("LLM_GRADING_ENABLED", true),
    },
    visionLlm: readVisionLlmConfig({ provider, apiKey, baseUrl, model }),
    roster: readRosterConfig(),
    auth: {
      enabled: googleClientId !== null && googleClientSecret !== null,
      requireSignIn: readBoolean("AUTH_REQUIRE_SIGN_IN", true),
      googleClientId,
      googleClientSecret,
      secret: readEnv("AUTH_SECRET"),
      redirectUri: readEnv("AUTH_REDIRECT_URI"),
      sessionTtlHours: readPositiveInt("AUTH_SESSION_TTL_HOURS", 720),
      schoolDomains: readList("AUTH_SCHOOL_DOMAINS", [DEFAULT_SCHOOL_DOMAIN]),
      teacherEmails: readList("AUTH_TEACHER_EMAILS"),
      adminEmails: readList("AUTH_ADMIN_EMAILS"),
      inDomainRole: "student",
      legacyInDomainTeacherConfigured,
      staffAccessPolicy: readStaffAccessPolicy(),
      staffDomains: readList("AUTH_STAFF_DOMAINS"),
    },
    ocr: {
      provider: ocrProvider === "google-vision" && ocrApiKey === null ? "tesseract" : ocrProvider,
      languages: readEnv("OCR_LANGUAGES") ?? "chi_tra",
      cachePath: readEnv("OCR_CACHE_PATH") ?? path.join(projectRoot, "data", "ocr-cache"),
      langPath: readEnv("OCR_LANG_PATH"),
      pageSegMode: readEnv("OCR_PAGE_SEG_MODE") ?? "11",
      minChars: readPositiveInt("OCR_MIN_CHARS", 8),
      minConfidence: readBoolean("OCR_SKIP_LOW_CONFIDENCE", true) ? 0.3 : 0,
      apiKey: ocrApiKey,
      baseUrl: readEnv("OCR_BASE_URL") ?? "https://vision.googleapis.com/v1",
      imageTimeoutMs: readPositiveInt("OCR_IMAGE_TIMEOUT_MS", DEFAULT_OCR_IMAGE_TIMEOUT_MS),
      maxImagesPerRun: readPositiveInt("OCR_MAX_IMAGES", DEFAULT_OCR_MAX_IMAGES),
      runTimeoutMs: readPositiveInt("OCR_RUN_TIMEOUT_MS", DEFAULT_OCR_RUN_TIMEOUT_MS),
    },
    // 預設值：本機示範為 true（方便試用），正式環境為 false。
    // 這一項只影響**未經任何驗證**的本地示範題目，且正式環境不會生效
    // （見 publishAutoGeneratedQuestion）；通過自動品質驗證的題目另有開關
    // （autoPublishValidatedQuestions），與此無關。
    autoPublishMockQuestions: readBoolean(
      "DEMO_AUTO_PUBLISH_QUESTIONS",
      process.env.NODE_ENV !== "production",
    ),
    // 預設值：正式環境為 false（fail-closed），避免未經獨立驗證的 AI 題目自動發布；
    // 本機／測試環境保留 true（或可由環境變數明確覆寫）。
    autoPublishValidatedQuestions: readBoolean(
      "AUTO_PUBLISH_VALIDATED_QUESTIONS",
      process.env.NODE_ENV !== "production",
    ),
    // 解釋未達標是否暫緩派發（產品政策，預設 off = 維持現行行為）。
    // 不合法或空白一律回退 off（fail-open 於「維持現狀」而不是意外封鎖全部題目），
    // 並由 describeConfigIssues() 產生 error 級設定警示。
    explanationHoldPolicy: readExplanationHoldPolicy(),
    materialAutoOpenPolicy: readMaterialAutoOpenPolicy(),
    webSupplement: readWebSupplementConfig(),
    tutorQueryExpansion: readTutorQueryExpansionConfig(),
    aiLimits: readAiLimits(),
    essay: {
      allowedClasses: readList("ESSAY_ALLOWED_CLASSES"),
    },
    backup: readBackupConfig(),
    maxUploadBytes: readPositiveInt("APP_MAX_UPLOAD_BYTES", DEFAULT_MAX_UPLOAD_BYTES),
    maxBlocksPerDocument: readPositiveInt("APP_MAX_BLOCKS", DEFAULT_MAX_BLOCKS),
    dbqAssetCacheMaxBytes: readNonNegativeInt(
      "DBQ_ASSET_CACHE_MAX_BYTES",
      DEFAULT_DBQ_ASSET_CACHE_MAX_BYTES,
    ),
  };
}

/** 目前使用的 LLM provider 是否為本地示範模式 */
export function isDemoLlmMode(config: ServerConfig): boolean {
  return config.llm.provider === "mock" || !config.llm.configured;
}

export class ProductionDatabasePathRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductionDatabasePathRequiredError";
  }
}

/**
 * 解析資料庫路徑，並明確區分 development / test / production / build 階段：
 * - production 執行期（非 `phase-production-build`）：必須顯式設定 `APP_DATABASE_PATH`，
 *   否則立即 fail-closed 拋出 `ProductionDatabasePathRequiredError`，不得靜默退回 `data/app.db`。
 * - `phase-production-build`（如 Dockerfile builder 階段）：容許未設定，避免阻斷映像檔建置。
 * - development / test：保留本機預設值（test 模式下仍由 `assertNotDefaultDatabaseInTest()` 阻擋讀寫開啟）。
 */
export function resolveDatabasePath(env: NodeJS.ProcessEnv = process.env): string {
  const configured = (env.APP_DATABASE_PATH ?? "").trim();
  if (configured.length > 0) return configured;

  const isProductionBuild = env.NEXT_PHASE === "phase-production-build";
  const isProdRuntime =
    (env.NODE_ENV === "production" || (env.K_SERVICE ?? "").trim().length > 0) &&
    !isProductionBuild;

  if (isProdRuntime) {
    throw new ProductionDatabasePathRequiredError(
      "正式環境必須明確設定 APP_DATABASE_PATH 環境變數；已 fail-closed 拒絕退回預設路徑 data/app.db。",
    );
  }
  return path.join(process.cwd(), "data", "app.db");
}

/**
 * 是否在正式環境執行（Cloud Run 或 `NODE_ENV=production`）。
 *
 * 用於 fail-closed 判斷：示範用途的便利功能（例如自動發布未覆核題目）在正式環境
 * 一律停用，即使環境變數被複製過來亦不會生效。
 */
export function isProductionRuntime(): boolean {
  if (process.env.NODE_ENV === "production") return true;
  return (process.env.K_SERVICE ?? "").trim().length > 0;
}

/**
 * 未啟用學校登入時，是否允許使用後台功能（教師端／管理員端）。
 *
 * **預設 fail-closed**：只要屬正式建置（`NODE_ENV=production`，包括 `npm run build`
 * 之後的 `next start`）或執行於 Cloud Run，就必須明確設定
 * `HISTORY_ALLOW_UNSAFE_DEMO_MODE=true` 才會開放後台。
 *
 * 舊行為只看 `K_SERVICE`，令任何**非 Cloud Run** 的正式部署（學校伺服器、其他雲端、
 * Docker）在忘記設定 Google 憑證時，把教師端及管理員端（教材、題目、學生練習記錄）
 * 完全開放給任何能連上網站的人。本機 `npm run dev` 不受影響。
 */
export function isUnsafeDemoModeAllowed(): boolean {
  if (!isProductionRuntime()) return true;
  return ["1", "true", "yes", "on"].includes(
    (process.env.HISTORY_ALLOW_UNSAFE_DEMO_MODE ?? "").trim().toLowerCase(),
  );
}

export const LLM_PROVIDER_LABELS: Record<LlmProviderName, string> = {
  mock: "本地示範生成（不需要 API key）",
  "openai-compatible": "AI 生成功能",
  deepseek: "AI 生成功能",
  gemini: "AI 生成功能",
};

export const OCR_PROVIDER_LABELS: Record<OcrProviderName, string> = {
  none: "已停用 OCR",
  tesseract: "本機 OCR（tesseract.js，不需要 API key）",
  "google-vision": "Google Cloud Vision OCR",
};
