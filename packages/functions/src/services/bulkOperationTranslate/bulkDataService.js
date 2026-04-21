import { getLocaleJob } from '@functions/repositories/bulkLocaleJobRepository';
import { updateTranslationsToFirestore } from '@functions/repositories/localesResourceRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';
import {
  collectBulkMutationErrors,
  saveBulkResultToFirestore
} from '@functions/services/bulkOperationTranslate/jsonlServices';

/**
 * @param {Object} shopify
 * @param {Object} context
 * @param {string} resultUrl
 * @param {string} errorCode
 * @returns {Promise<void>}
 */
export async function saveBulkData(shopify, context, resultUrl, errorCode) {
  const { shopId, locale, resourceType } = context;

  if (errorCode) {
    console.error(`[BulkOp] ${resourceType}/${locale} failed: ${errorCode}`);
    return;
  }

  if (context.jobType === 'MUTATION') {
    const mutationErrors = await collectBulkMutationErrors(resultUrl);
    if (mutationErrors.length > 0) {
      const sampleMessages = mutationErrors.slice(0, 3).map(error => error.message).join(' | ');
      console.error(
        `[BulkOp] MUTATION/${locale} completed with ${mutationErrors.length} user error(s): ${sampleMessages}`
      );

      await updateLocaleSyncStatusAndStats(shopId, locale, 'error', {
        errorMessage: `Bulk mutation finished with ${mutationErrors.length} user error(s)`
      });

      throw new Error(`[BulkOp] Bulk mutation failed for ${locale} with ${mutationErrors.length} user error(s)`);
    }

    const localeJob = context.localeJobId ? await getLocaleJob(context.localeJobId) : null;
    const mutationTranslations = localeJob?.translations || [];

    if (mutationTranslations.length > 0) {
      const firestoreUpdate = await updateTranslationsToFirestore(shopId, locale, mutationTranslations);
      if (!firestoreUpdate?.success) {
        throw new Error(
          firestoreUpdate?.error
          || `[BulkOp] Failed to update Firestore metadata for mutation locale ${locale}`
        );
      }
    }

    return;
  }

  if (!resultUrl) {
    return;
  }

  await saveBulkResultToFirestore(shopify, shopId, locale, resourceType, resultUrl);
}
