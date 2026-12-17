import { NextResponse } from "next/server";

import { requireStudentOrTeacher, requireTeacher } from "@/server/auth/guards";
import { ApiRouteError, handleRoute, requireParam } from "@/server/http";
import {
  getDbqAssetById,
  getDbqPromptInternal,
  isAssetInVerifiedMediaLibrary,
} from "@/server/repositories/dbq";
import { regenerateMissingCartoonAsset } from "@/server/services/dbq-cartoon-generator";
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
    // 否則（草稿／停用／未核實素材）嚴格只限教師／管理員存取。
    const verifiedMedia = isAssetInVerifiedMediaLibrary(asset.id);
    if (verifiedMedia) {
      await requireStudentOrTeacher(request);
    } else if (asset.promptId) {
      const prompt = getDbqPromptInternal(asset.promptId);
      if (!prompt || prompt.status !== "published") {
        await requireTeacher(request);
      } else {
        await requireStudentOrTeacher(request);
      }
    } else {
      await requireTeacher(request);
    }

    let bytes = await readStoredFile(asset.storageLocator);
    if (!bytes && asset.promptId) {
      bytes = await regenerateMissingCartoonAsset(asset);
    }
    if (!bytes) {
      throw new ApiRouteError("圖片檔案已遺失或尚未寫入儲存層", 404);
    }

    const contentType = asset.mimeType || "image/png";
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=3600",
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
