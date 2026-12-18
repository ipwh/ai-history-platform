/**
 * 儲存 provider 解析：依環境變數決定使用哪一種檔案儲存。
 * 未設定時使用本機檔案系統（data/uploads），維持原本的行為。
 */
import { getServerConfig } from "../config";
import {
  deleteDbqAssetFromGcs,
  extractDbqAssetFileName,
  mirrorDbqAssetToGcs,
  restoreDbqAssetFromGcs,
} from "./dbq-asset-gcs-mirror";
import { GcsStorageProvider } from "./gcs";
import { LocalStorageProvider } from "./local";
import type { StorageProvider } from "./provider";

class MirroredLocalStorageProvider implements StorageProvider {
  readonly name = "local";
  readonly label: string;
  readonly persistent: boolean;
  readonly implemented = true;

  constructor(private readonly local: LocalStorageProvider) {
    const backup = getServerConfig().backup;
    this.persistent = backup.enabled && Boolean(backup.bucket);
    this.label = this.persistent
      ? "本機快取＋Cloud Storage DBQ 圖片鏡像"
      : local.label;
  }

  async save(key: string, data: Buffer): Promise<string> {
    const locator = await this.local.save(key, data);
    if (extractDbqAssetFileName(key)) {
      await mirrorDbqAssetToGcs(key, data);
    }
    return locator;
  }

  async read(locator: string): Promise<Buffer | null> {
    const localBytes = await this.local.read(locator);
    if (localBytes) return localBytes;
    const fileName = extractDbqAssetFileName(locator);
    if (!fileName) return null;
    const restored = await restoreDbqAssetFromGcs(locator);
    if (restored) {
      try {
        await this.local.save(`dbq-assets/${fileName}`, restored);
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
      : new MirroredLocalStorageProvider(new LocalStorageProvider(config.uploadsDir));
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
