import { BigQuery } from '@google-cloud/bigquery';
import { Readable } from 'stream';

const bigquery = new BigQuery();

/**
 * @param {Object} params
 * @param {string} params.shopId
 * @param {string} params.locale
 * @param {string} params.resourceType
 * @param {number} params.itemCount
 * @returns {Promise<void>}
 */
export async function saveTranslationAnalytics({ shopId, locale, resourceType, itemCount }) {
  const datasetId = process.env.BIGQUERY_DATASET;
  const tableId = process.env.BIGQUERY_TABLE;

  if (!datasetId || !tableId) {
    return;
  }

  const record = {
    shop_id: shopId,
    locale,
    resource_type: resourceType,
    item_count: Number(itemCount),
    created_at: new Date().toISOString()
  };

  const jsonlLine = `${JSON.stringify(record)}\n`;
  const stream = Readable.from([jsonlLine]);

  const metadata = {
    sourceFormat: 'NEWLINE_DELIMITED_JSON',
    writeDisposition: 'WRITE_APPEND',
    autodetect: true,
    schemaUpdateOptions: ['ALLOW_FIELD_ADDITION']
  };

  try {
    await new Promise((resolve, reject) => {
      stream.pipe(bigquery.dataset(datasetId).table(tableId).createWriteStream(metadata))
        .on('job', job => {
          console.log(`[BigQuery] Load job started: ${job.id} | shop: ${shopId}`);
        })
        .on('complete', () => resolve())
        .on('error', reject);
    });
  } catch (error) {
    console.error('[Analytics] Failed to save translation analytics:', error.message);
  }
}
