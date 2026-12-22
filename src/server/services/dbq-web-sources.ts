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
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";

import type { DbqMediaItem, DbqSourceType, DbqStage } from "@/lib/dbq-types";
import type { TutorWebSupplementStatus } from "@/lib/types";
import { getServerConfig } from "../config";
import { newId } from "../db/connection";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  findDbqAssetBySha256,
  listDbqMediaDedupKeys,
} from "../repositories/dbq";
import { listCuratedVisualsForTopic } from "../seed/hkdse-historical-visuals";
import { resolveStorageProvider } from "../storage";
import { isBlockedWebAddress, isIpLiteralHost } from "./tutor-web-allowlist";
import {
  collectTutorWebSupplement,
  type TutorWebPromptSource,
  type TutorWebSupplementConfig,
} from "./tutor-web-supplement";

const DBQ_WEB_BUDGET_MS = 5_000;

const LOC_ALLOWED_HOSTS = ["loc.gov", "www.loc.gov", "tile.loc.gov", "cdn.loc.gov"] as const;
const WIKIMEDIA_ALLOWED_HOSTS = ["commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"] as const;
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
export type PublicDomainImageProvider = "loc" | "wikimedia";

export interface LocImageCandidate {
  id: string;
  title: string;
  dateLabel: string;
  sourceUrl: string;
  imageUrl: string;
  rightsNote: string;
  description: string;
  suggestedSourceType: DbqSourceType;
  provider?: PublicDomainImageProvider;
}

