import fetch from 'node-fetch';
import readline from 'readline';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { saveBulkSyncJob, getBulkSyncJob, deleteBulkSyncJob } from '@functions/repositories/bulkSyncRepository';
import { saveLocales } from '@functions/repositories/localesResourceRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import { mapResourceNode } from '@functions/presenters/translationPresenter';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';

const BULK_QUERY_MUTATION = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationRunQuery');

/**
 * Builds the GraphQL query string for a bulk translatable resource fetch.
 * The query is embedded as a string inside the bulkOperationRunQuery mutation.
 *
 * @param {string} resourceType - Shopify TranslatableResourceType enum value
 * @param {string} locale - Target locale code (e.g. 'vi')
 * @returns {string}
 */
function buildBulkQueryString(resourceType, locale) {
  return `{
    translatableResources(resourceType: ${resourceType}) {
      edges {
        node {
          resourceId
          translatableContent { key value digest }
          translations(locale: "${locale}") { key value outdated }
        }
      }
    }
  }`;
}

/**
 * Triggers a Shopify Bulk Operation query for ONE resource type.
 * Saves the resulting bulkOperationId + job metadata to Firestore so the
 * BULK_OPERATIONS_FINISH webhook can look up what to do next.
 *
 * @param {object} shopify - Authenticated Shopify client
 * @param {object} jobContext
 * @param {string} jobContext.shopId
 * @param {string} jobContext.shopifyDomain
 * @param {string} jobContext.locale
 * @param {string} jobContext.localeName
 * @param {string} jobContext.resourceType - The type to fetch in this bulk operation
 * @param {string[]} jobContext.remainingResourceTypes - Types to fetch in subsequent webhooks
 * @returns {Promise<string>} The bulk operation ID
 */
export async function triggerBulkTranslationQuery(shopify, jobContext) {
  const { resourceType, locale } = jobContext;
  const queryString = buildBulkQueryString(resourceType, locale);

  const result = await shopify.graphql(BULK_QUERY_MUTATION, { query: queryString });

  const errors = result?.bulkOperationRunQuery?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Shopify userErrors: ${JSON.stringify(errors)}`);
  }

  const bulkOperation = result?.bulkOperationRunQuery?.bulkOperation;
  if (!bulkOperation?.id) {
    throw new Error('[BulkOp] No bulkOperation ID returned from Shopify');
  }

  await saveBulkSyncJob(bulkOperation.id, jobContext);
  console.log(`[BulkOp] Triggered ${resourceType} for locale=${locale}, opId=${bulkOperation.id}`);

  return bulkOperation.id;
}

/**
 * Called from the BULK_OPERATIONS_FINISH webhook handler.
 * Downloads and parses the JSONL result file, saves resources to Firestore,
 * then triggers the next resource type (or marks sync as completed if done).
 *
 * @param {object} shopify - Authenticated Shopify client
 * @param {string} bulkOperationId - The GID from the webhook payload
 * @param {string|null} resultUrl - The JSONL download URL from the webhook payload
 * @param {string} errorCode - 'ACCESS_DENIED' | 'TIMEOUT' | null
 */
export async function processBulkFinish(shopify, bulkOperationId, resultUrl, errorCode) {
  const job = await getBulkSyncJob(bulkOperationId);
  if (!job) {
    console.warn(`[BulkOp] No job found for opId=${bulkOperationId}, skipping.`);
    return;
  }

  const { shopId, locale, localeName, currentResourceType, remainingResourceTypes = [] } = job;

  if (errorCode) {
    console.error(`[BulkOp] Operation failed for ${currentResourceType}: errorCode=${errorCode}`);
    await deleteBulkSyncJob(bulkOperationId);
    await updateLocaleSyncStatusAndStats(shopId, locale, 'error', {
      errorMessage: `Bulk operation failed: ${errorCode}`
    });
    return;
  }

  // Download and parse JSONL, then save to Firestore
  if (resultUrl) {
    await downloadParseAndSave(shopify, shopId, locale, currentResourceType, resultUrl);
  } else {
    console.warn(`[BulkOp] No result URL for ${currentResourceType} — possibly 0 resources.`);
  }

  await deleteBulkSyncJob(bulkOperationId);

  // Chain: trigger the next resource type
  if (remainingResourceTypes.length > 0) {
    const [nextType, ...rest] = remainingResourceTypes;
    console.log(`[BulkOp] Chaining to next type: ${nextType} (${rest.length} remaining)`);

    await triggerBulkTranslationQuery(shopify, {
      shopId,
      shopifyDomain: job.shopifyDomain,
      locale,
      localeName,
      currentResourceType: nextType,
      remainingResourceTypes: rest
    });
  } else {
    // All resource types done — mark locale sync as completed
    console.log(`[BulkOp] All resource types done for locale=${locale}, shopId=${shopId}`);
    await updateLocaleSyncStatusAndStats(shopId, locale, 'completed');
  }
}

/**
 * Streams the JSONL file from the given URL and processes it in memory-safe batches.
 * Saves each batch to Firestore via saveLocales.
 *
 * @param {object} shopify - Authenticated Shopify client
 * @param {string} shopId
 * @param {string} locale
 * @param {string} resourceType
 * @param {string} url - Signed S3 URL from Shopify bulk operation result
 */
async function downloadParseAndSave(shopify, shopId, locale, resourceType, url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`[BulkOp] Failed to download JSONL: ${response.status} ${response.statusText}`);
  }

  const rl = readline.createInterface({
    input: response.body, // node-fetch exposes stream here
    crlfDelay: Infinity
  });

  let batch = [];
  const BATCH_SIZE = 500;
  let totalSaved = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      batch.push(JSON.parse(line));
    } catch {
      console.warn('[BulkOp] Skipping malformed JSONL line:', line.slice(0, 100));
    }

    if (batch.length >= BATCH_SIZE) {
      await processAndSaveBatch(shopify, shopId, locale, resourceType, batch);
      totalSaved += batch.length;
      batch = []; // Clear RAM for next batch
    }
  }

  // Process any remaining items in the final batch
  if (batch.length > 0) {
    await processAndSaveBatch(shopify, shopId, locale, resourceType, batch);
    totalSaved += batch.length;
  }

  console.log(`[BulkOp] Saved total ${totalSaved} resources for ${resourceType}`);
}

/**
 * Maps raw JSONL nodes and saves them to Firestore.
 */
async function processAndSaveBatch(shopify, shopId, locale, resourceType, rawNodes) {
  let mappedResources;

  if (resourceType === 'PRODUCT') {
    const imageMap = await fetchProductImageMap(shopify, rawNodes);
    mappedResources = rawNodes
      .map(node => mapResourceNode(node, imageMap[node.resourceId] || null))
      .filter(r => r.nodes.length > 0);
  } else {
    mappedResources = rawNodes
      .map(node => mapResourceNode(node, null))
      .filter(r => r.nodes.length > 0);
  }

  await saveLocales(shopId, resourceType, mappedResources, locale);
}


