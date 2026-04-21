import { translateItems } from '@functions/services/groqService';
import { getCurrentShopData } from '@functions/helpers/auth';
import { initShopify } from '@functions/services/shopifyService';
import { safeSerializeError } from '@functions/helpers/errorHelpers';
import {
  fetchTranslationOverview,
  getResourceDetail,
  getStoreBucketDetail,
  updateTranslations,
  paginateOverviewProducts
} from '@functions/services/translationService';
import { enqueueTask } from '@functions/services/cloudTaskService';
import * as translationDetailStatusRepository from '@functions/repositories/translationDetailStatusRepository';
import { prepareMutationContext } from '@functions/services/bulkOperationTranslateService';

/**
 * Get translation status by statusId (for polling when Firestore realtime unavailable)
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, data?: Object, error?: string}>}
 */
export async function getTranslationStatus(ctx) {
  try {
    const { statusId } = ctx.params;
    const status = await translationDetailStatusRepository.getStatus(statusId);

    if (!status) {
      ctx.body = { success: false, error: 'Status not found' };
      return;
    }

    ctx.body = { success: true, data: status };
  } catch (e) {
    console.error(`[getTranslationStatus] Error: ${e.message}`);
    ctx.body = { success: false, error: e.message };
  }
}

/**
 * @param {Context|Object|*} ctx
 * @returns {Promise<{success: boolean, results?: Array, isBackground?: boolean, error?: string}>}
 */
export async function autoTranslate(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const { locale, sourceLocale, items, resourceType } = ctx.req.body;

    // If more than 1 items send email and analytics
    if (items?.length > 1) {
      const statusId = await translationDetailStatusRepository.createStatus(shopData.id, {
        itemCount: items.length,
        resourceType: resourceType || 'UNKNOWN'
      });

      await enqueueTask({
        data: {
          type: 'AUTO_TRANSLATE_BACKGROUND',
          shopId: shopData.id,
          locale,
          sourceLang: sourceLocale || 'en',
          items,
          resourceType,
          statusId
        }
      });

      ctx.body = {
        success: true,
        isBackground: true,
        statusId,
        message: 'Tasks over 1 items are processed in the background. Review results and click Save Changes when completed.'
      };
      return;
    }

    const results = await translateItems(items, sourceLocale, locale);
    ctx.body = { success: true, results };
  } catch (e) {
    console.error(`[autoTranslate] Error: ${e.message}`);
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
    const requestedLocale = ctx.query?.locale || null;
    const productsLimit = Number(ctx.query?.productsLimit || 0);
    const productsCursor = ctx.query?.productsCursor || null;
    const overviewData = await fetchTranslationOverview(shopify, shopData?.id, requestedLocale);
    const data = paginateOverviewProducts(overviewData, productsLimit, productsCursor);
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

    if (translations && translations.length > 1) {
      // Use Bulk Mutation Queue for multiple translations to bypass API limits
      await prepareMutationContext(shopify, {
        shopId: shopData.id,
        locale,
        shopifyDomain: shopData.shopifyDomain,
        localeName: locale // Pass locale code as name fallback
      }, translations);

      ctx.body = { 
        success: true, 
        isBackground: true, 
        message: 'Translations are queued for bulk saving. Operations > 1 item are processed in the background.' 
      };
      return;
    }

    ctx.body = await updateTranslations(shopify, shopData?.id, locale, translations);
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
