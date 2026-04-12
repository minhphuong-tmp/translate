import * as customTranslationRepository from '../../repositories/customTranslationRepository';
import { getShopByShopifyDomain } from '../../repositories/shopRepository';

async function getShopFromQuery(ctx) {
  const shopDomain = ctx.query.shop || ctx.query.shopifyDomain;

  if (!shopDomain) {
    return { shop: null, error: 'Missing shop parameter' };
  }

  const shop = await getShopByShopifyDomain(shopDomain);
  if (!shop) {
    return { shop: null, error: 'Shop not found' };
  }

  return { shop, error: null };
}

export async function getDictionary(ctx) {
  try {
    const { shop, error } = await getShopFromQuery(ctx);
    if (error) {
      ctx.status = 400;
      ctx.body = { success: false, error };
      return;
    }

    const { locale } = ctx.query;
    if (!locale) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Missing locale parameter' };
      return;
    }

    const allTranslations = await customTranslationRepository.getAllCustomTranslations(shop.id);

    const dictionary = {};
    allTranslations.forEach(item => {
      if (item.status === 'active' && item.translations && item.translations[locale]) {
        dictionary[item.originalText] = item.translations[locale];
      }
    });

    ctx.body = {
      success: true,
      data: dictionary
    };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
