
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';

/**
 * Maps a raw Shopify resource node into a generalized translatable resource object.
 * Extracts title and other translatable content strings, attaching the current translation.
 * @param {object} node     - Raw resource node from Shopify GraphQL
 * @param {string} imageUrl - Optional featured image URL for the resource
 * @params {string} locale   - Target locale code to filter translations
 * @returns {object} Standardized mapped resource node
 */
export function mapResourceNode(node, imageUrl = null, locale = null) {
  const translations = resolveTranslations(node.translations || [], locale);

  const translationMap = buildShopifyTranslationMap(translations);
  const titleContent = node.translatableContent?.find(content => content.key === 'title');
  const titleTranslation = translations.find(translation => translation.key === 'title');
  return {
    resourceId: node.resourceId,
    title: titleContent?.value || '',
    titleKey: titleContent?.key || 'title',
    titleDigest: titleContent?.digest || '',
    translatedTitle: titleTranslation?.value || '',
    imageUrl,
    nodes: (node.translatableContent || [])
      .filter(content => content.value && content.value.trim() !== '')
      .map(content =>
        buildNodeItem({
          resourceId: node.resourceId,
          content: content,
          shopifyTranslation: translationMap[content.key],
          contextLabel: 'content'
        })
      )
  };
}

function resolveTranslations(translations, locale) {
  if (!locale) return translations;

  const translationsWithLocale = translations.filter(translation => !!translation?.locale);
  if (translationsWithLocale.length === 0) {
    return translations;
  }

  return translationsWithLocale.filter(translation => translation.locale === locale);
}

/**
 * Constructs the final overview response by aggregating store buckets and other resource types.
 * @param {object} storeBuckets    - UI buckets categorized by categorizeShopifyStore
 * @param {object} resourceBuckets - Grouped arrays of products, collections, pages, blogs, and articles
 * @returns {object} Final categorization map for the frontend to render the translation overview
 */
export function buildOverviewResult(storeBuckets, resourceBuckets) {
  const storeSubcategories = Object.values(storeBuckets);
  const productNodes = resourceBuckets.PRODUCT || [];
  const collectionNodes = resourceBuckets.COLLECTION || [];
  const pageNodes = resourceBuckets.PAGE || [];
  const blogNodes = resourceBuckets.BLOG || [];
  const articleNodes = resourceBuckets.ARTICLE || [];

  return {
    store: {
      type: 'STORE',
      label: 'Store',
      total: storeSubcategories.reduce((sum, subcategory) => sum + subcategory.total, 0),
      translated: storeSubcategories.reduce((sum, subcategory) => sum + subcategory.translated, 0),
      subcategories: storeSubcategories
    },
    products: {
      type: 'PRODUCT',
      label: 'Products',
      totalCount: productNodes.length,
      nodes: productNodes,
      pageInfo: { hasNextPage: false, endCursor: null }
    },
    collections: {
      type: 'COLLECTION',
      label: 'Collections',
      totalCount: collectionNodes.length,
      nodes: collectionNodes
    },
    pages: {
      type: 'PAGE',
      label: 'Pages',
      totalCount: pageNodes.length,
      nodes: pageNodes
    },
    blogs: {
      type: 'BLOG',
      label: 'Blog titles',
      totalCount: blogNodes.length,
      nodes: blogNodes
    },
    articles: {
      type: 'ARTICLE',
      label: 'Blog posts',
      totalCount: articleNodes.length,
      nodes: articleNodes
    }
  };
}

/**
 * Calculates translation progress statistics for a specific locale across all resource types.
 * @param {object} localeInfo - Language info object containing locale code, name, and published status
 * @param {object} data       - Aggregated translation data for the specific locale
 * @returns {object} Comprehensive statistical summary of the locale's translation progress
 */
