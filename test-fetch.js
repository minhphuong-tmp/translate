require('module-alias/register');
const { initShopify } = require('@functions/services/shopifyService');
const { getShopByShopifyDomain } = require('@functions/repositories/shopRepository');

async function run() {
  try {
    const shopData = await getShopByShopifyDomain('avada-4945.myshopify.com');
    const shopifyLatest = initShopify(shopData);
    
    // Get first theme locale content
    const pResult = await shopifyLatest.graphql(`
      query { translatableResources(resourceType: ONLINE_STORE_THEME_LOCALE_CONTENT, first: 1) { edges { node { resourceId translatableContent { key value } } } } }
    `, {});
    const product = pResult?.translatableResources?.edges[0]?.node;
    if (!product) return console.log('No content found');

    const verifyQuery = `query($id: ID!, $locale: String!) { translatableResource(resourceId: $id) { resourceId translations(locale: $locale) { key value } } }`;
    const verifyObj = await shopifyLatest.graphql(verifyQuery, { id: product.resourceId, locale: 'de' });
    const verifyValue = verifyObj?.translatableResource?.translations?.find(t => t.key === 'general.cart.view')?.value;

    console.log('CURRENT VALUE IN SHOPIFY DATABASE:', verifyValue);
  } catch(e) { console.error(e) }
}
run();
