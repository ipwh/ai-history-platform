/**
 * DBQ 一手文字史料搜尋、篩選、分析與香港歷史科翻譯管線。
 *
 * 四階段架構：
 *   1. 專屬一手檔案館白名單 + 中英雙語檢索詞改寫（`buildPrimarySourceSearchQuery`）。
 *   2. 一手 vs 二手分類篩選與句子邊界摘錄（`classifyPrimaryTextCandidate`）。
 *   3. 獨立香港歷史科繁體書面語直譯與譯名正規化（`translatePrimaryTextCandidate`），
 *      保留逐字 `originalExcerpt` 與官方 `sourceUrl`。
 *   4. 編排器（`collectAndTranslatePrimaryTextSources`），複用 `collectTutorWebSupplement`
 *      所有 HTTPS、白名單、防 SSRF 與逾時防護；任何失敗均靜默降級回空結果，絕不阻塞 DBQ 生成。
 */
import { normalizeToHkTraditionalChinese } from "@/lib/dbq-image-terminology";
import type { DbqSource } from "@/lib/dbq-types";
import type { TutorWebSupplementStatus } from "@/lib/types";
import { getServerConfig } from "../config";
import { isDemoLlmMode } from "../config";
import { requestJsonCompletion, type ChatMessage } from "../llm/chat-client";
import { matchTutorWebAllowlist } from "./tutor-web-allowlist";
import {
  collectTutorWebSupplement,
  type TutorWebPromptSource,
  type TutorWebSupplementConfig,
} from "./tutor-web-supplement";

export const PRIMARY_TEXT_ARCHIVAL_HOSTS: readonly string[] = [
  "avalon.law.yale.edu",
  "sourcebooks.fordham.edu",
  "nationalarchives.gov.uk",
  "archives.gov",
  "history.state.gov",
  "loc.gov",
  "un.org",
  "grs.gov.hk",
  "hk.history.museum",
  "iwm.org.uk",
  "ushmm.org",
  "digitalarchive.wilsoncenter.org",
  "cvce.eu",
  "nsarchive.gwu.edu",
  "nato.int",
  "hansard.parliament.uk",
  "wwi.lib.byu.edu",
  "ghdi.ghi-dc.org",
  "ndl.go.jp",
  "jacar.archives.go.jp",
  "oll.libertyfund.org",
  "bl.uk",
  "basiclaw.gov.hk",
  "hkmemory.hk",
  "millercenter.org",
  "presidency.ucsb.edu",
  "history.hanover.edu",
  "eurodocs.lib.byu.edu",
  "gallica.bnf.fr",
  "europeana.eu",
  "dp.la",
  "unesco.org",
  "icrc.org",
  "mofa.go.jp",
  "parliament.uk",
  "elegislation.gov.hk",
  "legco.gov.hk",
  "trove.nla.gov.au",
  "paperspast.natlib.govt.nz",
  "yadvashem.org",
  "annefrank.org",
  "icj-cij.org",
  "wto.org",
  "who.int",
  "hathitrust.org",
  "fdrlibrary.org",
  "jfklibrary.org",
  "trumanlibrary.gov",
  "eisenhowerlibrary.gov",
  "reaganlibrary.gov",
  "nas.gov.sg",
  "naa.gov.au",
  "bac-lac.gc.ca",
  "bundesarchiv.de",
  "docsteach.org",
  "fordlibrarymuseum.gov",
  "lbjlibrary.org",
  "nixonlibrary.gov",
  "bush41.org",
  "clintonlibrary.gov",
  "treaties.un.org",
  "constituteproject.org",
  "nationalarchives.ie",
  "archives.govt.nz",
  "archives.qld.gov.au",
  "prov.vic.gov.au",
  "gutenberg.org",
  "archive.org",
  "chroniclingamerica.loc.gov",
  "memory.loc.gov",
  "founders.archives.gov",
  "ourdocuments.gov",
  "teachingamericanhistory.org",
  "constitutioncenter.org",
  "ushistory.org",
  "digital.lib.hku.hk",
  "repository.lib.cuhk.edu.hk",
  "hkpl.gov.hk",
  "cudl.lib.cam.ac.uk",
  "oac.cdlib.org",
  "calisphere.org",
  "digital.library.ucla.edu",
  "wellcomecollection.org",
  "nls.uk",
  "slv.vic.gov.au",
  "rijksmuseum.nl",
  "quod.lib.umich.edu",
  "docsouth.unc.edu",
  "digitalcollections.hoover.org",
  "cfr.org",
  "chathamhouse.org",
  "sipri.org",
  "oecd.org",
  "worldbank.org",
  "imf.org",
  "ilo.org",
  "unhcr.org",
  "unicef.org",
  "europa.eu",
  "eui.eu",
  "bnf.fr",
  "bne.es",
  "kb.nl",
  "nb.no",
  "kb.se",
  "bsb-muenchen.de",
  "onb.ac.at",
  "nli.org.il",
  "nla.gov.au",
  "natlib.govt.nz",
];

