import {initShopify} from '@functions/services/shopifyService';
import {loadGraphQL} from '@functions/helpers/graphql/graphqlHelpers';
import {getCurrentShopData} from '@functions/helpers/auth';

const localesQuery = loadGraphQL('/shopLocales.graphql');
const enableMutation = loadGraphQL('/shopLocaleEnable.graphql');
const updateMutation = loadGraphQL('/shopLocaleUpdate.graphql');
const disableMutation = loadGraphQL('/shopLocaleDisable.graphql');

/**
 * GET /api/locales
 * Trả về tất cả shopLocales của store.
 */
export async function getLocales(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);

    const result = await shopify.graphql(localesQuery, {});
    const shopLocales = result?.shopLocales || [];

    ctx.body = {success: true, data: {locales: shopLocales}};
  } catch (e) {
    console.error('[Language] getLocales error:', e.message);
    ctx.status = 500;
    ctx.body = {success: false, error: e.message};
  }
}

/**
 * POST /api/locales/enable
 * Body: { locale: "fr" }
 * Thêm ngôn ngữ mới vào store.
 */
export async function enableLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const {locale} = ctx.request.body;

    if (!locale) {
      ctx.status = 400;
      ctx.body = {success: false, error: 'locale is required'};
      return;
    }

    const result = await shopify.graphql(enableMutation, {locale});
    const userErrors = result?.shopLocaleEnable?.userErrors || [];

    if (userErrors.length > 0) {
      ctx.status = 422;
      ctx.body = {success: false, error: userErrors[0].message, userErrors};
      return;
    }

    ctx.body = {success: true, data: {shopLocale: result?.shopLocaleEnable?.shopLocale}};
  } catch (e) {
    console.error('[Language] enableLocale error:', e.message);
    ctx.status = 500;
    ctx.body = {success: false, error: e.message};
  }
}

/**
 * PUT /api/locales/update
 * Body: { locale: "fr", published: true }
 * Cập nhật trạng thái publish của ngôn ngữ.
 */
export async function updateLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const {locale, published} = ctx.request.body;

    if (!locale) {
      ctx.status = 400;
      ctx.body = {success: false, error: 'locale is required'};
      return;
    }

    const result = await shopify.graphql(updateMutation, {
      locale,
      shopLocale: {published}
    });

    const userErrors = result?.shopLocaleUpdate?.userErrors || [];

    if (userErrors.length > 0) {
      ctx.status = 422;
      ctx.body = {success: false, error: userErrors[0].message, userErrors};
      return;
    }

    ctx.body = {success: true, data: {shopLocale: result?.shopLocaleUpdate?.shopLocale}};
  } catch (e) {
    console.error('[Language] updateLocale error:', e.message);
    ctx.status = 500;
    ctx.body = {success: false, error: e.message};
  }
}

/**
 * DELETE /api/locales/:locale
 * Xoá ngôn ngữ khỏi store.
 */
export async function disableLocale(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const {locale} = ctx.params;

    if (!locale) {
      ctx.status = 400;
      ctx.body = {success: false, error: 'locale is required'};
      return;
    }

    const result = await shopify.graphql(disableMutation, {locale});
    const userErrors = result?.shopLocaleDisable?.userErrors || [];

    if (userErrors.length > 0) {
      ctx.status = 422;
      ctx.body = {success: false, error: userErrors[0].message, userErrors};
      return;
    }

    ctx.body = {success: true, data: {locale: result?.shopLocaleDisable?.locale}};
  } catch (e) {
    console.error('[Language] disableLocale error:', e.message);
    ctx.status = 500;
    ctx.body = {success: false, error: e.message};
  }
}
