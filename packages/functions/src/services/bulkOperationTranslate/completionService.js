import { markAsDoneAndGetJob, deleteLocaleJob } from '@functions/repositories/bulkLocaleJobRepository';
import { getShopLocaleResourceOverview } from '@functions/repositories/localesResourceRepository';
import { updateLocaleSyncStatusAndStats } from '@functions/repositories/localeSyncStatusRepository';

/**
 * @param {Object} context
 * @returns {Promise<void>}
 */
export async function handleTaskCompletion(context) {
  const { shopId, locale, localeJobId, localeName } = context;

  if (context.testSync || !localeJobId) {
    return;
  }

  const { exists, job: localeJob, newCompletedCount, totalTypes } = await markAsDoneAndGetJob(localeJobId);
  if (!exists || !localeJob) return;

  if (newCompletedCount < totalTypes) return;

  await deleteLocaleJob(localeJobId);
  await updateFinalStatusAndStats(shopId, locale, localeName || localeJob.localeName);
}

/**
 * @param {string} shopId
 * @param {string} locale
 * @param {string} localeName
 * @returns {Promise<void>}
 */
async function updateFinalStatusAndStats(shopId, locale, localeName) {
  const resources = await getShopLocaleResourceOverview(shopId, locale);

  const totalAssets = resources.reduce((sum, r) => sum + (r.totalNodes || 0), 0);
  const totalTranslated = resources.reduce((sum, r) => sum + (r.translatedNodes || 0), 0);
  const percent = totalAssets > 0 ? Math.round((totalTranslated / totalAssets) * 100) : 0;

  const categoryStats = {};
  resources.forEach(r => {
    if (!categoryStats[r.resourceType]) categoryStats[r.resourceType] = { total: 0, translated: 0, resourceCount: 0 };
    categoryStats[r.resourceType].total += r.totalNodes || 0;
    categoryStats[r.resourceType].translated += r.translatedNodes || 0;
    categoryStats[r.resourceType].resourceCount += 1;
  });

  await updateLocaleSyncStatusAndStats(shopId, locale, 'completed', {
    name: localeName || locale,
    totalAssets,
    totalTranslated,
    percent,
    categoryStats
  });
}
