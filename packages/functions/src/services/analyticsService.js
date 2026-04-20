import { BigQuery } from '@google-cloud/bigquery';
import { Readable } from 'stream';

const bigquery = new BigQuery();

/**
 *
 * @param {Object} params
 * @param {string} params.shopId 
 * @param {string} params.locale 
 * @param {string} params.resourceType 
 * @param {number} params.itemCount 
 * @returns {Promise<void>}
 */
export async function saveTranslationAnalytics({ shopId, locale, resourceType, itemCount }) {

  const datasetId = process.env.BIGQUERY_DATASET
  const tableId = process.env.BIGQUERY_TABLE

  const record = {
    shop_id: shopId,
    locale,
    resource_type: resourceType,
    item_count: Number(itemCount),
    created_at: new Date().toISOString()
  };

  try {
    const jsonlLine = JSON.stringify(record) + '\n';
    const stream = Readable.from([jsonlLine]);

    const metadata = {
      sourceFormat: 'NEWLINE_DELIMITED_JSON',
      writeDisposition: 'WRITE_APPEND',
      autodetect: true,
      schemaUpdateOptions: ['ALLOW_FIELD_ADDITION'],
    };

    await new Promise((resolve, reject) => {
      stream.pipe(bigquery.dataset(datasetId).table(tableId).createWriteStream(metadata))
        .on('job', (job) => {
          console.log(`[Analytics] BigQuery Load Job started: ${job.id} | shop: ${shopId}`);
        })
        .on('complete', (job) => resolve(job))
        .on('error', reject);
    });
  } catch (error) {
    console.log(error, error.message)
  }
}