export function summariseLocale(localeInfo, data) {
  const statsConfig = [
    { key: 'products', type: 'PRODUCT' },
    { key: 'collections', type: 'COLLECTION' },
    { key: 'pages', type: 'PAGE' },
    { key: 'blogs', type: 'BLOG' },
    { key: 'articles', type: 'ARTICLE' }
  ];

  let overallTotal = data.store?.total || 0;
  let overallTranslated = data.store?.translated || 0;

  const statsList = statsConfig.map(({ key, type }) => {
    const nodes = data[key]?.nodes || [];
    const stats = countTranslationStats(nodes);
    const resourceCount = data[key]?.totalCount ?? nodes.length;
    overallTotal += stats.total;
    overallTranslated += stats.translated;
    return {
      type,
      total: stats.total,
      translated: stats.translated,
      resourceCount
    };
  });

  return {
    locale: localeInfo.locale,
    name: localeInfo.name,
    published: localeInfo.published,
    totalAssets: overallTotal,
    totalTranslated: overallTranslated,
    percent: overallTotal > 0 ? Math.round((overallTranslated / overallTotal) * 100) : 0,
    store: data.store,
    products: data.products,
    collections: data.collections,
    pages: data.pages,
    blogs: data.blogs,
    articles: data.articles,
    stats: statsList
  };
}

/**
 * Merges all fetched domain data into a single locale-keyed map.
 * Each locale entry contains store categories, product, collection, and content nodes.
 * @param {Array}  targetLocales - List of language info objects
 * @param {object} data            - Combined data object from all fetchers
 * @returns {Object} Map of { [locale]: { store, products, collections, pages, blogs, articles } }
 */
export function mergeDataByLocale(
  targetLocales,
  { store, products, collections, pages, blogs, articles }
) {
  return Object.fromEntries(
    targetLocales.map(({ locale }) => [
      locale,
      {
        store: store[locale],
        products: { nodes: products[locale] || [] },
        collections: { nodes: collections[locale] || [] },
        pages: { nodes: pages[locale] || [] },
        blogs: { nodes: blogs[locale] || [] },
        articles: { nodes: articles[locale] || [] }
      }
    ])
  );
}

export function categorizeAndCalculateStats(resourceType, nodes) {
  const stats = {
    website: { total: 0, translated: 0 },
    cart: { total: 0, translated: 0 },
    theme_content: { total: 0, translated: 0 },
    custom: { total: 0, translated: 0 },
    customer: { total: 0, translated: 0 }
  };

  const customResourceMeta = RESOURCE_TYPE_MAP[resourceType];
  if (!customResourceMeta || !customResourceMeta.subcategory) return stats;

  if (resourceType === 'ONLINE_STORE_THEME_LOCALE_CONTENT') {
    for (const item of nodes) {
      if (isSystemKey(item.key)) continue;
      if (!item.original?.trim()) continue;

      const category = categorizeThemeKey(item.key);
      if (category && stats[category.categoryId]) {
        stats[category.categoryId].total++;
        if (item.translation?.trim()) {
          stats[category.categoryId].translated++;
        }
      }
    }
  } else {
    // For other store types (e.g. SHOP_POLICY goes to customer)
    const subcategory = customResourceMeta.subcategory;
    const skipSystemKeys = customResourceMeta.skipSystemKeys || false;
    for (const item of nodes) {
      if (skipSystemKeys && isSystemKey(item.key)) continue;
      if (!item.original?.trim()) continue;

      if (stats[subcategory]) {
        stats[subcategory].total++;
        if (item.translation?.trim()) {
          stats[subcategory].translated++;
        }
      }
    }
  }

  // CLEAN UP EMPTY CATEGORIES
  for (const key of Object.keys(stats)) {
    if (stats[key].total === 0) {
      delete stats[key];
    }
  }

  return stats;
}

