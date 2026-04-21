/**
 * @param request - Task request with data payload
 * @returns {Promise<void>}
 */
import { syncAllLanguagesShopifyToFirestore } from '@functions/services/translationService';
import { handleBulkOperationsFinish, triggerBulkTranslationQuery } from '@functions/services/bulkOperationTranslateService';
import { getShopById } from '@functions/repositories/shopRepository';
import { claimWebhookDelivery } from '@functions/repositories/webhookDeliveryRepository';
import { deleteShopLocales } from '@functions/repositories/localesResourceRepository';
import { deleteLocaleSyncStatus } from '@functions/repositories/localeSyncStatusRepository';
import { initShopify } from '@functions/services/shopifyService';
import { handleTranslationJob } from '@functions/services/autoTranslateService';
import { syncCustomTranslations } from '@functions/services/customTranslationService';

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
        const {
          bulkOperationId,
          resultUrl,
          errorCode,
          status,
          operationType,
          deliveryKey,
          shopifyDomain
        } = request.data;

        const claimed = await claimWebhookDelivery(deliveryKey, {
          shopifyDomain,
          topic: 'bulk_operations/finish',
          bulkOperationId
        });

        if (!claimed) {
          console.log(`[BulkWebhook] Duplicate delivery skipped for ${shopifyDomain || 'unknown shop'}. Payload ID: ${bulkOperationId}`);
          break;
        }

        await handleBulkOperationsFinish(bulkOperationId, resultUrl, errorCode, status, operationType);
        break;
      }

      case 'SYNC_CUSTOM_DICTIONARY': {
        const shopData = await getShopById(shopId);
        if (!shopData) {
          console.error(`[CustomDictionary] Shop not found: ${shopId}`);
          break;
        }

        const shopify = initShopify(shopData);
        await syncCustomTranslations(shopify, shopId);
        break;
      }

      case 'CLEANUP_LOCALE_DATA': {
        const { locale } = request.data;
        if (!shopId || !locale) {
          console.error(`[LocaleCleanup] Missing shopId/locale in payload: ${JSON.stringify(request.data || {})}`);
          break;
        }

        await Promise.all([
          deleteShopLocales(shopId, locale),
          deleteLocaleSyncStatus(shopId, locale)
        ]);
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
