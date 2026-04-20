/**
 * @param request - Task request with data payload
 * @returns {Promise<void>}
 */
import { syncAllLanguagesShopifyToFirestore } from '@functions/services/translationService';
import { handleBulkOperationsFinish, triggerBulkTranslationQuery } from '@functions/services/bulkOperationService';
import { getShopById } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';
import { handleTranslationJob } from '@functions/services/autoTranslateService';

export default async function enqueueHandler(request) {
  try {
    const { type, shopId } = request.data;

    switch (type) {
      case 'SYNC_ALL_LANGUAGES':
        await syncAllLanguagesShopifyToFirestore(shopId);
        break;

      case 'SYNC_ONE_SPECIFIC_LANGUAGE': {
        const { locale } = request.data;
        const shopData = await getShopById(shopId);
        if (!shopData) {
          console.error(`[SyncOne] Shop not found: ${shopId}`);
          break;
        }
        const shopify = initShopify(shopData);
        await triggerBulkTranslationQuery(shopify, {
          shopId,
          shopifyDomain: shopData.shopifyDomain || shopData.id,
          locale: locale
        });
        break;
      }

      case 'BULK_OPERATIONS_FINISH': {
        const { bulkOperationId, resultUrl, errorCode, status, operationType } = request.data;
        await handleBulkOperationsFinish(bulkOperationId, resultUrl, errorCode, status, operationType);
        break;
      }

      case 'AUTO_TRANSLATE_BACKGROUND':
        await handleTranslationJob(request.data);
        break;

      default:
        console.log('Unknown enqueue task type:', type);
    }
  } catch (e) {
    console.error(`Enqueue handler error for shop ${request.data?.shopId} (Task: ${request.data?.type}):`, e);
    throw e;
  }
}