/**
 * Categorizes raw store resource data into predefined UI display buckets
 * (website, cart, theme_content, custom, customer).
 * Routes theme locale content to fillThemeBuckets and all other types to fillRegularBuckets.
 * @param {Object} storeData - Map of { [resourceType]: nodes[] } from fetchShopifyStore
 * @param {boolean} populateNodes - If true, ignores categoryStats and fully categorizes nodes array
 * @returns {Object} Populated store buckets ready for UI rendering
 */
export function categorizeShopifyStore(storeData, populateNodes = false) {
  const buckets = createStoreBuckets();
  for (const [resourceType, resources] of Object.entries(storeData)) {
    const customResourceMeta = RESOURCE_TYPE_MAP[resourceType];
    if (!customResourceMeta || !customResourceMeta.subcategory) continue;

    for (const resource of resources) {
      if (!populateNodes && resource.categoryStats && Object.keys(resource.categoryStats).length > 0) {
        for (const [category, stats] of Object.entries(resource.categoryStats)) {
          if (buckets[category]) {
            buckets[category].total += stats.total;
            buckets[category].translated += stats.translated;
          }
        }
      } else {
        const translationStats = calcStats([resource], customResourceMeta.skipSystemKeys || false);
        if (resourceType === 'ONLINE_STORE_THEME_LOCALE_CONTENT') {
          fillThemeBuckets([resource], buckets);
        } else {
          fillRegularBuckets(customResourceMeta, [resource], translationStats, buckets);
        }
      }
    }
  }
  return buckets;
}

/**
 * Creates and returns a fresh set of empty store UI buckets with zero counts.
 * @returns {{ website, cart, theme_content, custom, customer }} Empty bucket map
 */
function createStoreBuckets() {
  return {
    website: { id: 'website', label: 'Website', total: 0, translated: 0, nodes: [] },
    cart: { id: 'cart', label: 'Cart & checkout', total: 0, translated: 0, nodes: [] },
    theme_content: {
      id: 'theme_content',
      label: 'Theme Content',
      total: 0,
      translated: 0,
      nodes: []
    },
    custom: { id: 'custom', label: 'Custom data', total: 0, translated: 0, nodes: [] },
    customer: { id: 'customer', label: 'Customer center', total: 0, translated: 0, nodes: [] }
  };
}

/**
 * Fills a single store bucket with translatable items built from regular (non-theme) nodes.
 * Accumulates total and translated counts from pre-calculated stats.
 * @param {object} resourceMeta      - Metadata entry from RESOURCE_TYPE_MAP
 * @param {Array}  nodes             - Raw translatable resource nodes
 * @param {object} translationStats  - Pre-calculated { total, translated } counts
 * @param {object} buckets           - Mutable store buckets object to fill
 */
function fillRegularBuckets(resourceMeta, resources, translationStats, buckets) {
  const { subcategory } = resourceMeta;
  buckets[subcategory].total += translationStats.total;
  buckets[subcategory].translated += translationStats.translated;

  for (const resource of resources) {
    const items = (resource.nodes || [])
      .filter(item => !(resourceMeta.skipSystemKeys && isSystemKey(item.key)))
      .filter(item => item.original?.trim())
      .map(item => ({
        ...item,
        context: getPageContext(item.key) || resourceMeta.label
      }));

    buckets[subcategory].nodes.push(...items);
  }
}

/**
 * Fills multiple store buckets from theme locale content nodes.
 * Each translatable content key is individually classified into a UI category
 * (website, cart, theme_content, etc.) via categorizeThemeKey.
 * @param {Array}  nodes   - Raw theme locale content nodes
 * @param {object} buckets - Mutable store buckets object to fill
 */
function fillThemeBuckets(resources, buckets) {
  for (const resource of resources) {
    const items = (resource.nodes || [])
      .filter(item => !isSystemKey(item.key))
      .filter(item => item.original?.trim())
      .map(item => {
        const category = categorizeThemeKey(item.key);
        if (!category) return null;

        return {
          ...item,
          context: category.label,
          categoryId: category.categoryId
        };
      })
      .filter(Boolean);

    for (const item of items) {
      buckets[item.categoryId].total++;
      if (item.translation?.trim()) {
        buckets[item.categoryId].translated++;
      }
      buckets[item.categoryId].nodes.push(item);
    }
  }
}

