/**
 * DBQ 權威／官方網站史料檢索與美國國會圖書館（Library of Congress）公有領域圖像匯入服務。
 *
 * 設計邊界：
 *   1. 文字史料補充：複用 `tutor-web-supplement.ts` 的白名單、防 SSRF、HTTPS 與封鎖課題規則；
 *      教師與學生出題皆可參考權威官網白名單短摘錄（於設定啟用時），並嚴格標明外部出處。
 *   2. 非文字圖像史料（照片／政治漫畫／海報／古地圖）：僅限**教師端**檢索美國國會圖書館
 *      （`loc.gov`）免金鑰公開館藏 JSON API，並由教師確認後經伺服器防 SSRF 檢查落盤至
 *      `dbq_assets` 與 `dbq_media_library`（預設 `verifiedForStudents = false`），學生端永不
 *      直接觸發外部圖片抓取或熱連第三方網站。
 */
import { lookup } from "node:dns/promises";

import type { DbqSourceType, DbqStage } from "@/lib/dbq-types";
import type { TutorWebSupplementStatus } from "@/lib/types";
import { getServerConfig } from "../config";
import { newId } from "../db/connection";
import { createDbqAssetRecord, createDbqMediaItem } from "../repositories/dbq";
import { resolveStorageProvider } from "../storage";
import { isBlockedWebAddress, isIpLiteralHost } from "./tutor-web-allowlist";
import {
  collectTutorWebSupplement,
  TUTOR_WEB_MAX_BUDGET_MS,
  type TutorWebPromptSource,
  type TutorWebSupplementConfig,
} from "./tutor-web-supplement";

const LOC_ALLOWED_HOSTS = ["loc.gov", "www.loc.gov", "tile.loc.gov", "cdn.loc.gov"] as const;
const LOC_FETCH_TIMEOUT_MS = 8_000;
const MAX_IMPORT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECT_HOPS = 3;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type LocImageCategory = "all" | "cartoon" | "poster" | "photo" | "map";

export interface LocImageCandidate {
  id: string;
  title: string;
  dateLabel: string;
  sourceUrl: string;
  imageUrl: string;
  rightsNote: string;
  description: string;
  suggestedSourceType: DbqSourceType;
}

export interface DbqWebTextResult {
  status: TutorWebSupplementStatus;
  sources: TutorWebPromptSource[];
}

export function isAllowedLocHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (!host || isIpLiteralHost(host)) return false;
  return LOC_ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

function extFromImageMime(mimeType: string): string {
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/gif") return ".gif";
  if (mimeType === "image/webp") return ".webp";
  return ".png";
}

function normalizeMimeType(rawHeader: string | null): string | null {
  if (!rawHeader) return null;
  const base = rawHeader.split(";")[0]?.trim().toLowerCase();
  if (!base) return null;
  if (base === "image/jpg") return "image/jpeg";
  return ALLOWED_IMAGE_MIME_TYPES.has(base) ? base : null;
}

async function assertSafeLocHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("無效的國會圖書館圖片網址。");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("只允許透過 HTTPS 匯入圖片。");
  }
  if (!isAllowedLocHost(parsed.hostname)) {
    throw new Error("只允許從美國國會圖書館官方網域（loc.gov）匯入圖片。");
  }

  let resolved: { address: string }[];
  try {
    resolved = await lookup(parsed.hostname, { all: true });
  } catch {
    throw new Error("未能解析目標網站位址。");
  }
  if (resolved.length === 0 || resolved.some((r) => isBlockedWebAddress(r.address))) {
    throw new Error("目標位址未通過安全網域檢查。");
  }
  return parsed;
}

async function readStreamWithLimit(
  response: Response,
  maxBytes: number,
): Promise<Buffer> {
  if (!response.body) {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error("圖片檔案超過 5 MB 上限。");
    }
    return Buffer.from(ab);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("圖片檔案超過 5 MB 上限。");
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks, total);
}

/**
 * 檢索白名單權威官網的文字摘錄作為 DBQ 出題參考（教師與學生皆可觸發）。
 * 若網站補充未啟用、無搜尋金鑰、課題受限或逾時，一律靜默降級回傳空陣列。
 */
