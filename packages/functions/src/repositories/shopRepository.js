import { Firestore } from '@google-cloud/firestore';
import { formatDateFields } from '@avada/firestore-utils';

let firestore = null;
let collectionRef = null;

function getCollection() {
  if (!firestore) {
    firestore = new Firestore();
    collectionRef = firestore.collection('shops');
  }
  return collectionRef;
}

/**
 *
 * @param {string} id
 * @returns {Promise<any>}
 */
export async function getShopById(id) {
  const doc = await getCollection()
    .doc(id)
    .get();
  return { id: doc.id, ...formatDateFields(doc.data()) };
}

/**
 * Get shop by Shopify domain
 * Used for store linking by domain
 *
 * @param {string} shopifyDomain - Shopify domain (e.g., 'store.myshopify.com')
 * @returns {Promise<Shop|null>}
 */
export async function getShopByShopifyDomain(shopifyDomain) {
  if (!shopifyDomain) return null;
  try {
    const doc = await getCollection()
      .doc(shopifyDomain)
      .get();
    if (doc.exists) {
      return { id: doc.id, ...doc.data() };
    }
    return await getShopByField(shopifyDomain, 'shopifyDomain');
  } catch (error) {
    console.error(error);
    return null;
  }
}

/**
 * Get shop by field
 *
 * @param {string} value
 * @param {string} field
 * @returns {Promise<Shop|*>}
 */
export async function getShopByField(value, field = 'shopifyDomain') {
  const docs = await getCollection()
    .where(field, '==', value)
    .limit(1)
    .get();

  if (docs.docs.length === 0) {
    return null;
  }

  const doc = docs.docs[0];
  return { id: doc.id, ...formatDateFields(doc.data()) };
}
