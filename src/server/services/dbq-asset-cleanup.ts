/**
 * DBQ 圖片資產生命週期與孤兒檔案清理服務。
 *
 * 職責：
 *   1. 刪除校本史料庫項目時，若對應 `dbq_assets` 不再被任何題組或史料引用，
 *      一併移除資料庫紀錄與底層儲存層（本機／GCS 鏡像）檔案。
 *   2. 批次上載去重撞鍵或定期維護時，安全回收超過寬限期且無引用的孤兒資產。
 */
import {
  deleteDbqAssetRecord,
  deleteDbqMediaItem,
  getDbqAssetById,
  getDbqMediaItemById,
  isDbqAssetReferenced,
  listOrphanDbqAssets,
} from "../repositories/dbq";
import { removeStoredFile } from "../storage";

export async function cleanupUnreferencedDbqAsset(assetId: string): Promise<boolean> {
  const cleanId = assetId.trim();
  if (!cleanId) return false;
  if (isDbqAssetReferenced(cleanId)) return false;

  const asset = getDbqAssetById(cleanId);
  if (!asset) return false;

  const removed = deleteDbqAssetRecord(cleanId);
  if (!removed) return false;

  await removeStoredFile(asset.storageLocator);
  return true;
}

export async function deleteDbqMediaItemWithAssetCleanup(mediaId: string): Promise<boolean> {
  const item = getDbqMediaItemById(mediaId);
  if (!item) return false;

  const deleted = deleteDbqMediaItem(mediaId);
  if (deleted && item.assetId) {
    await cleanupUnreferencedDbqAsset(item.assetId);
  }
  return deleted;
}

export async function purgeOrphanDbqAssets(
  options: {
    gracePeriodMinutes?: number;
    limit?: number;
    now?: Date;
  } = {},
): Promise<{ scanned: number; deleted: number }> {
  const gracePeriodMinutes = options.gracePeriodMinutes ?? 60;
  const limit = options.limit ?? 100;
  const now = options.now ?? new Date();
  const cutoff = new Date(now.getTime() - gracePeriodMinutes * 60_000).toISOString();

  const orphans = listOrphanDbqAssets(cutoff, limit);
  let deleted = 0;
  for (const asset of orphans) {
    if (await cleanupUnreferencedDbqAsset(asset.id)) {
      deleted += 1;
    }
  }
  return { scanned: orphans.length, deleted };
}