export async function collectDbqWebTextSources(input: {
  topicTitle: string;
  customFocus?: string;
  topicId: string;
  configOverride?: TutorWebSupplementConfig;
}): Promise<DbqWebTextResult> {
  const config = input.configOverride ?? getServerConfig().webSupplement;
  if (!config.enabled || config.mode === "off") {
    return { status: "disabled", sources: [] };
  }

  const query = [input.topicTitle.replace(/^課題\d+：/, ""), input.customFocus?.trim() ?? ""]
    .filter(Boolean)
    .join(" ")
    .slice(0, 180);
  if (!query) return { status: "not-used", sources: [] };

  try {
    // 使用 mode: "always" + grounding: "not-covered"，確保即使已有校本教材亦能參考官網一手文字摘錄
    const result = await collectTutorWebSupplement({
      query,
      topicId: input.topicId,
      grounding: "not-covered",
      config: {
        ...config,
        mode: "always",
        maxSources: Math.min(config.maxSources, 3),
        budgetMs: TUTOR_WEB_MAX_BUDGET_MS,
        fetchTimeoutMs: Math.min(config.fetchTimeoutMs, TUTOR_WEB_MAX_BUDGET_MS),
      },
    });
    return {
      status: result.status,
      sources: result.promptSources,
    };
  } catch {
    return { status: "failed", sources: [] };
  }
}

function pickBestLocImageUrl(rawUrls: unknown): string | null {
  if (!Array.isArray(rawUrls)) return null;
  const candidates = rawUrls
    .filter((u): u is string => typeof u === "string")
    .map((u) => u.trim())
    .filter((u) => {
      try {
        const parsed = new URL(u);
        return parsed.protocol === "https:" && isAllowedLocHost(parsed.hostname);
      } catch {
        return false;
      }
    });
  if (candidates.length === 0) return null;

  // 優先挑選中等至高解析度版本（pct:50 / pct:100 / 800px / 1024px），避開 150px 或 pct:12.5 微縮圖
  const cleanUrl = (u: string) => u.split("#")[0] || u;
  const preferred = candidates.find((u) => /pct:(?:50|100)|800px|1024px/i.test(u));
  if (preferred) return cleanUrl(preferred);
  const full = candidates.find((u) => /\/full\/|service\/pnp/i.test(u) && !/pct:(?:6\.25|12\.5)/i.test(u));
  if (full) return cleanUrl(full);
  return cleanUrl(candidates[candidates.length - 1]);
}

function inferLocSourceType(
  title: string,
  subjects: string[],
  category?: string,
): DbqSourceType {
  if (category === "cartoon" || category === "poster" || category === "map" || category === "photo") {
    return category;
  }
  const combined = `${title} ${subjects.join(" ")}`.toLowerCase();
  if (/cartoon|caricature|satire|punch|漫畫|諷刺/.test(combined)) return "cartoon";
  if (/poster|propaganda|broadside|海報|宣傳/.test(combined)) return "poster";
  if (/map|atlas|cartograph|地圖/.test(combined)) return "map";
  return "photo";
}

function flattenText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean)
      .join("；");
  }
  return "";
}

/**
 * 純函式解析美國國會圖書館（loc.gov）JSON 搜尋回應，過濾無效網址與受限制資源。
 */
export function parseLocSearchPayload(
  payload: unknown,
  category?: LocImageCategory,
): LocImageCandidate[] {
  if (!payload || typeof payload !== "object") return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];

  const candidates: LocImageCandidate[] = [];
  for (const raw of results) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (item.access_restricted === true) continue;

    const imageUrl = pickBestLocImageUrl(item.image_url);
    if (!imageUrl) continue;

    const rawSourceUrl =
      typeof item.url === "string"
        ? item.url.trim()
        : typeof item.id === "string"
          ? item.id.trim()
          : "";
    if (!rawSourceUrl) continue;
    let sourceUrl: string;
    try {
      const parsedSource = new URL(rawSourceUrl);
      if (parsedSource.protocol !== "https:" || !isAllowedLocHost(parsedSource.hostname)) continue;
      sourceUrl = parsedSource.toString();
    } catch {
      continue;
    }

    const title = flattenText(item.title) || "Library of Congress 歷史圖像";
    const dateLabel = flattenText(item.date) || "年份不詳";
    const subjects = Array.isArray(item.subject)
      ? item.subject.filter((s): s is string => typeof s === "string")
      : [];
    const description = flattenText(item.description).slice(0, 260);
    const rightsRaw = flattenText(item.rights) || flattenText(item.rights_information);
    if (/restricted|copyright.*claimed|no permission/i.test(rightsRaw) && !/no known restrictions/i.test(rightsRaw)) {
      continue;
    }

    const rightsNote = rightsRaw || "Library of Congress 公開館藏（請教師核對教學用途及年份版權）";
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : sourceUrl;

    candidates.push({
      id,
      title: title.slice(0, 140),
      dateLabel: dateLabel.slice(0, 60),
      sourceUrl,
      imageUrl,
      rightsNote: rightsNote.slice(0, 160),
      description,
      suggestedSourceType: inferLocSourceType(title, subjects, category),
    });
  }
  return candidates;
}

