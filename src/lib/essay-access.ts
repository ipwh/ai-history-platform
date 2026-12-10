import { levelFromClassName } from "./student-level";
import { SENIOR_SECONDARY_LEVEL, type SessionUser } from "./types";

/**
 * 香港 DSE 歷史科論述題（卷二）自學功能的存取狀態。
 *
 * 校本規則（2026-12-03 擁有者確認）：
 *   - 對象：中四至中六中文組學生（預設開放予名冊內全部 4/5/6 年級學生，
 *     可透過環境變數 `ESSAY_ALLOWED_CLASSES` 作班別微調）。
 *   - 教師／管理員：放行並標示為測試模式（使用 `teacher:`／`admin:` 獨立紀錄）。
 *   - 初中學生（1/2/3 年級）：隱藏入口且伺服器端回傳 403。
 */
export type EssayAccessState =
  | "allowed"
  | "staff-preview"
  | "anonymous"
  | "unverified"
  | "junior-restricted"
  | "class-restricted";

export function normalizeAllowedEssayClasses(classes: readonly string[] | null | undefined): string[] {
  if (!classes || classes.length === 0) return [];
  return classes
    .map((entry) => entry.trim().toUpperCase())
    .filter((entry) => entry.length > 0);
}

export function essayAccessState(
  user: SessionUser | null,
  allowedClasses: readonly string[] = [],
): EssayAccessState {
  if (user === null) return "anonymous";
  if (user.role !== "student") return "staff-preview";
  if (!user.rosterVerified) return "unverified";

  const level = levelFromClassName(user.className);
  if (level !== SENIOR_SECONDARY_LEVEL) return "junior-restricted";

  const normalizedAllowed = normalizeAllowedEssayClasses(allowedClasses);
  if (normalizedAllowed.length > 0) {
    const studentClass = user.className?.trim().toUpperCase() ?? "";
    if (!normalizedAllowed.includes(studentClass)) {
      return "class-restricted";
    }
  }

  return "allowed";
}

export function canAccessEssayFeature(
  user: SessionUser | null,
  allowedClasses: readonly string[] = [],
): boolean {
  const state = essayAccessState(user, allowedClasses);
  return state === "allowed" || state === "staff-preview";
}

export type EssayMode = "full" | "s3-bridge" | "denied";

/** 中三論述銜接模式只開放審題拆解（unpack）及單段 PEEL 精練（paragraph） */
export const ESSAY_BRIDGE_STAGES = ["unpack", "paragraph"] as const;

export function isStageAllowedInMode(stage: string, mode: EssayMode): boolean {
  if (mode === "full") return true;
  if (mode === "s3-bridge") {
    return (ESSAY_BRIDGE_STAGES as readonly string[]).includes(stage);
  }
  return false;
}

export function essayModeForUser(
  user: SessionUser | null,
  allowedClasses: readonly string[] = [],
): EssayMode {
  const state = essayAccessState(user, allowedClasses);
  if (state === "allowed" || state === "staff-preview") return "full";
  if (
    user !== null &&
    user.role === "student" &&
    user.rosterVerified &&
    levelFromClassName(user.className) === 3
  ) {
    return "s3-bridge";
  }
  return "denied";
}
