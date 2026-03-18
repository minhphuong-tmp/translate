import { translateBatch } from '@functions/services/geminiService';
import { getCurrentShopData } from '@functions/helpers/auth';

/**
 * POST /api/auto-translate
 *
 * Body: {
 *   locale: "vi",         // target locale
 *   sourceLang: "en",     // source language (optional, default "en")
 *   items: [              // array of items to translate
 *     { id: "gid://shopify/Product/123#title", text: "Red T-shirt" },
 *     ...
 *   ]
 * }
 *
 * Response: {
 *   success: true,
 *   results: [
 *     { id: "gid://shopify/Product/123#title", translation: "Áo thun đỏ" },
 *     ...
 *   ]
 * }
 */
export async function autoTranslate(ctx) {
  try {
    getCurrentShopData(ctx); // verify auth

    const { locale, sourceLang = 'en', items } = ctx.request.body;

    if (!locale || !Array.isArray(items) || items.length === 0) {
      ctx.body = { success: false, error: 'Invalid payload: need locale and items[]' };
      return;
    }

    // Filter out empty texts — skip them, return empty string
    const nonEmpty = items.filter(i => i.text && i.text.trim());
    const emptyIds = items.filter(i => !i.text || !i.text.trim()).map(i => i.id);

    console.log(`[AutoTranslate] locale=${locale} total=${items.length} nonEmpty=${nonEmpty.length}`);

    // Batch translate in chunks of 50 to stay within prompt limits
    const CHUNK = 50;
    const allTranslations = [];
    for (let i = 0; i < nonEmpty.length; i += CHUNK) {
      const chunk = nonEmpty.slice(i, i + CHUNK);
      const translated = await translateBatch(chunk.map(c => c.text), sourceLang, locale);
      chunk.forEach((item, j) => {
        allTranslations.push({ id: item.id, translation: translated[j] || '' });
      });
    }

    // Add back empty items
    emptyIds.forEach(id => allTranslations.push({ id, translation: '' }));

    ctx.body = { success: true, results: allTranslations };
  } catch (e) {
    console.error('[AutoTranslate] Error:', e.message);
    ctx.body = { success: false, error: e.message };
  }
}
