import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import {
  bootstrapLocaleBulkSync,
  MAX_CONCURRENT_BULK_OPERATIONS
} from '@functions/services/bulkOperationTranslate';
import {
  fetchTranslationOverview,
  paginateOverviewProducts
} from '@functions/services/translation/overviewService';
import {
  getResourceDetail,
  getStoreBucketDetail
} from '@functions/services/translation/detailService';
import {
  updateTranslations,
  updateTranslationsToShopify,
  deleteTranslationsFromShopify
} from '@functions/services/translation/updateService';
import {
  fetchShopifyLocales,
  resolveTargetLocale
} from '@functions/services/translation/localeService';
import {
  fetchShopifyProducts,
  fetchShopifyResource,
  fetchShopifyStore
} from '@functions/services/translation/fetchService';

export {
  fetchTranslationOverview,
  paginateOverviewProducts,
  getResourceDetail,
  getStoreBucketDetail,
  updateTranslations,
  updateTranslationsToShopify,
  deleteTranslationsFromShopify,
  fetchShopifyLocales,
  resolveTargetLocale,
  fetchShopifyProducts,
  fetchShopifyResource,
  fetchShopifyStore
};

/**
 * @param {string} shopId
 * @returns {Promise<void>}
 */
export async function syncAllLanguagesShopifyToFirestore(shopId) {
  try {
    console.log(`[Sync] Starting standard bulk sync for shop: ${shopId}`);

    const shopData = await getShopById(shopId);
    if (!shopData) {
      console.error(`[Sync] Shop not found: ${shopId}`);
      return;
    }

    const shopify = initShopify(shopData);
    const { targetLocales } = await fetchShopifyLocales(shopify);
    if (!targetLocales || targetLocales.length === 0) {
      console.log('[Sync] No target locales found.');
      return;
    }

    const { localesToSync, queuedCount, localeLimit } = await bootstrapLocaleBulkSync(shopify, {
      shopId,
      shopifyDomain: shopData.shopifyDomain || shopData.id,
      targetLocales
    });

    if (localesToSync.length === 0) {
      console.log('[Sync] Locale limit is 0. Skipping sync.');
      return;
    }

    console.log(
      `[Sync] Selected ${localesToSync.length}/${targetLocales.length} target locale(s). Limit: ${localeLimit || 'all'}.`
    );
    console.log(
      `[Sync] Queued ${queuedCount} locale jobs for ${shopId}. Starting pool with concurrency ${MAX_CONCURRENT_BULK_OPERATIONS}.`
    );
  } catch (e) {
    console.error('[Sync] General failure in syncAllLanguagesShopifyToFirestore:', e.message);
  }
}
