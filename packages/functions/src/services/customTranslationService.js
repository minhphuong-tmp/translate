import { getAllCustomTranslations } from '../repositories/customTranslationRepository';

const SHOP_ID_QUERY = `query { shop { id } }`;

const METAFIELDS_SET_MUTATION = `
  mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      userErrors { field message }
    }
  }
`;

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
    const allTranslations = await getAllCustomTranslations(shopId);

    // Build locale → originalText → translatedText dictionary
    const dictionary = {};
    for (const item of allTranslations) {
      if (item.status !== 'active') continue;

      const { originalText, translations } = item;

      for (const [locale, translatedText] of Object.entries(translations)) {
        if (!translatedText || translatedText === '[object Object]') continue;
        if (!dictionary[locale]) dictionary[locale] = {};
        dictionary[locale][originalText] = translatedText;
      }
    }

    // Fetch shop GID and upsert metafield in parallel-friendly single mutation
    const { shop } = await shopify.graphql(SHOP_ID_QUERY);

    const result = await shopify.graphql(METAFIELDS_SET_MUTATION, {
      metafields: [{
        ownerId: shop.id,
        namespace: 'avada_translate',
        key: 'custom_dictionary',
        value: JSON.stringify(dictionary),
        type: 'json'
      }]
    });

    if (result?.metafieldsSet?.userErrors?.length) {
      console.error('[MetafieldsSet] Errors:', result.metafieldsSet.userErrors);
      return false;
    }

    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}
