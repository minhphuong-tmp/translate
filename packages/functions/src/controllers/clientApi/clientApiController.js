import { getShopByShopifyDomain } from '../../repositories/shopRepository';
import { initShopify } from '../../services/shopifyService';

/**
 * Health check endpoint for client API
 * @param ctx
 * @returns {Promise<{success: boolean, timestamp: string}>}
 */
export async function health(ctx) {
  return (ctx.body = {
    success: true,
    timestamp: new Date().toISOString()
  });
}

// Add more client API handlers here
export async function getLocales(ctx) {
  try {
    const { shopifyDomain } = ctx.query;
    if (!shopifyDomain) {
      ctx.set('Access-Control-Allow-Origin', '*');
      return (ctx.body = { success: false, error: 'shopifyDomain is required' });
    }

    const shop = await getShopByShopifyDomain(shopifyDomain);
    if (!shop) {
      ctx.set('Access-Control-Allow-Origin', '*');
      return (ctx.body = { success: false, error: 'Shop not found' });
    }

    const shopify = initShopify(shop);
    
    // Fetch shoplocales
    const query = `
      query {
        shopLocales {
          locale
          name
          primary
          published
        }
      }
    `;
    const result = await shopify.graphql(query, {});
    const locales = result?.shopLocales?.filter(l => l.published) || [];

    // Allow Storefront to fetch this via CORS
    ctx.set('Access-Control-Allow-Origin', '*');
    
    return (ctx.body = {
      success: true,
      data: { locales }
    });
  } catch (e) {
    ctx.set('Access-Control-Allow-Origin', '*');
    return (ctx.body = {
      success: false,
      error: e.message
    });
  }
}
