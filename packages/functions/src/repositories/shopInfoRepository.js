import {Firestore} from '@google-cloud/firestore';
import {presentDataAndFormatDate} from '@avada/firestore-utils';

let firestore = null;
let shopInfosRef = null;

function getShopInfosRef() {
  if (!firestore) {
    firestore = new Firestore();
    shopInfosRef = firestore.collection('shopInfos');
  }
  return shopInfosRef;
}

/**
 * Get shop info by given shop ID
 *
 * @param {string} id
 * @return {Promise<FirebaseFirestore.DocumentData>}
 */
export async function getShopInfoByShopId(id) {
  const docs = await getShopInfosRef()
    .where('shopId', '==', id)
    .limit(1)
    .get();
  if (docs.empty) {
    return null;
  }
  const [doc] = docs.docs;
  return presentDataAndFormatDate(doc);
}
