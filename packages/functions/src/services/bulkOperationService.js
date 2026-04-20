import fetch from 'node-fetch';
import readline from 'readline';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import {
  saveBulkSyncContext,
  claimBulkSyncContext,
  releaseBulkSyncContextClaim,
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
import { acquireRefillLock, releaseRefillLock } from '@functions/repositories/bulkRefillLockRepository';
import { saveLocales, updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import { mapResourceNode } from '@functions/presenters/translationPresenter';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { getShopLocaleResourceOverview } from '@functions/repositories/localesResourceRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import appConfig from '@functions/config/app';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';

const BULK_QUERY_MUTATION = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationRunQuery');
const BULK_MUTATION_RUN = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationRunMutation');
const STAGED_UPLOADS_CREATE = loadGraphQL('/bulkTranslations.graphql', 'StagedUploadsCreate');
const BULK_RESOURCE_TEMPLATE = loadGraphQL('/bulkTranslations.graphql', 'BulkTranslatableResourcesTemplate');
const BULK_OPERATION_CANCEL = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationCancel');
const CURRENT_BULK_OPERATION = loadGraphQL('/bulkTranslations.graphql', 'CurrentBulkOperation');
const BULK_OPERATION_NODE = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationNode');
const SHOP_RESOURCES_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourcesCount');

export const MAX_CONCURRENT_BULK_OPERATIONS = appConfig.shopifyBulkConcurrency;
const ALL_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_MAP);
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
  console.log(`[Flow] Triggering bulk translation query for locale: ${syncContext.locale}`);
  const localeJob = await enqueueBulkTranslationQuery(shopify, syncContext);
  await refillBulkOperationsPool(shopify, syncContext.shopId, [localeJob]);
}

/**
 * Saves the locale sync context and initial resources without triggering the refill pool.
 * @param {Object} shopify
 * @param {Object} syncContext
 * @returns {Promise<void>}
 */
