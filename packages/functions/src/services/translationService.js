import { saveLocales, getShopLocaleResourceOverview, updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';
import { chunkArray } from '@functions/helpers/translationHelpers';
import { mapResourceNode, categorizeShopifyStore, buildOverviewResult, summariseLocale, formatRawResources } from '@functions/presenters/translationPresenter';
import {
  updateLocaleSyncStatusAndStats,
  getLocaleSyncStatus,
  getLocaleSyncStatusesByLocales
} from '@functions/repositories/localeSyncStatusRepository';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { prepareSyncContext, refillBulkOperationsPool, MAX_CONCURRENT_BULK_OPERATIONS } from '@functions/services/bulkOperationService';
import { cleanupStaleBulkOperations, cleanupAllBulkOperations } from '@functions/repositories/bulkSyncRepository';
import { cleanupStaleLocaleJobs, cleanupAllLocaleJobs } from '@functions/repositories/bulkLocaleJobRepository';
import appConfig from '@functions/config/app';

const LOCALES_QUERY = loadGraphQL('/shopLocale.graphql', 'ShopLocales');
const COUNT_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourcesCount');
const VERIFY_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceVerify');
const REGISTER_QUERY = loadGraphQL('/translations.graphql', 'translationsRegister');
const DELETE_QUERY = loadGraphQL('/translations.graphql', 'translationsDelete');
const DETAIL_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceDetail');
const SHOP_RESOURCES_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourcesCount');

const STORE_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_MAP).filter(
  k => RESOURCE_TYPE_MAP[k].section === 'store'
);
const CONCURRENT_UPLOADS = 5;
const MAX_CONCURRENT_FETCHES = 5;


/**
 * @param {object} shopify
 * @param {string} shopId
 * @param {string|null} preferredLocale
 * @returns {Promise<{shopLocales, primaryLocale, targetLocale, activeLocaleData, locales}>}
 */
export async function fetchTranslationOverview(shopify, shopId, preferredLocale = null) {
  const { shopLocales, primaryLocale, targetLocales } = await fetchShopifyLocales(shopify);
  const targetLocale = resolveTargetLocale(targetLocales, preferredLocale);
  const targetLocaleCodes = targetLocales.map(ref => ref.locale);

  const [statusByLocale, activeLocaleResources, primaryLocaleStatus] = await Promise.all([
    getLocaleSyncStatusesByLocales(shopId, targetLocaleCodes),
    targetLocale ? getShopLocaleResourceOverview(shopId, targetLocale) : Promise.resolve([]),
    primaryLocale ? getLocaleSyncStatus(shopId, primaryLocale) : Promise.resolve(null)
  ]);

  const locales = targetLocales.map(localeInfo =>
    buildLocaleSummaryFromStatus(localeInfo, statusByLocale[localeInfo.locale])
  );

  const activeLocaleInfo = targetLocales.find(localeInfo => localeInfo.locale === targetLocale) || null;
  const activeLocaleSummary = activeLocaleInfo
    ? buildLocaleOverviewFromResources(
      activeLocaleInfo,
      activeLocaleResources,
      statusByLocale[activeLocaleInfo.locale]
    )
    : null;

  if (activeLocaleSummary) {
    const localeIndex = locales.findIndex(locale => locale.locale === activeLocaleSummary.locale);
    if (localeIndex >= 0) {
      locales[localeIndex] = { ...locales[localeIndex], ...activeLocaleSummary };
    }
  }

  const globalTotalAssets = resolveGlobalTotalAssets(locales, activeLocaleSummary, primaryLocaleStatus);
  applyGlobalTotalAssets(locales, globalTotalAssets);
  prependPrimaryLocale(locales, shopLocales, globalTotalAssets);

  const activeLocaleData = locales.find(locale => locale.locale === targetLocale) || null;

  return {
    shopLocales,
    primaryLocale,
    targetLocale,
    activeLocaleData,
    locales
  };
}

export function paginateOverviewProducts(overviewData, productsLimit = 0, productsCursor = null) {
  const requestedLimit = Number(productsLimit) || 0;
  if (requestedLimit <= 0) return overviewData;

  const activeLocaleData = overviewData?.activeLocaleData;
  const productData = activeLocaleData?.products;
  const productNodes = productData?.nodes || [];
  if (productNodes.length === 0) return overviewData;

  let startIndex = 0;
  if (productsCursor) {
    const cursorIndex = productNodes.findIndex(node => node.resourceId === productsCursor);
    if (cursorIndex >= 0) {
      startIndex = cursorIndex + 1;
    }
  }

  const pageNodes = productNodes.slice(startIndex, startIndex + requestedLimit);
  const consumedCount = startIndex + pageNodes.length;
  const hasNextPage = consumedCount < productNodes.length;
  const endCursor = pageNodes.length > 0 ? pageNodes[pageNodes.length - 1].resourceId : null;

  return {
    ...overviewData,
    activeLocaleData: {
      ...activeLocaleData,
      products: {
        ...productData,
        totalCount: productData.totalCount ?? productNodes.length,
        nodes: pageNodes,
        pageInfo: {
          hasNextPage,
          endCursor
        }
      }
    }
  };
}

