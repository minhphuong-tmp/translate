import { translateItems } from '@functions/services/groqService';
import { getCurrentShopData } from '@functions/helpers/auth';
import { initShopify } from '@functions/services/shopifyService';
import { safeSerializeError } from '@functions/helpers/errorHelpers';
import { fetchTranslationOverview, getResourceDetail, getStoreBucketDetail, updateTranslations } from '@functions/services/translationService';

/**
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, results?: Array, error?: string}>}
 */
export async function autoTranslate(ctx) {
  try {
    getCurrentShopData(ctx);
    const { locale, sourceLocale, items } = ctx.req.body;

    const results = await translateItems(items, sourceLocale, locale);
    ctx.body = { success: true, results };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

/**
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, data: *}>}
 */
export async function getTranslationOverview(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const data = await fetchTranslationOverview(shopify, shopData?.id);
    data.shopDomain = shopData?.shopifyDomain;
    ctx.body = { success: true, data };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message, errorDetails: safeSerializeError(e) };
  }
}


/**
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, data: *}>}
 */
export async function getTranslationDetail(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const targetLocale = ctx.query?.locale || null;
    const resourceId = ctx.query?.resourceId || null;
    const storeBucket = ctx.query?.storeBucket || null;

    let data;
    if (storeBucket) {
      data = await getStoreBucketDetail(shopData?.id, targetLocale, storeBucket);
    } else {
      data = await getResourceDetail(shopData?.id, targetLocale, resourceId);
    }

    ctx.body = { success: true, data };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message, errorDetails: safeSerializeError(e) };
  }
}

/**
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function saveTranslations(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const { locale, translations } = ctx.req.body;

    ctx.body = await updateTranslations(shopify, shopData?.id, locale, translations);
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
