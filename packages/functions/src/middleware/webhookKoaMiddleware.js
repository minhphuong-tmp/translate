import crypto from 'crypto';
import shopifyConfig from '@functions/config/shopify';

const APP_SECRET = shopifyConfig.secret;

/**
 * Verify Shopify webhook HMAC signature
 * @param ctx
 * @param next
 * @returns {Promise<*>}
 */
export default async function verifyWebhook(ctx, next) {
  const rawBody = ctx.req.rawBody;
  const hmac = getHmac(ctx);

  if (!APP_SECRET || !rawBody || !hmac) {
    return respondUnauthorized(ctx);
  }

  const generatedHash = crypto
    .createHmac('sha256', APP_SECRET)
    .update(rawBody)
    .digest();

  const receivedHash = Buffer.from(hmac, 'base64');
  const isValid = receivedHash.length === generatedHash.length
    && crypto.timingSafeEqual(receivedHash, generatedHash);

  if (!isValid) {
    return respondUnauthorized(ctx);
  }

  return next();
}

/**
 * Set unauthorized response for invalid webhook requests
 * @param ctx
 * @returns {void}
 */
function respondUnauthorized(ctx) {
  console.error('Cannot verify webhook because of wrong shared secret');
  ctx.status = 401;
  ctx.body = {
    success: false,
    message: 'Cannot verify webhook because of wrong shared secret'
  };
}

/**
 * Get HMAC from request header
 * @param ctx
 * @returns {string}
 */
function getHmac(ctx) {
  return ctx.get('X-Shopify-Hmac-Sha256');
}
