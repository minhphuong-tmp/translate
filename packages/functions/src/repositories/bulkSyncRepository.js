import admin from 'firebase-admin';
import { prepareDoc } from './helper';

const COLLECTION_NAME = 'bulkSyncJobs';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const PROCESSING_LOCK_TTL_MS = 15 * 60 * 1000;
const MAX_BATCH_DELETE_SIZE = 450;

function getCollection() {
  return admin.firestore().collection(COLLECTION_NAME);
}

function getDocRef(bulkOperationId) {
  const sanitizedId = bulkOperationId.replace(/\//g, '_');
  return getCollection().doc(sanitizedId);
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  return null;
}

/**
 * Deletes docs in chunks to stay below Firestore batch limits.
 * @param {Array<import('firebase-admin/firestore').QueryDocumentSnapshot>} docs
 * @returns {Promise<number>}
 */
async function deleteDocsInChunks(docs = []) {
  if (!Array.isArray(docs) || docs.length === 0) return 0;

  let deletedCount = 0;
  for (let i = 0; i < docs.length; i += MAX_BATCH_DELETE_SIZE) {
    const chunk = docs.slice(i, i + MAX_BATCH_DELETE_SIZE);
    const batch = admin.firestore().batch();
    chunk.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    deletedCount += chunk.length;
  }

  return deletedCount;
}

/**
 * Persists the context of a Shopify Bulk Operation to Firestore.
 * This context is retrieved when the Shopify webhook finishes to resume the sync flow.
 *
 * @param {string} bulkOperationId - Shopify bulk operation GID
 * @param {object} jobData - Flow context data (shopId, locale, etc.)
 * @returns {Promise<void>}
 */
export async function saveBulkSyncContext(bulkOperationId, jobData) {
  await getDocRef(bulkOperationId)
    .set({
      ...stripUndefined(jobData),
      bulkOperationId,
      status: 'running',
      createdAt: new Date(),
      updatedAt: new Date()
    });
}

/**
 * Retrieves the persisted context for a specific Bulk Operation.
 *
 * @param {string} bulkOperationId - Shopify bulk operation GID
 * @returns {Promise<object|null>}
 */
export async function getBulkSyncContext(bulkOperationId) {
  const doc = await getDocRef(bulkOperationId).get();
  if (!doc.exists) return null;
  return prepareDoc({ doc });
}

/**
 * Update the status of a bulk sync context.
 * @param {string} bulkOperationId
 * @param {string} status - 'running' | 'completed' | 'failed'
 * @param {object} [extra] - Additional fields to merge
 * @returns {Promise<void>}
 */
export async function updateBulkSyncContextStatus(bulkOperationId, status, extra = {}) {
  await getDocRef(bulkOperationId)
    .set({ status, updatedAt: new Date(), ...extra }, { merge: true });
}

/**
 * Delete a completed or failed bulk sync context to avoid stale data.
 * @param {string} bulkOperationId
 * @returns {Promise<void>}
 */
export async function deleteBulkSyncContext(bulkOperationId) {
  await getDocRef(bulkOperationId).delete();
}

/**
 * Claims a bulk sync context for processing.
 * Returns null when context does not exist or is already being processed by another worker.
 *
 * @param {string} bulkOperationId
 * @returns {Promise<object|null>}
 */
export async function claimBulkSyncContext(bulkOperationId) {
  const docRef = getDocRef(bulkOperationId);

  return admin.firestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(docRef);
    if (!snapshot.exists) {
      return null;
    }

    const data = snapshot.data() || {};
    const now = Date.now();
    const lockTime = toDate(data.processingStartedAt);
    const hasActiveLock =
      data.status === 'processing'
      && lockTime
      && now - lockTime.getTime() < PROCESSING_LOCK_TTL_MS;

    if (hasActiveLock) {
      return null;
    }

    transaction.set(
      docRef,
      {
        status: 'processing',
        processingStartedAt: new Date(),
        updatedAt: new Date()
      },
      { merge: true }
    );

    return prepareDoc({ doc: snapshot });
  });
}

/**
 * Releases a claimed context back to running state so Cloud Task retries can continue.
 * @param {string} bulkOperationId
 * @param {object} [extra]
 * @returns {Promise<void>}
 */
export async function resetSyncTask(bulkOperationId, extra = {}) {
  await getDocRef(bulkOperationId).set(
    {
      status: 'running',
      processingStartedAt: null,
      updatedAt: new Date(),
      ...extra
    },
    { merge: true }
  );
}
/**
 * Deletes all jobs that have been stuck in 'running' state for more than 2 hours.
 * Bypasses index requirements by filtering in-memory.
 * @param {string} shopId
 * @returns {Promise<number>} Number of cleared jobs
 */
export async function cleanupStaleBulkOperations(shopId) {
  const threshold = new Date(Date.now() - TWO_HOURS_MS);
  const [runningSnapshot, processingSnapshot] = await Promise.all([
    getCollection()
      .where('shopId', '==', shopId)
      .where('status', '==', 'running')
      .where('createdAt', '<', threshold)
      .get(),
    getCollection()
      .where('shopId', '==', shopId)
      .where('status', '==', 'processing')
      .where('createdAt', '<', threshold)
      .get()
  ]);

  const docsMap = new Map();
  runningSnapshot.docs.forEach(doc => docsMap.set(doc.id, doc));
  processingSnapshot.docs.forEach(doc => docsMap.set(doc.id, doc));

  if (docsMap.size === 0) return 0;

  const docs = Array.from(docsMap.values());
  return deleteDocsInChunks(docs);
}

/**
 * Deletes all bulk operation contexts for a shop.
 * Useful for local reset before a fresh sync run.
 * @param {string} shopId
 * @returns {Promise<number>}
 */
export async function cleanupAllBulkOperations(shopId) {
  const snapshot = await getCollection()
    .where('shopId', '==', shopId)
    .get();

  if (snapshot.empty) return 0;

  return deleteDocsInChunks(snapshot.docs);
}

/**
 * Counts the number of currently running bulk operations for a shop.
 * @param {string} shopId
 * @returns {Promise<number>}
 */
export async function countRunningBulkOperations(shopId) {
  const snapshot = await getCollection()
    .where('shopId', '==', shopId)
    .where('status', '==', 'running')
    .count()
    .get();

  return snapshot.data().count || 0;
}