export async function enqueueBulkTranslationQuery(shopify, syncContext) {
  const { shopId, locale } = syncContext;
  console.log(`[Flow] Starting enqueue for ${shopId} / ${locale}. ALL_RESOURCE_TYPES: ${JSON.stringify(ALL_RESOURCE_TYPES)}`);
  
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

  console.log(`[Flow] Saving LocaleJob ${localeJobId} with ${jobData.pendingTypes.length} types`);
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
export async function enqueueBulkMutation(shopify, syncContext, translations) {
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
  const hasLock = await acquireRefillLock(shopId);
  if (!hasLock) {
    console.log(`[Refill] Skip. Lock is active for shop: ${shopId}`);
    return;
  }

  try {
    let runningCount = await countRunningBulkOperations(shopId);
    let activeJobs = forcedJobs;
    
    if (!activeJobs) {
      activeJobs = await getPendingLocaleJobs(shopId);
    }

    await pruneCompletedLocaleJobs(activeJobs);
    
    console.log(`[Refill] Shop: ${shopId}, Running: ${runningCount}, Pending Jobs: ${activeJobs.length}`);
    const firstRunnableJob = activeJobs.find(job => job.pendingTypes?.length > 0) || activeJobs[0];
    if (firstRunnableJob) {
      const firstJob = firstRunnableJob;
      console.log(`[Refill] Sample Job ID: ${firstJob.id}, PendingTypes: ${JSON.stringify(firstJob.pendingTypes)}`);
    }

    while (runningCount < MAX_CONCURRENT_BULK_OPERATIONS) {
      if (activeJobs.length === 0) break;

      const result = await dispatchNextAvailableJob(shopify, activeJobs);
      console.log(`[Refill] Dispatch result: ${result} (Job queue size: ${activeJobs.length})`);

      if (result === 'SUCCESS') {
        runningCount++;
      } else {
        break;
      }
    }
  } finally {
    await releaseRefillLock(shopId);
  }
}

/**
 * Removes locale jobs that are already fully completed but still present in queue storage.
 * @param {Array<Object>} activeJobs
 * @returns {Promise<void>}
 */
async function pruneCompletedLocaleJobs(activeJobs) {
  const completedJobIds = activeJobs
    .filter(job => (job.pendingTypes?.length || 0) === 0 && (job.completedCount || 0) >= (job.totalTypes || 0))
    .map(job => job.id)
    .filter(Boolean);

  if (completedJobIds.length === 0) {
    return;
  }

  await Promise.all(completedJobIds.map(jobId => deleteLocaleJob(jobId)));

  completedJobIds.forEach(jobId => removeJobFromQueue(activeJobs, jobId));
  console.log(`[Refill] Pruned ${completedJobIds.length} completed stale locale job(s).`);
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
 * Cancels the current running Shopify bulk operation for this app.
 * @param {Object} shopify
 */
async function cancelCurrentShopifyBulkOp(shopify) {
  try {
    const current = await shopify.graphql(CURRENT_BULK_OPERATION);
    const op = current?.currentBulkOperation;
    if (op && (op.status === 'RUNNING' || op.status === 'CREATED')) {
      console.log(`[Cancel] Cancelling bulk op: ${op.id}`);
      await shopify.graphql(BULK_OPERATION_CANCEL, { id: op.id });
    }
  } catch (e) {
    console.error('[Cancel] Failed to cancel bulk op:', e.message);
  }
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
    console.log(`[Refill] Started bulk mutation for ${job.locale}: ${bulkOpId}`);
  } else {
    bulkOpId = await startBulkOperation(shopify, job.locale, nextType);
    await saveBulkSyncContext(bulkOpId, { ...syncContext, resourceType: nextType, localeJobId: job.id });

    if (nextType === ALL_RESOURCE_TYPES[0]) {
      await updateLocaleSyncStatusAndStats(job.shopId, job.locale, 'syncing');
    }

    console.log(`[Refill] Started bulk op for ${job.locale}/${nextType}: ${bulkOpId}`);
  }

  return { started: true };
}

/**
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function fetchAndSaveShopResource(shopify, shopId, locale) {
  try {
    const result = await shopify.graphql(SHOP_RESOURCES_QUERY, { resourceType: 'SHOP', locale });
    const nodes = result?.translatableResources?.edges?.map(e => e.node) || [];
    const mapped = nodes.map(node => mapResourceNode(node, null));
    if (mapped.length > 0) {
      await saveLocales(shopId, 'SHOP', mapped, locale);
    }
  } catch (error) {
    console.error(`[Sync] Early SHOP sync warning for ${locale}:`, error.message);
  }
}


/**
 * @param {string} locale
 * @param {string} resourceType
 * @returns {string}
 */
function buildBulkQuery(locale, resourceType) {
  const raw = BULK_RESOURCE_TEMPLATE
    .replace(/__RESOURCE_TYPE__/g, resourceType)
    .replace(/__LOCALE__/g, locale);
  const match = raw.match(/(?:query|mutation)\s+[^{]+\{([\s\S]*)\}\s*$/);
  return match ? `{ ${match[1].trim()} }` : raw;
}

/**
 * @param {Object} shopify
 * @param {string} locale
 * @param {string} resourceType
 * @returns {Promise<any>}
 */
export async function startBulkOperation(shopify, locale, resourceType) {
  const queryString = buildBulkQuery(locale, resourceType);
  console.log(`[BulkOp] Sending Query to Shopify:\n${queryString}`);
  const result = await shopify.graphql(BULK_QUERY_MUTATION, { query: queryString });

  const errors = result?.bulkOperationRunQuery?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Shopify userErrors: ${JSON.stringify(errors)}`);
  }

  return result.bulkOperationRunQuery.bulkOperation.id;
}

/**
 * @param {Object} shopify
 * @param {string} locale
 * @param {Array} translations
 * @returns {Promise<any>}
 */
export async function startBulkMutation(shopify, locale, translations) {
  const jsonlContent = buildTranslationsJsonl(locale, translations);
  if (!jsonlContent) {
    throw new Error('[BulkOp] No valid translations payload for bulk mutation.');
  }

  const stagedTarget = await requestStagedUploadUrl(shopify);
  await uploadJsonlToStaged(stagedTarget, jsonlContent);

  const stagedUploadPath = stagedTarget.parameters.find(param => param.name === 'key').value;
  return await runBulkMutation(shopify, stagedUploadPath);
}

/**
 * @param {string} locale
 * @param {Array} translations
 * @returns {string}
 */
function buildTranslationsJsonl(locale, translations) {
  if (!Array.isArray(translations) || translations.length === 0) return '';

  const grouped = translations.reduce((acc, current) => {
    if (!current?.resourceId || !current?.key) return acc;
    if (!acc[current.resourceId]) acc[current.resourceId] = [];

    const resolvedLocale = current.locale || locale;
    if (!resolvedLocale) return acc;

    acc[current.resourceId].push({
      key: current.key,
      value: current.value ?? '',
      locale: resolvedLocale,
      translatableContentDigest: current.translatableContentDigest
    });

    return acc;
  }, {});

  const lines = Object.entries(grouped)
    .filter(([, groupedTranslations]) => groupedTranslations.length > 0)
    .map(([resourceId, groupedTranslations]) =>
      JSON.stringify({ resourceId, translations: groupedTranslations })
    );

  if (!lines.length) return '';
  return `${lines.join('\n')}\n`;
}

/**
 * Requests a staged upload URL from Shopify for the bulk mutation file.
 * @param {Object} shopify
 * @returns {Promise<any>}
 */
async function requestStagedUploadUrl(shopify) {
  const input = [{
    resource: 'BULK_MUTATION_VARIABLES',
    filename: 'bulk-translations.jsonl',
    mimeType: 'text/jsonl',
    httpMethod: 'POST'
  }];

  const result = await shopify.graphql(STAGED_UPLOADS_CREATE, { input });
  const errors = result?.stagedUploadsCreate?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Staged Upload Error: ${JSON.stringify(errors)}`);
  }

  return result.stagedUploadsCreate.stagedTargets[0];
}