/**
 * 搜尋美國國會圖書館（loc.gov）公開館藏歷史圖片／漫畫／海報／地圖（僅供教師端挑選）。
 */
export async function searchLocPublicDomainImages(input: {
  query: string;
  category?: LocImageCategory;
  limit?: number;
}): Promise<LocImageCandidate[]> {
  const cleanQuery = input.query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const categoryTerm =
    input.category === "cartoon"
      ? "political cartoon"
      : input.category === "poster"
        ? "poster"
        : input.category === "map"
          ? "map"
          : input.category === "photo"
            ? "photograph"
            : "";
  const fullQuery = [cleanQuery, categoryTerm].filter(Boolean).join(" ");
  const count = Math.min(Math.max(input.limit ?? 8, 1), 16);
  const url = `https://www.loc.gov/search/?q=${encodeURIComponent(fullQuery)}&fa=online-format:image&fo=json&c=${count}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOC_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        "user-agent": "PCCSS-History-Platform/1.0 (Educational DBQ Authoring)",
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`國會圖書館搜尋回應 HTTP ${response.status}`);
    }
    const payload = (await response.json()) as unknown;
    return parseLocSearchPayload(payload, input.category).slice(0, count);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 經防 SSRF 檢查後下載美國國會圖書館圖片至伺服器儲存層，建立 `dbq_assets` 與
 * `dbq_media_library` 記錄（預設 `verifiedForStudents = false`，待教師核實後方可予學生使用）。
 */
export async function importLocImageToDbqAsset(input: {
  stage: DbqStage;
  topicId: string;
  sourceType: DbqSourceType;
  title: string;
  provenance: string;
  yearLabel?: string;
  visualSummary?: string;
  sourceUrl: string;
  imageUrl: string;
  createdBy: string;
}) {
  let currentUrl = await assertSafeLocHttpsUrl(input.imageUrl);
  const sourceRef = await assertSafeLocHttpsUrl(input.sourceUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOC_FETCH_TIMEOUT_MS);
  let finalResponse: Response | null = null;

  try {
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
      const res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "user-agent": "PCCSS-History-Platform/1.0 (Educational DBQ Authoring)",
        },
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) throw new Error("圖片下載重新導向缺少目標位址。");
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await assertSafeLocHttpsUrl(nextUrl.toString());
        continue;
      }

      if (!res.ok) {
        throw new Error(`下載國會圖書館圖片失敗（HTTP ${res.status}）。`);
      }
      finalResponse = res;
      break;
    }

    if (!finalResponse) {
      throw new Error("圖片下載重新導向次數過多。");
    }

    const mimeType = normalizeMimeType(finalResponse.headers.get("content-type"));
    if (!mimeType) {
      throw new Error("遠端檔案不是支援的圖片格式（僅支援 PNG／JPG／WebP／GIF）。");
    }

    const bytes = await readStreamWithLimit(finalResponse, MAX_IMPORT_IMAGE_BYTES);
    if (bytes.length < 256) {
      throw new Error("下載到的圖片檔案過小或無效。");
    }

    const assetId = newId("dbqimg");
    const storageKey = `dbq-assets/${assetId}${extFromImageMime(mimeType)}`;
    const locator = await resolveStorageProvider().save(storageKey, bytes);

    createDbqAssetRecord({
      id: assetId,
      promptId: null,
      storageLocator: locator,
      mimeType,
      altText: input.title,
    });

    return createDbqMediaItem({
      stage: input.stage,
      topicId: input.topicId,
      sourceType: input.sourceType,
      title: input.title,
      provenance: input.provenance || "Library of Congress 公開館藏",
      yearLabel: input.yearLabel ?? "",
      visualSummary: input.visualSummary ?? "",
      assetId,
      sourceUrl: sourceRef.toString(),
      originType: "loc-public-domain",
      verifiedForStudents: false,
      createdBy: input.createdBy,
    });
  } finally {
    clearTimeout(timer);
  }
}
