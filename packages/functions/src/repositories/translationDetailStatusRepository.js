import admin from 'firebase-admin';
import { prepareDoc } from './helper';

let _firestore = null;
let _collectionRef = null;

function getFirestore() {
  if (!_firestore) _firestore = admin.firestore();
  return _firestore;
}

function getCollection() {
  if (!_collectionRef) _collectionRef = getFirestore().collection('translationDetailStatus');
  return _collectionRef;
}

/**
 * Create a new translation detail status tracking document
 * @param {string} shopId
 * @param {Object} data - { itemCount, results, status, ... }
 * @returns {Promise<string>} - The statusId (document ID)
 */
export async function createStatus(shopId, data = {}) {
  try {
    const docRef = getCollection().doc();
    const sanitizedData = {
      shopId,
      status: 'processing',
      results: {},
      itemCount: 0,
      processedCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (data) {
      Object.keys(data).forEach(key => {
        if (data[key] !== undefined) {
          sanitizedData[key] = data[key];
        }
      });
    }

    await docRef.set(sanitizedData);
    return docRef.id;
  } catch (e) {
    console.error('[Repo] Failed to create translationDetailStatus:', e);
    throw e;
  }
}

/**
 * Update translation results and status
 * @param {string} statusId
 * @param {Object} results - Map of { assetId: translation }
 * @param {Object} [updates] - Additional updates like status, processedCount
 * @returns {Promise<void>}
 */
export async function updateStatusResults(statusId, results, updates = {}) {
  try {
    if (!statusId) {
      console.warn('[Repo] updateStatusResults: statusId is null/undefined');
      return;
    }

    const docRef = getCollection().doc(statusId);
    console.log(`[Repo] Updating status ${statusId} at path: ${docRef.path}`);

    const sanitizedData = {
      updatedAt: new Date(),
      ...updates
    };

    if (results && Object.keys(results).length > 0) {
      sanitizedData.results = results;
    }

    console.log(`[Repo] Writing to Firestore with merge data:`, Object.keys(sanitizedData));
    await docRef.set(sanitizedData, { merge: true });
    console.log(`[Repo] Successfully wrote status ${statusId} to Firestore`);
  } catch (e) {
    console.error(`[Repo] Failed to update translationDetailStatus ${statusId}:`, e);
    throw e;
  }
}

/**
 * Handle job failure
 * @param {string} statusId
 * @param {string} error
 * @returns {Promise<void>}
 */
export async function updateStatusError(statusId, error) {
  try {
    if (!statusId) return;
    await getCollection().doc(statusId).update({
      status: 'error',
      errorMessage: error,
      updatedAt: new Date()
    });
  } catch (e) {
    console.error(`[Repo] Failed to mark translationDetailStatus ${statusId} as error:`, e);
  }
}

/**
 * Get status doc
 * @param {string} statusId
 * @returns {Promise<Object|null>}
 */
export async function getStatus(statusId) {
  try {
    if (!statusId) {
      console.warn('[Repo] getStatus: statusId is null/undefined');
      return null;
    }

    const docRef = getCollection().doc(statusId);
    console.log(`[Repo] Getting status at path: ${docRef.path}`);

    const doc = await docRef.get();
    if (!doc.exists) {
      console.log(`[Repo] Status document ${statusId} does not exist`);
      return null;
    }

    const data = prepareDoc({ doc });
    console.log(`[Repo] Retrieved status ${statusId}:`, { status: data.status, resultsCount: Object.keys(data.results || {}).length });
    return data;
  } catch (e) {
    console.error(`[Repo] Failed to get translationDetailStatus ${statusId}:`, e);
    return null;
  }
}
