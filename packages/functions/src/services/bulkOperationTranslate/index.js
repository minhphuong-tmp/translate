import {
  claimBulkSyncContext,
  resetSyncTask,
  deleteBulkSyncContext,
  cleanupStaleBulkOperations,
  cleanupAllBulkOperations
} from '@functions/repositories/bulkSyncRepository';
import {
  saveLocaleSyncContext,
  getLocaleJob,
  markAsDoneAndGetJob,
  deleteLocaleJob,
  cleanupStaleLocaleJobs,
  cleanupAllLocaleJobs
} from '@functions/repositories/bulkLocaleJobRepository';
import {
  getShopLocaleResourceOverview,
  updateTranslationsToFirestore
} from '@functions/repositories/localesResourceRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import {
  collectBulkMutationErrors,
  saveBulkResultToFirestore
} from '@functions/services/bulkOperationTranslate/bulkDownloadService';
import { refillBulkOperationsPool } from '@functions/services/bulkOperationTranslate/bulkQueueManager';
import {
  ALL_RESOURCE_TYPES,
  BULK_OPERATION_NODE,
  BULK_RESULT_RESOLVE_RETRY_DELAYS_MS,
  MAX_CONCURRENT_BULK_OPERATIONS
} from '@functions/services/bulkOperationTranslate/constants';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import appConfig from '@functions/config/app';

export { MAX_CONCURRENT_BULK_OPERATIONS };

/**
 * @param {Object} shopify
 * @param {Object} syncContext
 * @returns {Promise<void>}
 */
export async function triggerBulkTranslationQuery(shopify, syncContext) {
  const localeJob = await prepareSyncContext(syncContext);
  await refillBulkOperationsPool(shopify, syncContext.shopId, [localeJob]);
}

/**
 * Saves the locale sync context and initial resources without triggering the refill pool.
 * @param {Object} syncContext
 * @returns {Promise<void>}
 */
