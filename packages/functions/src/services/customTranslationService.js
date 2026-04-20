import { getAllCustomTranslations } from '../repositories/customTranslationRepository';

import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';

const SHOP_ID_QUERY = loadGraphQL('/customDictionary.graphql', 'ShopId');
const METAFIELDS_SET_MUTATION = loadGraphQL('/customDictionary.graphql', 'MetafieldsSet');

/**
 * Syncs all active custom translations to a Shopify shop-level metafield
 * so they are accessible on the storefront via the custom dictionary.
 * Uses GraphQL metafieldsSet (upsert) instead of REST list → create/update.
 * @param {object} shopify - Authenticated Shopify client
 * @param {string} shopId  - Firestore shop document ID
 * @returns {Promise<boolean>}
 */
export async function syncCustomTranslations(shopify, shopId) {
  try {
    const dictionary = await buildCustomDictionary(shopId);
    await saveCustomDictionaryMetafield(shopify, dictionary);
    return true;
  } catch (error) {
    console.error('[CustomDict] Failed to sync:', error.message);
    return false;
  }
}

async function buildCustomDictionary(shopId) {
  const allTranslations = await getAllCustomTranslations(shopId);
  const dictionary = {};

  for (const { status, originalText, translations } of allTranslations) {
    if (status !== 'active') continue;

    for (const [locale, translatedText] of Object.entries(translations)) {
      if (!translatedText || translatedText === '[object Object]') continue;

      if (!dictionary[locale]) dictionary[locale] = {};
      dictionary[locale][originalText] = translatedText;
    }
  }

  return dictionary;
}

async function saveCustomDictionaryMetafield(shopify, dictionary) {
  const { shop } = await shopify.graphql(SHOP_ID_QUERY);

  await shopify.graphql(METAFIELDS_SET_MUTATION, {
    metafields: [{
      ownerId: shop.id,
      namespace: 'avada_translate',
      key: 'custom_dictionary',
      value: JSON.stringify(dictionary),
      type: 'json'
    }]
  });
}
