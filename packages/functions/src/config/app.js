import 'dotenv/config';

function parseBulkConcurrency() {
  const defaultValue = process.env.APP_ENV === 'production' ? 5 : 1;
  const rawValue = Number(process.env.SHOPIFY_BULK_CONCURRENCY || defaultValue);

  if (!Number.isFinite(rawValue)) {
    return defaultValue;
  }

  return Math.min(Math.max(Math.floor(rawValue), 1), 5);
}

function parseSyncLocalesLimit() {
  const defaultValue = process.env.APP_ENV === 'production' ? 0 : 5;
  const rawValue = process.env.SHOPIFY_SYNC_LOCALES_LIMIT;

  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }

  const parsedValue = Number(rawValue);
  if (!Number.isFinite(parsedValue)) {
    return defaultValue;
  }

  return Math.max(Math.floor(parsedValue), 0);
}

function parseBooleanFlag(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

export default {
  isProduction: process.env.APP_ENV === 'production',
  isLocal: process.env.APP_ENV === 'local' || process.env.NODE_ENV === 'development',
  baseUrl: process.env.APP_BASE_URL || '',
  shopifyBulkConcurrency: parseBulkConcurrency(),
  shopifySyncLocalesLimit: parseSyncLocalesLimit(),
  shopifyResetQueueBeforeSync: parseBooleanFlag(process.env.SHOPIFY_RESET_QUEUE_BEFORE_SYNC, process.env.APP_ENV !== 'production')
};