function resolveTargetLocale(targetLocales, preferredLocale) {
  if (!targetLocales?.length) return null;
  if (preferredLocale && targetLocales.some(locale => locale.locale === preferredLocale)) {
    return preferredLocale;
  }
  return targetLocales[0].locale;
}

function buildLocaleSummaryFromStatus(localeInfo, syncStatus) {
  const summary = {
    locale: localeInfo.locale,
    name: localeInfo.name,
    published: localeInfo.published,
    status: syncStatus?.status || 'not_synced',
    totalAssets: syncStatus?.totalAssets ?? 0,
    totalTranslated: syncStatus?.totalTranslated ?? 0,
    percent: syncStatus?.percent ?? 0
  };

  if (syncStatus?.name) summary.name = syncStatus.name;
  return summary;
}

function buildLocaleOverviewFromResources(localeInfo, localeResources, syncStatus) {
  const resourceBuckets = formatRawResources(localeResources);
  const storeBuckets = categorizeShopifyStore(resourceBuckets);
  const data = buildOverviewResult(storeBuckets, resourceBuckets);
  const summary = summariseLocale(localeInfo, data);

  summary.status = syncStatus?.status || 'not_synced';
  summary.totalAssets = syncStatus?.totalAssets ?? summary.totalAssets ?? 0;
  summary.totalTranslated = syncStatus?.totalTranslated ?? summary.totalTranslated ?? 0;
  summary.percent = syncStatus?.percent ?? summary.percent ?? 0;
  if (syncStatus?.name) summary.name = syncStatus.name;

  return summary;
}

function getMaxAssets(locales, activeLocaleSummary = null) {
  const localeMaxAssets = locales.reduce((max, locale) => Math.max(max, locale.totalAssets || 0), 0);
  if (!activeLocaleSummary) return localeMaxAssets;
  return Math.max(localeMaxAssets, activeLocaleSummary.totalAssets || 0);
}

function resolveGlobalTotalAssets(locales, activeLocaleSummary = null, primaryLocaleStatus = null) {
  const primaryTotalAssets = Number(primaryLocaleStatus?.totalAssets || 0);
  if (Number.isFinite(primaryTotalAssets) && primaryTotalAssets > 0) {
    return primaryTotalAssets;
  }

  return getMaxAssets(locales, activeLocaleSummary);
}

function applyGlobalTotalAssets(locales, globalTotalAssets) {
  if (!globalTotalAssets) return;

  locales.forEach(localeSummary => {
    const normalizedTranslated = Math.min(localeSummary.totalTranslated || 0, globalTotalAssets);
    localeSummary.totalAssets = globalTotalAssets;
    localeSummary.totalTranslated = normalizedTranslated;
    localeSummary.percent = globalTotalAssets > 0 ? Math.round((normalizedTranslated / globalTotalAssets) * 100) : 0;
  });
}

function prependPrimaryLocale(locales, shopLocales, maxAssets) {
  const primary = shopLocales.find(ref => ref.primary);
  if (!primary) return;

  locales.unshift({
    locale: primary.locale,
    name: primary.name,
    published: primary.published,
    primary: true,
    totalAssets: maxAssets,
    totalTranslated: maxAssets,
    percent: 100,
    status: 'completed'
  });
}


/**
 * @param {string} shopId
 * @param {string} locale
 * @param {string} resourceId
 * @returns {Promise<Object>}
 */
export async function getResourceDetail(shopId, locale, resourceId) {
  const shopData = await getShopById(shopId);
  const shopify = initShopify(shopData);

  const result = await shopify.graphql(DETAIL_QUERY, { id: resourceId, locale });
  const node = result?.translatableResource;

  if (!node) return null;
  return mapResourceNode(node, null);
}

/**
 * @param {string} shopId
 * @param {string} locale
 * @param {string} storeBucket
 * @returns {Promise<Object>}
 */
