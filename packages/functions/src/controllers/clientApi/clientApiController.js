import { getShopByShopifyDomain } from '../../repositories/shopRepository';
import { initShopify } from '../../services/shopifyService';
import { getShopLocales } from '../../services/localeService';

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

    const allLocales = await getShopLocales(shopify);
    const locales = allLocales.filter(l => l.published);

    ctx.set('Access-Control-Allow-Origin', '*');
    return (ctx.body = { success: true, data: { locales } });
  } catch (e) {
    console.error(e.message);
    ctx.set('Access-Control-Allow-Origin', '*');
    ctx.body = { success: false, error: e.message };
  }
}
