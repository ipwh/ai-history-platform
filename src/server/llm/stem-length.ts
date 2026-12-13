/**
 * 練習題（選擇題、填充題）的「題幹字數」共用規則（單一事實來源）。
 *
 * 題幹過長會令學生在手機及 iPad 上閱讀吃力，也往往代表模型把整段教材原文照抄。
 * 這組常數及檢查同時提供給提示詞（`prompt.ts`）與輸出驗證（`validation.ts`），
 * 超過硬上限的題目在生成階段即會被丟棄並觸發自動重寫或補題。
 */

/** 選擇題題幹目標字數下限（提示詞與參考用） */
export const MC_STEM_TARGET_MIN = 15;
/** 選擇題題幹目標字數上限（提示詞與參考用） */
export const MC_STEM_TARGET_MAX = 55;
/** 選擇題題幹正規化後的硬上限：超過即丟棄 */
export const MC_STEM_HARD_MAX = 90;

/** 填充題題幹目標字數下限（提示詞與參考用） */
export const FILL_STEM_TARGET_MIN = 15;
/** 填充題題幹目標字數上限（提示詞與生成模板使用） */
export const FILL_STEM_TARGET_MAX = 50;
/** 填充題題幹正規化後的硬上限：超過即丟棄 */
export const FILL_STEM_HARD_MAX = 90;

export interface StemLengthCheck {
  /** 題幹是否合格（false = 必須丟棄） */
  ok: boolean;
  /** 不合格原因（繁體中文，供教師端及伺服器日誌顯示） */
  reason: string | null;
}

/** 把空白及零寬字元收斂為單一空白並去除首尾空白 */
export function normalizeStem(stem: string): string {
  return stem
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 選擇題題幹長度檢查。
 *
 * @param stem 學生可見的題幹（`question.question`）
 */
export function checkMcStem(stem: string): StemLengthCheck {
  const normalized = normalizeStem(stem);
  if (normalized.length === 0) {
    return { ok: false, reason: "選擇題的題幹是空白" };
  }
  if (normalized.length > MC_STEM_HARD_MAX) {
    return {
      ok: false,
      reason:
        `選擇題的題幹長度 ${normalized.length} 字超過上限 ${MC_STEM_HARD_MAX} 字：` +
        `題幹過長會影響學生閱讀，請精簡至 ${MC_STEM_TARGET_MIN} 至 ${MC_STEM_TARGET_MAX} 字內，只保留作答必需的史實線索`,
    };
  }
  return { ok: true, reason: null };
}
