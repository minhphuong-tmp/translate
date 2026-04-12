import {initShopify} from '@functions/services/shopifyService';
import appConfig from '@functions/config/app';

/**
 * @type {{ topic: string, path: string }[]}
 */
const WEBHOOK_LIST = [
  { topic: 'app/uninstalled', path: '/webhook/app/uninstalled' },
  { topic: 'bulk_operations/finish', path: '/webhook/bulk-operations/finish' }
];

/**
 * @param {Object} shopify - Shopify API client
 * @param {string} topic
 * @param {string} webhookUrl
 * @returns {Promise<void>}
 */
async function registerOneWebhook(shopify, topic, webhookUrl) {
  const existing = await shopify.webhook.list({topic});

  const outdated = existing.filter(webhook => webhook.address !== webhookUrl);
  await Promise.all(outdated.map(webhook => shopify.webhook.delete(webhook.id)));

  const isRegistered = existing.some(webhook => webhook.address === webhookUrl);
  if (isRegistered) return;

  await shopify.webhook.create({topic, address: webhookUrl, format: 'json'});
}

/**
 * @param {Object} shopData
 * @returns {Promise<void>}
 */
export async function registerWebhooks(shopData) {
  try {
    const shopify = initShopify(shopData);

    await Promise.all(
      WEBHOOK_LIST.map(({topic, path}) =>
        registerOneWebhook(shopify, topic, `${appConfig.baseUrl}${path}`)
      )
    );
  } catch (error) {
    console.error('[Webhook] Failed to register:', error.message);
  }
}
