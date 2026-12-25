import { NextResponse } from "next/server";

import { requireStudentOrTeacher, requireTeacher, resolveOptionalLearnerId } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, requireParam } from "@/server/http";
import {
  getDbqAssetById,
  getDbqPromptInternal,
  isAssetInVerifiedMediaLibrary,
} from "@/server/repositories/dbq";
import { readStoredFile } from "@/server/storage";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  return handleRoute(async () => {
    const { assetId: rawAssetId } = await context.params;
    const assetId = requireParam(rawAssetId, "assetId");
    const asset = getDbqAssetById(assetId);
    if (!asset) {
      throw new ApiRouteError("找不到指定的資料題圖片資產", 404);
    }

    // 嚴格隔離：若該圖片屬於已發布題組，或屬於已核實的校本史料庫，容許學生與教師存取；
    // 學生個人 AI 生成之私人題組圖片只限建立者本人或教師／管理員存取（P3-1）。
    const verifiedMedia = isAssetInVerifiedMediaLibrary(asset.id);
    if (verifiedMedia) {
      await requireStudentOrTeacher(request);
    } else if (asset.promptId) {
      const prompt = getDbqPromptInternal(asset.promptId);
      if (!prompt || prompt.status !== "published") {
        await requireTeacher(request);
      } else {
        const actor = await requireStudentOrTeacher(request);
        const effectiveLearnerId =
          actor.learnerId ??
          (await resolveOptionalLearnerId(
            request,
            new URL(request.url).searchParams.get("learnerId"),
          ));
        if (
          prompt.createdBy.startsWith("student:") &&
          !actor.isTeacher &&
          prompt.createdBy !== `student:${effectiveLearnerId}`
        ) {
          throw new ApiRouteError("無權存取其他學生的私人資料題圖片", 403);
        }
      }
    } else {
      await requireTeacher(request);
    }

    // 避免在學生 GET 請求內觸發未計入配額的付費圖片生成（P1-2）。
    const bytes = await readStoredFile(asset.storageLocator);
    if (!bytes) {
      throw new ApiRouteError("圖片檔案已遺失或尚未寫入儲存層", 404);
    }

    const contentType = asset.mimeType || "image/png";
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    };
    if (contentType === "image/svg+xml") {
      headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'";
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers,
    });
  });
}