const SECONDARY_REFERENCE_HOSTS: readonly string[] = [
  "britannica.com",
  "bbc.co.uk",
  "bbc.com",
  "history.com",
  "worldhistory.org",
  "khanacademy.org",
  "education.nationalgeographic.org",
];

const TOPIC_ENGLISH_QUERIES: Readonly<Record<string, string>> = {
  "topic-1": "ancient civilizations Mesopotamia Egypt Greece Rome primary source",
  "topic-2": "classical Greece Rome empire primary source",
  "topic-3": "medieval Europe feudalism Magna Carta primary source",
  "topic-4": "early Hong Kong history Qing dynasty primary source",
  "topic-5": "Renaissance Reformation Enlightenment primary source",
  "topic-6": "Industrial Revolution Meiji Restoration primary source",
  "topic-7": "American Revolution Declaration of Independence Constitution primary source",
  "topic-8": "Treaty of Nanking Hong Kong 1842 1898 primary source",
  "topic-9": "Treaty of Versailles League of Nations World War I II primary source",
  "topic-10": "Cold War United Nations NATO Berlin Cuban Missile Crisis primary source",
  "topic-11": "modern Asia Japan China decolonization primary source",
  "topic-12": "Hong Kong postwar development Sino-British Joint Declaration primary source",
  "hs-topic-1": "Hong Kong modernization 20th century primary source",
  "hs-topic-2": "China 20th century Xinhai May Fourth reform opening primary source",
  "hs-topic-3": "Japan 20th century militarism postwar occupation primary source",
  "hs-topic-4": "Treaty of Versailles League of Nations appeasement Cold War primary source",
  "hs-topic-5": "European integration Treaty of Rome United Nations Charter primary source",
};

const FOCUS_TERM_TRANSLATIONS: ReadonlyArray<[RegExp, string]> = [
  [/國際聯盟|國聯/, "League of Nations Covenant"],
  [/綏靖/, "Munich Agreement appeasement 1938"],
  [/凡爾賽/, "Treaty of Versailles 1919"],
  [/十四點/, "Wilson Fourteen Points 1918"],
  [/巴爾幹/, "Balkan Crisis 1913 1914"],
  [/冷戰/, "Cold War Truman Doctrine Marshall Plan"],
  [/柏林/, "Berlin Crisis 1948 1961"],
  [/古巴/, "Cuban Missile Crisis 1962"],
  [/馬歇爾/, "Marshall Plan 1947"],
  [/聯合國/, "United Nations Charter 1945"],
  [/歐洲統合|共同市場|羅馬條約/, "Treaty of Rome 1957 European Economic Community"],
  [/南京條約/, "Treaty of Nanking 1842"],
  [/展拓香港界址專條|新界租約/, "Convention for the Extension of Hong Kong Territory 1898"],
  [/中英聯合聲明/, "Sino-British Joint Declaration 1984"],
  [/文藝復興/, "Renaissance humanism"],
  [/宗教改革/, "Reformation Martin Luther"],
  [/啟蒙/, "Enlightenment Montesquieu Rousseau"],
  [/工業革命/, "Industrial Revolution Britain"],
  [/法國大革命|人權宣言/, "French Revolution Declaration of the Rights of Man 1789"],
  [/美國革命|獨立宣言/, "American Declaration of Independence 1776"],
  [/明治維新/, "Meiji Restoration Charter Oath 1868"],
  [/五四/, "May Fourth Movement 1919"],
  [/辛亥/, "Xinhai Revolution 1911"],
  [/改革開放/, "Deng Xiaoping reform opening 1978"],
];

const PRIMARY_DOC_SIGNAL_RE =
  /\b(treaty|covenant|charter|declaration|agreement|convention|protocol|armistice|pact|speech|address|message to congress|telegram|dispatch|letter|diary|memoir|memorandum|minutes|proclamation|manifesto|decree|edict|act of|constitution|article [ivx0-9]+|we hold these truths|whereas|resolved that|signed at|done at)\b|演說|演講|條約|和約|公約|宣言|協定|照會|電報|書信|日記|公告|詔書|聲明|第[一二三四五六七八九十0-9]+條/i;

const SPEECH_SIGNAL_RE =
  /\b(speech|address|remarks|broadcast|message to congress|letter|diary|telegram|we must|i urge|my fellow|gentlemen|ladies and gentlemen)\b|演說|演講|文告|致詞|講話|書信|電報/i;

const ARCHIVAL_URL_PATH_RE =
  /\/(20th|19th|18th|wwi|wwii|coldwar|documents|document|historicaldocuments|milestone-documents|collection|mod|halsall|sources|primary|treaty|charter|speech|declaration|frus|avalon|hansard|basiclaw|hkmemory|constitution|ghdi|en\/document|education\/resources\/historic)/i;

const BOILERPLATE_NOISE_RE =
  /^(cookie|privacy policy|terms of use|all rights reserved|subscribe|sign in|search results|skip to main content|breadcrumb)/i;

const COPYRIGHT_NOTICE_BOILERPLATE_RE =
  /all rights of reproduction|of public communication, of adaptation, of distribution|strictly reserved|source and copyright|terms of use \/ reproduction|copyright:\s*all rights/i;

