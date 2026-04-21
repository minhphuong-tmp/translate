import {
  saveBulkSyncContext,
  countRunningBulkOperations
} from '@functions/repositories/bulkSyncRepository';
import {
  getNextResourceType,
  deleteLocaleJob,
  getPendingLocaleJobs
} from '@functions/repositories/bulkLocaleJobRepository';
import { isShopBusy, setShopFree } from '@functions/repositories/bulkRefillLockRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import { startBulkOperation, startBulkMutation } from '@functions/services/bulkOperationTranslate/bulkTriggerService';
import { ALL_RESOURCE_TYPES, MAX_CONCURRENT_BULK_OPERATIONS } from '@functions/services/bulkOperationTranslate/constants';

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
