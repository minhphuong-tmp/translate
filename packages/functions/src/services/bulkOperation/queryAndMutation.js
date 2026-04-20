import fetch from 'node-fetch';
import {
  BULK_QUERY_MUTATION,
  BULK_MUTATION_RUN,
  STAGED_UPLOADS_CREATE,
  BULK_RESOURCE_TEMPLATE
} from './constants';

function buildBulkQuery(locale, resourceType) {
  const raw = BULK_RESOURCE_TEMPLATE
    .replace(/__RESOURCE_TYPE__/g, resourceType)
    .replace(/__LOCALE__/g, locale);
  const match = raw.match(/(?:query|mutation)\s+[^{]+\{([\s\S]*)\}\s*$/);
  return match ? `{ ${match[1].trim()} }` : raw;
}

export async function startBulkOperation(shopify, locale, resourceType) {
  const queryString = buildBulkQuery(locale, resourceType);
  const result = await shopify.graphql(BULK_QUERY_MUTATION, { query: queryString });

  const errors = result?.bulkOperationRunQuery?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Shopify userErrors: ${JSON.stringify(errors)}`);
  }

  return result.bulkOperationRunQuery.bulkOperation.id;
}

export async function startBulkMutation(shopify, locale, translations) {
  const jsonlContent = buildTranslationsJsonl(locale, translations);
  if (!jsonlContent) {
    throw new Error('[BulkOp] No valid translations payload for bulk mutation.');
  }

  const stagedTarget = await requestStagedUploadUrl(shopify);
  await uploadJsonlToStaged(stagedTarget, jsonlContent);

  const stagedUploadPath = stagedTarget.parameters.find(param => param.name === 'key').value;
  return await runBulkMutation(shopify, stagedUploadPath);
}

function buildTranslationsJsonl(locale, translations) {
  if (!Array.isArray(translations) || translations.length === 0) return '';

  const grouped = translations.reduce((acc, current) => {
    if (!current?.resourceId || !current?.key) return acc;
    if (!acc[current.resourceId]) acc[current.resourceId] = [];

    const resolvedLocale = current.locale || locale;
    if (!resolvedLocale) return acc;

    acc[current.resourceId].push({
      key: current.key,
      value: current.value ?? '',
      locale: resolvedLocale,
      translatableContentDigest: current.translatableContentDigest
    });

    return acc;
  }, {});

  const lines = Object.entries(grouped)
    .filter(([, groupedTranslations]) => groupedTranslations.length > 0)
    .map(([resourceId, groupedTranslations]) =>
      JSON.stringify({ resourceId, translations: groupedTranslations })
    );

  if (!lines.length) return '';
  return `${lines.join('\n')}\n`;
}

async function requestStagedUploadUrl(shopify) {
  const input = [{
    resource: 'BULK_MUTATION_VARIABLES',
    filename: 'bulk-translations.jsonl',
    mimeType: 'text/jsonl',
    httpMethod: 'POST'
  }];

  const result = await shopify.graphql(STAGED_UPLOADS_CREATE, { input });
  const errors = result?.stagedUploadsCreate?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Staged Upload Error: ${JSON.stringify(errors)}`);
  }

  return result.stagedUploadsCreate.stagedTargets[0];
}

async function uploadJsonlToStaged(stagedTarget, jsonlContent) {
  const boundary = '----WebKitFormBoundaryBulkMutation12345';

  const paramsPart = stagedTarget.parameters
    .map(param => `--${boundary}\r\nContent-Disposition: form-data; name="${param.name}"\r\n\r\n${param.value}\r\n`)
    .join('');

  const body = paramsPart
    + `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="bulk-translations.jsonl"\r\nContent-Type: text/jsonl\r\n\r\n`
    + jsonlContent + '\r\n'
    + `--${boundary}--\r\n`;

  const response = await fetch(stagedTarget.url, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
    body
  });

  if (!response.ok) {
    throw new Error(`[BulkOp] Failed to upload JSONL: ${response.status}`);
  }
}

async function runBulkMutation(shopify, stagedUploadPath) {
  const mutationString = `mutation translationsRegister($resourceId: ID!, $translations: [TranslationInput!]!) { translationsRegister(resourceId: $resourceId, translations: $translations) { userErrors { field message } } }`;

  const result = await shopify.graphql(BULK_MUTATION_RUN, { mutation: mutationString, stagedUploadPath });
  const errors = result?.bulkOperationRunMutation?.userErrors;
  if (errors?.length) {
    throw new Error(`[BulkOp] Run Mutation Error: ${JSON.stringify(errors)}`);
  }

  return result.bulkOperationRunMutation.bulkOperation.id;
}
