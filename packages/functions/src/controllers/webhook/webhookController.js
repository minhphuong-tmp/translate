import { enqueueTask } from '@functions/services/cloudTaskService';
import { claimWebhookDelivery } from '@functions/repositories/webhookDeliveryRepository';

/**
 * Handle app/uninstalled webhook
 * @param ctx
 * @returns {Promise<{success: boolean}>}
 */
export async function appUninstalled(ctx) {
  try {
    const shopifyDomain = ctx.get('X-Shopify-Shop-Domain');
    // TODO: Handle app uninstallation logic here
    // Example: Mark shop as uninstalled, cleanup data, etc.
    console.log(`App uninstalled for shop: ${shopifyDomain}`);

    return (ctx.body = {
      success: true
    });
  } catch (e) {
    console.error(e.message);
    return (ctx.body = {
      success: false,
      error: e.message
    });
  }
}

/**
 * Handle bulk_operations/finish webhook.
 * Shopify fires this when a Bulk Operation (query or mutation) completes.
 * We must respond within 5 seconds — heavy processing is queued to a Cloud Task.
 *
 * @param {import('koa').Context} ctx
 * @returns {Promise<void>}
 */
export async function bulkOperationsFinish(ctx) {
  try {
    const payload = ctx.req.body;
    const shopifyDomain = ctx.get('X-Shopify-Shop-Domain');
    const payloadId = payload?.admin_graphql_api_id;
    const deliveryKey = payloadId ? `bulk_finish:${shopifyDomain}:${payloadId}` : null;

    console.log(`[Webhook] Received bulk_operations/finish for ${shopifyDomain}. Payload ID: ${payloadId}`);

    const claimed = await claimWebhookDelivery(deliveryKey, {
      shopifyDomain,
      topic: 'bulk_operations/finish',
      bulkOperationId: payloadId
    });

    if (!claimed) {
      console.log(`[Webhook] Duplicate bulk_operations/finish skipped for ${shopifyDomain}. Payload ID: ${payloadId}`);
      ctx.body = { success: true };
      return;
    }

    enqueueTask({
      data: {
        type: 'BULK_OPERATIONS_FINISH',
        shopifyDomain,
        bulkOperationId: payloadId,
        resultUrl: payload.url || null,
        errorCode: payload.error_code || null,
        status: payload.status || null,
        operationType: payload.type || null
      }
    }).catch(err => console.error('[BulkWebhook] Enqueue failed:', err.message));

    ctx.body = { success: true };
  } catch (e) {
    ctx.body = { success: false, error: e.message };
  }
}
