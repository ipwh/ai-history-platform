/**
 * DBQ 圖片資產的 Cloud Storage 同步鏡像。
 *
 * 目的：Cloud Run 的容器本機磁碟（/tmp/data/uploads）會在縮容或重新部署後消失。
 * 當系統已設定 `BACKUP_BUCKET`（與 SQLite 備份共用同一個私人 bucket）時，
 * 所有存入 `dbq-assets/` 的圖片會同步上傳至 Cloud Storage，並在冷啟動後首次讀取
 * 若本機遺失時自動從 Cloud Storage 還原並寫回本機快取。
 * 本機開發（未設定 BACKUP_BUCKET）不會發出任何外網請求。
 */
import path from "node:path";

import { getServerConfig, type BackupConfig } from "../config";
import { fetchGcpMetadataAccessToken } from "../llm/chat-client";

const STORAGE_API_BASE = "https://storage.googleapis.com";
const UPLOAD_BASE = "https://storage.googleapis.com/upload/storage/v1";
const MIRROR_TIMEOUT_MS = 20_000;

export interface DbqAssetMirrorIO {
  fetchImpl?: typeof fetch;
  tokenProvider?: () => Promise<string>;
  backupConfig?: BackupConfig;
  /** 失敗時的額外重試次數（預設 2，即最多嘗試 3 次） */
  retryAttempts?: number;
  /** 重試指數退避起始延遲（毫秒，預設 400） */
  retryBaseDelayMs?: number;
}

function isTransientHttpStatus(status: number): boolean {
  return status >= 500 || status === 408 || status === 429;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractDbqAssetFileName(keyOrLocator: string): string | null {
  const normalized = keyOrLocator.replace(/\\/g, "/").trim();
  if (!normalized) return null;
  const baseName = path.posix.basename(normalized);
  if (!baseName || baseName === "." || baseName === "..") return null;
  if (
    normalized.includes("/dbq-assets/") ||
    normalized.startsWith("dbq-assets/") ||
    baseName.startsWith("dbqimg_") ||
    baseName.startsWith("dbqcartoon_")
  ) {
    return baseName;
  }
  return null;
}

/** 教學教材等一般上載檔的 GCS 物件路徑（防止 Cloud Run 縮容後遺失上載教材，P2-6）。 */
export function normalizeUploadObjectKey(keyOrLocator: string): string | null {
  const normalized = keyOrLocator.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!normalized || normalized.includes("..")) return null;
  const uploadsMarker = normalized.lastIndexOf("/uploads/");
  const rel = uploadsMarker >= 0 ? normalized.slice(uploadsMarker + "/uploads/".length) : normalized;
  if (!rel || rel.startsWith(".") || rel.includes("..")) return null;
  return rel;
}

