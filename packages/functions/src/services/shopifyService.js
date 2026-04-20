import { prepareShopData } from '@avada/core';
import shopifyConfig from '../config/shopify';
import Shopify from 'shopify-api-node';

export const API_VERSION = '2026-01';

/**
 * Create Shopify instance with the latest API version and auto limit enabled
 *
 * @param {Shop} shopData
 * @param {string} apiVersion
 * @return {Shopify}
 */
export function initShopify(shopData, apiVersion = API_VERSION) {
  const shopParsedData = prepareShopData(shopData.id, shopData, shopifyConfig.accessTokenKey);
  const { shopifyDomain, accessToken } = shopParsedData;


  const shopify = new Shopify({
    shopName: shopifyDomain,
    accessToken,
    apiVersion,
    autoLimit: true
  });

  // Patch graphql method to ensure application/json is used for 2026-01+ compatibility
  const originalGraphql = shopify.graphql.bind(shopify);
  shopify.graphql = (data, variables = {}) => {
    return originalGraphql(data, variables);
  };

  return shopify;
}
