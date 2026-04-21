import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { getShopLocaleResourceOverview } from '@functions/repositories/localesResourceRepository';
import {
  getLocaleSyncStatus,
  getLocaleSyncStatusesByLocales
} from '@functions/repositories/localeSyncStatusRepository';
import {
  categorizeShopifyStore,
  buildOverviewResult,
  summariseLocale,
  formatRawResources
} from '@functions/presenters/translationPresenter';

const LOCALES_QUERY = loadGraphQL('/shopLocale.graphql', 'ShopLocales');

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
 * @param {Array} targetLocales
 * @param {string|null} preferredLocale
 * @returns {string|null}
 */
export function resolveTargetLocale(targetLocales, preferredLocale) {
  if (!targetLocales?.length) return null;
  if (preferredLocale && targetLocales.some(locale => locale.locale === preferredLocale)) {
    return preferredLocale;
  }
  return targetLocales[0].locale;
}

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