export async function getStoreBucketDetail(shopId, locale, storeBucket) {
  const shopData = await getShopById(shopId);
  const shopify = initShopify(shopData);

  const marketingType = getMarketingResourceType(storeBucket);
  if (marketingType) {
    return fetchMarketingBucket(shopify, locale, storeBucket, marketingType);
  }

  return fetchStoreBucket(shopify, locale, storeBucket);
}

function getMarketingResourceType(storeBucket) {
  const map = {
    pages: { type: 'PAGE', label: 'Pages' },
    blogs: { type: 'BLOG', label: 'Blog titles' },
    articles: { type: 'ARTICLE', label: 'Blog posts' }
  };
  return map[storeBucket] || null;
}

async function fetchMarketingBucket(shopify, locale, storeBucket, { type, label }) {
  const resources = await fetchShopifyResource(shopify, { locale }, type);
  const nodes = resources.flatMap(resource =>
    (resource.nodes || []).map(node => ({ ...node, context: resource.title || label }))
  );

  return { id: storeBucket, resourceId: null, title: label, translatedTitle: '', nodes };
}

async function fetchStoreBucket(shopify, locale, storeBucket) {
  const storeData = await fetchShopifyStore(shopify, { locale });

  const resourcesMap = {};
  for (const [resourceType, shopifyItems] of Object.entries(storeData)) {
    resourcesMap[resourceType] = shopifyItems
      .map(resource => mapResourceNode(resource, null))
      .filter(resource => resource.nodes.length > 0);
  }

  const storeCategories = categorizeShopifyStore(resourcesMap, true);
  const bucket = storeCategories[storeBucket];
  if (!bucket) return null;

  return { id: storeBucket, resourceId: null, title: bucket.label, translatedTitle: '', nodes: bucket.nodes };
}

export async function updateTranslations(shopify, shopId, locale, translations) {
  const updates = translations.filter(translation => translation.value !== null && translation.value !== undefined && translation.value.trim() !== '');
  const deletions = translations.filter(translation => translation.value === null || translation.value === undefined || translation.value.trim() === '');

  if (updates.length > 0) {
    await updateTranslationsToShopify(shopify, locale, updates);
  }

  if (deletions.length > 0) {
    await deleteTranslationsFromShopify(shopify, locale, deletions);
  }

  const firestoreResult = await updateTranslationsToFirestore(shopId, locale, translations);
  if (!firestoreResult?.success) {
    throw new Error(firestoreResult?.error || 'Failed to update translations in Firestore');
  }

  return { success: true };
}


/**
* @param {object} shopify
* @param {string} locale
* @param {object} translations
* @returns {Promise<void>}
*/
export async function updateTranslationsToShopify(shopify, locale, translations) {
  const formattedTranslations = formatTranslationsForShopify(translations, locale);
  const chunks = chunkArray(Object.entries(formattedTranslations), CONCURRENT_UPLOADS);
  const failedResourceIds = [];

  for (const chunk of chunks) {
    const results = await Promise.allSettled(
      chunk.map(([resourceId, transArray]) =>
        uploadResourceTranslations({
          shopify,
          locale,
          resourceId,
          transArray
        })
      )
    );

    // Log any upload failures so they are not silently swallowed
    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        const resourceId = chunk[i][0];
        failedResourceIds.push(resourceId);
        console.error(`[Upload] Failed for resource ${resourceId}:`, result.reason?.message);
      }
    });
  }

  if (failedResourceIds.length > 0) {
    throw new Error(`Failed to save translations to Shopify for ${failedResourceIds.length} resource(s)`);
  }
}

/**
* @param {object} shopify
* @param {string} locale
* @param {Array} translations
* @returns {Promise<void>}
*/
export async function deleteTranslationsFromShopify(shopify, locale, translations) {
  const formattedDeletions = formatTranslationsForDelete(translations, locale);
  const chunks = chunkArray(Object.entries(formattedDeletions), CONCURRENT_UPLOADS);
  const failedResourceIds = [];

  for (const chunk of chunks) {
    const results = await Promise.allSettled(
      chunk.map(([resourceId, transArray]) =>
        deleteResourceTranslations({
          shopify,
          locale,
          resourceId,
          transArray
        })
      )
    );

    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        const resourceId = chunk[i][0];
        failedResourceIds.push(resourceId);
        console.error(`[Delete] Failed for resource ${resourceId}:`, result.reason?.message);
      }
    });
  }

  if (failedResourceIds.length > 0) {
    throw new Error(`Failed to delete translations on Shopify for ${failedResourceIds.length} resource(s)`);
  }
}

/**
 * @param {object} shopify
 * @returns {Promise<{shopLocales: Array, primaryLocale: string, targetLocales: Array}>}
 */