/**
 * Converts a direct array of GraphQL translatable content into a fast-lookup map.
 * @param {Array} translations - Raw array of translation objects
 * @returns {object} Dictionary mapping keys to the specific translation value
 */
function buildShopifyTranslationMap(translations) {
  const map = {};
  for (const translation of translations || []) {
    if (translation.value) {
      map[translation.key] = { 
        value: translation.value, 
        updatedAt: translation.updatedAt || '',
        locale: translation.locale
      };
    }
  }
  return map;
}

/**
 * Constructs a standardized translatable item object from raw content and existing translation.
 * Ensures consistent frontend DTO shape across all resource types.
 * @param {object} params                    - Configuration object
 * @param {string} params.resourceId         - Shopify resource GID
 * @param {object} params.content            - Translatable content block containing key and value
 * @param {object} params.shopifyTranslation - Pre-existing translation matching the content key
 * @param {string} params.contextLabel       - UI display label for the translation context
 * @returns {object} Standardized translation node DTO
 */
function buildNodeItem({ resourceId, content, shopifyTranslation, contextLabel }) {
  return {
    id: `${resourceId}#${content.key}`,
    resourceId,
    key: content.key,
    context: contextLabel,
    original: content.value,
    digest: content.digest,
    translation: shopifyTranslation?.value || '',
    translatedAt: shopifyTranslation?.updatedAt || '',
    fetchedAt: ''
  };
}

/** Checks if a translation key corresponds to a locked Shopify system value. */
function isSystemKey(key) {
  const lowerKey = (key || '').toLowerCase();
  return lowerKey.startsWith('shopify.') || lowerKey.startsWith('customer_accounts.');
}

const PAGE_CONTEXT_RULES = [
  { keywords: ['index', 'home'], label: 'Home page' },
  { keywords: ['product'], label: 'Product page' },
  { keywords: ['collection'], label: 'Collection page' },
  { keywords: ['cart', 'checkout', 'delivery', 'payment', 'shipping'], label: 'Cart & Checkout' },
  { keywords: ['blog', 'article', 'page'], label: 'Blogs & Pages' },
  { keywords: ['password', 'search', '404', 'gift_card'], label: 'General / Other' },
  { keywords: ['header', 'announcement', 'menu', 'nav'], label: 'Header & Navigation' },
  { keywords: ['footer'], label: 'Footer' },
  {
    keywords: ['customer', 'account', 'login', 'register', 'address', 'order'],
    label: 'Customer accounts'
  }
];

function getPageContext(key) {
  const lowerKey = (key || '').toLowerCase();
  const match = PAGE_CONTEXT_RULES.find(rule =>
    rule.keywords.some(keyword => lowerKey.includes(keyword))
  );
  return match?.label || null;
}

function categorizeThemeKey(key) {
  const lowerKey = (key || '').toLowerCase();

  if (
    lowerKey.startsWith('cart') ||
    lowerKey.startsWith('checkout') ||
    lowerKey.startsWith('gift_card') ||
    lowerKey.startsWith('recipient')
  ) {
    return { categoryId: 'cart', label: getPageContext(key) || 'Cart & Checkout' };
  }

  if (
    lowerKey.startsWith('customer') ||
    lowerKey.startsWith('account') ||
    lowerKey.startsWith('addresses') ||
    lowerKey.startsWith('login') ||
    lowerKey.startsWith('register') ||
    lowerKey.startsWith('password') ||
    lowerKey.startsWith('recover') ||
    lowerKey.startsWith('orders') ||
    lowerKey.startsWith('templates.customers')
  ) {
    return { categoryId: 'customer', label: getPageContext(key) || 'Customer accounts' };
  }

  if (
    lowerKey.startsWith('metafield') ||
    lowerKey.startsWith('custom_') ||
    lowerKey.startsWith('custom data')
  ) {
    return { categoryId: 'custom', label: 'Custom data' };
  }

  if (
    lowerKey.startsWith('sections.') ||
    lowerKey.startsWith('section.') ||
    lowerKey.startsWith('snippets.') ||
    lowerKey.startsWith('layout.') ||
    lowerKey.startsWith('assets.') ||
    lowerKey.startsWith('templates.')
  ) {
    return { categoryId: 'theme_content', label: getPageContext(key) || 'Global theme' };
  }

  if (lowerKey.startsWith('products.') || lowerKey.startsWith('product.')) {
    return null;
  }

  return { categoryId: 'website', label: getPageContext(key) || 'Theme settings' };
}

