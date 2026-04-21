import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { mapResourceNode, categorizeShopifyStore } from '@functions/presenters/translationPresenter';
import { fetchShopifyResource, fetchShopifyStore } from '@functions/services/translation/fetchService';

const DETAIL_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceDetail');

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
