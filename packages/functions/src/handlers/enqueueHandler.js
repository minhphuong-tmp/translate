/**
 * @param request - Task request with data payload
 * @returns {Promise<void>}
 */
import { syncOneLanguageShopifyToFirestore } from '@functions/services/translationService';
import { processBulkFinish } from '@functions/services/bulkOperationService';
import { getShopByShopifyDomain } from '@functions/repositories/shopRepository';
import { initShopify } from '@functions/services/shopifyService';

export default async function enqueueHandler(request) {
  try {
    const { type, shopId, locale, localeName } = request.data;

    switch (type) {
      case 'SYNC_ONE_LANGUAGE':
        await syncOneLanguageShopifyToFirestore(shopId, locale, localeName);
        break;

      case 'PROCESS_BULK_FINISH': {
        const { shopifyDomain, bulkOperationId, resultUrl, errorCode } = request.data;
        const shopData = await getShopByShopifyDomain(shopifyDomain);
        if (!shopData) {
          console.error(`[BulkFinish] Shop not found for domain: ${shopifyDomain}`);
          break;
        }
        const shopify = initShopify(shopData);
        await processBulkFinish(shopify, bulkOperationId, resultUrl, errorCode);
        break;
      }

      default:
        console.log('Unknown enqueue task type:', type);
    }
  } catch (e) {
    console.error(`Enqueue handler error for shop ${request.data?.shopId} (Task: ${request.data?.type}):`, e);
    throw e;
  }
}
