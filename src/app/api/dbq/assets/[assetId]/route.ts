import { NextResponse } from "next/server";

import { requireStudentOrTeacher, requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, requireParam } from "@/server/http";
import { getDbqAssetById, getDbqPromptInternal } from "@/server/repositories/dbq";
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

    // 嚴格隔離：若該圖片屬於草稿／停用／尚未綁定題組，只限教師／管理員存取
    if (asset.promptId) {
      const prompt = getDbqPromptInternal(asset.promptId);
      if (!prompt || prompt.status !== "published") {
        await requireTeacher(request);
      } else {
        await requireStudentOrTeacher(request);
      }
    } else {
      await requireTeacher(request);
    }

    const bytes = await readStoredFile(asset.storageLocator);
    if (!bytes) {
      throw new ApiRouteError("圖片檔案已遺失或尚未寫入儲存層", 404);
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType || "image/png",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
