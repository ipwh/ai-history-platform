/**
 * 高中 DSE 歷史科論述題（卷二）自學功能的伺服器端存取守衛。
 *
 * 校本規則：
 *   - 啟用學校登入時：
 *     - 教師／管理員 → 放行（測試身分，`teacher:`／`admin:` 獨立紀錄）。
 *     - 學生 → 必須已完成名冊核對，且屬中四至中六（level = 4）；若環境變數
 *       `ESSAY_ALLOWED_CLASSES` 有設定，班別亦必須在名單之內。
 *     - 初中學生（中一至中三）或未核對名冊者 → 403。
 *   - 未啟用學校登入（本機示範模式）→ 沿用匿名示範學習者 ID 放行。
 */
import { essayAccessState, type EssayAccessState } from "@/lib/essay-access";
import type { SessionUser } from "@/lib/types";
import {
  guardStudentPage,
  isAuthEnabled,
  requireStudentOrTeacher,
  resolveLearnerId,
} from "../auth/guards";
import { getServerConfig } from "../config";
import { ApiRouteError } from "../http";

export interface EssayActor {
  user: SessionUser | null;
  learnerId: string;
  accessState: EssayAccessState;
  staffPreview: boolean;
}

export async function requireSeniorEssayAccess(
  request: Request,
  fallbackLearnerId?: string | null,
): Promise<EssayActor> {
  const { essay } = getServerConfig();

  if (!isAuthEnabled()) {
    const learnerId = await resolveLearnerId(request, fallbackLearnerId);
    return {
      user: null,
      learnerId,
      accessState: "allowed",
      staffPreview: false,
    };
  }

  const actor = await requireStudentOrTeacher(request);
  if (!actor.user || !actor.learnerId) {
    throw new ApiRouteError("請先以學校 Google 帳戶登入", 401);
  }

  const state = essayAccessState(actor.user, essay.allowedClasses);
  if (state === "unverified") {
    throw new ApiRouteError(
      "你的帳戶尚未完成學生名冊核對，暫不可使用高中 DSE 論述自學功能；請聯絡歷史科老師。",
      403,
    );
  }
  if (state === "junior-restricted") {
    throw new ApiRouteError(
      "DSE 歷史科論述題自學功能只開放予高中（中四至中六）中文組學生使用。",
      403,
    );
  }
  if (state === "class-restricted") {
    throw new ApiRouteError(
      "你的班別目前未列入高中中文組論述題自學開放名單；如有疑問請向歷史科老師查詢。",
      403,
    );
  }

  return {
    user: actor.user,
    learnerId: actor.learnerId,
    accessState: state,
    staffPreview: state === "staff-preview",
  };
}

export async function guardSeniorEssayPage(currentPath: string): Promise<{
  user: SessionUser | null;
  accessState: EssayAccessState;
  demoMode: boolean;
}> {
  const { auth, essay } = getServerConfig();
  if (!auth.enabled) {
    return { user: null, accessState: "allowed", demoMode: true };
  }
  const user = await guardStudentPage(currentPath);
  return {
    user,
    accessState: essayAccessState(user, essay.allowedClasses),
    demoMode: false,
  };
}