/**
 * Uploads the JSONL content to Shopify's provided S3 staged target using a multipart form.
 * @param {Object} stagedTarget
 * @param {string} jsonlContent
 * @returns {Promise<void>}
 */
async function uploadJsonlToStaged(stagedTarget, jsonlContent) {
  const boundary = '----WebKitFormBoundaryBulkMutation12345';

  const paramsPart = stagedTarget.parameters
    .map(param => `--${boundary}\r\nContent-Disposition: form-data; name="${param.name}"\r\n\r\n${param.value}\r\n`)
    .join('');

  const body = paramsPart
    + `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="bulk-translations.jsonl"\r\nContent-Type: text/jsonl\r\n\r\n`
    + jsonlContent + '\r\n'
    + `--${boundary}--\r\n`;

  const response = await fetch(stagedTarget.url, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
    body
  });

  if (!response.ok) {
    throw new Error(`[BulkOp] Failed to upload JSONL: ${response.status}`);
  }
}

/**
 * Executes the bulk operation mutation using the uploaded staged file path.
 * @param {Object} shopify
 * @param {string} stagedUploadPath
 * @returns {Promise<void>}
 */
async function runBulkMutation(shopify, stagedUploadPath) {
  const mutationString = `mutation translationsRegister($resourceId: ID!, $translations: [TranslationInput!]!) { translationsRegister(resourceId: $resourceId, translations: $translations) { userErrors { field message } } }`;

  const result = await shopify.graphql(BULK_MUTATION_RUN, { mutation: mutationString, stagedUploadPath });
  const errors = result?.bulkOperationRunMutation?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Run Mutation Error: ${JSON.stringify(errors)}`);
  }

  return result.bulkOperationRunMutation.bulkOperation.id;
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
    console.warn(`[BulkWebhook] Skip finish for ${bulkOperationId}. Context missing or already processing.`);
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
  console.log(
    `[BulkWebhook] Received finish for ${context.locale}/${context.resourceType}. Status: ${resolvedResult.status || 'Unknown'}, Type: ${resolvedResult.operationType || 'Unknown'}, ResultUrl: ${!!resolvedResult.resultUrl}, ErrorCode: ${resolvedResult.errorCode || 'None'}`
  );

  try {
    await processBulkResult(shopify, context, bulkOperationId, resolvedResult.resultUrl, resolvedResult.errorCode);
    await handleTaskCompletion(context);
    await refillBulkOperationsPool(shopify, context.shopId);
    await deleteBulkSyncContext(bulkOperationId);
  } catch (error) {
    await releaseBulkSyncContextClaim(bulkOperationId, { lastError: error.message });
    throw error;
  }

}

/**
 * Resolves effective bulk result metadata.
 * Webhook payload for bulk_operations/finish doesn't include url, so we query node(id) to fetch it.
 *
 * @param {Object} shopify
 * @param {string} bulkOperationId
 * @param {{resultUrl: string|null, errorCode: string|null, status: string|null, operationType: string|null}} initial
 * @returns {Promise<{resultUrl: string|null, errorCode: string|null, status: string|null, operationType: string|null, objectCount: number|null, fileSize: number|null}>}
 */
async function resolveBulkOperationResult(shopify, bulkOperationId, initial = {}) {
  const initialResultUrl = initial?.resultUrl || null;
  const initialErrorCode = initial?.errorCode || null;
  const initialStatus = normalizeStatus(initial?.status);
  const initialOperationType = initial?.operationType || null;

  const retryDelaysMs = [0, 300, 700, 1500, 3000, 5000];
  let latestResolved = {
    resultUrl: initialResultUrl,
    errorCode: initialErrorCode,
    status: initialStatus,
    operationType: initialOperationType,
    objectCount: null,
    fileSize: null
  };

  for (const delayMs of retryDelaysMs) {
    if (delayMs > 0) {
      await wait(delayMs);
    }

    try {
      const result = await shopify.graphql(BULK_OPERATION_NODE, { id: bulkOperationId });
      const operation = result?.node;
      if (!operation) {
        continue;
      }

      latestResolved = {
        resultUrl: operation.url || operation.partialDataUrl || latestResolved.resultUrl,
        errorCode: operation.errorCode || latestResolved.errorCode,
        status: normalizeStatus(operation.status) || latestResolved.status,
        operationType: operation.type || latestResolved.operationType,
        objectCount: parseUnsignedNumber(operation.objectCount),
        fileSize: parseUnsignedNumber(operation.fileSize)
      };

      if (
        latestResolved.resultUrl
        || latestResolved.errorCode
        || isTerminalStatus(latestResolved.status)
      ) {
        return latestResolved;
      }
    } catch (error) {
      console.warn(`[BulkWebhook] Failed to resolve result for ${bulkOperationId}: ${error.message}`);
    }
  }

  return latestResolved;
}

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * @param {string|null} status
 * @returns {boolean}
 */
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

/**
 * @param {string|null|undefined} status
 * @returns {string|null}
 */
function normalizeStatus(status) {
  if (!status) return null;
  return String(status).trim().toUpperCase();
}

/**
 * @param {string|number|null|undefined} value
 * @returns {number|null}
 */
function parseUnsignedNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

/**
 * @param {Object} shopify
 * @param {Object} context
 * @param {string} bulkOperationId
 * @param {string} resultUrl
 * @param {string} errorCode
 * @returns {Promise<void>}
 */
async function processBulkResult(shopify, context, bulkOperationId, resultUrl, errorCode) {
  const { shopId, locale, resourceType } = context;

  if (errorCode) {
    console.error(`[BulkOp] ${resourceType}/${locale} failed: ${errorCode}`);
    return;
  }

  if (context.jobType === 'MUTATION') {
    const mutationErrors = await collectBulkMutationErrors(resultUrl);
    console.log(`[BulkOp] MUTATION/${locale} parsed ${mutationErrors.length} user error(s) from result.`);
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
      console.log(`[BulkOp] MUTATION/${locale} synced ${mutationTranslations.length} translation(s) to Firestore.`);
    }

    return;
  }

  if (!resultUrl) {
    console.warn(
      `[BulkOp] Missing result URL for ${resourceType}/${locale} (${bulkOperationId}). Treating as empty output and continuing.`
    );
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
    console.log(`[BulkOp] Test job completed for ${locale}/${resourceType}. Skipping task completion logic.`);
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
      console.warn('[BulkOp] Failed to parse mutation result line:', error.message);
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

  let lineCount = 0;
  for await (const line of lineReader) {
    if (!line.trim()) continue;
    lineCount++;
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
      console.warn('[BulkOp] Skipping malformed JSONL line:', line.slice(0, 100), err.message);
    }
  }

  console.log(`[BulkOp] Finished parsing ${lineCount} lines for ${locale}/${resourceType}. ResourceMap size: ${resourceMap.size}`);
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
