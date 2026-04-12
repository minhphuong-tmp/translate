import App from 'koa';

import createErrorHandler from '@functions/middleware/errorHandler';
import * as errorService from '@functions/services/errorService';
import apiRouter from '@functions/routes/api';
import render from 'koa-ejs';
import path from 'path';
import { verifyEmbedRequest } from '@avada/core';
import shopifyConfig from '@functions/config/shopify';
import appConfig from '@functions/config/app';
import shopifyOptionalScopes from '@functions/config/shopifyOptionalScopes';
import { publishTopicAsync } from '@functions/helpers/pubsub/publishTopic';
import { getShopByField, getShopByShopifyDomain } from '@functions/repositories/shopRepository';

// Initialize all demand configuration for an application
const api = new App();
api.proxy = true;

render(api, {
  cache: true,
  debug: false,
  layout: false,
  root: path.resolve(__dirname, '../../views'),
  viewExt: 'html'
});
api.use(createErrorHandler());

// Parse JSON/form body & Disable HTTP Caching
// In Firebase Functions, the raw body stream is already consumed and parsed into `ctx.req.body` by Firebase.
// `koaBody` will crash with "stream is not readable" if it tries to read the stream again.
// We just map the already-parsed body to Koa's `ctx.request.body`.
api.use(async (ctx, next) => {
  ctx.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  ctx.set('Pragma', 'no-cache');
  ctx.set('Expires', '0');

  if (ctx.req.body) {
    ctx.request.body = ctx.req.body;
  }
  await next();
});

// Polyfill for Shopify App Bridge 4: Missing or Expired sessions crash verifyEmbedRequest
api.use(async (ctx, next) => {
  const auth = ctx.get('authorization') || '';
  if (!auth || auth.toLowerCase().includes('undefined') || auth.toLowerCase().includes('null') || ctx.query.session === 'undefined') {
    ctx.status = 403;
    ctx.set('X-Shopify-API-Request-Failure-Reauthorize', '1');
    ctx.set('X-Shopify-API-Request-Failure-Reauthorize-Url', '/auth');
    ctx.body = { success: false, message: "Session expired. Redirecting to login." };
    return;
  }
  await next();
});

api.use(
  verifyEmbedRequest({
    returnHeader: true,
    apiKey: shopifyConfig.apiKey,
    scopes: shopifyConfig.scopes,
    secret: shopifyConfig.secret,
    hostName: appConfig.baseUrl,
    isEmbeddedApp: true,
    optionalScopes: shopifyOptionalScopes,
    accessTokenKey: shopifyConfig.accessTokenKey,
    afterLogin: async ctx => {
      try {
        const shopifyDomain = ctx.state.shopify.shop;
        console.log('After login for' + shopifyDomain);
      } catch (e) {
        console.error(e);
      }
    },
    afterInstall: async ctx => {
      try {
        const { shopifyDomain } = ctx.state.shopify.shop;
        console.log('After install for' + shopifyDomain);
        const shop = await getShopByShopifyDomain(shopifyDomain);
        publishTopicAsync('backgroundHandling', {
          type: 'afterInstall',
          shopId: shop.id,
          shopifyDomain
        });
      } catch (e) {
        console.error('afterInstall error:', e);
      }
    },
    initialPlan: {
      id: 'free',
      name: 'Free',
      price: 0,
      trialDays: 0,
      features: {}
    }
  })
);

const router = apiRouter(true);

// Register all routes for the application
api.use(router.allowedMethods());
api.use(router.routes());

// Handling all errors
api.on('error', errorService.handleError);

export default api;
