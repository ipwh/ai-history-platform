/**
 * 儲存 provider 解析：依環境變數決定使用哪一種檔案儲存。
 * 未設定時使用本機檔案系統（data/uploads），維持原本的行為。
 */
import fs from "node:fs";
import path from "node:path";

import { getServerConfig } from "../config";
import {
  deleteDbqAssetFromGcs,
  deleteUploadFromGcs,
  extractDbqAssetFileName,
  mirrorDbqAssetToGcs,
  mirrorUploadToGcs,
  restoreDbqAssetFromGcs,
  restoreUploadFromGcs,
} from "./dbq-asset-gcs-mirror";
import { GcsStorageProvider } from "./gcs";
import { LocalStorageProvider } from "./local";
import { StorageError, type StorageProvider } from "./provider";

/**
 * 以 LRU（最後存取／修改時間）清理本機 `/tmp` DBQ 圖片快取。
 * 僅在已啟用 GCS 鏡像（persistent = true）且 maxBytes > 0 時呼叫，
 * 避免本機開發誤刪唯一的圖片檔案；刪除後學生再讀取會自動由 GCS 按需還原。
 */
export function pruneLocalDbqAssetCache(
  uploadsDir: string,
  maxBytes: number,
  keepFileName?: string,
): { removed: number; freedBytes: number } {
  if (maxBytes <= 0) return { removed: 0, freedBytes: 0 };
  const dir = path.join(uploadsDir, "dbq-assets");
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return { removed: 0, freedBytes: 0 };
  }

  const files: { fullPath: string; fileName: string; size: number; mtimeMs: number }[] = [];
  let totalBytes = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(dir, entry.name);
    try {
      const stat = fs.statSync(fullPath);
      totalBytes += stat.size;
      files.push({
        fullPath,
        fileName: entry.name,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    } catch {
      // 忽略個別 stat 失敗
    }
  }

  if (totalBytes <= maxBytes) return { removed: 0, freedBytes: 0 };

  const targetBytes = Math.floor(maxBytes * 0.85);
  files.sort((a, b) => a.mtimeMs - b.mtimeMs);
  let removed = 0;
  let freedBytes = 0;
  for (const file of files) {
    if (totalBytes <= targetBytes) break;
    if (keepFileName && file.fileName === keepFileName) continue;
    try {
      fs.rmSync(file.fullPath, { force: true });
      totalBytes -= file.size;
      freedBytes += file.size;
      removed += 1;
    } catch {
      // 刪除失敗不阻斷主要請求
    }
  }
  return { removed, freedBytes };
}

class MirroredLocalStorageProvider implements StorageProvider {
  readonly name = "local";
  readonly label: string;
  readonly persistent: boolean;
  readonly implemented = true;

  constructor(
    private readonly local: LocalStorageProvider,
    private readonly uploadsDir: string,
  ) {
    const backup = getServerConfig().backup;
    this.persistent = backup.enabled && Boolean(backup.bucket);
    this.label = this.persistent
      ? "本機快取＋Cloud Storage DBQ 圖片鏡像"
      : local.label;
  }

  async save(key: string, data: Buffer): Promise<string> {
    const locator = await this.local.save(key, data);
    const fileName = extractDbqAssetFileName(key);
    if (fileName && this.persistent) {
      const mirrored = await mirrorDbqAssetToGcs(key, data);
      if (!mirrored) {
        await this.local.remove(locator);
        throw new StorageError(
          "圖片同步至雲端備份（Cloud Storage）失敗，已取消本次儲存，請稍後重試。",
          502,
        );
      }
      pruneLocalDbqAssetCache(
        this.uploadsDir,
        getServerConfig().dbqAssetCacheMaxBytes,
        fileName,
      );
    } else if (this.persistent) {
      // 同步鏡像管理員上載的教材檔案（.docx/.pdf），避免 Cloud Run 縮容後無法重新 OCR（P2-6）。
      const mirrored = await mirrorUploadToGcs(key, data);
      if (!mirrored) {
        console.warn(`[storage] 上載教材鏡像至 GCS 失敗（${key}）`);
      }
    }
    return locator;
  }

