import admin from 'firebase-admin';

const COLLECTION_NAME = 'webhookDeliveries';
const DELIVERY_TTL_MS = 2 * 24 * 60 * 60 * 1000;

function getCollection() {
  return admin.firestore().collection(COLLECTION_NAME);
}

function getDocRef(deliveryKey) {
  const sanitizedKey = String(deliveryKey).replace(/\//g, '_');
  return getCollection().doc(sanitizedKey);
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  return null;
}

/**
 * Claims a webhook delivery key.
 * Returns false when the delivery key already exists and has not expired.
 *
 * @param {string} deliveryKey
 * @param {Object} metadata
 * @returns {Promise<boolean>}
 */
export async function claimWebhookDelivery(deliveryKey, metadata = {}) {
  if (!deliveryKey) return true;

  const now = Date.now();
  const expiresAt = new Date(now + DELIVERY_TTL_MS);
  const docRef = getDocRef(deliveryKey);

  return admin.firestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(docRef);
    const existingExpiresAt = toDate(snapshot.data()?.expiresAt);

    if (snapshot.exists && (!existingExpiresAt || existingExpiresAt.getTime() > now)) {
      return false;
    }

    transaction.set(
      docRef,
      {
        deliveryKey,
        ...stripUndefined(metadata),
        createdAt: new Date(),
        updatedAt: new Date(),
        expiresAt
      },
      { merge: true }
    );

    return true;
  });
}
