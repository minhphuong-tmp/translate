import { saveLocales, getShopLocaleResourceOverview, updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';
import { chunkArray } from '@functions/helpers/translationHelpers';
import {
  mapResourceNode,
  categorizeShopifyStore
} from '@functions/presenters/translationPresenter';
import { updateLocaleSyncStatusAndStats, getLocaleSyncStatus } from '@functions/repositories/localeSyncStatusRepository';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { triggerBulkTranslationQuery } from '@functions/services/bulkOperationService';

const LOCALES_QUERY = loadGraphQL('/shopLocale.graphql', 'ShopLocales');
const COUNT_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourcesCount');
const VERIFY_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceVerify');
const REGISTER_QUERY = loadGraphQL('/translations.graphql', 'translationsRegister');
const DETAIL_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceDetail');

const STORE_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_MAP).filter(
  k => RESOURCE_TYPE_MAP[k].section === 'store'
);
const CONCURRENT_UPLOADS = 5;
const MAX_CONCURRENT_FETCHES = 5;


/**
 * Fetches a complete translation overview for all non-primary shop languages.
 * Uses cached data from Firestore instead of live Shopify API to avoid limits.
 * @param {object} shopify - Authenticated Shopify client
 * @param {string} shopId  - Firestore shop document ID
 * @returns {Promise<{shopLocales, primaryLocale, targetLocale, languages}>}
 */
export async function fetchTranslationOverview(shopify, shopId) {
  const { shopLocales, primaryLocale, targetLocales } = await fetchShopifyLocales(shopify);

  const syncStatuses = await Promise.all(
    targetLocales.map(localeRef => getLocaleSyncStatus(shopId, localeRef.locale))
  );

  const locales = targetLocales.map((localeRef, index) => {
    const syncStatus = syncStatuses[index];
    if (syncStatus && syncStatus.overviewStats) {
      return {
        ...syncStatus.overviewStats,
        status: syncStatus.status
      };
    } else {
      return {
        locale: localeRef.locale,
        name: localeRef.name,
        published: localeRef.published,
        totalAssets: 0,
        totalTranslated: 0,
        percent: 0,
        status: syncStatus?.status || 'pending',
        stats: []
      };
    }
  });

  const primaryLocaleRef = shopLocales.find(l => l.primary);
  if (primaryLocaleRef) {
    locales.unshift({
      locale: primaryLocaleRef.locale,
      name: primaryLocaleRef.name,
      published: primaryLocaleRef.published,
      primary: true,
      totalAssets: 0,
      totalTranslated: 0,
      percent: 100, // Primary language doesn't need translation
      status: 'completed',
      stats: []
    });
  }

  return {
    shopLocales,
    primaryLocale,
    targetLocale: targetLocales[0]?.locale ?? null,
    locales
  };
}


/**
 * Fetches the FULL resource nodes payload for a single Translation Detail view.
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
 * Fetches the FULL resource nodes payload for a specific Store subcategory.
 * E.g., 'website', 'cart', 'theme_content', 'custom', 'customer'
 * @param {string} shopId
 * @param {string} locale
 * @param {string} storeBucket 
 * @returns {Promise<Object>}
 */
export async function getStoreBucketDetail(shopId, locale, storeBucket) {
  const shopData = await getShopById(shopId);
  const shopify = initShopify(shopData);
  const localeInfo = { locale };

  let marketingResourceType = null;
  let marketingLabel = '';
  if (storeBucket === 'pages') {
    marketingResourceType = 'ONLINE_STORE_PAGE';
    marketingLabel = 'Pages';
  } else if (storeBucket === 'blogs') {
    marketingResourceType = 'ONLINE_STORE_BLOG';
    marketingLabel = 'Blog titles';
  } else if (storeBucket === 'articles') {
    marketingResourceType = 'ONLINE_STORE_ARTICLE';
    marketingLabel = 'Blog posts';
  }

  if (marketingResourceType) {
    const resources = await fetchShopifyResource(shopify, localeInfo, marketingResourceType);
    const nodes = resources.flatMap(resource =>
      (resource.nodes || []).map(node => ({ ...node, context: resource.title || marketingLabel }))
    );
    return {
      id: storeBucket,
      resourceId: null,
      title: marketingLabel,
      translatedTitle: '',
      nodes
    };
  }

  const storeData = await fetchShopifyStore(shopify, localeInfo);

  const resourcesMap = {};
  for (const [resourceType, shopifyItems] of Object.entries(storeData)) {
    resourcesMap[resourceType] = shopifyItems
      .map(resource => mapResourceNode(resource, null))
      .filter(resource => resource.nodes.length > 0);
  }

  const storeCategories = categorizeShopifyStore(resourcesMap, true);

  if (storeCategories[storeBucket]) {
    const bucket = storeCategories[storeBucket];
    return {
      id: storeBucket,
      resourceId: null,
      title: bucket.label,
      translatedTitle: '',
      nodes: bucket.nodes
    };
  }

  return null;
}

export async function updateTranslations(shopify, shopId, locale, translations) {
  await Promise.all([
    updateTranslationsToShopify(shopify, locale, translations),
    updateTranslationsToFirestore(shopId, locale, translations)
  ]);

  return { success: true };
}


/**
* @param {object} shopify - Authenticated Shopify client
* @param {string} locale - Locale code
* @param {object} translations - Translations object
* @returns {Promise<void>}
*/
async function updateTranslationsToShopify(shopify, locale, translations) {
  const formattedTranslations = formatTranslationsForShopify(translations, locale);
  const chunks = chunkArray(Object.entries(formattedTranslations), CONCURRENT_UPLOADS);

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
        console.error(`[Upload] Failed for resource ${resourceId}:`, result.reason?.message);
      }
    });
  }
}

