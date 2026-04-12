import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';

const SHOP_LOCALES_QUERY = loadGraphQL('/shopLocale.graphql', 'ShopLocales');
const LOCALE_ENABLE_MUTATION = loadGraphQL('/shopLocale.graphql', 'ShopLocaleEnable');
const LOCALE_UPDATE_MUTATION = loadGraphQL('/shopLocale.graphql', 'ShopLocaleUpdate');
const LOCALE_DISABLE_MUTATION = loadGraphQL('/shopLocale.graphql', 'ShopLocaleDisable');

/**
 * Retrieves the list of available locales from the Shopify store.
 * @param {object} shopify - Authenticated Shopify Client.
 * @returns {Promise<Array>} Array of shop locales.
 */
export async function getShopLocales(shopify) {
  const result = await shopify.graphql(SHOP_LOCALES_QUERY, {});
  return result?.shopLocales || [];
}



/**
 * Enables a new locale on the store.
 * @param {object} shopify - Authenticated Shopify Client.
 * @param {string} locale  - The locale code to enable (e.g., 'vi', 'en').
 * @returns {Promise<object>} The newly enabled shopLocale data.
 * @throws {Error} Throws if Shopify returns userErrors.
 */
export async function addShopLocale(shopify, locale) {
  const result = await shopify.graphql(LOCALE_ENABLE_MUTATION, { locale: locale });
  const userErrors = result?.shopLocaleEnable?.userErrors || [];
  if (userErrors.length > 0) {
    throw new Error(userErrors[0].message);
  }
  return result?.shopLocaleEnable?.shopLocale;
}

/**
 * Updates the published status of a locale.
 * @param {object} shopify   - Authenticated Shopify Client.
 * @param {string} locale    - The locale code to update.
 * @param {boolean} published - The desired published status.
 * @returns {Promise<object>} The updated shopLocale data.
 * @throws {Error} Throws if Shopify returns userErrors.
 */
export async function updateShopLocale(shopify, locale, published) {
  const result = await shopify.graphql(LOCALE_UPDATE_MUTATION, {
    locale: locale,
    shopLocale: { published }
  });
  const userErrors = result?.shopLocaleUpdate?.userErrors || [];
  if (userErrors.length > 0) {
    throw new Error(userErrors[0].message);
  }
  return result?.shopLocaleUpdate?.shopLocale;
}

/**
 * Disables (removes) a locale from the store.
 * @param {object} shopify - Authenticated Shopify Client.
 * @param {string} locale  - The locale code to disable.
 * @returns {Promise<string>} The locale string that was removed.
 * @throws {Error} Throws if Shopify returns userErrors.
 */
export async function deleteShopLocale(shopify, locale) {
  const result = await shopify.graphql(LOCALE_DISABLE_MUTATION, { locale: locale });
  const userErrors = result?.shopLocaleDisable?.userErrors || [];
  if (userErrors.length > 0) {
    throw new Error(userErrors[0].message);
  }
  return result?.shopLocaleDisable?.locale;
}
