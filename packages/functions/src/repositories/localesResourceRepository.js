import admin from 'firebase-admin';
import { chunkArray as chunk } from '@functions/helpers/translationHelpers';
import { categorizeAndCalculateStats } from '@functions/presenters/translationPresenter';

const COLLECTION_NAME = 'localesResources';

function getFirestore() {
  return admin.firestore();
}

function getCollection(firestore) {
  return firestore.collection(COLLECTION_NAME);
}

/**
 * Removes keys with undefined values from an object without JSON serialization overhead.
 * @param {object} obj
 * @returns {object}
 */
function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

export async function saveLocales(shopId, resourceType, resources, locale = '') {
  try {
    if (!resources || resources.length === 0) return { success: true, count: 0 };

    const firestore = getFirestore();
    const collection = getCollection(firestore);
    const preparedDocuments = [];

    for (const resource of resources) {
      if (!resource.resourceId) continue;

      const sanitizedId = String(resource.resourceId).replace(/\//g, '_');
      const localePrefix = locale ? `${locale}__` : '';

      const translationItems = resource.nodes || [];
      const docId = `${shopId}__${localePrefix}${sanitizedId}`;
      const categoryStats = categorizeAndCalculateStats(resourceType, translationItems);

      const { nodes, ...metadataOnlyResource } = resource;

      preparedDocuments.push({
        docId,
        data: {
          shopId,
          resourceType,
          locale,
          ...stripUndefined(metadataOnlyResource),
          totalNodes: translationItems.length,
          translatedNodes: translationItems.filter(item => !!item.translation).length,
          categoryStats,
          updatedAt: new Date()
        }
      });
    }

    const BATCH_LIMIT = 500;

    await Promise.all(
      chunk(preparedDocuments, BATCH_LIMIT).map(documentBatch => {
        const batch = firestore.batch();
        documentBatch.forEach(doc => batch.set(collection.doc(doc.docId), doc.data));
        return batch.commit();
      })
    );

    return { success: true, count: resources.length, metadata: preparedDocuments.map(doc => doc.data) };
  } catch (e) {
    console.error(e);
    return { success: false, count: 0, error: e.message };
  }
}

/**
 * Retrieves ONLY the basic metadata & statistics of locale resources.
 * Excludes the massive HTML generic `nodes` array to ensure lightning fast Overview loads.
 * @param {string} shopId
 * @param {string|null} targetLocale
 * @returns {Promise<Array<Object>>}
 */
export async function getShopLocaleResourceOverview(shopId, targetLocale = null) {
  try {
    const firestore = getFirestore();
    const collection = getCollection(firestore);
    let query = collection.where('shopId', '==', shopId);

    if (targetLocale) {
      query = query.where('locale', '==', targetLocale);
    }

    const overviewSnap = await query.select(
      'shopId', 'resourceType', 'locale', 'resourceId',
      'title', 'titleKey', 'titleDigest', 'translatedTitle', 'imageUrl',
      'totalNodes', 'translatedNodes', 'categoryStats'
    ).get();

    if (overviewSnap.empty) {
      return [];
    }

    return overviewSnap.docs.map(doc => doc.data());
  } catch (e) {
    console.error(e);
    return [];
  }
}

const groupByResource = (translations) =>
  translations.reduce((acc, trans) => {
    if (!trans?.resourceId) return acc;
    if (!acc[trans.resourceId]) acc[trans.resourceId] = {};
    acc[trans.resourceId][trans.key] = trans.value;
    return acc;
  }, {});

const buildDocUpdate = (data, transMap) => {
  const titleKey = data.titleKey || 'title';
  const titleValue = transMap[titleKey];
  const fallbackTitleValue = transMap.title;
  const firstEditedValue = Object.values(transMap).find(value => typeof value === 'string' && value.trim() !== '');
  const translatedTitle = titleValue !== undefined
    ? titleValue
    : (fallbackTitleValue !== undefined ? fallbackTitleValue : firstEditedValue);

  if (translatedTitle === undefined) return null;

  return {
    translatedTitle,
    updatedAt: new Date(),
  };
};

const sanitizeId = (id) => String(id).replace(/\//g, '_');

const batchUpdateTranslations = async (firestore, collection, shopId, locale, entries) => {
  const docRefs = entries.map(([resourceId]) => {
    const docId = `${shopId}__${locale}__${sanitizeId(resourceId)}`;
    return collection.doc(docId);
  });

  const docSnapshots = await firestore.getAll(...docRefs);
  const batch = firestore.batch();

  docSnapshots.forEach((snap, i) => {
    if (!snap.exists) return;
    const update = buildDocUpdate(snap.data(), entries[i][1]);
    if (update) batch.update(snap.ref, update);
  });

  await batch.commit();
};

/**
 * Updates metadata for corresponding translatable resources in Firestore.
 * Since we no longer cache full HTML nodes locally, we only update top-level metadata 
 * (like `translatedTitle` and `updatedAt`).
 * @param {Object} params - { translations, shopId, locale }
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function updateTranslationsToFirestore(shopId, locale, translations) {
  try {
    if (!translations?.length) return { success: true };

    const translationsByResource = groupByResource(translations);
    const entries = Object.entries(translationsByResource);
    if (!entries.length) return { success: true };

    const firestore = getFirestore();
    const collection = getCollection(firestore);

    await batchUpdateTranslations(firestore, collection, shopId, locale, entries);

    return { success: true };
  } catch (e) {
    console.error(`[Repo] Failed to update translations to Firestore:`, e);
    return { success: false, error: e.message };
  }
}

/**
 * Deletes all resources for a specific shop and locale from Firestore.
 * @param {string} shopId
 * @param {string} locale
 * @returns {Promise<{success: boolean, count: number, error?: string}>}
 */
export async function deleteShopLocales(shopId, locale) {
  try {
    const firestore = getFirestore();
    const collection = getCollection(firestore);
    const snapshot = await collection
      .where('shopId', '==', shopId)
      .where('locale', '==', locale)
      .get();

    if (snapshot.empty) {
      return { success: true, count: 0 };
    }

    const BATCH_LIMIT = 500;

    await Promise.all(
      chunk(snapshot.docs, BATCH_LIMIT).map(docBatch => {
        const batch = firestore.batch();
        docBatch.forEach(doc => batch.delete(doc.ref));
        return batch.commit();
      })
    );

    return { success: true, count: snapshot.size };
  } catch (e) {
    console.error(e);
    return { success: false, count: 0, error: e.message };
  }
}

/**
 * Deletes locale resources outside of the allowed resource type scope.
 * @param {string} shopId
 * @param {string} locale
 * @param {Array<string>} allowedResourceTypes
 * @returns {Promise<{success: boolean, count: number, error?: string}>}
 */
export async function deleteLocaleResourcesOutsideScope(shopId, locale, allowedResourceTypes = []) {
  try {
    if (!shopId || !locale) {
      return { success: true, count: 0 };
    }

    const allowedTypes = new Set(allowedResourceTypes.filter(Boolean));
    if (allowedTypes.size === 0) {
      return { success: true, count: 0 };
    }

    const firestore = getFirestore();
    const collection = getCollection(firestore);
    const snapshot = await collection
      .where('shopId', '==', shopId)
      .where('locale', '==', locale)
      .get();

    if (snapshot.empty) {
      return { success: true, count: 0 };
    }

    const staleDocs = snapshot.docs.filter(doc => !allowedTypes.has(doc.data()?.resourceType));
    if (staleDocs.length === 0) {
      return { success: true, count: 0 };
    }

    const BATCH_LIMIT = 500;
    await Promise.all(
      chunk(staleDocs, BATCH_LIMIT).map(docBatch => {
        const batch = firestore.batch();
        docBatch.forEach(doc => batch.delete(doc.ref));
        return batch.commit();
      })
    );

    return { success: true, count: staleDocs.length };
  } catch (e) {
    console.error(e);
    return { success: false, count: 0, error: e.message };
  }
}
