import { getShopByShopifyDomain } from '../../packages/functions/src/repositories/shopRepository.js';
import { initShopify } from '../../packages/functions/src/services/shopifyService.js';
import admin from 'firebase-admin';

// Initialize firebase admin if not already
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: 'ai-translate-b6af4'
  }); // Requires FIRESTORE_EMULATOR_HOST to be set if targeting local
}

async function test() {
  const shopData = await getShopByShopifyDomain('avada-4945.myshopify.com');
  if (!shopData) {
    console.error('Shop not found!');
    return;
  }
  const shopify = initShopify(shopData);
  
  // 1. Direct fetch to see if objects exist
  console.log('Fetching products directly...');
  try {
    const res = await shopify.graphql(`{
      products(first: 5) {
        edges { node { id title } }
      }
    }`);
    console.log('Direct Products:', JSON.stringify(res, null, 2));
  } catch(e) {
    console.error('Direct fetch error:', e.message);
  }

  // 2. Fetch using translatableResources normally (no bulk)
  console.log('\nFetching translatableResources directly...');
  try {
    const res = await shopify.graphql(`{
      translatableResources(resourceType: PRODUCT, first: 5) {
        edges {
          node {
            resourceId
          }
        }
      }
    }`);
    console.log('translatableResources:', JSON.stringify(res, null, 2));
  } catch(e) {
    console.error('translatableResources error:', e.message);
  }
}

test().catch(console.error).finally(() => process.exit(0));
