import { ApiError } from "@/lib/api-client";
import {
  isSectionPractisable,
  type Difficulty,
  type PracticeQuestionSource,
  type QuestionType,
  type SectionWithCount,
  type TopicOverview,
} from "@/lib/types";

export interface PracticePrefs {
  questionType: QuestionType;
  difficulty: Difficulty;
  questionCount: 5 | 10;
}

export const DEFAULT_PRACTICE_PREFS: PracticePrefs = {
  questionType: "mc",
  difficulty: "advanced",
  questionCount: 10,
};

export const PRACTICE_COUNTS: readonly (5 | 10)[] = [10, 5];

export const PRACTICE_PREFS_KEY = "hk-history-practice-prefs";

export function parsePracticePrefs(raw: string): PracticePrefs {
  if (!raw) return DEFAULT_PRACTICE_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<PracticePrefs>;
    const questionType: QuestionType = parsed.questionType === "fill" ? "fill" : "mc";
    const difficulty: Difficulty =
      parsed.difficulty === "basic" ||
      parsed.difficulty === "advanced" ||
      parsed.difficulty === "challenge"
        ? parsed.difficulty
        : "advanced";
    const questionCount: 5 | 10 = parsed.questionCount === 5 ? 5 : 10;
    return { questionType, difficulty, questionCount };
  } catch {
    return DEFAULT_PRACTICE_PREFS;
  }
}

export function readPracticePrefs(): PracticePrefs {
  if (typeof window === "undefined") return DEFAULT_PRACTICE_PREFS;
  try {
    return parsePracticePrefs(window.localStorage.getItem(PRACTICE_PREFS_KEY) ?? "");
  } catch {
    return DEFAULT_PRACTICE_PREFS;
  }
}

export function writePracticePrefs(prefs: PracticePrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRACTICE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* 瀏覽器停用儲存空間時仍可正常使用 */
  }
}

export interface StartAttempt {
  mode: "standard" | "wrong-only";
  questionSource: PracticeQuestionSource;
}

export interface StartFailureGuidance {
  heading: string;
  lines: string[];
  canSwitchToBank: boolean;
  canSwitchToStandard: boolean;
}

/** 主題不可選時的原因 */
export function unavailableReason(
  section: SectionWithCount,
  source: PracticeQuestionSource,
): string {
  if (section.materialBlockCount === 0) {
    return "此主題暫未匯入教材，教師可在後台補充";
  }
  if (source === "ai") {
    return "此主題的教材仍未開放給學生，AI 不能據此出題；可請歷史科教師開放教材";
  }
  return "此主題暫時沒有已發布的題目，教師可在後台發布題目或開放教材";
}

/** 主題不可選時顯示的短標示 */
export function unavailableLabel(
  section: SectionWithCount,
  source: PracticeQuestionSource,
): string {
  if (section.materialBlockCount === 0) return "未有教材";
  return source === "ai" ? "AI 未開放" : "未有題目";
}

/** 開始練習失敗時，給學生可行動的下一步 */
export function describeStartFailure(
  error: unknown,
  attempt: StartAttempt | null,
): StartFailureGuidance | null {
  if (!attempt) return null;
  const message = error instanceof Error ? error.message : String(error);
  const status = error instanceof ApiError ? error.status : 0;

  if (status === 409 && message.includes("錯題")) {
    return {
      heading: "目前沒有可以重做的錯題",
      lines: [
        "先完成一次完整練習，之後答錯或標記「需要重溫」的題目就會出現在這裡。",
        "你也可以改選其他主題後再試。",
      ],
      canSwitchToBank: false,
      canSwitchToStandard: true,
    };
  }

  if (status === 409 && message.includes("尚未開放學生使用")) {
    return {
      heading: "所選主題的教材仍未開放給學生使用",
      lines: [
        "教師仍在確認教材的發布條件及內容，因此系統不會用這些教材出題。",
        "你可以改用已發布題庫題目練習、改選其他主題，或請歷史科教師開放教材。",
      ],
      canSwitchToBank: attempt.questionSource === "ai",
      canSwitchToStandard: false,
    };
  }

  if (status === 409) {
    return {
      heading: "所選主題暫時沒有可用題目",
      lines: [
        "試試其他主題、其他題型或不同難度；若全部主題都是這樣，請向歷史科教師反映。",
      ],
      canSwitchToBank: attempt.questionSource === "ai",
      canSwitchToStandard: false,
    };
  }

  if (status === 429) {
    return {
      heading: "短時間內的 AI 出題次數已達上限",
      lines: [
        "稍後可以再試，或先改用已發布題庫題目練習（不會消耗 AI 額度）。",
      ],
      canSwitchToBank: attempt.questionSource === "ai",
      canSwitchToStandard: false,
    };
  }

  if (status === 502) {
    return {
      heading: "這次未能為所選主題準備題目",
      lines: [
        "可能與主題的教材內容、題數或 AI 服務忙碌有關。",
        "可以減少題目數量、改選其他主題後再試一次，或改用題庫題目。",
      ],
      canSwitchToBank: attempt.questionSource === "ai",
      canSwitchToStandard: false,
    };
  }

  return null;
}

/**
 * 整理課題的可選子主題，依系統策略決定預設出題來源（已接上 AI 時預設全 AI，
 * 若全課題都未開放 AI 教材但有已發布題庫則自動回退為 bank），並預設全選所有可用主題。
 */
export function resolveTopicThemesAndSource(
  topic: TopicOverview,
  demoMode: boolean | null,
): {
  themes: SectionWithCount[];
  effectiveSource: PracticeQuestionSource;
  defaultSelectedIds: string[];
} {
  const themes = topic.sections.flatMap((section) =>
    section.children.length > 0 ? section.children : [section],
  );
  const preferredSource: PracticeQuestionSource = demoMode === false ? "ai" : "bank";
  const aiAvailable = themes.filter((theme) => isSectionPractisable(theme, "ai"));
  const bankAvailable = themes.filter((theme) => isSectionPractisable(theme, "bank"));

  const effectiveSource: PracticeQuestionSource =
    preferredSource === "ai" && aiAvailable.length === 0 && bankAvailable.length > 0
      ? "bank"
      : preferredSource;

  const defaultSelectedIds = themes
    .filter((theme) => isSectionPractisable(theme, effectiveSource))
    .map((theme) => theme.id);

  return { themes, effectiveSource, defaultSelectedIds };
}
