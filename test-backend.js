require('module-alias/register'); // Required since backend uses @functions aliases
const { initShopify } = require('@functions/services/shopifyService');
const { getShopByShopifyDomain } = require('@functions/repositories/shopRepository');

async function run() {
  try {
    const shopData = await getShopByShopifyDomain('avada-4945.myshopify.com');
    if (!shopData) throw new Error('Shop not found in DB');

    // MOCK CTX
    const ctx = {
      state: { shopify: { shop: 'avada-4945.myshopify.com' } },
      request: { header: { authorization: 'Bearer mock' } } // not needed for this manual run
    };

    const shopify24 = initShopify(shopData, '2024-01');
    const shopifyLatest = initShopify(shopData);
    
    console.log('Fetching locales...');
    const localesResult = await shopifyLatest.graphql(`query { shopLocales { locale primary published } }`);
    const targetLocale = localesResult?.shopLocales?.find(l => !l.primary)?.locale || 'zh-CN';

    console.log(`Target locale: ${targetLocale}`);
    
    console.log('Fetching first PRODUCT...');
    const pResult = await shopifyLatest.graphql(`
      query { translatableResources(resourceType: PRODUCT, first: 1) { edges { node { resourceId translatableContent { key value digest } } } } }
    `);
    const product = pResult?.translatableResources?.edges[0]?.node;
    if (!product) return console.log('No product found');

    const titleContent = product.translatableContent.find(c => c.key === 'title');
    const newValue = titleContent.value + '_' + Date.now();
    
    console.log(`Mutating Product ${product.resourceId} on API 2024-01...`);
    const mRegister = `
      mutation translationsRegister($resourceId: ID!, $translations: [TranslationInput!]!) {
        translationsRegister(resourceId: $resourceId, translations: $translations) {
          userErrors { field message }
        }
      }
    `;
    const mRes = await shopify24.graphql(mRegister, {
      resourceId: product.resourceId,
      translations: [{
        key: 'title',
        value: newValue,
        translatableContentDigest: titleContent.digest,
        locale: targetLocale
      }]
    });

    console.log('Mutation Response:', JSON.stringify(mRes, null, 2));

    console.log('Verifying...');
    const verifyQuery = `query($id: ID!, $locale: String!) { translatableResource(resourceId: $id) { resourceId translations(locale: $locale) { key value } } }`;
    const verifyObj = await shopifyLatest.graphql(verifyQuery, { id: product.resourceId, locale: targetLocale });
    const verifyValue = verifyObj?.translatableResource?.translations?.find(t => t.key === 'title')?.value;

    console.log('Verify Value:', verifyValue);
    console.log('Is Success?', verifyValue === newValue);

  } catch (e) {
    console.error('Error:', e.message);
    if (e.response) console.error(JSON.stringify(e.response.body, null, 2));
  }
}

run();