/** Calculate translation statistics (total, translated, outdated) for an array of nodes */
function calcStats(resources, skipSystemKeys = false) {
  let total = 0;
  let translated = 0;
  let outdated = 0;
  for (const resource of resources) {
    if (resource.totalNodes !== undefined) {
      // Use pre-computed counters if available (for Thin Overview)
      total += (resource.totalNodes || 0);
      translated += (resource.translatedNodes || 0);
    } else {
      // Fallback for full node payloads 
      for (const item of resource.nodes || []) {
        if (skipSystemKeys && isSystemKey(item.key)) continue;
        if (!item.original || item.original.trim() === '') continue;
        total++;
        if (item.translation?.trim()) translated++;
      }
    }
  }
  return { total, translated, outdated };
}

/**
 * Calculates the total and translated node counts from a list of items.
 * Used for summarizing translation progress.
 */
function countTranslationStats(nodes = []) {
  return nodes.reduce(
    (accumulator, item) => {
      // Prefer pre-calculated metadata counters if nodes were stripped by `.select()`
      const nodeCount = item.totalNodes !== undefined ? item.totalNodes : (item.nodes?.length || 0);
      const transCount = item.translatedNodes !== undefined ? item.translatedNodes : (item.nodes || []).filter(node => !!node.translation).length;

      accumulator.total += nodeCount;
      accumulator.translated += transCount;
      return accumulator;
    },
    { total: 0, translated: 0 }
  );
}

/**
 * Formats store data for a single locale using aggregated data arrays.
 */
export function formatStoreData(resourcesMap) {
  const storeCategories = categorizeShopifyStore(resourcesMap);
  const storeSubcategories = Object.values(storeCategories);

  return {
    type: 'STORE',
    label: 'Store',
    total: storeSubcategories.reduce((sum, bucket) => sum + bucket.total, 0),
    translated: storeSubcategories.reduce((sum, bucket) => sum + bucket.translated, 0),
    subcategories: storeSubcategories
  };
}

/**
 * Builds a skeleton list of locales for initial UI rendering.
 * Sets loading flags and zero-initializes translation statistics.
 * @param {Array} targetLocales - Array of locale info objects
 * @returns {Array} Skeleton locales array ready for frontend rendering
 */
export function buildSkeletonLocales(targetLocales) {
  return targetLocales.map(localeInfo => ({
    locale: localeInfo.locale,
    name: localeInfo.name,
    published: localeInfo.published,
    isStatsLoading: true, // Flag for frontend to render loading state
    totalAssets: 0,
    totalTranslated: 0,
    percent: 0,
  }));
}

/**
 * Groups flat resource metadata objects (from Firestore) by resourceType.
 * @param {Array} rawResources - Flat array of Firestore resource metadata documents
 * @returns {Object} Map of resources grouped by resourceType
 */
export function formatRawResources(rawResources) {
  return rawResources.reduce((acc, resource) => {
    if (!acc[resource.resourceType]) {
      acc[resource.resourceType] = [];
    }
    acc[resource.resourceType].push(resource);
    return acc;
  }, {});
}
