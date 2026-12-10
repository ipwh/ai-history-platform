import { TUTOR_NAME } from "@/lib/site";
import {
  HISTORY_TERM_GROUPS,
  findLooseHistoryTerms,
  normalizeHistoryAnswer,
} from "@/lib/history-lexicon";
import { countAnsweredTutorQuestionsSince } from "../repositories/tutor";
import type { TutorMessage } from "../repositories/tutor";
import { hasHistoricalYearSignal } from "./tutor-query";

export const TUTOR_DAILY_LIMIT = 15;
export const TUTOR_OFF_TOPIC_REPLY = `我是你的${TUTOR_NAME}，只能討論歷史科相關話題喔！你可以告訴我你想探討哪一個歷史事件或課題嗎？`;

const HONG_KONG_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * 英文疑問詞本身不可當作歷史專名（Sprint 29，2026-11-07）。
 *
 * 詞庫收了「WHO」（世界衛生組織）等英文縮寫別名；正規化會去掉空格，於是任何
 * 以 who／what／how 開首的英文句子都逐字包含該別名。實測：
 * 「Who won the World Cup in 2022?」「who won the game」都會通過歷史科硬閘。
 * 疑問詞沒有辨識價值，一律不參與專名比對。
 */
const ENGLISH_INTERROGATIVES: ReadonlySet<string> = new Set([
  "who",
  "whose",
  "whom",
  "what",
  "when",
  "where",
  "which",
  "why",
  "how",
]);

const HISTORY_TERMS = HISTORY_TERM_GROUPS.flatMap((group) => [
  group.canonical,
  ...group.aliases,
])
  .filter((term) => term.trim().length >= 2)
  .filter((term) => !ENGLISH_INTERROGATIVES.has(term.trim().toLowerCase()))
  // 必須用與提問相同的正規化（去空白、全半形、繁簡）。原本只用 toLowerCase，
  // 令帶空格的英文別名（"industrial revolution"、"japanese occupation"、
  // "treaty of versailles"…）永遠對不上已去空白的提問，"Industrial Revolution"
  // 因此被當成離題（2026-11-02 修正）。
  .map((term) => normalizeHistoryAnswer(term))
  .filter((term) => term.length >= 2)
  .filter((term) => !ENGLISH_INTERROGATIVES.has(term));

const SHORT_FOLLOW_UP =
  /^(?:點解|為甚麼|為什麼|原因呢|邊一年|哪一年|何時|幾時|然後呢|結果呢|有什麼影響|有何影響|呢個呢|那麼呢|之後呢|咁跟住呢|咁跟住點|(?:跟住|之後|最後)點(?:呀|啊|呢)?|咁之後發生咩事|咁佢最後點|後來呢|有咩結果|咁結果係點|咁呢個有咩影響|仲有呢|仲有冇|仲有無|仲是否有|仲有乜|講多啲|講多d|再講多啲|再講多少少|可否再說|可以再講|再解釋|詳細一點|再舉例)$/;

/**
 * 短追問的完整寫法（2026-11-06 實測補強）。
 *
 * 正則只覆蓋以「點解」「為甚麼」等**開首**的追問；學生實際會打「即係點解？」
 * 「咁又係點解？」「你講的第二點點解？」「第二點呢？」，這些全部被當成離題而
 * 收到「只能討論歷史科」。這裡改為逐句比對（已正規化，即去空白及標點），
 * 只接受完整的追問句式，避免把含這些字樣的長提問當成追問。
 */
const SHORT_FOLLOW_UP_PHRASES: ReadonlySet<string> = new Set([
  "即係點解",
  "咁即係點解",
  "咁又係點解",
  "咁點解",
  "即係為甚麼",
  "咁係咩意思",
  "係咩意思",
  "點樣",
  "咁點樣",
  "咁即係點",
  "係咪咁",
  "對唔對",
  "啱唔啱",
  "有冇記錯",
  "有沒記錯",
  "我理解得啱唔啱",
  "我理解啱唔啱",
  "我理解得對唔對",
  "第二點",
  "第二點呢",
  "第二點點解",
  "你講的第二點",
  "你講的第二點點解",
  "第一點呢",
  "第三點呢",
  "可否再解釋",
  "可以再解釋",
  "可否舉例",
  "舉個例",
  "再深入一點",
  "深入一點",
  "用簡單方法解釋",
  "有甚麼證據",
  "有咩證據",
  "這是否最重要原因",
  "是否最重要原因",
  "咁呢",
  "仲有咩",
  "仲有咩例子",
  "仲有冇",
  "仲有無",
  "仲是否有",
  "仲有乜",
  "講多啲",
  "講多d",
  "再講多啲",
  "講多一點",
  "說多一點",
]);

/**
 * 英文短追問。
 *
 * 須在**原文**比對（`normalizeHistoryAnswer` 會去掉空格，`why` 與
 * `whatdoyoumean` 無法再分詞）。同樣只接受完整短句，長提問不會因此放行。
 */
