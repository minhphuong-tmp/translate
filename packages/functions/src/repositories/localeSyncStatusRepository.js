import admin from 'firebase-admin';
import { prepareDoc } from './helper';

let _firestore = null;
let _collectionRef = null;

function getFirestore() {
  if (!_firestore) _firestore = admin.firestore();
  return _firestore;
}

function getCollection() {
  if (!_collectionRef) _collectionRef = getFirestore().collection('localeSyncStatuses');
  return _collectionRef;
}

/**
 * Get docId for locale sync status
 * @param {string} shopId
 * @param {string} locale
 * @returns {string}
 */
function getDocId(shopId, locale) {
  return `${shopId}_${locale}`;
}

/**
 * Update sync status for a locale with optional stats
 * @param {string} shopId
 * @param {string} locale
 * @param {string} status - 'syncing' | 'completed' | 'error'
 * @param {Object} [info] - { totalAssets, totalTranslated, percent, errorMessage }
 * @returns {Promise<void>}
 */
export async function updateLocaleSyncStatusAndStats(shopId, locale, status, info = {}) {
  try {
    if (!shopId || !locale) return;

    const docId = getDocId(shopId, locale);
    const data = {
      shopId,
      locale,
      status,
      updatedAt: new Date(),
      ...info
    };

    await getCollection()
      .doc(docId)
      .set(data, { merge: true });
  } catch (e) {
    console.log(e);
  }
}

/**
 * Get sync status for a locale
 * @param {string} shopId
 * @param {string} locale
 * @returns {Promise<Object|null>}
 */
export async function getLocaleSyncStatus(shopId, locale) {
  try {
    if (!shopId || !locale) return null;

    const docId = getDocId(shopId, locale);
    const doc = await getCollection().doc(docId).get();

    if (!doc.exists) return null;

    return prepareDoc({ doc });
  } catch (e) {
    console.log(e);
    return null;
  }
}

/**
 * Delete sync status for a locale
 * @param {string} shopId
 * @param {string} locale
 * @returns {Promise<void>}
 */
export async function deleteLocaleSyncStatus(shopId, locale) {
  try {
    if (!shopId || !locale) return;

    const docId = getDocId(shopId, locale);
    await getCollection().doc(docId).delete();
  } catch (e) {
    console.log(e);
  }
}

/**
 * Gets the next locale with status 'pending' for a shop.
 * Used for sequential bulk synchronization.
 *
 * @param {string} shopId
 * @returns {Promise<Object|null>}
 */
export async function getNextPendingLocale(shopId) {
  try {
    const snapshot = await getCollection()
      .where('shopId', '==', shopId)
      .where('status', '==', 'pending')
      .get();

    if (snapshot.empty) return null;

    // Sort in memory to avoid needing a composite index
    const docs = snapshot.docs.map(doc => prepareDoc({ doc }));
    docs.sort((a, b) => (a.updatedAt?.toDate?.() || a.updatedAt) - (b.updatedAt?.toDate?.() || b.updatedAt));

    return docs[0];
  } catch (e) {
    console.log('[Repo] Failed to get next pending locale:', e);
    return null;
  }
}


