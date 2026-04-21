import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';
import { chunkArray } from '@functions/helpers/translationHelpers';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { mapResourceNode } from '@functions/presenters/translationPresenter';

const COUNT_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourcesCount');

const STORE_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_MAP).filter(
  key => RESOURCE_TYPE_MAP[key].section === 'store'
);
const MAX_CONCURRENT_FETCHES = 5;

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
  return shopifyResources
    .map(resource => mapResourceNode(resource, null))
    .filter(resource => resource.nodes.length > 0);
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
 * @param {object} localeInfo
 * @param {string} resourceType
 * @returns {Promise<Array>}
 */
async function fetchShopifyTranslate(shopify, localeInfo, resourceType) {
  const allEdges = [];
  let after = null;
  let hasNextPage = true;
  let pageCount = 0;
  const MAX_PAGES = 100;

  while (hasNextPage && pageCount < MAX_PAGES) {
    const pageData = await fetchOnePage(shopify, resourceType, localeInfo.locale, after);
    allEdges.push(...pageData.edges);
    hasNextPage = pageData.hasNextPage;
    after = pageData.endCursor;
    pageCount++;
  }

  return allEdges.map(edge => edge.node);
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
