import admin from 'firebase-admin';
import { shopifyApi, LATEST_API_VERSION } from '@shopify/shopify-api';

admin.initializeApp({ projectId: 'ai-translate-b6af4' });

async function test() {
  const shopifyDomain = 'avada-4945.myshopify.com';
  const snapshot = await admin.firestore().collection('shops').where('shopifyDomain', '==', shopifyDomain).get();
  if (snapshot.empty) {
    console.error('Shop not found');
    return;
  }
  const shopData = snapshot.docs[0].data();
  const accessToken = shopData.accessToken;

  const url = `https://${shopifyDomain}/admin/api/2026-01/graphql.json`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Shopify-Access-Token': accessToken
  };

  // Run a direct query for 1 product
  let query = `
  {
    translatableResources(resourceType: PRODUCT, first: 1) {
      edges {
        node {
          resourceId
          translatableContent { key value digest }
          translations(locale: "vi") { key value locale }
        }
      }
    }
  }
  `;

  let response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ query }) });
  let data = await response.json();
  console.log('Result for translatableResources:', JSON.stringify(data, null, 2));
}

test().catch(console.log).finally(() => process.exit(0));
