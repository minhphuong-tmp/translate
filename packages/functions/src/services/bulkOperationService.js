import fetch from 'node-fetch';
import readline from 'readline';
import {
  saveBulkSyncContext,
  claimBulkSyncContext,
  resetSyncTask,
  deleteBulkSyncContext,
  countRunningBulkOperations
} from '@functions/repositories/bulkSyncRepository';
import {
  saveLocaleSyncContext,
  getNextResourceType,
  markAsDoneAndGetJob,
  deleteLocaleJob,
  getPendingLocaleJobs,
  getLocaleJob
} from '@functions/repositories/bulkLocaleJobRepository';
import { isShopBusy, setShopFree } from '@functions/repositories/bulkRefillLockRepository';
import { saveLocales, updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import { mapResourceNode } from '@functions/presenters/translationPresenter';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { getShopLocaleResourceOverview } from '@functions/repositories/localesResourceRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { startBulkOperation, startBulkMutation } from '@functions/services/bulkOperation/queryAndMutation';
import { resolveBulkOperationResult } from '@functions/services/bulkOperation/resultResolver';
import { ALL_RESOURCE_TYPES, MAX_CONCURRENT_BULK_OPERATIONS } from '@functions/services/bulkOperation/constants';

export { MAX_CONCURRENT_BULK_OPERATIONS };
/**
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {Array} batch
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function saveResourceBatch(shopify, shopId, resourceType, batch, locale) {
  const mappedBatch = await mapResourceBatch(shopify, resourceType, batch, locale);
  if (mappedBatch.length > 0) {
    await saveLocales(shopId, resourceType, mappedBatch, locale);
  }
}

/**
 * @param {Object} shopify
 * @param {string} resourceType
 * @param {Array} batch
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function mapResourceBatch(shopify, resourceType, batch, locale) {
  const result = [];
  const imageMap = resourceType === 'PRODUCT' ? await fetchProductImageMap(shopify, batch) : null;

  for (const node of batch) {
    const mapped = mapResourceNode(node, imageMap?.[node.resourceId] || null, locale);

    if (mapped.nodes && mapped.nodes.length > 0) {
      result.push(mapped);
    }
  }

  return result;
}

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
 * Attempts to fill the shop's configured concurrent bulk operation slots with pending work
 * across all active locale jobs.
 * @param {Object} shopify
 * @param {string} shopId
 * @param {Array} [forcedJobs] - Optional list of jobs to process immediately (bypasses Firestore query latency)
 * @returns {Promise<void>}
 */
export async function refillBulkOperationsPool(shopify, shopId, forcedJobs = null) {
  if (await isShopBusy(shopId)) {
    return;
  }

  try {
    let runningCount = await countRunningBulkOperations(shopId);
    let activeJobs = forcedJobs;

    if (!activeJobs) {
      activeJobs = await getPendingLocaleJobs(shopId);
    }

    await cleanFinishedJobs(activeJobs);



    while (runningCount < MAX_CONCURRENT_BULK_OPERATIONS) {
      if (activeJobs.length === 0) break;

      const result = await dispatchNextAvailableJob(shopify, activeJobs);

      if (result === 'SUCCESS') {
        runningCount++;
      } else {
        break;
      }
    }
  } finally {
    await setShopFree(shopId);
  }
}

/**
 * Removes locale jobs that are already fully completed but still present in queue storage.
 * @param {Array<Object>} activeJobs
 * @returns {Promise<void>}
 */
async function cleanFinishedJobs(activeJobs) {
  const completedJobIds = activeJobs
    .filter(job => (job.pendingTypes?.length || 0) === 0 && (job.completedCount || 0) >= (job.totalTypes || 0))
    .map(job => job.id)
    .filter(Boolean);

  if (completedJobIds.length === 0) {
    return;
  }

  await Promise.all(completedJobIds.map(jobId => deleteLocaleJob(jobId)));

  completedJobIds.forEach(jobId => removeJobFromQueue(activeJobs, jobId));
}

/**
 * Iterates through active jobs and attempts to start the next pending type for the first available job.
 * @param {Object} shopify
 * @param {Array} activeJobs
 * @returns {Promise<void>}
 */
async function dispatchNextAvailableJob(shopify, activeJobs) {
  while (true) {
    const job = await getNextAvailableJob(activeJobs);
    if (!job) return 'NO_WORK';

    try {
      const { started } = await startNextBulkOperation(shopify, job);
      if (started) {
        return 'SUCCESS';
      }

      removeJobFromQueue(activeJobs, job.id);
    } catch (err) {
      console.error(`[Refill] Failed to start next bulk op for ${job.locale}:`, err.message);
      removeJobFromQueue(activeJobs, job.id);
    }
  }
}

/**
 * @param {Array} activeJobs
 * @param {string} jobId
 */
function removeJobFromQueue(activeJobs, jobId) {
  const index = activeJobs.findIndex(job => job.id === jobId);
  if (index === -1) return;
  activeJobs.splice(index, 1);
}


/**
 * Finds the first job in the queue that still has work to do.
 * @param {Array} activeJobs 
 * @returns {Promise<Object|null>}
 */
async function getNextAvailableJob(activeJobs) {
  for (const job of activeJobs) {
    if (job.pendingTypes && job.pendingTypes.length > 0) {
      return job;
    }
  }
  return null;
}


/**
 * Handles the core business logic of starting one specific bulk operation (Query or Mutation) for a job.
 * @param {Object} shopify
 * @param {string} job
 * @returns {Promise<any>}
 */
async function startNextBulkOperation(shopify, job) {
  const { exists, nextType } = await getNextResourceType(job.id);
  if (!exists || !nextType) return { started: false };

  const syncContext = {
    shopId: job.shopId,
    locale: job.locale,
    localeName: job.localeName,
    shopifyDomain: job.shopifyDomain,
    jobType: job.jobType
  };

  let bulkOpId;
  if (job.jobType === 'MUTATION') {
    bulkOpId = await startBulkMutation(shopify, job.locale, job.translations);
    await saveBulkSyncContext(bulkOpId, { ...syncContext, resourceType: 'MUTATION', localeJobId: job.id });
  } else {
    bulkOpId = await startBulkOperation(shopify, job.locale, nextType);
    await saveBulkSyncContext(bulkOpId, { ...syncContext, resourceType: nextType, localeJobId: job.id });

    if (nextType === ALL_RESOURCE_TYPES[0]) {
      await updateLocaleSyncStatusAndStats(job.shopId, job.locale, 'syncing');
    }

  }

  return { started: true };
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
    await saveBulkData(shopify, context, bulkOperationId, resolvedResult.resultUrl, resolvedResult.errorCode);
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
 * @param {string} bulkOperationId
 * @param {string} resultUrl
 * @param {string} errorCode
 * @returns {Promise<void>}
 */
async function saveBulkData(shopify, context, bulkOperationId, resultUrl, errorCode) {
  const { shopId, locale, resourceType } = context;

  if (errorCode) {
    console.error(`[BulkOp] ${resourceType}/${locale} failed: ${errorCode}`);
    return;
  }

  if (context.jobType === 'MUTATION') {
    const mutationErrors = await collectBulkMutationErrors(resultUrl);
    if (mutationErrors.length > 0) {
      const sampleMessages = mutationErrors.slice(0, 3).map(error => error.message).join(' | ');
      console.error(
        `[BulkOp] MUTATION/${locale} completed with ${mutationErrors.length} user error(s): ${sampleMessages}`
      );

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
        throw new Error(
          firestoreUpdate?.error
          || `[BulkOp] Failed to update Firestore metadata for mutation locale ${locale}`
        );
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
  const { shopId, locale, localeJobId, resourceType, localeName } = context;

  // If it's a test job, it won't have a localeJobId, so we just update status and return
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

  const totalAssets = resources.reduce((sum, r) => sum + (r.totalNodes || 0), 0);
  const totalTranslated = resources.reduce((sum, r) => sum + (r.translatedNodes || 0), 0);
  const percent = totalAssets > 0 ? Math.round((totalTranslated / totalAssets) * 100) : 0;

  const categoryStats = {};
  resources.forEach(r => {
    if (!categoryStats[r.resourceType]) categoryStats[r.resourceType] = { total: 0, translated: 0, resourceCount: 0 };
    categoryStats[r.resourceType].total += r.totalNodes || 0;
    categoryStats[r.resourceType].translated += r.translatedNodes || 0;
    categoryStats[r.resourceType].resourceCount += 1;
  });

  await updateLocaleSyncStatusAndStats(shopId, locale, 'completed', {
    name: localeName || locale,
    totalAssets,
    totalTranslated,
    percent,
    categoryStats
  });
}

/**
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} locale
 * @param {string} resourceType
 * @param {string} url
 * @returns {Promise<void>}
 */
async function saveBulkResultToFirestore(shopify, shopId, locale, resourceType, url) {
  const lineReader = await downloadJsonlAsLineReader(url);
  const resourceMap = await parseJsonlIntoResourceMap(lineReader, shopify, shopId, resourceType, locale);

  if (resourceMap.size > 0) {
    await saveResourceBatch(shopify, shopId, resourceType, Array.from(resourceMap.values()), locale);
  }
}

/**
 * @param {string} url
 * @returns {Promise<void>}
 */
async function downloadJsonlAsLineReader(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`[BulkOp] Failed to download JSONL: ${response.status} ${response.statusText}`);
  }

  return readline.createInterface({
    input: response.body,
    crlfDelay: Infinity
  });
}

/**
 * @param {string|null} url
 * @returns {Promise<Array<{message: string, field?: string|null}>>}
 */
async function collectBulkMutationErrors(url) {
  if (!url) {
    return [{ message: 'Missing bulk mutation result URL' }];
  }

  const lineReader = await downloadJsonlAsLineReader(url);
  const errors = [];

  for await (const line of lineReader) {
    if (!line.trim()) continue;

    try {
      const node = JSON.parse(line);
      const parsedErrors = extractMutationErrors(node);
      if (parsedErrors.length > 0) {
        errors.push(...parsedErrors);
      }
    } catch (error) {
      void error;
    }
  }

  return errors;
}

/**
 * @param {Object} node
 * @returns {Array<{message: string, field?: string|null}>}
 */
function extractMutationErrors(node) {
  if (!node || typeof node !== 'object') {
    return [];
  }

  if (Array.isArray(node.userErrors) && node.userErrors.length > 0) {
    return node.userErrors
      .filter(error => error?.message)
      .map(error => ({
        message: error.message,
        field: Array.isArray(error.field) ? error.field.join('.') : (error.field || null)
      }));
  }

  const typename = String(node.__typename || '').toLowerCase();
  if (typename.includes('usererror') && node.message) {
    return [{
      message: node.message,
      field: Array.isArray(node.field) ? node.field.join('.') : (node.field || null)
    }];
  }

  if (node.message && (node.field || node.code) && node.__parentId) {
    return [{
      message: String(node.message),
      field: Array.isArray(node.field) ? node.field.join('.') : (node.field || null)
    }];
  }

  return [];
}

/**
 * @param {string} lineReader
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function parseJsonlIntoResourceMap(lineReader, shopify, shopId, resourceType, locale) {
  const BATCH_SIZE = 500;
  const resourceMap = new Map();

  for await (const line of lineReader) {
    if (!line.trim()) continue;
    try {
      const node = JSON.parse(line);

      if (node.__parentId) {
        addChildToResource(resourceMap, node);
      } else {
        if (resourceMap.size >= BATCH_SIZE) {
          await saveAndClearBatch(shopify, shopId, resourceType, locale, resourceMap);
        }
        initResourceNode(resourceMap, node, resourceType);
      }
    } catch (err) {
      void err;
    }
  }

  return resourceMap;
}

/**
 * @param {Map} resourceMap
 * @param {string} node
 * @returns {void}
 */
function addChildToResource(resourceMap, node) {
  const resource = resourceMap.get(node.__parentId);
  if (!resource) return;

  if (node.digest !== undefined) {
    resource.translatableContent.push(node);
  } else {
    resource.translations.push(node);
  }
}

/**
 * @param {Map} resourceMap
 * @param {string} node
 * @param {string} resourceType
 * @returns {void}
 */
function initResourceNode(resourceMap, node, resourceType) {
  const nodeKey = getResourceNodeKey(node);
  if (!nodeKey) {
    return;
  }

  node.translatableContent = node.translatableContent || [];
  node.translations = node.translations || [];
  node.resourceType = resourceType;
  resourceMap.set(nodeKey, node);
}

/**
 * @param {Object} node
 * @returns {string|null}
 */
function getResourceNodeKey(node) {
  if (node?.id) return node.id;
  if (node?.resourceId) return node.resourceId;
  return null;
}

/**
 * Saves a batch of resources to Firestore while maintaining state consistency.
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {string} locale
 * @param {Map} resourceMap
 * @returns {Promise<void>}
 */
async function saveAndClearBatch(shopify, shopId, resourceType, locale, resourceMap) {
  const resourceArr = Array.from(resourceMap.values());
  const lastResource = resourceArr.pop();

  await saveResourceBatch(shopify, shopId, resourceType, resourceArr, locale);

  resourceMap.clear();
  const lastResourceKey = getResourceNodeKey(lastResource);
  if (lastResourceKey) {
    resourceMap.set(lastResourceKey, lastResource);
  }
}
