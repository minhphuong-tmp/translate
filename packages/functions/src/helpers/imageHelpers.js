import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { chunkArray } from '@functions/helpers/translationHelpers';

const IMAGES_QUERY = loadGraphQL('/translations.graphql', 'ProductImages');

/**
 * Batch-fetches featured image URLs for a list of product nodes and returns
 * a resourceId-to-URL dictionary for fast lookup.
 * @param {object} shopify         - Authenticated Shopify client
 * @param {Array}  shopifyProducts - Array of product nodes containing a `resourceId`
 * @returns {Promise<Object>} Map of { [resourceId]: imageUrl }
 */
export async function fetchProductImageMap(shopify, shopifyProducts) {
  if (!shopifyProducts || shopifyProducts.length === 0) return {};

  const productIds = shopifyProducts.map(product => product.resourceId);
  const idChunks = chunkArray(productIds, 250);
  let allProductsWithImages = [];

  try {
    for (const chunk of idChunks) {
      const response = await shopify.graphql(IMAGES_QUERY, { ids: chunk });
      if (response?.nodes) {
        allProductsWithImages.push(...response.nodes);
      }
    }

    const productsWithImages = allProductsWithImages.filter(
      product => product?.id && product?.featuredImage?.url
    );

    const imageMap = productsWithImages.map(product => [product.id, product.featuredImage.url]);
    return Object.fromEntries(imageMap);
  } catch (e) {
    console.error('[ShopifyFetch] Product Images Fetch Error:', e.message);
    return {};
  }
}
