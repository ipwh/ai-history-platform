import { levelFromClassName } from "./student-level";
import { SENIOR_SECONDARY_LEVEL, type SessionUser } from "./types";

/**
 * 歷史科論述題自學功能的存取狀態。
 *
 * 校本規則：
 *   - 完整高中 DSE 論述（`full`）：中四至中六中文組學生（預設開放予名冊內全部 4/5/6 年級學生，
 *     可透過環境變數 `ESSAY_ALLOWED_CLASSES` 作班別微調），及教師／管理員（測試模式）。
 *   - 初中論述自學（`s3-bridge`，內部沿用既有列舉值以保向後相容）：
 *     所有已完成名冊核對的中一至中三學生（level 1/2/3），只開放審題拆解（unpack）及
 *     單段 PEEL 精練（paragraph），並嚴格限定使用初中課題（topic-1 至 topic-12）。
 *   - 注意：`essayAccessState()` 保持回傳完整高中存取狀態（初中學生回 `"junior-restricted"`），
 *     實際分流由 `essayModeForUser()` 決定。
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

/** 初中論述自學模式（中一至中三）只開放審題拆解（unpack）及單段 PEEL 精練（paragraph） */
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
  const level = user?.className ? levelFromClassName(user.className) : null;
  if (
    user !== null &&
    user.role === "student" &&
    user.rosterVerified &&
    (level === 1 || level === 2 || level === 3)
  ) {
    return "s3-bridge";
  }
  return "denied";
}
