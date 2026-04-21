import fetch from 'node-fetch';
import readline from 'readline';
import { saveLocales } from '@functions/repositories/localesResourceRepository';
import { mapResourceNode } from '@functions/presenters/translationPresenter';
import { fetchProductImageMap } from '@functions/helpers/imageHelpers';

/**
 * @param {string|null} url
 * @returns {Promise<Array<{message: string, field?: string|null}>>}
 */
export async function collectBulkMutationErrors(url) {
  if (!url) {
    return [{ message: 'Missing bulk mutation result URL' }];
  }

  const lineReader = await downloadJsonlAsLineReader(url);
  const errors = [];

  for await (const line of lineReader) {
    if (!line.trim()) continue;

    try {
      const node = JSON.parse(line);
      const parsedErrors = extractMutationErrors(node);
      if (parsedErrors.length > 0) {
        errors.push(...parsedErrors);
      }
    } catch (error) {
      void error;
    }
  }

  return errors;
}

/**
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} locale
 * @param {string} resourceType
 * @param {string} url
 * @returns {Promise<void>}
 */
export async function saveBulkResultToFirestore(shopify, shopId, locale, resourceType, url) {
  const lineReader = await downloadJsonlAsLineReader(url);
  const resourceMap = await parseJsonlIntoResourceMap(lineReader, shopify, shopId, resourceType, locale);

  if (resourceMap.size > 0) {
    await saveResourceBatch(shopify, shopId, resourceType, Array.from(resourceMap.values()), locale);
  }
}

/**
 * @param {string} url
 * @returns {Promise<void>}
 */
async function downloadJsonlAsLineReader(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`[BulkOp] Failed to download JSONL: ${response.status} ${response.statusText}`);
  }

  return readline.createInterface({
    input: response.body,
    crlfDelay: Infinity
  });
}

/**
 * @param {Object} node
 * @returns {Array<{message: string, field?: string|null}>}
 */
function extractMutationErrors(node) {
  if (!node || typeof node !== 'object') {
    return [];
  }

  if (Array.isArray(node.userErrors) && node.userErrors.length > 0) {
    return node.userErrors
      .filter(error => error?.message)
      .map(error => ({
        message: error.message,
        field: Array.isArray(error.field) ? error.field.join('.') : (error.field || null)
      }));
  }

  const typename = String(node.__typename || '').toLowerCase();
  if (typename.includes('usererror') && node.message) {
    return [{
      message: node.message,
      field: Array.isArray(node.field) ? node.field.join('.') : (node.field || null)
    }];
  }

  if (node.message && (node.field || node.code) && node.__parentId) {
    return [{
      message: String(node.message),
      field: Array.isArray(node.field) ? node.field.join('.') : (node.field || null)
    }];
  }

  return [];
}

/**
 * @param {string} lineReader
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function parseJsonlIntoResourceMap(lineReader, shopify, shopId, resourceType, locale) {
  const BATCH_SIZE = 500;
  const resourceMap = new Map();

  for await (const line of lineReader) {
    if (!line.trim()) continue;
    try {
      const node = JSON.parse(line);

      if (node.__parentId) {
        addChildToResource(resourceMap, node);
      } else {
        if (resourceMap.size >= BATCH_SIZE) {
          await saveAndClearBatch(shopify, shopId, resourceType, locale, resourceMap);
        }
        initResourceNode(resourceMap, node, resourceType);
      }
    } catch (err) {
      void err;
    }
  }

  return resourceMap;
}

/**
 * @param {Map} resourceMap
 * @param {string} node
 * @returns {void}
 */
function addChildToResource(resourceMap, node) {
  const resource = resourceMap.get(node.__parentId);
  if (!resource) return;

  if (node.digest !== undefined) {
    resource.translatableContent.push(node);
  } else {
    resource.translations.push(node);
  }
}

/**
 * @param {Map} resourceMap
 * @param {string} node
 * @param {string} resourceType
 * @returns {void}
 */
function initResourceNode(resourceMap, node, resourceType) {
  const nodeKey = getResourceNodeKey(node);
  if (!nodeKey) {
    return;
  }

  node.translatableContent = node.translatableContent || [];
  node.translations = node.translations || [];
  node.resourceType = resourceType;
  resourceMap.set(nodeKey, node);
}

/**
 * @param {Object} node
 * @returns {string|null}
 */
function getResourceNodeKey(node) {
  if (node?.id) return node.id;
  if (node?.resourceId) return node.resourceId;
  return null;
}

/**
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {Array} batch
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function saveResourceBatch(shopify, shopId, resourceType, batch, locale) {
  const mappedBatch = await mapResourceBatch(shopify, resourceType, batch, locale);
  if (mappedBatch.length > 0) {
    await saveLocales(shopId, resourceType, mappedBatch, locale);
  }
}

/**
 * @param {Object} shopify
 * @param {string} resourceType
 * @param {Array} batch
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function mapResourceBatch(shopify, resourceType, batch, locale) {
  const result = [];
  const imageMap = resourceType === 'PRODUCT' ? await fetchProductImageMap(shopify, batch) : null;

  for (const node of batch) {
    const mapped = mapResourceNode(node, imageMap?.[node.resourceId] || null, locale);

    if (mapped.nodes && mapped.nodes.length > 0) {
      result.push(mapped);
    }
  }

  return result;
}

/**
 * Saves a batch of resources to Firestore while maintaining state consistency.
 * @param {Object} shopify
 * @param {string} shopId
 * @param {string} resourceType
 * @param {string} locale
 * @param {Map} resourceMap
 * @returns {Promise<void>}
 */
async function saveAndClearBatch(shopify, shopId, resourceType, locale, resourceMap) {
  const resourceArr = Array.from(resourceMap.values());
  const lastResource = resourceArr.pop();

  await saveResourceBatch(shopify, shopId, resourceType, resourceArr, locale);

  resourceMap.clear();
  const lastResourceKey = getResourceNodeKey(lastResource);
  if (lastResourceKey) {
    resourceMap.set(lastResourceKey, lastResource);
  }
}