/**
 * Fetches all shop locales from Shopify and splits them into primary and target lists.
 * @param {object} shopify - Authenticated Shopify client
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
 * Fetches translatable product nodes for one locale and enriches each node
 * with its featured image URL.
 * @param {object} shopify       - Authenticated Shopify client
 * @param {object} localeInfo    - Language info object containing a `locale` string
 * @param {string} resourceType  - Shopify resource type (e.g. 'PRODUCT')
 * @returns {Promise<Array>} Array of mapped product nodes with image URLs
 */
export async function fetchShopifyProducts(shopify, localeInfo, resourceType) {
  const shopifyProducts = await fetchShopifyTranslate(shopify, localeInfo, resourceType);
  const imageMap = await fetchProductImageMap(shopify, shopifyProducts);
  return shopifyProducts
    .map(product => mapResourceNode(product, imageMap[product.resourceId] || null))
    .filter(product => product.nodes.length > 0);
}

/**
 * Fetches and maps translatable resource nodes for a single domain type
 * (e.g. COLLECTION, PAGE, BLOG, ARTICLE).
 * @param {object} shopify       - Authenticated Shopify client
 * @param {object} localeInfo    - Language info object containing a `locale` string
 * @param {string} resourceType  - Shopify resource type key
 * @returns {Promise<Array>} Array of mapped resource nodes
 */
export async function fetchShopifyResource(shopify, localeInfo, resourceType) {
  const shopifyResources = await fetchShopifyTranslate(shopify, localeInfo, resourceType);
  return shopifyResources.map(resource => mapResourceNode(resource, null)).filter(resource => resource.nodes.length > 0);
}

/**
 * Executes one paginated GraphQL request and returns edges plus pagination info.
 * @param {object}      shopify       - Authenticated Shopify client
 * @param {string}      resourceType  - Shopify resource type key
 * @param {string}      locale        - Target locale code
 * @param {string|null} after         - Cursor for the next page, or null for the first page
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
 * Paginates through all pages of a Shopify translatable resource and returns
 * a flat array of all nodes. Stops after MAX_PAGES to prevent infinite loops.
 * @param {object} shopify       - Authenticated Shopify client
 * @param {object} localeInfo    - Language info object containing a `locale` string
 * @param {string} resourceType  - Shopify resource type key
 * @returns {Promise<Array>} Flat array of all translatable resource nodes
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

  if (pageCount >= MAX_PAGES && hasNextPage) {
    console.warn(`[fetchShopifyTranslate] Hit MAX_PAGES limit (${MAX_PAGES}) for ${resourceType}. Data may be truncated.`);
  }

  return allEdges.map(edge => edge.node);
}

/**
 * Fetches all store resource types (MENU, SHOP, DELIVERY, etc.) concurrently
 * in small batches to stay within Shopify API rate limits.
 * @param {object} shopify    - Authenticated Shopify client
 * @param {object} localeInfo - Language info object containing a `locale` string
 * @returns {Promise<Object>} Map of { [resourceType]: nodes[] }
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
 * Uploads one resource's translations to Shopify and saves them to Firestore.
 * Fires a background verify call after registration (errors are non-blocking).
 * @param {object} shopify       - Authenticated Shopify client
 * @param {string} shopId        - Firestore shop document ID
 * @param {string} locale        - Target locale code
 * @param {string} resourceId    - Shopify resource GID
 * @param {Array}  transArray    - Formatted translation objects for this resource
 * @param {Array}  translations  - Original full translations list (for Firestore lookup)
 * @returns {Promise<{success: boolean, resourceId: string, userErrors?: Array, error?: string}>}
 */
async function uploadResourceTranslations({ shopify, locale, resourceId, transArray }) {
  const result = await shopify.graphql(REGISTER_QUERY, { resourceId, translations: transArray });
  if (result?.translationsRegister?.userErrors?.length) {
    return console.error('[Shopify Verify Error]', result.translationsRegister.userErrors);
  }

  shopify
    .graphql(VERIFY_QUERY, { id: resourceId, locale: transArray[0].locale })
    .catch(err => console.error(err.message));
}

/**
 * Groups a flat translations array into a resourceId-keyed map, formatting
 * each entry to match the Shopify translationsRegister input schema.
 * @param {Array}  translations - Flat list of translation objects
 * @param {string} locale       - Target locale code to attach to each entry
 * @returns {Object} Map of { [resourceId]: FormattedTranslation[] }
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
 * Worker hook for starting a bulk sync for a SINGLE locale.
 * Triggers the first Shopify Bulk Operation and saves job state to Firestore.
 * Subsequent resource types are chained via the BULK_OPERATIONS_FINISH webhook.
 *
 * @param {string} shopId
 * @param {string} localeCode
 * @param {string} [localeName]
 * @returns {Promise<void>}
 */
export async function syncOneLanguageShopifyToFirestore(shopId, localeCode, localeName = localeCode) {
  try {
    const shopData = await getShopById(shopId);
    if (!shopData) return;
    const shopify = initShopify(shopData);

    await updateLocaleSyncStatusAndStats(shopId, localeCode, 'syncing');

    const [firstType, ...remainingTypes] = Object.keys(RESOURCE_TYPE_MAP);
    await triggerBulkTranslationQuery(shopify, {
      shopId,
      shopifyDomain: shopData.shopifyDomain || shopData.id,
      locale: localeCode,
      localeName,
      currentResourceType: firstType,
      remainingResourceTypes: remainingTypes
    });

    console.log(`[Sync] Bulk operation triggered for locale=${localeCode}, starting with ${firstType}`);
  } catch (e) {
    console.error('[Sync] Failed to trigger bulk sync:', e.message);
    await updateLocaleSyncStatusAndStats(shopId, localeCode, 'error', { errorMessage: e.message });
  }
}
