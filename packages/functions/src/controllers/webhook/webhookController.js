import { enqueueTask } from '@functions/services/cloudTaskService';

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

    // Fire-and-forget: enqueue processing task so we respond immediately
    enqueueTask({
      data: {
        type: 'PROCESS_BULK_FINISH',
        shopifyDomain,
        bulkOperationId: payload.admin_graphql_api_id,
        resultUrl: payload.url || null,
        errorCode: payload.error_code || null
      }
    }).catch(err => console.error('[BulkWebhook] Enqueue failed:', err.message));

    ctx.body = { success: true };
  } catch (e) {
    console.error('[BulkWebhook] Error:', e.message);
    ctx.body = { success: false, error: e.message };
  }
}
