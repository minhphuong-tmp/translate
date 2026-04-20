import { getShopById } from '@functions/repositories/shopRepository';
import { translateItems } from '@functions/services/groqService';
import { publishTopicAsync } from '@functions/helpers/pubsub/publishTopic';
import * as translationDetailStatusRepository from '@functions/repositories/translationDetailStatusRepository';

/**
 * Main coordinating function for background translation jobs.
 * Translates items using AI and prepares results for user review.
 * 
 * @param {Object} params
 * @param {string} params.shopId
 * @param {string} params.locale
 * @param {string} params.sourceLang
 * @param {Array} params.items
 * @param {string} params.resourceType
 * @param {string} params.statusId
 * @returns {Promise<void>}
 */
export async function handleTranslationJob({ shopId, locale, sourceLang = 'en', items, resourceType = 'UNKNOWN', statusId }) {
  try {
    const shopData = await getShopById(shopId);
    if (!shopData) throw new Error(`Shop not found: ${shopId}`);

    const { translationsToSave, resultsMap } = await translateAndMap(items, sourceLang, locale);

    await handleJobCompletion(shopData, {
      locale, resourceType, statusId,
      items, translationsToSave, resultsMap
    });

  } catch (error) {
    console.error('[BackgroundTranslate] Error in background task:', error);
    if (statusId) {
      await translationDetailStatusRepository.updateStatusError(statusId, error.message);
    }
  }
}

async function translateAndMap(items, sourceLang, locale) {
  const translationResults = await translateItems(items, sourceLang, locale);
  return mapTranslationResults(translationResults, items);
}

async function handleJobCompletion(shopData, { locale, resourceType, statusId, items, translationsToSave, resultsMap }) {
  if (translationsToSave.length === 0) {
    await updateStatusCompleted(statusId, {}, 0);
    return;
  }

  publishTranslationEvents(shopData, { locale, resourceType, itemCount: translationsToSave.length });
  await updateStatusCompleted(statusId, resultsMap, items.length);
}

function publishTranslationEvents(shopData, { locale, resourceType, itemCount }) {
  publishTopicAsync('backgroundHandling', {
    type: 'SEND_ANALYTICS',
    shopId: shopData.id,
    payload: { shopId: shopData.id, locale, resourceType, itemCount }
  });

  if (shopData.email) {
    publishTopicAsync('backgroundHandling', {
      type: 'SEND_NOTIFICATION',
      shopId: shopData.id,
      payload: {
        toEmail: shopData.email,
        shopDomain: shopData.shopifyDomain || shopData.id,
        locale,
        itemCount
      }
    });
  }
}

async function updateStatusCompleted(statusId, resultsMap, processedCount) {
  if (!statusId) return;
  await translationDetailStatusRepository.updateStatusResults(statusId, resultsMap, {
    status: 'completed',
    processedCount
  });
}

/**
 * 
 * @private
 * @param {Array} translationResults 
 * @param {Array} items 
 * @returns {Object}
 */
function mapTranslationResults(translationResults, items) {
  const itemLookup = new Map(items.map(item => [item.id, item]));
  const resultsMap = {};
  const translationsToSave = [];

  for (const result of translationResults) {
    if (!result.translation) continue;

    resultsMap[result.id] = result.translation;

    const originalItem = itemLookup.get(result.id);
    if (originalItem) {
      translationsToSave.push({
        id: result.id,
        resourceId: originalItem.resourceId,
        key: originalItem.key,
        value: result.translation,
        translatableContentDigest: originalItem.digest
      });
    }
  }

  return { translationsToSave, resultsMap };
}

