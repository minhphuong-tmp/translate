import { Firestore, FieldValue } from '@google-cloud/firestore';
import {
  prepareDoc,
  paginateQuery,
  getOrderBy,
  getByIds,
  batchCreate,
  batchUpdate,
  batchDelete
} from './helper';

let _firestore = null;
let _collectionRef = null;

function getFirestore() {
  if (!_firestore) _firestore = new Firestore();
  return _firestore;
}

function getCollection() {
  if (!_collectionRef) _collectionRef = getFirestore().collection('customTranslations');
  return _collectionRef;
}

export async function getCustomTranslationById(id, shopId) {
  try {
    const doc = await getCollection()
      .doc(id)
      .get();
    if (!doc.exists) {
      return null;
    }

    const data = prepareDoc({ doc });

    if (data.shopId !== shopId) {
      console.error(`Unauthorized access attempt: ${shopId} tried to access ${id}`);
      return null;
    }

    return data;
  } catch (e) {
    console.error(e);
    return null;
  }
}

export async function getCustomTranslationList({ shopId, query = {}, pickedFields = [] }) {
  try {
    const { order, status } = query;
    let queriedRef = getCollection().where('shopId', '==', shopId);

    if (status) {
      queriedRef = queriedRef.where('status', '==', status);
    }
    const { sortField, direction } = getOrderBy(order || 'createdAt_desc');
    queriedRef = queriedRef.orderBy(sortField, direction);

    return await paginateQuery({
      queriedRef,
      collection: getCollection(),
      query,
      pickedFields
    });
  } catch (e) {
    console.error(e);
    return {
      data: [],
      count: 0,
      pageInfo: { hasNext: false, hasPre: false },
      error: e.message
    };
  }
}

export async function getAllCustomTranslations(shopId) {
  try {
    const docs = await getCollection()
      .where('shopId', '==', shopId)
      .get();

    return docs.docs.map(doc => prepareDoc({ doc }));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function createCustomTranslation(shopId, data) {
  try {
    const now = new Date();
    const translationData = {
      ...data,
      shopId,
      createdAt: now,
      updatedAt: now
    };

    const docRef = await getCollection().add(translationData);

    return {
      success: true,
      data: { id: docRef.id, ...translationData }
    };
  } catch (e) {
    console.error(e);
    return { success: false, error: e.message };
  }
}

export async function updateCustomTranslationById(id, shopId, data) {
  try {
    const existing = await getCustomTranslationById(id, shopId);
    if (!existing) {
      return { success: false, error: 'Document not found or access denied' };
    }

    const updateData = {
      ...data,
      updatedAt: new Date()
    };

    delete updateData.id;
    delete updateData.shopId;
    delete updateData.createdAt;

    await getCollection()
      .doc(id)
      .update(updateData);

    return {
      success: true,
      data: { id, ...existing, ...updateData }
    };
  } catch (e) {
    console.error(e);
    return { success: false, error: e.message };
  }
}

export async function deleteCustomTranslationById(id, shopId) {
  try {
    const existing = await getCustomTranslationById(id, shopId);
    if (!existing) {
      return { success: false, error: 'Document not found or access denied' };
    }

    await getCollection()
      .doc(id)
      .delete();

    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, error: e.message };
  }
}