  async read(locator: string): Promise<Buffer | null> {
    const fileName = extractDbqAssetFileName(locator);
    const localBytes = await this.local.read(locator);
    if (localBytes) {
      if (fileName && this.persistent) {
        try {
          const now = new Date();
          fs.utimesSync(path.join(this.uploadsDir, "dbq-assets", fileName), now, now);
        } catch {
          // LRU 時間戳更新失敗不影響讀取
        }
      }
      return localBytes;
    }
    if (!fileName) {
      if (!this.persistent) return null;
      const restoredUpload = await restoreUploadFromGcs(locator);
      if (restoredUpload) {
        try {
          const rel = path.isAbsolute(locator)
            ? path.relative(this.uploadsDir, locator).replace(/\\/g, "/")
            : locator;
          if (rel && !rel.startsWith("..")) {
            await this.local.save(rel, restoredUpload);
          }
        } catch {
          // 本機快取寫回失敗仍直接回傳 bytes
        }
      }
      return restoredUpload;
    }
    const restored = await restoreDbqAssetFromGcs(locator);
    if (restored) {
      try {
        await this.local.save(`dbq-assets/${fileName}`, restored);
        if (this.persistent) {
          pruneLocalDbqAssetCache(
            this.uploadsDir,
            getServerConfig().dbqAssetCacheMaxBytes,
            fileName,
          );
        }
      } catch {
        // 本機快取寫回失敗仍可直接回傳 bytes
      }
    }
    return restored;
  }

  async exists(locator: string): Promise<boolean> {
    if (await this.local.exists(locator)) return true;
    const restored = await this.read(locator);
    return restored !== null;
  }

  async remove(locator: string): Promise<void> {
    await this.local.remove(locator);
    if (extractDbqAssetFileName(locator)) {
      await deleteDbqAssetFromGcs(locator);
    } else if (this.persistent) {
      await deleteUploadFromGcs(locator);
    }
  }
}

let cached: StorageProvider | null = null;
let cachedKey = "";

function providerKey(): string {
  const config = getServerConfig();
  return `${config.storage.provider}|${config.uploadsDir}|${config.storage.gcsBucket ?? ""}|${config.backup.enabled}|${config.backup.bucket ?? ""}|${config.backup.prefix}`;
}

export function resolveStorageProvider(): StorageProvider {
  const key = providerKey();
  if (cached && cachedKey === key) return cached;

  const config = getServerConfig();
  cached =
    config.storage.provider === "gcs"
      ? new GcsStorageProvider(config.storage.gcsBucket)
      : new MirroredLocalStorageProvider(
          new LocalStorageProvider(config.uploadsDir),
          config.uploadsDir,
        );
  cachedKey = key;
  return cached;
}

/** 供健康檢查／系統狀態顯示的儲存摘要（不含完整路徑或憑證） */
export function describeStorage(): {
  provider: string;
  label: string;
  persistent: boolean;
  implemented: boolean;
} {
  const provider = resolveStorageProvider();
  return {
    provider: provider.name,
    label: provider.label,
    persistent: provider.persistent,
    implemented: provider.implemented,
  };
}

/**
 * 讀取已儲存的檔案（經儲存層，不直接存取本機路徑）。
 * 找不到時回傳 null。
 */
export async function readStoredFile(locator: string | null): Promise<Buffer | null> {
  if (!locator) return null;
  return resolveStorageProvider().read(locator);
}

/** 刪除已儲存的檔案（經儲存層）；locator 為 null 時不做任何事 */
export async function removeStoredFile(locator: string | null): Promise<void> {
  if (!locator) return;
  await resolveStorageProvider().remove(locator);
}

export type { StorageProvider };
export { StorageError } from "./provider";
