import { getCurrentShopData } from '@functions/helpers/auth';
import { enqueueTask } from '@functions/services/cloudTaskService';
import { initShopify } from '@functions/services/shopifyService';
import { fetchShopifyLocales } from '@functions/services/translationService';

export async function syncData(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);

    const { targetLocales } = await fetchShopifyLocales(shopify);
    if (!targetLocales || targetLocales.length === 0) {
      ctx.body = { success: true, message: 'No target locales to sync.' };
      return;
    }

    await Promise.all(
      targetLocales.map((targetLocale, index) =>
        enqueueTask({
          data: {
            type: 'SYNC_ONE_LANGUAGE',
            shopId: shopData.id,
            locale: targetLocale.locale,
            localeName: targetLocale.name
          },
          opts: { scheduleDelaySeconds: index * 2 }
        }).catch(err =>
          console.error(`[SyncData] Failed to enqueue ${targetLocale.locale}:`, err.message)
        )
      )
    );

    ctx.body = {
      success: true,
      message: `Queued sync for ${targetLocales.length} locale(s).`
    };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
