import * as customTranslationRepository from '../repositories/customTranslationRepository';
import { getCurrentShopData } from '@functions/helpers/auth';
import { initShopify } from '@functions/services/shopifyService';
import { syncCustomTranslations } from '@functions/services/customTranslationService';

import { translateItems } from '@functions/services/groqService';

export async function getCustomTranslations(ctx) {
  try {
    const shop = getCurrentShopData(ctx);
    const { limit = 20, after, before, order = 'createdAt_desc', status } = ctx.query;

    const result = await customTranslationRepository.getCustomTranslationList({
      shopId: shop.id,
      query: { limit: parseInt(limit, 10), after, before, order, status }
    });

    ctx.body = {
      success: true,
      data: result.data,
      meta: {
        pagination: result.pageInfo
      }
    };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

/**
 * Handle direct (synchronous) auto-translation for custom translations
 * @param ctx
 * @returns {Promise<void>}
 */
export async function autoTranslateCustom(ctx) {
  try {
    const { locale, items, sourceLocale } = ctx.req.body;

    if (!items || !items.length) {
      ctx.body = { success: true, results: [] };
      return;
    }

    const results = await translateItems(items, sourceLocale || 'en', locale);

    ctx.body = { success: true, results };
  } catch (e) {
    console.error(`[autoTranslateCustom] Error: ${e.message}`);
    ctx.body = { success: false, error: e.message };
  }
}

export async function createCustomTranslation(ctx) {
  try {
    const shop = getCurrentShopData(ctx);
    const data = ctx.req.body;

    const translationData = {
      originalText: data.originalText.trim(),
      translations: data.translations || {},
      status: data.status || 'active'
    };

    const result = await customTranslationRepository.createCustomTranslation(shop.id, translationData);

    if (result.success) {
      const shopify = initShopify(shop);
      await syncCustomTranslations(shopify, shop.id);
    }

    ctx.status = 201;
    ctx.body = { success: true, data: result.data };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

export async function updateCustomTranslation(ctx) {
  try {
    const shop = getCurrentShopData(ctx);
    const { id } = ctx.params;
    const data = ctx.req.body;

    const result = await customTranslationRepository.updateCustomTranslationById(id, shop.id, data);

    // Auto-sync metafields
    if (result.success) {
      const shopify = initShopify(shop);
      await syncCustomTranslations(shopify, shop.id);
    }
    ctx.status = 200;
    ctx.body = { success: true, data: result.data };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}

export async function deleteCustomTranslation(ctx) {
  try {
    const shop = getCurrentShopData(ctx);
    const { id } = ctx.params;

    const result = await customTranslationRepository.deleteCustomTranslationById(id, shop.id);

    // Auto-sync metafields
    if (result.success) {
      const shopify = initShopify(shop);
      await syncCustomTranslations(shopify, shop.id);
    }

    ctx.body = { success: true };
  } catch (e) {
    console.error(e.message);
    ctx.body = { success: false, error: e.message };
  }
}
