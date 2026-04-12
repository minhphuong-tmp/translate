import { initShopify } from './packages/functions/src/services/shopifyService.js';
import { getShopById } from './packages/functions/src/repositories/shopRepository.js';

async function test() {
  const shopData = await getShopById('uYhSrecNMHLNMWxl1TCz');
  const shopify = initShopify(shopData);
  
  const query = `
    query getShopLocales {
      shopLocales {
        locale
        primary
        published
        name
      }
    }
  `;
  
  const translationsQuery = `
    query getTranslations {
      translatableResources(resourceType: PRODUCT, first: 1) {
        edges {
          node {
            resourceId
            translations {
              locale
              key
              value
            }
          }
        }
      }
    }
  `;

  try {
    const res = await shopify.graphql(translationsQuery, {});
    console.log(JSON.stringify(res, null, 2));
  } catch (e) {
    console.error('GraphQL Error:', e.response?.errors || e.message);
  }
}

test();