export async function mirrorUploadToGcs(
  keyOrLocator: string,
  data: Buffer,
  io: DbqAssetMirrorIO = {},
): Promise<boolean> {
  const rel = normalizeUploadObjectKey(keyOrLocator);
  const backup = resolveBackup(io);
  if (!rel || !backup.enabled || !backup.bucket) return false;
  const cleanPrefix = backup.prefix.replace(/^\/+|\/+$/g, "");
  const objectName = cleanPrefix ? `${cleanPrefix}/uploads/${rel}` : `uploads/${rel}`;
  const url = `${UPLOAD_BASE}/b/${encodeURIComponent(backup.bucket)}/o?uploadType=media&name=${encodeURIComponent(objectName)}`;
  try {
    const token = await resolveToken(io);
    const response = await (io.fetchImpl ?? fetch)(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/octet-stream",
      },
      body: new Uint8Array(data),
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function restoreUploadFromGcs(
  keyOrLocator: string,
  io: DbqAssetMirrorIO = {},
): Promise<Buffer | null> {
  const rel = normalizeUploadObjectKey(keyOrLocator);
  const backup = resolveBackup(io);
  if (!rel || !backup.enabled || !backup.bucket) return null;
  const cleanPrefix = backup.prefix.replace(/^\/+|\/+$/g, "");
  const objectName = cleanPrefix ? `${cleanPrefix}/uploads/${rel}` : `uploads/${rel}`;
  const url = `${STORAGE_API_BASE}/${encodeURIComponent(backup.bucket)}/${encodeURI(objectName)}?alt=media`;
  try {
    const token = await resolveToken(io);
    const response = await (io.fetchImpl ?? fetch)(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export async function deleteUploadFromGcs(
  keyOrLocator: string,
  io: DbqAssetMirrorIO = {},
): Promise<void> {
  const rel = normalizeUploadObjectKey(keyOrLocator);
  const backup = resolveBackup(io);
  if (!rel || !backup.enabled || !backup.bucket) return;
  const cleanPrefix = backup.prefix.replace(/^\/+|\/+$/g, "");
  const objectName = cleanPrefix ? `${cleanPrefix}/uploads/${rel}` : `uploads/${rel}`;
  const url = `${STORAGE_API_BASE}/storage/v1/b/${encodeURIComponent(backup.bucket)}/o/${encodeURIComponent(objectName)}`;
  try {
    const token = await resolveToken(io);
    await (io.fetchImpl ?? fetch)(url, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
  } catch {
    // Best-effort cleanup
  }
}

export function dbqAssetGcsObjectName(prefix: string, fileName: string): string {
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, "");
  return cleanPrefix ? `${cleanPrefix}/dbq-assets/${fileName}` : `dbq-assets/${fileName}`;
}

function resolveBackup(io: DbqAssetMirrorIO): BackupConfig {
  return io.backupConfig ?? getServerConfig().backup;
}

async function resolveToken(io: DbqAssetMirrorIO): Promise<string> {
  if (io.tokenProvider) return io.tokenProvider();
  return fetchGcpMetadataAccessToken();
}

export async function mirrorDbqAssetToGcs(
  keyOrLocator: string,
  data: Buffer,
  io: DbqAssetMirrorIO = {},
): Promise<boolean> {
  const fileName = extractDbqAssetFileName(keyOrLocator);
  const backup = resolveBackup(io);
  if (!fileName || !backup.enabled || !backup.bucket) return false;

  const extraRetries = Math.max(0, io.retryAttempts ?? 2);
  const baseDelayMs = Math.max(0, io.retryBaseDelayMs ?? 400);
  const fetchFn = io.fetchImpl ?? fetch;
  const objectName = dbqAssetGcsObjectName(backup.prefix, fileName);
  const url = `${UPLOAD_BASE}/b/${encodeURIComponent(backup.bucket)}/o?uploadType=media&name=${encodeURIComponent(objectName)}`;

  for (let attempt = 0; attempt <= extraRetries; attempt += 1) {
    try {
      const token = await resolveToken(io);
      const response = await fetchFn(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/octet-stream",
        },
        body: new Uint8Array(data),
        signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
      });
      if (response.ok) return true;

      if (!isTransientHttpStatus(response.status) || attempt === extraRetries) {
        console.warn(
          `[storage] 鏡像 DBQ 圖片至 GCS 失敗（${fileName}，HTTP ${response.status}，第 ${attempt + 1}/${extraRetries + 1} 次嘗試）`,
        );
        return false;
      }
      console.warn(
        `[storage] 鏡像 DBQ 圖片至 GCS 暫時失敗（${fileName}，HTTP ${response.status}），即將重試`,
      );
    } catch (error) {
      if (attempt === extraRetries) {
        console.warn(
          `[storage] 鏡像 DBQ 圖片至 GCS 失敗（${fileName}，第 ${attempt + 1}/${extraRetries + 1} 次嘗試）：`,
          error instanceof Error ? error.message : error,
        );
        return false;
      }
      console.warn(
        `[storage] 鏡像 DBQ 圖片至 GCS 連線異常（${fileName}），即將重試：`,
        error instanceof Error ? error.message : error,
      );
    }

    if (baseDelayMs > 0) {
      await sleepMs(baseDelayMs * 2 ** attempt);
    }
  }

  return false;
}

export async function restoreDbqAssetFromGcs(
  keyOrLocator: string,
  io: DbqAssetMirrorIO = {},
): Promise<Buffer | null> {
  const fileName = extractDbqAssetFileName(keyOrLocator);
  const backup = resolveBackup(io);
  if (!fileName || !backup.enabled || !backup.bucket) return null;

  try {
    const token = await resolveToken(io);
    const objectName = dbqAssetGcsObjectName(backup.prefix, fileName);
    const url = `${STORAGE_API_BASE}/${encodeURIComponent(backup.bucket)}/${encodeURI(objectName)}?alt=media`;
    const fetchFn = io.fetchImpl ?? fetch;
    const response = await fetchFn(url, {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
    if (response.status === 404) return null;
    if (!response.ok) {
      console.warn(
        `[storage] 從 GCS 還原 DBQ 圖片失敗（${fileName}，HTTP ${response.status}）`,
      );
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    console.warn(
      `[storage] 從 GCS 還原 DBQ 圖片失敗（${fileName}）：`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function deleteDbqAssetFromGcs(
  keyOrLocator: string,
  io: DbqAssetMirrorIO = {},
): Promise<void> {
  const fileName = extractDbqAssetFileName(keyOrLocator);
  const backup = resolveBackup(io);
  if (!fileName || !backup.enabled || !backup.bucket) return;

  try {
    const token = await resolveToken(io);
    const objectName = dbqAssetGcsObjectName(backup.prefix, fileName);
    const url = `${STORAGE_API_BASE}/storage/v1/b/${encodeURIComponent(backup.bucket)}/o/${encodeURIComponent(objectName)}`;
    const fetchFn = io.fetchImpl ?? fetch;
    await fetchFn(url, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
  } catch {
    // 刪除失敗不影響本地清除流程
  }
}
