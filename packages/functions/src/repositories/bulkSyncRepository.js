import admin from 'firebase-admin';
import { prepareDoc } from './helper';

const COLLECTION_NAME = 'bulkSyncJobs';

function getCollection() {
  return admin.firestore().collection(COLLECTION_NAME);
}

/**
 * Save a new bulk sync job state to Firestore.
 * Called right after triggerBulkTranslationQuery() succeeds.
 *
 * @param {string} bulkOperationId - Shopify bulk operation GID
 * @param {object} jobData
 * @param {string} jobData.shopId
 * @param {string} jobData.shopifyDomain
 * @param {string} jobData.locale
 * @param {string} jobData.localeName
 * @param {string} jobData.currentResourceType - The type being processed now
 * @param {string[]} jobData.remainingResourceTypes - Types still to process after this one
 * @returns {Promise<void>}
 */
export async function saveBulkSyncJob(bulkOperationId, jobData) {
  const sanitizedId = bulkOperationId.replace(/\//g, '_');
  await getCollection()
    .doc(sanitizedId)
    .set({
      ...jobData,
      bulkOperationId,
      status: 'running',
      createdAt: new Date(),
      updatedAt: new Date()
    });
}

/**
 * Retrieve a bulk sync job by Shopify bulk operation ID.
 * @param {string} bulkOperationId - Shopify bulk operation GID
 * @returns {Promise<object|null>}
 */
export async function getBulkSyncJob(bulkOperationId) {
  const sanitizedId = bulkOperationId.replace(/\//g, '_');
  const doc = await getCollection().doc(sanitizedId).get();
  if (!doc.exists) return null;
  return prepareDoc({ doc });
}

/**
 * Update the status of a bulk sync job.
 * @param {string} bulkOperationId
 * @param {string} status - 'running' | 'completed' | 'failed'
 * @param {object} [extra] - Additional fields to merge
 * @returns {Promise<void>}
 */
export async function updateBulkSyncJobStatus(bulkOperationId, status, extra = {}) {
  const sanitizedId = bulkOperationId.replace(/\//g, '_');
  await getCollection()
    .doc(sanitizedId)
    .set({ status, updatedAt: new Date(), ...extra }, { merge: true });
}

/**
 * Delete a completed or failed bulk sync job to avoid stale data.
 * @param {string} bulkOperationId
 * @returns {Promise<void>}
 */
export async function deleteBulkSyncJob(bulkOperationId) {
  const sanitizedId = bulkOperationId.replace(/\//g, '_');
  await getCollection().doc(sanitizedId).delete();
}
