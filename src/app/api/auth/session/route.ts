import { canAccessEssayFeature, essayModeForUser } from "@/lib/essay-access";
import { authStatusSchema } from "@/lib/types";
import { getServerConfig } from "@/server/config";
import { getSessionUser } from "@/server/auth/session";
import { handleRoute, jsonOk } from "@/server/http";

export const runtime = "nodejs";

/** 目前的登入狀態：前端用來顯示帳戶及決定是否顯示登入按鈕 */
export async function GET() {
  return handleRoute(async () => {
    const { auth, essay } = getServerConfig();
    const user = await getSessionUser();
    const essayAllowed = auth.enabled
      ? canAccessEssayFeature(user, essay.allowedClasses)
      : true;
    const essayMode = auth.enabled ? essayModeForUser(user, essay.allowedClasses) : "full";
    return jsonOk(
      authStatusSchema.parse({
        enabled: auth.enabled,
        requireSignIn: auth.requireSignIn,
        schoolDomains: auth.schoolDomains,
        user,
        essayAllowed,
        essayMode,
      }),
    );
  });
}
