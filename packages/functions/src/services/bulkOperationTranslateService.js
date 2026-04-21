import {
  claimBulkSyncContext,
  resetSyncTask,
  deleteBulkSyncContext
} from '@functions/repositories/bulkSyncRepository';
import {
  saveLocaleSyncContext
} from '@functions/repositories/bulkLocaleJobRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { resolveBulkOperationResult } from '@functions/services/bulkOperationTranslate/operationStatusResolver';
import { saveBulkData } from '@functions/services/bulkOperationTranslate/bulkDataService';
import { handleTaskCompletion } from '@functions/services/bulkOperationTranslate/completionService';
import { refillBulkOperationsPool } from '@functions/services/bulkOperationTranslate/poolOrchestrator';
import { ALL_RESOURCE_TYPES, MAX_CONCURRENT_BULK_OPERATIONS } from '@functions/services/bulkOperationTranslate/constants';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import { cleanupStaleBulkOperations, cleanupAllBulkOperations } from '@functions/repositories/bulkSyncRepository';
import { cleanupStaleLocaleJobs, cleanupAllLocaleJobs } from '@functions/repositories/bulkLocaleJobRepository';
import appConfig from '@functions/config/app';

export { MAX_CONCURRENT_BULK_OPERATIONS };
/**
 * @param {Object} shopify
 * @param {Object} syncContext
 * @returns {Promise<void>}
 */
export async function triggerBulkTranslationQuery(shopify, syncContext) {
  const localeJob = await prepareSyncContext(shopify, syncContext);
  await refillBulkOperationsPool(shopify, syncContext.shopId, [localeJob]);
}

/**
 * Saves the locale sync context and initial resources without triggering the refill pool.
 * @param {Object} shopify
 * @param {Object} syncContext
 * @returns {Promise<void>}
 */
export async function prepareSyncContext(shopify, syncContext) {
  const { shopId, locale } = syncContext;

  const localeJobId = `${shopId}_${locale}_${Date.now()}`;
  const jobData = {
    shopId,
    locale,
    localeName: syncContext.localeName || syncContext.locale,
    shopifyDomain: syncContext.shopifyDomain || syncContext.shopId,
    jobType: 'QUERY',
    pendingTypes: [...ALL_RESOURCE_TYPES],
    totalTypes: ALL_RESOURCE_TYPES.length
  };

  await saveLocaleSyncContext(localeJobId, jobData);

  return {
    id: localeJobId,
    ...jobData,
    completedCount: 0
  };
}

/**
 * Queues a bulk mutation for saving manual translations in the 5-slot limits.
 * @param {Object} shopify
 * @param {Object} syncContext
 * @param {Array} translations
 * @returns {Promise<void>}
 */
export async function prepareMutationContext(shopify, syncContext, translations) {
  const { locale, shopId } = syncContext;
  const localeJobId = `${shopId}_${locale}_MUTATION_${Date.now()}`;

  await saveLocaleSyncContext(localeJobId, {
    shopId,
    locale,
    localeName: syncContext.localeName,
    shopifyDomain: syncContext.shopifyDomain,
    pendingTypes: ['MUTATION'],
    totalTypes: 1,
    jobType: 'MUTATION',
    translations
  });
  await refillBulkOperationsPool(shopify, shopId);
}

/**
 * @param {Object} shopify
 * @param {{shopId: string, shopifyDomain: string, targetLocales: Array}} params
 * @returns {Promise<{localesToSync: Array, queuedCount: number, localeLimit: number}>}
 */
export async function bootstrapLocaleBulkSync(shopify, params) {
  const { shopId, shopifyDomain, targetLocales } = params;

  if (appConfig.shopifyResetQueueBeforeSync) {
    const [clearedBulkCount, clearedLocaleJobsCount] = await Promise.all([
      cleanupAllBulkOperations(shopId),
      cleanupAllLocaleJobs(shopId)
    ]);

    if (clearedBulkCount > 0 || clearedLocaleJobsCount > 0) {
      console.log(
        `[Sync] Reset queue before sync. Cleared ${clearedBulkCount} bulk job(s), ${clearedLocaleJobsCount} locale job(s) for shop: ${shopId}`
      );
    }
  } else {
    const cleanedCount = await cleanupStaleBulkOperations(shopId);
    if (cleanedCount > 0) {
      console.log(`[Sync] Cleared ${cleanedCount} stale bulk operation job(s) for shop: ${shopId}`);
    }

    const cleanedLocaleJobsCount = await cleanupStaleLocaleJobs(shopId);
    if (cleanedLocaleJobsCount > 0) {
      console.log(`[Sync] Cleared ${cleanedLocaleJobsCount} stale locale job(s) for shop: ${shopId}`);
    }
  }

  const localeLimit = appConfig.shopifySyncLocalesLimit;
  const localesToSync = localeLimit > 0 ? targetLocales.slice(0, localeLimit) : targetLocales;
  if (localesToSync.length === 0) {
    return { localesToSync, queuedCount: 0, localeLimit };
  }

  await Promise.all(
    localesToSync.map(localeInfo =>
      updateLocaleSyncStatusAndStats(shopId, localeInfo.locale, 'pending', {
        name: localeInfo.name || localeInfo.locale,
        totalAssets: 0,
        totalTranslated: 0,
        percent: 0,
        errorMessage: null,
        categoryStats: {}
      })
    )
  );

  const localeJobs = await Promise.all(
    localesToSync.map(localeInfo =>
      prepareSyncContext(shopify, {
        shopId,
        shopifyDomain,
        locale: localeInfo.locale,
        localeName: localeInfo.name || localeInfo.locale
      })
    )
  );

  if (appConfig.shopifyResetQueueBeforeSync) {
    await refillBulkOperationsPool(shopify, shopId, localeJobs);
  } else {
    await refillBulkOperationsPool(shopify, shopId, null);
  }

  return { localesToSync, queuedCount: localeJobs.length, localeLimit };
}

/**
 * @param {string} bulkOperationId
 * @param {string} resultUrl
 * @param {string} errorCode
 * @param {string} payloadStatus
 * @param {string} payloadOperationType
 * @returns {Promise<void>}
 */
export async function handleBulkOperationsFinish(
  bulkOperationId,
  resultUrl,
  errorCode,
  payloadStatus = null,
  payloadOperationType = null
) {
  const context = await claimBulkSyncContext(bulkOperationId);
  if (!context) {
    return;
  }

  const shopData = await getShopById(context.shopId);
  if (!shopData) {
    console.error(`[BulkWebhook] Shop not found for context shopId: ${context.shopId}. Dropping context ${bulkOperationId}`);
    await deleteBulkSyncContext(bulkOperationId);
    return;
  }

  const shopify = initShopify(shopData);
  const resolvedResult = await resolveBulkOperationResult(shopify, bulkOperationId, {
    resultUrl,
    errorCode,
    status: payloadStatus,
    operationType: payloadOperationType
  });

  try {
    await saveBulkData(shopify, context, resolvedResult.resultUrl, resolvedResult.errorCode);
    await handleTaskCompletion(context);
    await refillBulkOperationsPool(shopify, context.shopId);
    await deleteBulkSyncContext(bulkOperationId);
  } catch (error) {
    await resetSyncTask(bulkOperationId, { lastError: error.message });
    throw error;
  }

}
