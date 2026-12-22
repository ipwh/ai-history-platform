import { createHash } from "node:crypto";

import { requireTeacher } from "@/server/auth/guards";
import { newId } from "@/server/db/connection";
import { ApiRouteError, handleRoute, jsonOk } from "@/server/http";
import { createDbqAssetRecord, findDbqAssetBySha256 } from "@/server/repositories/dbq";
import { resolveStorageProvider } from "@/server/storage";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

function detectImageMime(buffer: Buffer, declaredType: string, fileName: string): string | null {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 6 &&
    buffer.subarray(0, 4).toString("ascii") === "GIF8"
  ) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  const normalized = declaredType.split(";")[0]?.trim().toLowerCase();
  if (normalized === "image/jpg") return "image/jpeg";
  if (normalized && ALLOWED_MIMES.has(normalized)) return normalized;
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return null;
}

function extForMime(mime: string): string {
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  return ".png";
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireTeacher(request);
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new ApiRouteError("請使用 multipart/form-data 上載圖片檔案。", 400);
    }

    const form = await request.formData();
    const file = form.get("file");
    const altText = String(form.get("altText") ?? "").trim().slice(0, 200);

    if (!(file instanceof File)) {
      throw new ApiRouteError("請選擇要上載的圖片檔案（PNG／JPG／WebP／GIF）。", 400);
    }
    if (file.size === 0) {
      throw new ApiRouteError("圖片檔案為空，請重新選擇。", 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ApiRouteError("圖片檔案大小不可超過 5 MB。", 400);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const mimeType = detectImageMime(bytes, file.type, file.name);
    if (!mimeType) {
      throw new ApiRouteError("只支援 PNG、JPG、WebP 或 GIF 圖片格式。", 400);
    }

    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const storage = resolveStorageProvider();
    const existing = findDbqAssetBySha256(sha256);
    if (existing && (await storage.exists(existing.storageLocator))) {
      return jsonOk(
        {
          asset: {
            id: existing.id,
            imageUrl: `/api/dbq/assets/${existing.id}`,
            mimeType: existing.mimeType,
            altText: existing.altText,
          },
          deduplicated: true,
        },
        201,
      );
    }

    const assetId = newId("dbqimg");
    const key = `dbq-assets/${assetId}${extForMime(mimeType)}`;
    const locator = await storage.save(key, bytes);

    const record = createDbqAssetRecord({
      id: assetId,
      promptId: null,
      storageLocator: locator,
      mimeType,
      altText: altText || file.name,
      contentSha256: sha256,
    });

    return jsonOk(
      {
        asset: {
          id: record.id,
          imageUrl: `/api/dbq/assets/${record.id}`,
          mimeType: record.mimeType,
          altText: record.altText,
        },
        deduplicated: false,
      },
      201,
    );
  });
}