export async function fetchShopifyLocales(shopify) {
  const result = await shopify.graphql(LOCALES_QUERY, {});
  const shopLocales = result?.shopLocales || [];
  return {
    shopLocales,
    primaryLocale: shopLocales.find(language => language.primary)?.locale || 'en',
    targetLocales: shopLocales.filter(language => !language.primary)
  };
}

/**
 * @param {object} shopify
 * @param {object} localeInfo
 * @param {string} resourceType
 * @returns {Promise<Array>}
 */
export async function fetchShopifyProducts(shopify, localeInfo, resourceType) {
  const shopifyProducts = await fetchShopifyTranslate(shopify, localeInfo, resourceType);
  const imageMap = await fetchProductImageMap(shopify, shopifyProducts);
  return shopifyProducts
    .map(product => mapResourceNode(product, imageMap[product.resourceId] || null))
    .filter(product => product.nodes.length > 0);
}

/**
 * @param {object} shopify
 * @param {object} localeInfo
 * @param {string} resourceType
 * @returns {Promise<Array>}
 */
export async function fetchShopifyResource(shopify, localeInfo, resourceType) {
  const shopifyResources = await fetchShopifyTranslate(shopify, localeInfo, resourceType);
  return shopifyResources.map(resource => mapResourceNode(resource, null)).filter(resource => resource.nodes.length > 0);
}

/**
 * @param {object} shopify
 * @param {string} resourceType
 * @param {string} locale
 * @param {string|null} after
 * @returns {Promise<{edges: Array, hasNextPage: boolean, endCursor: string|null}>}
 */
async function fetchOnePage(shopify, resourceType, locale, after) {
  const vars = { resourceType, locale, ...(after && { after }) };
  const result = await shopify.graphql(COUNT_QUERY, vars);
  const conn = result?.translatableResources;
  return {
    edges: conn?.edges || [],
    hasNextPage: conn?.pageInfo?.hasNextPage ?? false,
    endCursor: conn?.pageInfo?.endCursor ?? null
  };
}

/**
 * @param {object} shopify
 * @param {object} localeInfo
 * @param {string} resourceType
 * @returns {Promise<Array>}
 */
async function fetchShopifyTranslate(shopify, localeInfo, resourceType) {
  const allEdges = [];
  let after = null;
  let hasNextPage = true;
  let pageCount = 0;
  const MAX_PAGES = 100; // Limit to 100 pages to prevent timeout

  while (hasNextPage && pageCount < MAX_PAGES) {
    const pageData = await fetchOnePage(
      shopify,
      resourceType,
      localeInfo.locale,
      after
    );
    allEdges.push(...pageData.edges);
    hasNextPage = pageData.hasNextPage;
    after = pageData.endCursor;
    pageCount++;
  }

  return allEdges.map(edge => edge.node);
}

/**
 * @param {object} shopify
 * @param {object} localeInfo
 * @returns {Promise<Object>}
 */
export async function fetchShopifyStore(shopify, localeInfo) {
  const storeData = {};
  const chunks = chunkArray(STORE_RESOURCE_TYPES, MAX_CONCURRENT_FETCHES);

  for (const chunk of chunks) {
    await Promise.all(
      chunk.map(async resourceType => {
        try {
          storeData[resourceType] = await fetchShopifyTranslate(shopify, localeInfo, resourceType);
        } catch (e) {
          console.error(e.message);
        }
      })
    );
  }

  return storeData;
}



/**
 * @param {object} shopify
 * @param {string} shopId
 * @param {string} locale
 * @param {string} resourceId
 * @param {Array}  transArray
 * @param {Array}  translations
 * @returns {Promise<{success: boolean, resourceId: string, userErrors?: Array, error?: string}>}
 */
async function uploadResourceTranslations({ shopify, locale, resourceId, transArray }) {
  const result = await shopify.graphql(REGISTER_QUERY, { resourceId, translations: transArray });
  if (result?.translationsRegister?.userErrors?.length) {
    const messages = result.translationsRegister.userErrors.map(error => error.message).join(', ');
    throw new Error(`[Shopify Register Error] ${resourceId}: ${messages}`);
  }

  shopify
    .graphql(VERIFY_QUERY, { id: resourceId, locale: transArray[0].locale })
    .catch(err => console.error(err.message));
}

/**
 * @param {Array}  translations
 * @param {string} locale
 * @returns {Object}
 */
function formatTranslationsForShopify(translations, locale) {
  return translations.reduce((acc, translation) => {
    if (!acc[translation.resourceId]) {
      acc[translation.resourceId] = [];
    }
    acc[translation.resourceId].push({
      key: translation.key,
      value: translation.value || '',
      translatableContentDigest: translation.translatableContentDigest,
      locale: locale
    });
    return acc;
  }, {});
}