const SPA_TEMPLATE_CODE_RE =
  /\{\{[^}]+\}\}|@(?:focus|click|keydown|change)\s*=|\bv-(?:if|else|for|model|show|bind)\s*=|=>\s*pressTab\(|tabclick\(|shareItem\.label|Interactive map\s+Site Map/i;

const TRANSLATOR_NO_CONTENT_RE =
  /僅為網頁導覽列|並無任何一手史料|沒有可供翻譯|不含一手史料正文|主目錄[\s　]*第一部分[\s　]*第二部分|第一部分[\s　]+第二部分[\s　]+第三部分[\s　]+第四部分/;

const NAV_MENU_BOILERPLATE_RE =
  /Avalon Home\s+Document Collections|Ancient\s+4000\s*bce\s*-\s*399|Main Menu\s+Part\s+I\s+Part\s+II|(?:Part\s+[IVXLCDM0-9]+\s+){5,}/i;

const NARA_UI_CHROME_RE =
  /\bEnlarge\b[\s\S]*?\b(?:View All Pages in the National Archives Catalog|View Transcript)\b/i;

export interface PrimaryTextCandidateInput {
  title: string;
  url: string;
  siteLabel: string;
  snippet: string;
}

export type PrimaryTextTier = "primary-archival" | "secondary-reference" | "rejected";

export interface PrimaryTextClassification {
  tier: PrimaryTextTier;
  score: number;
  reasons: string[];
  inferredSourceType: "speech" | "text";
  inferredYear: string | null;
  originalExcerpt: string;
}

export interface TranslatedPrimaryTextPayload {
  usable?: boolean;
  rejectReason?: string;
  title: string;
  provenance: string;
  year?: string;
  author?: string;
  content: string;
}

export interface CollectPrimaryTextResult {
  status: TutorWebSupplementStatus;
  primarySources: DbqSource[];
  fallbackWebSources: TutorWebPromptSource[];
}

const DEFAULT_PRIMARY_TEXT_BUDGET_MS = 5_500;
const MAX_EXCERPT_CHARS = 900;
const MIN_PRIMARY_EXCERPT_CHARS = 80;
const MIN_SUBSTANTIVE_BODY_CHARS = 120;
const MIN_TRANSLATED_PRIMARY_CONTENT_CHARS = 80;

export function isPrimaryArchivalHost(rawUrlOrHost: string): boolean {
  const input = rawUrlOrHost.trim();
  if (!input) return false;
  let host = input;
  if (/^https?:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      if (parsed.protocol !== "https:") return false;
      host = parsed.hostname;
    } catch {
      return false;
    }
  }
  return matchTutorWebAllowlist(host, PRIMARY_TEXT_ARCHIVAL_HOSTS) !== null;
}

/**
 * 按課題及焦點挑選 5–6 個最相關的官方檔案館 host 作搜尋 `site:` 提示，
 * 避免一次把 110 個域名全部塞進搜尋查詢而稀釋命中率（實際抓取白名單仍包含全部 110 個）。
 */
export function selectPrimaryArchivalSiteHints(
  topicId: string,
  customFocus = "",
): string[] {
  const focus = customFocus.trim();
  if (
    ["topic-4", "topic-8", "topic-12", "hs-topic-1"].includes(topicId) ||
    /香港|新界|南京條約|中英聯合聲明|基本法/.test(focus)
  ) {
    return [
      "grs.gov.hk",
      "hkmemory.hk",
      "basiclaw.gov.hk",
      "elegislation.gov.hk",
      "legco.gov.hk",
      "nationalarchives.gov.uk",
    ];
  }
  if (["topic-11", "hs-topic-2", "hs-topic-3"].includes(topicId)) {
    return [
      "ndl.go.jp",
      "jacar.archives.go.jp",
      "mofa.go.jp",
      "digitalarchive.wilsoncenter.org",
      "history.state.gov",
      "avalon.law.yale.edu",
    ];
  }
  if (topicId === "hs-topic-5" || /歐洲統合|共同市場|羅馬條約|聯合國|國際合作/.test(focus)) {
    return [
      "cvce.eu",
      "un.org",
      "icj-cij.org",
      "who.int",
      "wto.org",
      "eurodocs.lib.byu.edu",
    ];
  }
  if (/猶太|大屠殺|納粹|集中營|holocaust/i.test(focus)) {
    return [
      "yadvashem.org",
      "annefrank.org",
      "ushmm.org",
      "fdrlibrary.org",
      "nationalarchives.gov.uk",
      "ghdi.ghi-dc.org",
    ];
  }
  if (
    topicId === "topic-10" ||
    /冷戰|柏林|古巴|馬歇爾|北約|韓戰|越戰|蘇聯/.test(focus)
  ) {
    return [
      "digitalarchive.wilsoncenter.org",
      "nsarchive.gwu.edu",
      "trumanlibrary.gov",
      "jfklibrary.org",
      "reaganlibrary.gov",
      "nato.int",
    ];
  }
  if (
    topicId === "topic-7" ||
    /美國革命|獨立宣言|美國憲法|邦聯條例/.test(focus)
  ) {
    return [
      "founders.archives.gov",
      "ourdocuments.gov",
      "teachingamericanhistory.org",
      "constitutioncenter.org",
      "avalon.law.yale.edu",
      "loc.gov",
    ];
  }
  if (["topic-9", "hs-topic-4"].includes(topicId)) {
    return [
      "avalon.law.yale.edu",
      "wwi.lib.byu.edu",
      "ghdi.ghi-dc.org",
      "fdrlibrary.org",
      "nationalarchives.gov.uk",
      "hansard.parliament.uk",
    ];
  }
  return [
    "sourcebooks.fordham.edu",
    "history.hanover.edu",
    "avalon.law.yale.edu",
    "oll.libertyfund.org",
    "bl.uk",
    "europeana.eu",
  ];
}

export function buildPrimarySourceSearchQuery(input: {
  topicId: string;
  topicTitle: string;
  customFocus?: string;
}): string {
  const combined = [input.topicTitle, input.customFocus ?? ""].join(" ").trim();
  const focusMatches: string[] = [];
  for (const [pattern, english] of FOCUS_TERM_TRANSLATIONS) {
    if (pattern.test(combined)) {
      focusMatches.push(english);
    }
  }

  const baseEnglish =
    focusMatches.length > 0
      ? focusMatches.slice(0, 2).join(" ")
      : TOPIC_ENGLISH_QUERIES[input.topicId] ?? input.topicTitle.replace(/^課題\d+：/, "").trim();

  const hasQualifier = /primary source|treaty|charter|declaration|covenant|speech/i.test(baseEnglish);
  const query = hasQualifier
    ? baseEnglish
    : `${baseEnglish} ("primary source" OR speech OR treaty OR declaration)`;
  return query.replace(/\s+/g, " ").trim().slice(0, 180);
}

function cleanExcerptText(raw: string): string {
  const collapsed = raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
  const lines = collapsed
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !BOILERPLATE_NOISE_RE.test(line));
  return lines.join(" ").replace(/\s+/g, " ").trim();
}

function trimOnSentenceBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastBoundary = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("? "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("。"),
    slice.lastIndexOf("！"),
    slice.lastIndexOf("？"),
  );
  if (lastBoundary >= Math.floor(maxChars * 0.45)) {
    return slice.slice(0, lastBoundary + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxChars * 0.6)) {
    return `${slice.slice(0, lastSpace).trim()}…`;
  }
  return `${slice.trim()}…`;
}

/**
 * 跳過官方檔案館常見的書目頁首、頁碼、電報編號、地點日期行與空泛稱謂，
 * 避免如 FRUS `d102` 般只擷取到 "Dear Mr. President: I have received your message..." 而遺失正文。
 */
export function extractPrimaryDocumentBody(raw: string): string {
  let body = cleanExcerptText(raw);
  // 移除 NARA (archives.gov) Milestone Documents 網頁 UI 按鈕及引用欄
  body = body.replace(/^Top\b[\s\S]{0,160}\bEnlarge\s*/i, "");
  body = body.replace(/\bCitation:\s*[\s\S]*?National Archives\.?\s*/i, " ");
  body = body.replace(/\bView All Pages in the National Archives Catalog\s*/gi, " ");
  body = body.replace(/\bView Transcript\s*/gi, " ");
  // 移除 Yale Avalon 網站導覽列與「Previous Document Contents Next Document」外框
  body = body.replace(
    /^Avalon Home[\s\S]*?\bPrevious Document\s+Contents\s+Next Document\s*/i,
    "",
  );
  body = body.replace(
    /^Avalon Home\b[\s\S]*?\b21\s*st\s+Century\s+2000\s*-\s*/i,
    "",
  );
  body = body.replace(
    /^[^.]{0,160}?\bMain Menu\s+(?:(?:Part|Section|Chapter|Title|Book|Article)\s+[IVXLCDM0-9]+\s*){2,}/i,
    "",
  );
  body = body.replace(
    /\bMain Menu\s+(?:(?:Part|Section|Chapter|Title|Book|Article)\s+[IVXLCDM0-9]+\s*){2,}/i,
    " ",
  );
  body = body.replace(
    /^[\s\S]{0,260}\bPrevious Document\s+Contents\s+Next Document\s*/i,
    "",
  );
  // 移除 Avalon 單行文件編號標題（例如 No. 9. Speech by the Prime Minister at Birmingham on March 17, 1939.）
  body = body.replace(
    /^No\.\s*\d+\.\s*(?:Speech|Address|Message|Letter|Telegram|Statement|Proclamation)\b[^.]*?\d{4}\.\s*/i,
    "",
  );
  // 移除 FRUS / Avalon / Fordham 常見前導書目頁首與內嵌頁碼 [Page 1474] / [Extract]
  body = body.replace(
    /^Foreign Relations of the United States[\s\S]*?(?:\[Page\s+[^\]]+\]\s*)/i,
    "",
  );
  body = body.replace(/\[(?:Page\s+[^\]]+|Extract)\]\s*/gi, " ");
  // 移除 FRUS 外交檔號、函電編號與公使館地點日期抬頭（如 893.011/16 Minister Reinsch ... No. 255 Legation ... June 5, 1914.）
  body = body.replace(
    /^\s*(?:File\s+)?\d{3}\.\d+(?:\/\d+)?(?:\s+[^\n.]+?\bNo\.\s*\d+)?\s*/i,
    "",
  );
  body = body.replace(
    /^(?:Minister|Ambassador|Consul|Charg[eé]\s+d'Affaires|The\s+Secretary\s+of\s+State|Acting\s+Secretary)[^.]*?(?:No\.\s*\d+)?\s*/i,
    "",
  );
  body = body.replace(
    /^(?:No\.\s*\d+\s+)?(?:Legation|Embassy|Consulate(?:\s+General)?|Department\s+of\s+State)[^.]*?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s*\d{4}\s*\.?\s*/i,
    "",
  );
  body = body.replace(
    /^(?:Proclamation|Document|Telegram|Dispatch|Memorandum)\s+\d+\s+(?:Proclamation\s+by\s+the\s+Heads\s+of\s+Governments[^.]*?\d+\s*\(\d+\)\s*)?/i,
    "",
  );
  body = body.replace(
    /^\d+\.\s*(?:Message|Telegram|Letter|Memorandum|Dispatch|Paper)\s+From\b[^.]*?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s*\d{4}\s*\.?\s*/i,
    "",
  );
  body = body.replace(
    /^(?:The\s+)?Avalon Project\s*[-–:]\s*[^.]*\.\s*/i,
    "",
  );
  body = body.replace(
    /^Internet\s+(?:Modern|Ancient|Medieval)\s+History\s+Sourcebook\s*[-–:]?\s*/i,
    "",
  );
  // 若僅殘餘檔案地點／日期標記，繼續剥離至稱謂之前
  body = body.replace(
    /^[A-Z][a-z]+(?:,\s*[A-Z][a-z]+)?,\s*(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s*\d{4}\s*\.?\s*/,
    "",
  );
  // 移除 CVCE 等檔案館常見的「Source and copyright」及版權轉載限制聲明區塊
  body = body.replace(
    /\bSource and copyright\b[\s\S]*?(?:\bstrictly reserved\.?|\ball rights reserved\.?|\bCVCE\.EU\b[^.]*\.?)/gi,
    " ",
  );
  body = body.replace(
    /\bCopyright\s*:\s*All rights of reproduction[\s\S]*?(?:\bstrictly reserved\.?|\ball rights reserved\.?|$)/gi,
    " ",
  );
  body = body.replace(
    /\bAll rights of reproduction[\s\S]*?(?:\bstrictly reserved\.?|\ball rights reserved\.?|$)/gi,
    " ",
  );
  body = body.replace(
    /\bTerms of use\s*\/\s*reproduction\b[\s\S]*?(?:\bstrictly reserved\.?|\ball rights reserved\.?|$)/gi,
    " ",
  );
  // 移除 Yale Avalon 頁面內嵌的條款索引列（如 Art 1 Art 2 ... Art 26）
  body = body.replace(/(?:\bArt(?:icle)?\.?\s+[IVXLCDM0-9]+\s*){3,}/gi, " ");
  body = body.replace(/^[\s.:;–—-]+/, "");
  return body.replace(/\s+/g, " ").trim();
}

function stripLeadingSalutationAndAck(text: string): string {
  return text
    .replace(/^(?:My\s+)?Dear\s+(?:Mr\.\s+President|Sir|Madam|Chairman|Prime Minister|Secretary|Excellency|Friends?)[^:.,]*[:.,]\s*/i, "")
    .replace(/^Sirs?\s*:\s*/i, "")
    .replace(/^In\s+continuation\s+of\s+my\s+despatch\s+No\.?\s*(?:\d+[.,]?\s*)?/i, "")
    .replace(/^I\s+have\s+received\s+your\s+(?:message|letter|note|telegram)\s+of\s+[^.]+\.\s*/i, "")
    .replace(/^We,\s+the\s+President\s+of\s+the\s+United\s+States[\s\S]*?,\s*(?:…|\.{3})?\s*$/i, "")
    .trim();
}

const FOCUS_STOPWORDS = new Set([
  "primary",
  "source",
  "sources",
  "document",
  "documents",
  "history",
  "historical",
  "century",
  "treaty",
  "world",
  "with",
  "from",
  "that",
  "this",
  "into",
  "about",
  "between",
  "during",
  "after",
  "before",
]);

const CEREMONIAL_PREAMBLE_RE =
  /In the name of the Most Holy and Undivided Trinity|Be it known to all those whom it may concern|Most Christian King|His Britannick Majesty/i;

const SUBSTANTIVE_CLAUSE_RE =
  /\b(article\s+[ivx0-9]+|shall|undertake|declare|reparations|aggression|peace|independence|rights|freedom|sovereignty|alliance|dismantle|covenant)\b/i;

/**
 * 當檔案館正文長度超過 `maxChars` 時，按考點關鍵詞與實質條款分數挑選最相關的連續句群窗口，
 * 避免永遠只取開首宗教序言或與焦點無關的條款。
 */
export function selectMostRelevantExcerpt(
  extractedBody: string,
  maxChars: number,
  focusQuery?: string,
): string {
  if (extractedBody.length <= maxChars) return extractedBody;

  const focusKeywords = Array.from(
    new Set(
      (focusQuery ?? "")
        .toLowerCase()
        .match(/[a-z]{4,}/g) ?? [],
    ),
  ).filter((w) => !FOCUS_STOPWORDS.has(w));

  const sentences = extractedBody.split(/(?<=[.!?。！？])\s+/).filter((s) => s.trim().length > 0);
  if (sentences.length <= 2) {
    return trimOnSentenceBoundary(extractedBody, maxChars);
  }

  const windows: Array<{ text: string; score: number }> = [];
  for (let i = 0; i < sentences.length; i += 1) {
    let buf = "";
    for (let j = i; j < sentences.length; j += 1) {
      const next = buf ? `${buf} ${sentences[j]}` : sentences[j]!;
      if (buf && next.length > maxChars) break;
      buf = next;
      if (buf.length >= Math.floor(maxChars * 0.72)) break;
    }
    const lower = buf.toLowerCase();
    let score = 0;
    for (const kw of focusKeywords) {
      if (lower.includes(kw)) score += 20;
    }
    if (SUBSTANTIVE_CLAUSE_RE.test(buf)) score += 10;
    if (CEREMONIAL_PREAMBLE_RE.test(buf)) score -= 25;
    windows.push({ text: buf, score });
  }

  let best = windows[0]!;
  for (let i = 1; i < windows.length; i += 1) {
    if (windows[i]!.score > best.score) {
      best = windows[i]!;
    }
  }
  if (best.score >= windows[0]!.score + 15) {
    return trimOnSentenceBoundary(best.text, maxChars);
  }
  return trimOnSentenceBoundary(extractedBody, maxChars);
}

export function classifyPrimaryTextCandidate(
  candidate: PrimaryTextCandidateInput,
  options: { focusQuery?: string } = {},
): PrimaryTextClassification {
  const reasons: string[] = [];
  if (SPA_TEMPLATE_CODE_RE.test(candidate.snippet)) {
    return {
      tier: "rejected",
      score: 0,
      reasons: ["抓到網頁導覽列或前端模板程式碼（非一手史料正文）"],
      inferredSourceType: "text",
      inferredYear: null,
      originalExcerpt: "",
    };
  }
  const rawHadCopyrightNotice = COPYRIGHT_NOTICE_BOILERPLATE_RE.test(candidate.snippet);
  const rawHadNaraChrome = NARA_UI_CHROME_RE.test(candidate.snippet);
  const extractedBody = extractPrimaryDocumentBody(candidate.snippet);
  const substantiveText = stripLeadingSalutationAndAck(extractedBody);
  const originalExcerpt = selectMostRelevantExcerpt(
    extractedBody,
    MAX_EXCERPT_CHARS,
    options.focusQuery,
  );
  const haystack = `${candidate.title}\n${candidate.url}\n${originalExcerpt}`;
  const inferredSourceType: "speech" | "text" = SPEECH_SIGNAL_RE.test(haystack) ? "speech" : "text";
  const yearMatch = /\b(1[5-9]\d{2}|200[0-5])\b/.exec(haystack);
  const inferredYear = yearMatch ? yearMatch[1]! : null;

  let parsedHost = "";
  try {
    const parsed = new URL(candidate.url);
    if (parsed.protocol !== "https:") {
      return {
        tier: "rejected",
        score: 0,
        reasons: ["非 HTTPS 網址"],
        inferredSourceType,
        inferredYear,
        originalExcerpt,
      };
    }
    parsedHost = parsed.hostname;
  } catch {
    return {
      tier: "rejected",
      score: 0,
      reasons: ["無效網址"],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  if (NAV_MENU_BOILERPLATE_RE.test(originalExcerpt)) {
    return {
      tier: "rejected",
      score: 0,
      reasons: ["僅含網頁導覽列或目錄連結，缺少一手史料正文"],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  if (originalExcerpt.length < MIN_PRIMARY_EXCERPT_CHARS) {
    return {
      tier: "rejected",
      score: 0,
      reasons: [
        rawHadCopyrightNotice
          ? "僅含檔案館版權或引用聲明，缺少一手史料正文"
          : `摘錄過短（${originalExcerpt.length} 字，少於 ${MIN_PRIMARY_EXCERPT_CHARS} 字）`,
      ],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  // 防止只抓到「書目頁首＋Dear Mr. President...」、未完成的公告稱謂或版權聲明而沒有實質正文
  const isTruncatedNoSentence =
    /(?:…|\.{3})\s*$/.test(substantiveText) && !/[.!?。！？]\s+\S/.test(substantiveText);
  if (
    isPrimaryArchivalHost(parsedHost) &&
    (substantiveText.length < MIN_SUBSTANTIVE_BODY_CHARS || isTruncatedNoSentence)
  ) {
    return {
      tier: "rejected",
      score: 0,
      reasons: [
        rawHadCopyrightNotice
          ? "僅含檔案館版權或引用聲明，缺少一手史料正文"
          : rawHadNaraChrome
            ? "僅含檔案館網頁按鈕或引用圖說，缺少一手史料正文"
            : isTruncatedNoSentence
              ? "僅含檔案編號、標題或未完成開首稱謂，缺少實質史料正文"
              : `僅含書目標題或開首寒暄，缺少實質史料正文（正文僅 ${substantiveText.length} 字，少於 ${MIN_SUBSTANTIVE_BODY_CHARS} 字）`,
      ],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  const isSecondaryHost = matchTutorWebAllowlist(parsedHost, SECONDARY_REFERENCE_HOSTS) !== null;
  if (isSecondaryHost) {
    return {
      tier: "secondary-reference",
      score: 20,
      reasons: ["屬二手百科／通史網站，僅適合作背景參考"],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  if (!isPrimaryArchivalHost(parsedHost)) {
    return {
      tier: "rejected",
      score: 0,
      reasons: ["不在一手官方檔案館白名單內"],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  let score = 40;
  reasons.push("官方檔案館白名單網域");

  if (PRIMARY_DOC_SIGNAL_RE.test(candidate.title)) {
    score += 30;
    reasons.push("標題含一手文獻特徵");
  } else if (PRIMARY_DOC_SIGNAL_RE.test(originalExcerpt)) {
    score += 20;
    reasons.push("摘錄含一手文獻特徵");
  }

  if (ARCHIVAL_URL_PATH_RE.test(candidate.url)) {
    score += 15;
    reasons.push("網址符合檔案館文獻路徑");
  }

  if (inferredYear) {
    score += 10;
    reasons.push(`含明確歷史年份（${inferredYear}）`);
  }

  if (/[""“”「」]|(\b(I|We|Article|Section)\b)/.test(originalExcerpt)) {
    score += 10;
    reasons.push("含引文／條文／第一人稱原聲");
  }

  if (score < 60) {
    return {
      tier: "secondary-reference",
      score,
      reasons: [...reasons, "一手文獻訊號不足，降級為背景參考"],
      inferredSourceType,
      inferredYear,
      originalExcerpt,
    };
  }

  return {
    tier: "primary-archival",
    score,
    reasons,
    inferredSourceType,
    inferredYear,
    originalExcerpt,
  };
}

export async function translatePrimaryTextCandidate(
  candidate: PrimaryTextCandidateInput,
  classification: PrimaryTextClassification,
  options: {
    translateFn?: (
      candidate: PrimaryTextCandidateInput,
      classification: PrimaryTextClassification,
    ) => Promise<TranslatedPrimaryTextPayload | null>;
  } = {},
): Promise<DbqSource | null> {
  if (classification.tier !== "primary-archival") return null;

  let payload: TranslatedPrimaryTextPayload | null = null;
  if (options.translateFn) {
    try {
      payload = await options.translateFn(candidate, classification);
    } catch {
      return null;
    }
  } else {
    const config = getServerConfig();
    if (
      isDemoLlmMode(config) ||
      !config.llm.apiKey ||
      !config.llm.baseUrl ||
      !config.llm.model
    ) {
      return null;
    }
    const messages: ChatMessage[] = [
      {
        role: "system",
        content: [
          "你是香港中學歷史科一手史料翻譯與編審員。",
          "請把提供的一手檔案館外文摘錄，忠實直譯成香港中學歷史科慣用的繁體中文書面語（例如 Hitler→希特拉、Stalin→史太林、League of Nations→國際聯盟、Treaty of Versailles→《凡爾賽條約》）。",
          "嚴格規定：",
          "1. 只可翻譯原文已有的意思，**嚴禁增補原文沒有的歷史事實、背景評價或額外句子**。",
          "2. 保留演說第一人稱語氣或條約正式條文語氣。",
          "3. 只輸出 JSON：{ \"usable\": true, \"rejectReason\": \"\", \"title\": \"簡短中文標題（18字內）\", \"provenance\": \"簡短中文出處（20字內，不含『校本』標籤）\", \"year\": \"年份或留空\", \"author\": \"作者／機構或留空\", \"content\": \"忠實繁體中文譯文\" }。",
          "4. 若摘錄只含網頁導覽列、目錄連結、版權聲明、宗教儀式序言、開首稱謂或文件標題，而無實質可供 DBQ 作答的一手史料正文，必須回傳 \"usable\": false、\"rejectReason\": \"簡短原因\"、\"content\": \"\"。",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `網站來源：${candidate.siteLabel}`,
          `原文標題：${candidate.title}`,
          `官方網址：${candidate.url}`,
          `偵測年份：${classification.inferredYear ?? "未知"}`,
          `外文摘錄原文：\n${classification.originalExcerpt}`,
        ].join("\n"),
      },
    ];
    try {
      const res = await requestJsonCompletion(
        {
          baseUrl: config.llm.baseUrl,
          apiKey: config.llm.apiKey,
          model: config.llm.model,
          timeoutMs: 12_000,
          temperature: 0.1,
          maxTokens: 900,
        },
        messages,
        "dbq-primary-text-translation",
      );
      const data = res.data as Partial<TranslatedPrimaryTextPayload> | null;
      if (!data || typeof data.content !== "string") return null;
      payload = {
        usable: typeof data.usable === "boolean" ? data.usable : undefined,
        rejectReason: typeof data.rejectReason === "string" ? data.rejectReason : undefined,
        title: typeof data.title === "string" ? data.title : "",
        provenance: typeof data.provenance === "string" ? data.provenance : "",
        year: typeof data.year === "string" ? data.year : undefined,
        author: typeof data.author === "string" ? data.author : undefined,
        content: data.content,
      };
    } catch {
      return null;
    }
  }

  if (!payload || payload.usable === false) return null;
  const content = normalizeToHkTraditionalChinese(payload.content.trim());
  if (content.length < MIN_TRANSLATED_PRIMARY_CONTENT_CHARS || TRANSLATOR_NO_CONTENT_RE.test(content)) {
    return null;
  }
  // 防止模型大幅腦補原文沒有的背景評價
  if (
    classification.originalExcerpt.length >= 200 &&
    content.length > classification.originalExcerpt.length * 1.4
  ) {
    return null;
  }

  const title =
    normalizeToHkTraditionalChinese(payload.title.trim()).slice(0, 32) ||
    normalizeToHkTraditionalChinese(candidate.title.trim()).slice(0, 32) ||
    "官方檔案館一手文獻摘錄";
  const provenance =
    normalizeToHkTraditionalChinese(payload.provenance.trim()).slice(0, 40) ||
    `${candidate.siteLabel}${classification.inferredYear ? `（${classification.inferredYear}）` : ""}`;
  const year = payload.year?.trim() || classification.inferredYear || undefined;
  const author = payload.author?.trim() || undefined;

  return {
    label: "資料 A",
    title,
    provenance,
    ...(year || author
      ? {
          provenanceMeta: {
            ...(year ? { year } : {}),
            ...(author ? { author: normalizeToHkTraditionalChinese(author) } : {}),
            publisher: candidate.siteLabel,
          },
        }
      : {}),
    content,
    sourceType: classification.inferredSourceType,
    sourceAuthenticity: "verified-published-source",
    sourceUrl: candidate.url,
    originalExcerpt: classification.originalExcerpt,
    sourceNote:
      "由白名單官方檔案館一手文獻摘錄並翻譯為香港歷史科繁體中文；可展開核對外文原文及官方連結。",
  };
}

export async function collectAndTranslatePrimaryTextSources(input: {
  topicId: string;
  topicTitle: string;
  customFocus?: string;
  maxTranslated?: number;
  configOverride?: TutorWebSupplementConfig;
  webCollectFn?: typeof collectTutorWebSupplement;
  translateFn?: (
    candidate: PrimaryTextCandidateInput,
    classification: PrimaryTextClassification,
  ) => Promise<TranslatedPrimaryTextPayload | null>;
}): Promise<CollectPrimaryTextResult> {
  const config = input.configOverride ?? getServerConfig().webSupplement;
  if (!config.enabled || config.mode === "off") {
    return { status: "disabled", primarySources: [], fallbackWebSources: [] };
  }

  const query = buildPrimarySourceSearchQuery({
    topicId: input.topicId,
    topicTitle: input.topicTitle,
    customFocus: input.customFocus,
  });
  if (!query) {
    return { status: "not-used", primarySources: [], fallbackWebSources: [] };
  }

  const collector = input.webCollectFn ?? collectTutorWebSupplement;
  let webResult;
  try {
    webResult = await collector({
      query,
      topicId: input.topicId,
      grounding: "not-covered",
      maxBudgetMs: DEFAULT_PRIMARY_TEXT_BUDGET_MS,
      config: {
        ...config,
        mode: "always",
        allowlist: [...PRIMARY_TEXT_ARCHIVAL_HOSTS],
        maxSources: 4,
        maxCharsPerSource: 12_000,
        budgetMs: DEFAULT_PRIMARY_TEXT_BUDGET_MS,
        fetchTimeoutMs: 4_500,
        provider: {
          ...config.provider,
          siteHints: selectPrimaryArchivalSiteHints(input.topicId, input.customFocus),
        },
      },
    });
  } catch {
    return { status: "failed", primarySources: [], fallbackWebSources: [] };
  }

  const ranked = webResult.promptSources
    .map((source) => ({
      source,
      classification: classifyPrimaryTextCandidate(source, { focusQuery: query }),
    }))
    .sort((a, b) => b.classification.score - a.classification.score);

  const primaryCandidates = ranked.filter((item) => item.classification.tier === "primary-archival");
  const fallbackWebSources = ranked
    .filter((item) => item.classification.tier === "secondary-reference")
    .map((item) => item.source);

  const maxTranslated = Math.max(1, Math.min(2, input.maxTranslated ?? 1));
  const primarySources: DbqSource[] = [];
  for (const item of primaryCandidates.slice(0, maxTranslated)) {
    const translated = await translatePrimaryTextCandidate(item.source, item.classification, {
      translateFn: input.translateFn,
    });
    if (translated) {
      primarySources.push(translated);
    }
  }

  return {
    status: webResult.status,
    primarySources,
    fallbackWebSources,
  };
}
