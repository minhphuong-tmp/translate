import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';

const LOCALES_QUERY = loadGraphQL('/shopLocale.graphql', 'ShopLocales');

/**
 * @param {object} shopify
 * @returns {Promise<{shopLocales: Array, primaryLocale: string, targetLocales: Array}>}
 */
export async function fetchShopifyLocales(shopify) {
  const result = await shopify.graphql(LOCALES_QUERY, {});
  const shopLocales = result?.shopLocales || [];
  return {
    shopLocales,
    primaryLocale: shopLocales.find(language => language.primary)?.locale || 'en',
    targetLocales: shopLocales.filter(language => !language.primary)
  };
}

/**
 * @param {Array} targetLocales
 * @param {string|null} preferredLocale
 * @returns {string|null}
 */
export function resolveTargetLocale(targetLocales, preferredLocale) {
  if (!targetLocales?.length) return null;
  if (preferredLocale && targetLocales.some(locale => locale.locale === preferredLocale)) {
    return preferredLocale;
  }
  return targetLocales[0].locale;
}
