import { getShopById } from '@functions/repositories/shopRepository';
import { getShopLocaleProductOverviewPage } from '@functions/repositories/localesResourceRepository';
import { initShopify } from '@functions/services/shopifyService';
import {
  initBulkSync,
  MAX_CONCURRENT_BULK_OPERATIONS
} from '@functions/services/bulkOperationTranslate';
import {
  fetchTranslationOverview as fetchTranslationOverviewData,
  paginateOverviewProducts as paginateOverviewProductsData,
  fetchShopifyLocales as fetchLocales,
  resolveTargetLocale as pickTargetLocale
} from '@functions/services/translation/fetchTranslationOverviewService';
import {
  updateTranslations as applyTranslations,
  updateTranslationsToShopify as applyTranslationsToShopify,
  deleteTranslationsFromShopify as removeTranslationsFromShopify
} from '@functions/services/translation/updateTranslationService';
import {
  fetchShopifyProducts as fetchProducts,
  getResourceDetail as fetchResourceDetail,
  getStoreBucketDetail as fetchStoreBucketDetail,
  fetchShopifyResource as fetchResourceCollection,
  fetchShopifyStore as fetchStoreResources
} from '@functions/services/translation/fetchShopifyResourceService';

/**
 * Fetches overview and applies product pagination by querying Firestore per request.
 * @param {object} shopify
 * @param {string} shopId
 * @param {string|null} preferredLocale
 * @param {number} productsLimit
 * @param {string|null} productsCursor
 * @returns {Promise<object>}
 */
export async function fetchTranslationOverviewPaged(shopify, shopId, preferredLocale = null, productsLimit = 0, productsCursor = null) {
  const overviewData = await fetchTranslationOverviewData(shopify, shopId, preferredLocale);
  const targetLocale = overviewData?.targetLocale;
  const requestedLimit = Number(productsLimit) || 0;

  if (!targetLocale || requestedLimit <= 0) {
    return overviewData;
  }

  const productPage = await getShopLocaleProductOverviewPage(
    shopId,
    targetLocale,
    requestedLimit,
    productsCursor
  );

  if (!overviewData?.activeLocaleData?.products) {
    return overviewData;
  }

  const nextActiveLocaleData = {
    ...overviewData.activeLocaleData,
    products: {
      ...overviewData.activeLocaleData.products,
      totalCount: productPage.totalCount,
      nodes: productPage.nodes,
      pageInfo: productPage.pageInfo
    }
  };

  const nextLocales = (overviewData.locales || []).map(localeSummary => {
    if (localeSummary.locale !== targetLocale) {
      return localeSummary;
    }

    return {
      ...localeSummary,
      products: {
        ...(localeSummary.products || {}),
        totalCount: productPage.totalCount,
        nodes: productPage.nodes,
        pageInfo: productPage.pageInfo
      }
    };
  });

  return {
    ...overviewData,
    activeLocaleData: nextActiveLocaleData,
    locales: nextLocales
  };
}

export function paginateOverviewProducts(overviewData, productsLimit = 0, productsCursor = null) {
  return paginateOverviewProductsData(overviewData, productsLimit, productsCursor);
}

export async function getResourceDetail(shopId, locale, resourceId) {
  return fetchResourceDetail(shopId, locale, resourceId);
}

export async function getStoreBucketDetail(shopId, locale, storeBucket) {
  return fetchStoreBucketDetail(shopId, locale, storeBucket);
}

export async function updateTranslations(shopify, shopId, locale, translations) {
  return applyTranslations(shopify, shopId, locale, translations);
}

export async function updateTranslationsToShopify(shopify, locale, translations) {
  return applyTranslationsToShopify(shopify, locale, translations);
}

export async function deleteTranslationsFromShopify(shopify, locale, translations) {
  return removeTranslationsFromShopify(shopify, locale, translations);
}

export async function fetchShopifyLocales(shopify) {
  return fetchLocales(shopify);
}

export function resolveTargetLocale(targetLocales, preferredLocale) {
  return pickTargetLocale(targetLocales, preferredLocale);
}

export async function fetchShopifyProducts(shopify, localeInfo, resourceType) {
  return fetchProducts(shopify, localeInfo, resourceType);
}

export async function fetchShopifyResource(shopify, localeInfo, resourceType) {
  return fetchResourceCollection(shopify, localeInfo, resourceType);
}

export async function fetchShopifyStore(shopify, localeInfo) {
  return fetchStoreResources(shopify, localeInfo);
}

/**
 * @param {string} shopId
 * @returns {Promise<void>}
 */
export async function syncAllLanguagesShopifyToFirestore(shopId) {
  try {
    const shopData = await getShopById(shopId);
    if (!shopData) {
      return;
    }

    const shopify = initShopify(shopData);
    const { targetLocales } = await fetchLocales(shopify);
    if (!targetLocales || targetLocales.length === 0) {
      return;
    }

    await initBulkSync(shopify, {
      shopId,
      shopifyDomain: shopData.shopifyDomain || shopData.id,
      targetLocales
    });

  } catch (e) {
    console.error('[Sync] General failure in syncAllLanguagesShopifyToFirestore:', e.message);
  }
}
