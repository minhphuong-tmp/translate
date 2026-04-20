import { Firestore } from '@google-cloud/firestore';
import { formatDateFields } from '@avada/firestore-utils';

const COLLECTION_NAME = 'bulkLocaleJobs';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const MAX_BATCH_DELETE_SIZE = 450;
let firestore = null;
let collectionRef = null;

/**
 * Lazy-initializes the Firestore collection reference.
 * @returns {import('@google-cloud/firestore').CollectionReference}
 */
function getCollection() {
  if (!firestore) {
    firestore = new Firestore();
    collectionRef = firestore.collection(COLLECTION_NAME);
  }
  return collectionRef;
}

/**
 * Deletes docs in chunks to stay below Firestore batch limits.
 * @param {Array<import('@google-cloud/firestore').QueryDocumentSnapshot>} docs
 * @returns {Promise<number>}
 */
async function deleteDocsInChunks(docs = []) {
  if (!Array.isArray(docs) || docs.length === 0) return 0;

  let deletedCount = 0;
  for (let i = 0; i < docs.length; i += MAX_BATCH_DELETE_SIZE) {
    const chunk = docs.slice(i, i + MAX_BATCH_DELETE_SIZE);
    const batch = getCollection().firestore.batch();
    chunk.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    deletedCount += chunk.length;
  }

  return deletedCount;
}

/**
 * Creates a new locale job document. Supports both SYNC and MUTATION jobs.
 *
 * @param {string} jobId - Unique ID e.g. `${shopId}_${locale}_${timestamp}`
 * @param {object} data  - { shopId, locale, shopifyDomain, pendingTypes, jobType, translations }
 */
export async function saveLocaleSyncContext(jobId, data) {
  await getCollection().doc(jobId).set({
    ...data,
    jobType: data.jobType || 'QUERY',
    completedCount: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  });
}

/**
 * Atomically pops the next pending resource type from the queue without incrementing completion count.
 * @param {string} jobId
 * @returns {Promise<{ exists: boolean, nextType: string|null }>}
 */
export async function getNextResourceType(jobId) {
  const jobRef = getCollection().doc(jobId);

  return getCollection().firestore.runTransaction(async (transaction) => {
    const doc = await transaction.get(jobRef);
    if (!doc.exists) return { exists: false, nextType: null };

    const { pendingTypes = [] } = doc.data();
    const nextType = pendingTypes.length > 0 ? pendingTypes[0] : null;
    const remaining = pendingTypes.slice(1);

    if (nextType) {
      transaction.update(jobRef, {
        pendingTypes: remaining,
        updatedAt: new Date()
      });
    }

    return { exists: true, nextType };
  });
}

/**
 * Atomically increments the completed count for a job.
 * @param {string} jobId
 * @returns {Promise<{ exists: boolean, newCompletedCount: number, totalTypes: number }>}
 */
export async function markAsDone(jobId) {
  const result = await markAsDoneAndGetJob(jobId);
  return {
    exists: result.exists,
    newCompletedCount: result.newCompletedCount,
    totalTypes: result.totalTypes
  };
}

/**
 * Atomically increments completion count and returns job metadata in a single read.
 * @param {string} jobId
 * @returns {Promise<{ exists: boolean, job: Object|null, newCompletedCount: number, totalTypes: number }>}
 */
export async function markAsDoneAndGetJob(jobId) {
  const jobRef = getCollection().doc(jobId);

  return getCollection().firestore.runTransaction(async (transaction) => {
    const doc = await transaction.get(jobRef);
    if (!doc.exists) {
      return { exists: false, job: null, newCompletedCount: 0, totalTypes: 0 };
    }

    const { completedCount = 0, totalTypes = 0 } = doc.data();
    const newCompletedCount = completedCount + 1;

    transaction.update(jobRef, {
      completedCount: newCompletedCount,
      updatedAt: new Date()
    });

    return {
      exists: true,
      job: { id: doc.id, ...formatDateFields(doc.data()) },
      newCompletedCount,
      totalTypes
    };
  });
}

/**
 * Retrieves the locale job document.
 * @param {string} jobId
 * @returns {Promise<Object|null>}
 */
export async function getLocaleJob(jobId) {
  const doc = await getCollection().doc(jobId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...formatDateFields(doc.data()) };
}

/**
 * Deletes the locale job document.
 * @param {string} jobId
 */
export async function deleteLocaleJob(jobId) {
  await getCollection().doc(jobId).delete();
}

/**
 * Fetches all active locale jobs for a shop, sorted by creation date.
 * @param {string} shopId
 * @returns {Promise<Array<Object>>}
 */
export async function getPendingLocaleJobs(shopId) {
  const snapshot = await getCollection()
    .where('shopId', '==', shopId)
    .orderBy('createdAt', 'asc')
    .get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...formatDateFields(doc.data())
  }));
}

/**
 * Deletes locale jobs that are too old and likely stale.
 * @param {string} shopId
 * @returns {Promise<number>}
 */
export async function cleanupStaleLocaleJobs(shopId) {
  const threshold = new Date(Date.now() - TWO_HOURS_MS);
  const snapshot = await getCollection()
    .where('shopId', '==', shopId)
    .where('createdAt', '<', threshold)
    .get();

  if (snapshot.empty) return 0;

  return deleteDocsInChunks(snapshot.docs);
}

/**
 * Deletes all locale jobs for a shop.
 * Useful for local reset before a fresh sync run.
 * @param {string} shopId
 * @returns {Promise<number>}
 */
export async function cleanupAllLocaleJobs(shopId) {
  const snapshot = await getCollection()
    .where('shopId', '==', shopId)
    .get();

  if (snapshot.empty) return 0;

  return deleteDocsInChunks(snapshot.docs);
}
