import { updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { chunkArray } from '@functions/helpers/translationHelpers';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';

const REGISTER_QUERY = loadGraphQL('/translations.graphql', 'translationsRegister');
const DELETE_QUERY = loadGraphQL('/translations.graphql', 'translationsDelete');
const VERIFY_QUERY = loadGraphQL('/resources.graphql', 'TranslatableResourceVerify');

const CONCURRENT_UPLOADS = 5;

export async function updateTranslations(shopify, shopId, locale, translations) {
  const updates = translations.filter(translation =>
    translation.value !== null && translation.value !== undefined && translation.value.trim() !== ''
  );
  const deletions = translations.filter(translation =>
    translation.value === null || translation.value === undefined || translation.value.trim() === ''
  );

  if (updates.length > 0) {
    await updateTranslationsToShopify(shopify, locale, updates);
  }

  if (deletions.length > 0) {
    await deleteTranslationsFromShopify(shopify, locale, deletions);
  }

  const firestoreResult = await updateTranslationsToFirestore(shopId, locale, translations);
  if (!firestoreResult?.success) {
    throw new Error(firestoreResult?.error || 'Failed to update translations in Firestore');
  }

  return { success: true };
}

/**
 * @param {object} shopify
 * @param {string} locale
 * @param {object} translations
 * @returns {Promise<void>}
 */
export async function updateTranslationsToShopify(shopify, locale, translations) {
  const formattedTranslations = formatTranslationsForShopify(translations, locale);
  const chunks = chunkArray(Object.entries(formattedTranslations), CONCURRENT_UPLOADS);
  const failedResourceIds = [];

  for (const chunk of chunks) {
    const results = await Promise.allSettled(
      chunk.map(([resourceId, transArray]) =>
        uploadResourceTranslations({
          shopify,
          locale,
          resourceId,
          transArray
        })
      )
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const resourceId = chunk[index][0];
        failedResourceIds.push(resourceId);
        console.error(`[Upload] Failed for resource ${resourceId}:`, result.reason?.message);
      }
    });
  }

  if (failedResourceIds.length > 0) {
    throw new Error(`Failed to save translations to Shopify for ${failedResourceIds.length} resource(s)`);
  }
}

/**
 * @param {object} shopify
 * @param {string} locale
 * @param {Array} translations
 * @returns {Promise<void>}
 */
export async function deleteTranslationsFromShopify(shopify, locale, translations) {
  const formattedDeletions = formatTranslationsForDelete(translations, locale);
  const chunks = chunkArray(Object.entries(formattedDeletions), CONCURRENT_UPLOADS);
  const failedResourceIds = [];

  for (const chunk of chunks) {
    const results = await Promise.allSettled(
      chunk.map(([resourceId, transArray]) =>
        deleteResourceTranslations({
          shopify,
          locale,
          resourceId,
          transArray
        })
      )
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const resourceId = chunk[index][0];
        failedResourceIds.push(resourceId);
        console.error(`[Delete] Failed for resource ${resourceId}:`, result.reason?.message);
      }
    });
  }

  if (failedResourceIds.length > 0) {
    throw new Error(`Failed to delete translations on Shopify for ${failedResourceIds.length} resource(s)`);
  }
}

async function uploadResourceTranslations({ shopify, locale, resourceId, transArray }) {
  const result = await shopify.graphql(REGISTER_QUERY, { resourceId, translations: transArray });
  if (result?.translationsRegister?.userErrors?.length) {
    const messages = result.translationsRegister.userErrors.map(error => error.message).join(', ');
    throw new Error(`[Shopify Register Error] ${resourceId}: ${messages}`);
  }

  shopify
    .graphql(VERIFY_QUERY, { id: resourceId, locale: transArray[0].locale || locale })
    .catch(err => console.error(err.message));
}

function formatTranslationsForShopify(translations, locale) {
  return translations.reduce((acc, translation) => {
    if (!acc[translation.resourceId]) {
      acc[translation.resourceId] = [];
    }

    acc[translation.resourceId].push({
      key: translation.key,
      value: translation.value || '',
      translatableContentDigest: translation.translatableContentDigest,
      locale
    });

    return acc;
  }, {});
}

function formatTranslationsForDelete(translations, locale) {
  return translations.reduce((acc, translation) => {
    if (!acc[translation.resourceId]) {
      acc[translation.resourceId] = [];
    }

    acc[translation.resourceId].push({
      key: translation.key,
      locale
    });

    return acc;
  }, {});
}

async function deleteResourceTranslations({ shopify, transArray }) {
  const result = await shopify.graphql(DELETE_QUERY, { translations: transArray });
  if (result?.translationsDelete?.userErrors?.length) {
    console.error('[Shopify Delete Error]', result.translationsDelete.userErrors);
    throw new Error(result.translationsDelete.userErrors.map(error => error.message).join(', '));
  }
}