export interface PublicDomainImageCandidate extends LocImageCandidate {
  provider: PublicDomainImageProvider;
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

export function isAllowedWikimediaHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (!host || isIpLiteralHost(host)) return false;
  return WIKIMEDIA_ALLOWED_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

function isAllowedHostForProvider(
  hostname: string,
  provider: PublicDomainImageProvider,
): boolean {
  return provider === "wikimedia"
    ? isAllowedWikimediaHost(hostname)
    : isAllowedLocHost(hostname);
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

async function assertSafeProviderHttpsUrl(
  rawUrl: string,
  provider: PublicDomainImageProvider,
): Promise<URL> {
  const label = provider === "wikimedia" ? "Wikimedia Commons" : "美國國會圖書館";
  const domainHint = provider === "wikimedia" ? "wikimedia.org" : "loc.gov";
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`無效的${label}圖片網址。`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error("只允許透過 HTTPS 匯入圖片。");
  }
  if (!isAllowedHostForProvider(parsed.hostname, provider)) {
    throw new Error(`只允許從${label}官方網域（${domainHint}）匯入圖片。`);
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
      maxBudgetMs: DBQ_WEB_BUDGET_MS,
      config: {
        ...config,
        mode: "always",
        maxSources: Math.min(config.maxSources, 3),
        budgetMs: DBQ_WEB_BUDGET_MS,
        fetchTimeoutMs: 4_500,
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
      provider: "loc",
    });
  }
  return candidates;
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getExtMetaValue(
  extmetadata: Record<string, unknown> | undefined,
  key: string,
): string {
  if (!extmetadata) return "";
  const entry = extmetadata[key];
  if (!entry || typeof entry !== "object") return "";
  const raw = (entry as { value?: unknown }).value;
  if (typeof raw !== "string") return "";
  return stripHtmlTags(raw);
}

/**
 * 純函式解析 Wikimedia Commons API JSON 回應，過濾非圖片／SVG／非自由版權項目。
 */
export function parseWikimediaSearchPayload(
  payload: unknown,
  category?: LocImageCategory,
): PublicDomainImageCandidate[] {
  if (!payload || typeof payload !== "object") return [];
  const pages = (payload as { query?: { pages?: Record<string, unknown> } }).query?.pages;
  if (!pages || typeof pages !== "object") return [];

  const freeLicensePattern =
    /public domain|\bpd\b|\bcc0\b|\bcc[\s-]*by\b|no restrictions|creative commons/i;
  const nonFreePattern = /fair use|non-free|copyrighted|all rights reserved|restricted/i;
  const candidates: PublicDomainImageCandidate[] = [];

  for (const rawPage of Object.values(pages)) {
    if (!rawPage || typeof rawPage !== "object") continue;
    const page = rawPage as Record<string, unknown>;
    const infoList = Array.isArray(page.imageinfo) ? page.imageinfo : [];
    const info = infoList[0] && typeof infoList[0] === "object"
      ? (infoList[0] as Record<string, unknown>)
      : null;
    if (!info) continue;

    const rawMime = typeof info.mime === "string" ? info.mime.trim().toLowerCase() : "";
    const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) continue;

    const extMeta =
      info.extmetadata && typeof info.extmetadata === "object"
        ? (info.extmetadata as Record<string, unknown>)
        : undefined;
    const licenseShort = getExtMetaValue(extMeta, "LicenseShortName");
    const usageTerms = getExtMetaValue(extMeta, "UsageTerms");
    const combinedLicense = `${licenseShort} ${usageTerms}`.trim();
    const copyrighted = getExtMetaValue(extMeta, "Copyrighted").toLowerCase();
    if (/\bnon[\s-]?commercial\b|\bnc\b/i.test(combinedLicense)) continue;
    const isFreeLicense = freeLicensePattern.test(combinedLicense) || copyrighted === "false";
    if (!isFreeLicense) continue;
    if (nonFreePattern.test(combinedLicense) && !freeLicensePattern.test(combinedLicense)) continue;

    const thumbUrl = typeof info.thumburl === "string" ? info.thumburl.trim() : "";
    const fullUrl = typeof info.url === "string" ? info.url.trim() : "";
    const isUpscaledThumbnail =
      typeof info.width === "number" &&
      typeof info.thumbwidth === "number" &&
      info.thumbwidth > info.width;
    const chosenImageUrl = (() => {
      for (const candidate of isUpscaledThumbnail ? [fullUrl] : [thumbUrl, fullUrl]) {
        if (!candidate) continue;
        try {
          const parsed = new URL(candidate);
          if (parsed.protocol === "https:" && isAllowedWikimediaHost(parsed.hostname)) {
            return parsed.toString();
          }
        } catch {
          continue;
        }
      }
      return null;
    })();
    if (!chosenImageUrl) continue;

    const rawDescUrl =
      typeof info.descriptionurl === "string" ? info.descriptionurl.trim() : "";
    let sourceUrl = "";
    try {
      const parsedSource = new URL(rawDescUrl);
      if (parsedSource.protocol !== "https:" || !isAllowedWikimediaHost(parsedSource.hostname)) {
        continue;
      }
      sourceUrl = parsedSource.toString();
    } catch {
      continue;
    }

    const pageTitle = typeof page.title === "string" ? page.title.trim() : "";
    const cleanTitle = pageTitle
      .replace(/^File:/i, "")
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/_/g, " ")
      .trim() || "Wikimedia Commons 歷史圖像";

    const artist = getExtMetaValue(extMeta, "Artist");
    const dateLabel = getExtMetaValue(extMeta, "DateTimeOriginal") || "年份不詳";
    const desc = getExtMetaValue(extMeta, "ImageDescription");
    const credit = getExtMetaValue(extMeta, "Credit");
    const summaryParts = [
      desc,
      artist ? `作者：${artist}` : "",
      credit ? `來源：${credit}` : "",
    ].filter(Boolean);
    const description = summaryParts.join("｜").slice(0, 260) || cleanTitle;

    const rightsNote = licenseShort
      ? `${licenseShort}（Wikimedia Commons，請教師核對教學用途）`
      : "公有領域／免版稅（Wikimedia Commons，請教師核對檔案頁授權）";
    const id =
      page.pageid !== undefined && page.pageid !== null
        ? `wm-${String(page.pageid)}`
        : sourceUrl;

