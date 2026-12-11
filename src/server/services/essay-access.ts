/**
 * 歷史科論述題自學功能的伺服器端存取守衛。
 *
 * 校本規則：
 *   - 啟用學校登入時：
 *     - 教師／管理員 → 放行（完整模式測試身分，`teacher:`／`admin:` 獨立紀錄，可切換初中／高中）。
 *     - 高中學生（中四至中六）→ 已完成名冊核對，若 `ESSAY_ALLOWED_CLASSES` 有設定則須在名單內，
 *       進入完整 DSE 四階模式（`full`）。
 *     - 初中學生（中一至中三）→ 已完成名冊核對即進入初中論述自學模式（`s3-bridge`，
 *       開放審題拆解與單段 PEEL 精練，並限定初中課題 topic-1 至 topic-12）。
 *     - 未核對名冊者或名單外高中班別 → 403。
 *   - 未啟用學校登入（本機示範模式）→ 沿用匿名示範學習者 ID 放行。
 */
import {
  essayAccessState,
  essayModeForUser,
  type EssayAccessState,
  type EssayMode,
} from "@/lib/essay-access";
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
  essayMode: EssayMode;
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
      essayMode: "full",
      staffPreview: false,
    };
  }

  const actor = await requireStudentOrTeacher(request);
  if (!actor.user || !actor.learnerId) {
    throw new ApiRouteError("請先以學校 Google 帳戶登入", 401);
  }

  const state = essayAccessState(actor.user, essay.allowedClasses);
  const mode = essayModeForUser(actor.user, essay.allowedClasses);

  if (mode === "s3-bridge") {
    return {
      user: actor.user,
      learnerId: actor.learnerId,
      accessState: state,
      essayMode: "s3-bridge",
      staffPreview: false,
    };
  }

  if (state === "unverified") {
    throw new ApiRouteError(
      "你的帳戶尚未完成學生名冊核對，暫不可使用論述自學功能；請聯絡歷史科老師。",
      403,
    );
  }
  if (state === "junior-restricted") {
    throw new ApiRouteError(
      "歷史科論述題自學功能只開放予已完成名冊核對的中一至中六學生及教職員使用。",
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
    essayMode: mode,
    staffPreview: state === "staff-preview",
  };
}

export async function guardSeniorEssayPage(currentPath: string): Promise<{
  user: SessionUser | null;
  accessState: EssayAccessState;
  essayMode: EssayMode;
  demoMode: boolean;
}> {
  const { auth, essay } = getServerConfig();
  if (!auth.enabled) {
    return { user: null, accessState: "allowed", essayMode: "full", demoMode: true };
  }
  const user = await guardStudentPage(currentPath);
  return {
    user,
    accessState: essayAccessState(user, essay.allowedClasses),
    essayMode: essayModeForUser(user, essay.allowedClasses),
    demoMode: false,
  };
}