export async function prepareSyncContext(syncContext) {
  const { shopId, locale } = syncContext;
  if (!shopId || !locale) {
    throw new Error('[BulkSync] Missing required sync context fields: shopId and locale');
  }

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
export async function initBulkSync(shopify, params) {
  const { shopId, shopifyDomain, targetLocales } = params;

  if (appConfig.shopifyResetQueueBeforeSync) {
    await Promise.all([
      cleanupAllBulkOperations(shopId),
      cleanupAllLocaleJobs(shopId)
    ]);
  } else {
    await cleanupStaleBulkOperations(shopId);
    await cleanupStaleLocaleJobs(shopId);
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
      prepareSyncContext({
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

/**
 * @param {Object} shopify
 * @param {Object} context
 * @param {string} resultUrl
 * @param {string} errorCode
 * @returns {Promise<void>}
 */
async function saveBulkData(shopify, context, resultUrl, errorCode) {
  const { shopId, locale, resourceType } = context;

  if (errorCode) {
    return;
  }

  if (context.jobType === 'MUTATION') {
    const mutationErrors = await collectBulkMutationErrors(resultUrl);
    if (mutationErrors.length > 0) {

      await updateLocaleSyncStatusAndStats(shopId, locale, 'error', {
        errorMessage: `Bulk mutation finished with ${mutationErrors.length} user error(s)`
      });

      throw new Error(`[BulkOp] Bulk mutation failed for ${locale} with ${mutationErrors.length} user error(s)`);
    }

    const localeJob = context.localeJobId ? await getLocaleJob(context.localeJobId) : null;
    const mutationTranslations = localeJob?.translations || [];

    if (mutationTranslations.length > 0) {
      const firestoreUpdate = await updateTranslationsToFirestore(shopId, locale, mutationTranslations);
      if (!firestoreUpdate?.success) {
        throw new Error(firestoreUpdate?.error);
      }
    }

    return;
  }

  if (!resultUrl) {
    return;
  }

  await saveBulkResultToFirestore(shopify, shopId, locale, resourceType, resultUrl);
}

/**
 * @param {Object} context
 * @returns {Promise<void>}
 */
async function handleTaskCompletion(context) {
  const { shopId, locale, localeJobId, localeName } = context;

  if (context.testSync || !localeJobId) {
    return;
  }

  const { exists, job: localeJob, newCompletedCount, totalTypes } = await markAsDoneAndGetJob(localeJobId);
  if (!exists || !localeJob) return;

  if (newCompletedCount < totalTypes) return;

  await deleteLocaleJob(localeJobId);
  await updateFinalStatusAndStats(shopId, locale, localeName || localeJob.localeName);
}

/**
 * @param {string} shopId
 * @param {string} locale
 * @param {string} localeName
 * @returns {Promise<void>}
 */
async function updateFinalStatusAndStats(shopId, locale, localeName) {
  const resources = await getShopLocaleResourceOverview(shopId, locale);

  const totalAssets = resources.reduce((sum, resource) => sum + (resource.totalNodes || 0), 0);
  const totalTranslated = resources.reduce((sum, resource) => sum + (resource.translatedNodes || 0), 0);
  const percent = totalAssets > 0 ? Math.round((totalTranslated / totalAssets) * 100) : 0;

  const categoryStats = {};
  resources.forEach(resource => {
    if (!categoryStats[resource.resourceType]) {
      categoryStats[resource.resourceType] = { total: 0, translated: 0, resourceCount: 0 };
    }
    categoryStats[resource.resourceType].total += resource.totalNodes || 0;
    categoryStats[resource.resourceType].translated += resource.translatedNodes || 0;
    categoryStats[resource.resourceType].resourceCount += 1;
  });

  await updateLocaleSyncStatusAndStats(shopId, locale, 'completed', {
    name: localeName || locale,
    totalAssets,
    totalTranslated,
    percent,
    categoryStats
  });
}

async function resolveBulkOperationResult(shopify, bulkOperationId, initial = {}) {
  const initialResultUrl = initial?.resultUrl || null;
  const initialErrorCode = initial?.errorCode || null;
  const initialStatus = normalizeStatus(initial?.status);
  const initialOperationType = initial?.operationType || null;

  let resolvedResult = {
    resultUrl: initialResultUrl,
    errorCode: initialErrorCode,
    status: initialStatus,
    operationType: initialOperationType,
    objectCount: null,
    fileSize: null
  };

  for (const delayMs of BULK_RESULT_RESOLVE_RETRY_DELAYS_MS) {
    if (delayMs > 0) {
      await wait(delayMs);
    }

    try {
      const result = await shopify.graphql(BULK_OPERATION_NODE, { id: bulkOperationId });
      const operation = result?.node;
      if (!operation) {
        continue;
      }

      resolvedResult = {
        resultUrl: operation.url || operation.partialDataUrl || resolvedResult.resultUrl,
        errorCode: operation.errorCode || resolvedResult.errorCode,
        status: normalizeStatus(operation.status) || resolvedResult.status,
        operationType: operation.type || resolvedResult.operationType,
        objectCount: parseUnsignedNumber(operation.objectCount),
        fileSize: parseUnsignedNumber(operation.fileSize)
      };

      if (hasResolvedBulkResult(resolvedResult)) {
        return resolvedResult;
      }
    } catch (error) {
      void error;
    }
  }

  return resolvedResult;
}

function hasResolvedBulkResult(resolvedResult) {
  return (
    !!resolvedResult.resultUrl
    || !!resolvedResult.errorCode
    || isTerminalStatus(resolvedResult.status)
  );
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isTerminalStatus(status) {
  const normalizedStatus = normalizeStatus(status);
  if (!normalizedStatus) return false;
  return (
    normalizedStatus === 'COMPLETED'
    || normalizedStatus === 'FAILED'
    || normalizedStatus === 'CANCELED'
    || normalizedStatus === 'EXPIRED'
  );
}

function normalizeStatus(status) {
  if (!status) return null;
  return String(status).trim().toUpperCase();
}

function parseUnsignedNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}
