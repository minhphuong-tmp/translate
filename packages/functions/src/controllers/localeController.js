import { initShopify } from '@functions/services/shopifyService';
import { getCurrentShopData } from '@functions/helpers/auth';
import { enqueueTask } from '@functions/services/cloudTaskService';
import { registerWebhooks } from '@functions/services/webhookService';
import {
  getShopLocales,
  addShopLocale,
  updateShopLocale,
  deleteShopLocale
} from '@functions/services/localeService';
import {
  updateLocaleSyncStatusAndStats,
  deleteLocaleSyncStatus
} from '@functions/repositories/localeSyncStatusRepository';
import { deleteShopLocales } from '@functions/repositories/localesResourceRepository';

/**
 * GET /api/locales
 * Trả về tất cả shopLocales của store.
 */
export async function getLocales(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);

    const locales = await getShopLocales(shopify);

    ctx.body = { success: true, data: { locales } };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

export async function addLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const { locale } = ctx.req.body;
    const shopLocale = await addShopLocale(shopify, locale);

    await registerWebhooks(shopData);
    await updateLocaleSyncStatusAndStats(shopData.id, locale, 'syncing', {
      name: shopLocale?.name || locale,
      totalAssets: 0,
      totalTranslated: 0,
      percent: 0,
      errorMessage: null,
      categoryStats: {}
    });

    await enqueueTask({
      data: {
        type: 'SYNC_ONE_SPECIFIC_LANGUAGE',
        shopId: shopData.id,
        locale: locale
      }
    });

    ctx.body = { success: true, data: { shopLocale } };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

export async function updateLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const { id } = ctx.params;
    const { published } = ctx.req.body;

    const shopLocale = await updateShopLocale(shopify, id, published);
    ctx.body = { success: true, data: { shopLocale } };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

export async function deleteLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const { id: locale } = ctx.params;

    const deletedLocale = await deleteShopLocale(shopify, locale);

    // Cleanup Firestore in background (fire and forget or await depending on size, here we await for stability)
    await Promise.all([
      deleteShopLocales(shopData.id, locale),
      deleteLocaleSyncStatus(shopData.id, locale)
    ]);

    ctx.body = { success: true, data: { locale: deletedLocale } };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
