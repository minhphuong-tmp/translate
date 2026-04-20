import { initShopify } from '@functions/services/shopifyService';
import appConfig from '@functions/config/app';

/**
 * @type {{ topic: string, path: string }[]}
 */
const WEBHOOK_LIST = [
  { topic: 'app/uninstalled', path: '/webhook/app/uninstalled' },
  { topic: 'bulk_operations/finish', path: '/webhook/bulk-operations/finish' }
];

/**
 * Normalizes webhook URLs so comparisons are stable.
 * @param {string} address
 * @returns {string}
 */
function normalizeWebhookAddress(address) {
  if (!address) return '';
  return String(address).replace(/\/+$/, '');
}

function normalizeBaseUrl(baseUrl) {
  const normalized = normalizeWebhookAddress(baseUrl);
  if (!normalized) return '';
  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }
  return `https://${normalized}`;
}

/**
 * @param {Object} shopify - Shopify API client
 * @param {string} topic
 * @param {string} webhookUrl
 * @returns {Promise<void>}
 */
async function registerOneWebhook(shopify, topic, webhookUrl) {
  const existing = await shopify.webhook.list({ topic });
  const normalizedTarget = normalizeWebhookAddress(webhookUrl);

  const matching = [];
  const outdated = [];
  existing.forEach(webhook => {
    const normalizedAddress = normalizeWebhookAddress(webhook.address);
    if (normalizedAddress === normalizedTarget) {
      matching.push(webhook);
      return;
    }
    outdated.push(webhook);
  });

  const duplicateMatching = matching.slice(1);
  const webhooksToDelete = [...outdated, ...duplicateMatching];
  if (webhooksToDelete.length > 0) {
    await Promise.all(webhooksToDelete.map(webhook => shopify.webhook.delete(webhook.id)));
  }

  if (duplicateMatching.length > 0 || outdated.length > 0) {
    console.log(
      `[Webhook] Topic ${topic}: removed ${outdated.length} outdated and ${duplicateMatching.length} duplicate subscription(s).`
    );
  }

  if (matching.length > 0) return;

  await shopify.webhook.create({ topic, address: webhookUrl, format: 'json' });
}

/**
 * @param {Object} shopData
 * @returns {Promise<void>}
 */
export async function registerWebhooks(shopData) {
  try {
    const shopify = initShopify(shopData);
    const baseUrl = normalizeBaseUrl(appConfig.baseUrl);
    if (!baseUrl) {
      console.warn('[Webhook] Missing APP_BASE_URL. Skip webhook registration.');
      return;
    }

    await Promise.all(
      WEBHOOK_LIST.map(({ topic, path }) =>
        registerOneWebhook(shopify, topic, `${baseUrl}${path}`)
      )
    );
  } catch (error) {
    console.error('[Webhook] Failed to register:', error.message);
  }
}
