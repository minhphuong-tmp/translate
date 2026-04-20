import { Firestore } from '@google-cloud/firestore';
import { prepareDoc } from './helper';

let _firestore = null;
let _collectionRef = null;

function getFirestore() {
  if (!_firestore) _firestore = new Firestore();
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
 * Get sync status map for multiple locales in one round-trip.
 * @param {string} shopId
 * @param {string[]} locales
 * @returns {Promise<Object<string, Object|null>>}
 */
export async function getLocaleSyncStatusesByLocales(shopId, locales = []) {
  try {
    if (!shopId || !Array.isArray(locales) || locales.length === 0) {
      return {};
    }

    const uniqueLocales = [...new Set(locales.filter(Boolean))];
    if (uniqueLocales.length === 0) {
      return {};
    }

    const docRefs = uniqueLocales.map(locale => getCollection().doc(getDocId(shopId, locale)));
    const docs = await getFirestore().getAll(...docRefs);

    return uniqueLocales.reduce((acc, locale, index) => {
      const doc = docs[index];
      acc[locale] = doc?.exists ? prepareDoc({ doc }) : null;
      return acc;
    }, {});
  } catch (e) {
    console.log(e);
    return {};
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