const SHORT_FOLLOW_UP_EN: ReadonlySet<string> = new Set([
  "why",
  "why so",
  "why is that",
  "why did that happen",
  "how so",
  "how come",
  "how exactly",
  "in what way",
  "what do you mean",
  "what does that mean",
  "can you explain",
  "can you explain more",
  "explain more",
  "explain further",
  "tell me more",
  "go deeper",
  "more detail",
  "more details",
  "and then",
  "what happened next",
  "is that correct",
  "am i right",
  "did i get this right",
  "did i get that right",
  "what else",
  "anything else",
  "for example",
  "give an example",
]);

function isShortEnglishFollowUp(message: string): boolean {
  const key = message
    .toLowerCase()
    .replace(/[^a-z\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return SHORT_FOLLOW_UP_EN.has(key);
}

export function hongKongTimestamp(now = new Date()): string {
  return `${new Date(now.getTime() + HONG_KONG_OFFSET_MS).toISOString().slice(0, -1)}+08:00`;
}

export function hongKongDayStart(now = new Date()): string {
  const hongKongDate = new Date(now.getTime() + HONG_KONG_OFFSET_MS).toISOString().slice(0, 10);
  return `${hongKongDate}T00:00:00.000+08:00`;
}

export function isHistoryTopicPrompt(message: string): boolean {
  const normalized = normalizeHistoryAnswer(message);
  if (HISTORY_TERMS.some((term) => normalized.includes(term))) return true;
  // 錯一個字的專名（「凡爾塞條約」）仍屬歷史提問：逐字比對會把它當成離題。
  if (findLooseHistoryTerms(normalized).length > 0) return true;
  // Sprint 29：只接受歷史年代（1999 年或以前）的年份。原本任何四位數字都放行，
  // 令「Who won the World Cup in 2022?」進入歷史學伴。
  return hasHistoricalYearSignal(normalized);
}

export function isShortHistoryFollowUp(message: string): boolean {
  const normalized = normalizeHistoryAnswer(message);
  if (normalized.length > 24) return false;
  if (SHORT_FOLLOW_UP.test(normalized)) return true;
  return SHORT_FOLLOW_UP_PHRASES.has(normalized) || isShortEnglishFollowUp(message);
}

export interface TutorChatTurn {
  role: "user" | "assistant";
  content: string;
}

/**
 * 只保留「有回覆」的學生提問，並以 assistant 訊息作結。
 *
 * 學生提問在呼叫模型**之前**就會寫入資料庫；若該次請求失敗（上游錯誤、逾時、
 * 串流中斷、額度用盡），資料庫會留下一則沒有回覆的提問。若把這種提問照樣送去模型，
 * 模型會見到連續兩則學生訊息，於是同時回答上一則（學生已見過錯誤訊息）的問題——
 * 2026-10-27 使用者回報就是這樣：問「凡爾賽條約」失敗後再問「文藝復興如何導致宗教
 * 改革」，回覆把兩題一起答，並因為其中一題沒有教材依據而令整個標示降級。
 *
 * 規則：
 *   1. 連續的學生訊息只保留**最新**一則（較舊的是沒有回覆的提問）；
 *   2. 結尾若是學生訊息（最新一則仍未回覆）便丟棄，因為本次提問會另行附加。
 *
 * 不刪除資料庫內的提問：提問仍保留在對話紀錄中，只是不再送去模型。每日額度只計
 * 「已成功取得回覆」的提問（見 repositories/tutor 的 countAnsweredTutorQuestionsSince），
 * 所以保留失敗的提問不會令額度回水，亦不影響用量語意。
 */
export function answeredTurnsOnly(messages: TutorChatTurn[]): TutorChatTurn[] {
  const turns: TutorChatTurn[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      const last = turns[turns.length - 1];
      if (last?.role === "user") turns[turns.length - 1] = { role: "user", content: message.content };
      else turns.push({ role: "user", content: message.content });
    } else {
      turns.push({ role: "assistant", content: message.content });
    }
  }
  if (turns[turns.length - 1]?.role === "user") turns.pop();
  return turns;
}

/**
 * 對話上文：剔除離題輪次（學生離題句 + 固定引導句）。
 *
 * 離題回覆會保留在資料庫讓學生重看（決策 2），但它是平台的固定句子，不是教材內容；
 * 若照樣送去模型，模型會把「我是你的歷史科自學學伴……」當成自己說過的話，甚至模仿
 * 那種拒絕語氣。因此建立上下文時要連同該輪提問一併移除。
 */
export function tutorTurnsForContext(messages: TutorMessage[]): TutorChatTurn[] {
  const turns: TutorChatTurn[] = [];
  for (const message of messages) {
    if (message.role === "assistant") {
      if (message.groundingStatus === "off-topic") {
        if (turns[turns.length - 1]?.role === "user") turns.pop();
        continue;
      }
      turns.push({ role: "assistant", content: message.content });
      continue;
    }
    turns.push({ role: "user", content: message.content });
  }
  return turns;
}

export function tutorDailyUsage(learnerId: string, now = new Date()): {
  used: number;
  remaining: number;
} {
  const used = countAnsweredTutorQuestionsSince(learnerId, hongKongDayStart(now));
  return { used, remaining: Math.max(0, TUTOR_DAILY_LIMIT - used) };
}
