import admin from 'firebase-admin';

const COLLECTION_NAME = 'bulkRefillLocks';
const LOCK_TTL_MS = 2 * 60 * 1000;

function getCollection() {
  return admin.firestore().collection(COLLECTION_NAME);
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  return null;
}

/**
 * Checks if a shop is currently busy with a refill operation.
 * If not busy, it acquires a short-lived lock and returns false.
 * If already busy, returns true.
 *
 * @param {string} shopId
 * @returns {Promise<boolean>}
 */
export async function isShopBusy(shopId) {
  const lockRef = getCollection().doc(shopId);
  const now = Date.now();
  const lockedUntil = new Date(now + LOCK_TTL_MS);

  return admin.firestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(lockRef);
    const currentLockedUntil = toDate(snapshot.data()?.lockedUntil);

    if (currentLockedUntil && currentLockedUntil.getTime() > now) {
      return true;
    }

    transaction.set(
      lockRef,
      {
        shopId,
        lockedUntil,
        updatedAt: new Date()
      },
      { merge: true }
    );

    return false;
  });
}

/**
 * Sets the shop free by releasing the refill lock.
 *
 * @param {string} shopId
 * @returns {Promise<void>}
 */
export async function setShopFree(shopId) {
  await getCollection().doc(shopId).delete();
}
