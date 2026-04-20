import { getCurrentShopData } from '@functions/helpers/auth';
import { enqueueTask } from '@functions/services/cloudTaskService';
import { initShopify } from '@functions/services/shopifyService';
import { fetchShopifyLocales } from '@functions/services/translationService';
import { registerWebhooks } from '@functions/services/webhookService';
import appConfig from '@functions/config/app';

export async function syncData(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    if (appConfig.baseUrl && !appConfig.baseUrl.startsWith('http')) {
      appConfig.baseUrl = `https://${appConfig.baseUrl}`;
    }
    await registerWebhooks(shopData);

    const { targetLocales } = await fetchShopifyLocales(shopify);
    if (!targetLocales || targetLocales.length === 0) {
      ctx.body = { success: true, message: 'No target locales to sync.' };
      return;
    }

    await enqueueTask({
      data: {
        type: 'SYNC_ALL_LANGUAGES',
        shopId: shopData.id
      }
    });

    ctx.body = {
      success: true,
      message: `Queued sync for ${targetLocales.length} locale(s).`
    };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