/**
 * @param {Array}  translations
 * @param {string} locale
 * @returns {Object}
 */
function formatTranslationsForDelete(translations, locale) {
  return translations.reduce((acc, translation) => {
    if (!acc[translation.resourceId]) {
      acc[translation.resourceId] = [];
    }
    acc[translation.resourceId].push({
      key: translation.key,
      locale: locale
    });
    return acc;
  }, {});
}

/**
 * @param {object} shopify
 * @param {string} locale
 * @param {string} resourceId
 * @param {Array}  transArray
 * @returns {Promise<void>}
 */
async function deleteResourceTranslations({ shopify, locale, resourceId, transArray }) {
  const result = await shopify.graphql(DELETE_QUERY, { translations: transArray });
  if (result?.translationsDelete?.userErrors?.length) {
    console.error('[Shopify Delete Error]', result.translationsDelete.userErrors);
    throw new Error(result.translationsDelete.userErrors.map(e => e.message).join(', '));
  }
}

/**
 * @param {string} shopId
 * @returns {Promise<void>}
 */
export async function syncAllLanguagesShopifyToFirestore(shopId) {
  try {
    console.log(`[Sync] Starting standard bulk sync for shop: ${shopId}`);

    const shopData = await getShopById(shopId);
    if (!shopData) {
      console.error(`[Sync] Shop not found: ${shopId}`);
      return;
    }

    const shopify = initShopify(shopData);
    const { targetLocales } = await fetchShopifyLocales(shopify);
    if (!targetLocales || targetLocales.length === 0) {
      console.log('[Sync] No target locales found.');
      return;
    }

    if (appConfig.shopifyResetQueueBeforeSync) {
      const [clearedBulkCount, clearedLocaleJobsCount] = await Promise.all([
        cleanupAllBulkOperations(shopId),
        cleanupAllLocaleJobs(shopId)
      ]);

      if (clearedBulkCount > 0 || clearedLocaleJobsCount > 0) {
        console.log(
          `[Sync] Reset queue before sync. Cleared ${clearedBulkCount} bulk job(s), ${clearedLocaleJobsCount} locale job(s) for shop: ${shopId}`
        );
      }
    } else {
      const cleanedCount = await cleanupStaleBulkOperations(shopId);
      if (cleanedCount > 0) {
        console.log(`[Sync] Cleared ${cleanedCount} stale bulk operation job(s) for shop: ${shopId}`);
      }
      const cleanedLocaleJobsCount = await cleanupStaleLocaleJobs(shopId);
      if (cleanedLocaleJobsCount > 0) {
        console.log(`[Sync] Cleared ${cleanedLocaleJobsCount} stale locale job(s) for shop: ${shopId}`);
      }
    }

    const localeLimit = appConfig.shopifySyncLocalesLimit;
    const localesToSync = localeLimit > 0 ? targetLocales.slice(0, localeLimit) : targetLocales;
    if (localesToSync.length === 0) {
      console.log('[Sync] Locale limit is 0. Skipping sync.');
      return;
    }

    console.log(
      `[Sync] Selected ${localesToSync.length}/${targetLocales.length} target locale(s). Limit: ${localeLimit || 'all'}.`
    );

    await Promise.all(
      localesToSync.map(localeInfo =>
        updateLocaleSyncStatusAndStats(shopId, localeInfo.locale, 'pending', {
          name: localeInfo.name || localeInfo.locale,
          totalAssets: 0,
          totalTranslated: 0,
          percent: 0,
          errorMessage: null,
          categoryStats: {}
        })
      )
    );

    const localeJobs = await Promise.all(
      localesToSync.map(localeInfo =>
        prepareSyncContext(shopify, {
          shopId,
          shopifyDomain: shopData.shopifyDomain || shopData.id,
          locale: localeInfo.locale,
          localeName: localeInfo.name || localeInfo.locale
        })
      )
    );

    console.log(
      `[Sync] Queued ${localeJobs.length} locale jobs for ${shopId}. Starting pool with concurrency ${MAX_CONCURRENT_BULK_OPERATIONS}.`
    );

    if (appConfig.shopifyResetQueueBeforeSync) {
      await refillBulkOperationsPool(shopify, shopId, localeJobs);
    } else {
      await refillBulkOperationsPool(shopify, shopId, null);
    }
  } catch (e) {
    console.error('[Sync] General failure in syncAllLanguagesShopifyToFirestore:', e.message);
  }
}
