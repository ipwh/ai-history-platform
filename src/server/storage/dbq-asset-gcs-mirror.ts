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

  try {
    const token = await resolveToken(io);
    const objectName = dbqAssetGcsObjectName(backup.prefix, fileName);
    const url = `${UPLOAD_BASE}/b/${encodeURIComponent(backup.bucket)}/o?uploadType=media&name=${encodeURIComponent(objectName)}`;
    const fetchFn = io.fetchImpl ?? fetch;
    const response = await fetchFn(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/octet-stream",
      },
      body: new Uint8Array(data),
      signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.warn(
        `[storage] 鏡像 DBQ 圖片至 GCS 失敗（${fileName}，HTTP ${response.status}）`,
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn(
      `[storage] 鏡像 DBQ 圖片至 GCS 失敗（${fileName}）：`,
      error instanceof Error ? error.message : error,
    );
    return false;
  }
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