    candidates.push({
      id,
      title: cleanTitle.slice(0, 140),
      dateLabel: dateLabel.slice(0, 60),
      sourceUrl,
      imageUrl: chosenImageUrl,
      rightsNote: rightsNote.slice(0, 160),
      description,
      suggestedSourceType: inferLocSourceType(cleanTitle, [desc], category),
      provider: "wikimedia",
    });
  }
  return candidates;
}

/**
 * 搜尋 Wikimedia Commons 公有領域／自由授權歷史圖片（僅供教師端挑選）。
 */
export async function searchWikimediaPublicDomainImages(input: {
  query: string;
  category?: LocImageCategory;
  limit?: number;
}): Promise<PublicDomainImageCandidate[]> {
  const query = input.query.trim();
  const exactFile = /^File:/i.test(query);
  if (exactFile && query.length > 260) {
    throw new Error("Wikimedia Commons 檔案名稱過長。");
  }
  const cleanQuery = exactFile ? query : query.slice(0, 200);
  if (!cleanQuery) return [];

  const categoryTerm =
    input.category === "cartoon"
      ? "cartoon"
      : input.category === "poster"
        ? "poster"
        : input.category === "map"
          ? "map"
          : input.category === "photo"
            ? "photo"
            : "";
  const wordCount = cleanQuery.split(/\s+/).filter(Boolean).length;
  const baseQuery =
    wordCount <= 2 ? [cleanQuery, categoryTerm].filter(Boolean).join(" ") : cleanQuery;
  const fullQuery = `${baseQuery} filetype:bitmap`;
  const limit = Math.min(Math.max(input.limit ?? 8, 1), 16);
  // 提高 gsrlimit，以便過濾非圖片／非自由檔案後仍能回傳足夠候選圖
  const fetchLimit = Math.min(limit * 2, 24);
  const buildUrl = (gsr: string) =>
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
    `&gsrsearch=${encodeURIComponent(gsr)}&gsrlimit=${fetchLimit}` +
    `&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata%7Csize&iiurlwidth=960&format=json`;

  const doFetch = async (targetUrl: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LOC_FETCH_TIMEOUT_MS);
    try {
      return await fetch(targetUrl, {
        method: "GET",
        headers: {
          accept: "application/json",
          "user-agent": "PCCSS-History-Platform/1.0 (Educational DBQ Authoring)",
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  const runRequest = async (targetUrl: string) => {
    let response = await doFetch(targetUrl);
    for (let retry = 0; retry < 2 && response.status === 429; retry += 1) {
      await sleepMs(8_000);
      response = await doFetch(targetUrl);
    }
    if (!response.ok) {
      throw new Error(`Wikimedia Commons 搜尋回應 HTTP ${response.status}`);
    }
    const payload = (await response.json()) as unknown;
    if (payload && typeof payload === "object" && "error" in payload) {
      const error = (payload as { error?: { info?: unknown } }).error;
      throw new Error(`Wikimedia Commons 搜尋失敗：${typeof error?.info === "string" ? error.info : "API 錯誤"}`);
    }
    return parseWikimediaSearchPayload(payload, input.category).slice(0, limit);
  };

  if (/^File:/i.test(cleanQuery)) {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanQuery)}` +
      `&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata%7Csize&iiurlwidth=1920&format=json`;
    const candidates = await runRequest(url);
    return candidates.filter((candidate) => /public domain|\bcc0\b/i.test(candidate.rightsNote));
  }

  const primaryResults = await runRequest(buildUrl(fullQuery));
  if (primaryResults.length > 0) return primaryResults;

  const stopWords = new Set(["the", "of", "in", "and", "to", "for", "at", "a", "an"]);
  const simplifiedTokens = cleanQuery
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stopWords.has(w.toLowerCase()))
    .slice(0, 3);
  const fallbackQuery = simplifiedTokens.join(" ");
  if (fallbackQuery && fallbackQuery !== fullQuery) {
    return runRequest(buildUrl(fallbackQuery));
  }
  return [];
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
 * 經防 SSRF 檢查後下載公有領域館藏圖片（LOC 或 Wikimedia Commons）至伺服器儲存層，
 * 建立 `dbq_assets` 與 `dbq_media_library` 記錄（預設 `verifiedForStudents = false`）。
 */
export async function importPublicDomainImageToDbqAsset(input: {
  provider?: PublicDomainImageProvider;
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
  const provider: PublicDomainImageProvider = input.provider ?? "loc";
  const providerLabel = provider === "wikimedia" ? "Wikimedia Commons" : "國會圖書館";
  let currentUrl = await assertSafeProviderHttpsUrl(input.imageUrl, provider);
  const sourceRef = await assertSafeProviderHttpsUrl(input.sourceUrl, provider);

  const fetchWithRedirects = async (): Promise<Response> => {
    let targetUrl = currentUrl;
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LOC_FETCH_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(targetUrl.toString(), {
          method: "GET",
          redirect: "manual",
          headers: {
            "user-agent": "PCCSS-History-Platform/1.0 (Educational DBQ Authoring)",
          },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) throw new Error("圖片下載重新導向缺少目標位址。");
        const nextUrl = new URL(location, targetUrl);
        targetUrl = await assertSafeProviderHttpsUrl(nextUrl.toString(), provider);
        currentUrl = targetUrl;
        continue;
      }

      return res;
    }
    throw new Error("圖片下載重新導向次數過多。");
  };

  let finalResponse = await fetchWithRedirects();
  for (let retry = 0; retry < 2 && finalResponse.status === 429; retry += 1) {
    await sleepMs(6_000);
    finalResponse = await fetchWithRedirects();
  }

  if (!finalResponse.ok) {
    throw new Error(`下載${providerLabel}圖片失敗（HTTP ${finalResponse.status}）。`);
  }

  {
    const mimeType = normalizeMimeType(finalResponse.headers.get("content-type"));
    if (!mimeType) {
      throw new Error("遠端檔案不是支援的圖片格式（僅支援 PNG／JPG／WebP／GIF）。");
    }

    const bytes = await readStreamWithLimit(finalResponse, MAX_IMPORT_IMAGE_BYTES);
    if (bytes.length < 256) {
      throw new Error("下載到的圖片檔案過小或無效。");
    }

    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const storage = resolveStorageProvider();
    const existingAsset = findDbqAssetBySha256(sha256);
    let assetId: string;
    if (existingAsset && (await storage.exists(existingAsset.storageLocator))) {
      assetId = existingAsset.id;
    } else {
      assetId = newId("dbqimg");
      const storageKey = `dbq-assets/${assetId}${extFromImageMime(mimeType)}`;
      const locator = await storage.save(storageKey, bytes);

      createDbqAssetRecord({
        id: assetId,
        promptId: null,
        storageLocator: locator,
        mimeType,
        altText: input.title,
        contentSha256: sha256,
      });
    }

    const defaultProvenance =
      provider === "wikimedia"
        ? "Wikimedia Commons 公有領域館藏"
        : "Library of Congress 公開館藏";
    return createDbqMediaItem({
      stage: input.stage,
      topicId: input.topicId,
      sourceType: input.sourceType,
      title: input.title,
      provenance: input.provenance || defaultProvenance,
      yearLabel: input.yearLabel ?? "",
      visualSummary: input.visualSummary ?? "",
      assetId,
      sourceUrl: sourceRef.toString(),
      originType:
        provider === "wikimedia" ? "wikimedia-public-domain" : "loc-public-domain",
      verifiedForStudents: false,
      createdBy: input.createdBy,
    });
  }
}

/**
 * 向下相容：下載美國國會圖書館（loc.gov）圖片至伺服器儲存層。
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
  return importPublicDomainImageToDbqAsset({
    ...input,
    provider: "loc",
  });
}

export interface BatchImportVisualsResult {
  imported: DbqMediaItem[];
  skipped: string[];
  failed: { id: string; title: string; reason: string }[];
}

function normalizeDedupKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 依 HKDSE 公有領域推薦索引批次檢索並匯入真實歷史圖像至 `dbq_media_library`。
 * 具幂等性（略過標題已存在之項目）並容錯（單項網路失敗不中斷整批匯入）。
 */
export async function batchImportCuratedPublicDomainVisuals(input: {
  stage?: DbqStage;
  topicId?: string;
  limit?: number;
  offset?: number;
  exactFilesOnly?: boolean;
  delayMs?: number;
  createdBy: string;
}): Promise<BatchImportVisualsResult> {
  const stage: DbqStage = input.stage ?? "senior";
  const catalog = listCuratedVisualsForTopic(input.topicId).filter(
    (item) => !input.exactFilesOnly || item.id.startsWith("vis-file-"),
  );
  const start = input.offset ?? 0;
  const items =
    typeof input.limit === "number" && input.limit > 0
      ? catalog.slice(start, start + input.limit)
      : catalog.slice(start);

  const existingMedia = listDbqMediaDedupKeys(stage, input.topicId);
  const existingTitles = new Set(
    existingMedia.map((m) => normalizeDedupKey(m.title)),
  );
  const existingSourceUrls = new Set(
    existingMedia
      .map((m) => (m.sourceUrl ? normalizeDedupKey(m.sourceUrl) : ""))
      .filter(Boolean),
  );

  const imported: DbqMediaItem[] = [];
  const skipped: string[] = [];
  const failed: { id: string; title: string; reason: string }[] = [];
  const delayMs = input.delayMs ?? 2_500;

  for (let i = 0; i < items.length; i += 1) {
    const entry = items[i];
    const titleKey = normalizeDedupKey(entry.titleZh);
    if (existingTitles.has(titleKey)) {
      skipped.push(entry.titleZh);
      continue;
    }

    const mappedCategory: LocImageCategory =
      entry.sourceType === "cartoon" ||
      entry.sourceType === "poster" ||
      entry.sourceType === "photo" ||
      entry.sourceType === "map"
        ? entry.sourceType
        : "all";

    try {
      const candidates =
        entry.provider === "wikimedia"
          ? await searchWikimediaPublicDomainImages({
              query: entry.searchQuery,
              category: mappedCategory,
              limit: 3,
            })
          : await searchLocPublicDomainImages({
              query: entry.searchQuery,
              category: mappedCategory,
              limit: 3,
            });

      const picked =
        candidates.find(
          (c) => !existingSourceUrls.has(normalizeDedupKey(c.sourceUrl)),
        ) ?? null;

      if (!picked) {
        if (candidates.length > 0) {
          skipped.push(entry.titleZh);
          continue;
        }
        failed.push({
          id: entry.id,
          title: entry.titleZh,
          reason: "未搜尋到符合授權篩選的公有領域圖像",
        });
        continue;
      }

      const saved = await importPublicDomainImageToDbqAsset({
        provider: entry.provider,
        stage,
        topicId: input.topicId ?? entry.topicId,
        sourceType: picked.suggestedSourceType,
        title: picked.title,
        provenance: entry.provider === "wikimedia" ? "Wikimedia Commons 館藏" : "美國國會圖書館館藏",
        yearLabel: picked.dateLabel,
        visualSummary: picked.description,
        sourceUrl: picked.sourceUrl,
        imageUrl: picked.imageUrl,
        createdBy: input.createdBy,
      });

      existingTitles.add(titleKey);
      existingTitles.add(normalizeDedupKey(picked.title));
      existingSourceUrls.add(normalizeDedupKey(picked.sourceUrl));
      imported.push(saved);
    } catch (error) {
      failed.push({
        id: entry.id,
        title: entry.titleZh,
        reason: error instanceof Error ? error.message : String(error),
      });
    }

    if (delayMs > 0 && i < items.length - 1) {
      await sleepMs(delayMs);
    }
  }

  return { imported, skipped, failed };
}
