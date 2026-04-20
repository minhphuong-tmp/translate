import {Firestore} from '@google-cloud/firestore';
import {getOrderBy, paginateQuery} from '@functions/repositories/helper';

let firestore = null;
let collectionRef = null;

function getCollection() {
  if (!firestore) {
    firestore = new Firestore();
    collectionRef = firestore.collection('subscriptions');
  }
  return collectionRef;
}

/**
 * @param shopId
 * @param query
 * @returns {Promise<{data: *[], total?: number, pageInfo: {hasNext: boolean, hasPre: boolean, totalPage?: number}}>}
 */
export async function getSubscriptions(shopId, query = {}) {
  const {sortField, direction} = getOrderBy(query.sort);

  const queriedRef = getCollection()
    .where('shopId', '==', shopId)
    .orderBy(sortField, direction);

  return paginateQuery({queriedRef, collection: getCollection(), query});
}

/**
 * @param shopId
 * @param data
 * @returns {Promise<string>}
 */
export async function addSubscription(shopId, data) {
  const created = await getCollection().add({
    ...data,
    shopId,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  return created.id;
}

/**
 * @param shopId
 * @param id
 * @param data
 * @returns {Promise<void>}
 */
export async function updateSubscription(shopId, id, data) {
  const docRef = getCollection().doc(id);
  const doc = await docRef.get();

  if (!doc.exists || doc.data()?.shopId !== shopId) {
    throw new Error('Subscription not found');
  }

  await docRef.update({
    ...data,
    updatedAt: new Date()
  });
}

/**
 * @param shopId
 * @param id
 * @returns {Promise<void>}
 */
export async function deleteSubscription(shopId, id) {
  const docRef = getCollection().doc(id);
  const doc = await docRef.get();

  if (!doc.exists || doc.data()?.shopId !== shopId) {
    throw new Error('Subscription not found');
  }

  await docRef.delete();
}
