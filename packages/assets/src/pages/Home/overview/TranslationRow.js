import { IndexTable, InlineStack, Text, Badge, BlockStack, Tooltip, Button, Spinner, ProgressBar, Box } from '@shopify/polaris';
import { UploadIcon, DeleteIcon } from '@shopify/polaris-icons';
import { getLocaleCountryCode } from '@assets/const/locales';
import { getLocaleDisplayName } from '@assets/const/locales';
import { buildFlagImg } from '@assets/helpers/utils/buildFlagImg';
import { useEffect, useState, useCallback, memo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@assets/config/firebase';
import { useStore } from '@assets/reducers/storeReducer';

function toNonNegativeNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, parsed);
}

function buildDisplayStats(localeObj, liveStats) {
  const baseTotalAssets = toNonNegativeNumber(localeObj.totalAssets);
  const baseTotalTranslated = Math.min(toNonNegativeNumber(localeObj.totalTranslated), baseTotalAssets);
  const fallbackStats = {
    percent: baseTotalAssets > 0 ? Math.round((baseTotalTranslated / baseTotalAssets) * 100) : 0,
    totalTranslated: baseTotalTranslated,
    totalAssets: baseTotalAssets
  };

  if (!liveStats) return fallbackStats;

  const hasLiveTotalAssets = liveStats.totalAssets !== null && liveStats.totalAssets !== undefined;
  const hasLiveTotalTranslated = liveStats.totalTranslated !== null && liveStats.totalTranslated !== undefined;

  const liveTotalAssets = hasLiveTotalAssets
    ? toNonNegativeNumber(liveStats.totalAssets, baseTotalAssets)
    : baseTotalAssets;
  const normalizedTotalAssets = Math.max(baseTotalAssets, liveTotalAssets);

  const liveTotalTranslated = hasLiveTotalTranslated
    ? toNonNegativeNumber(liveStats.totalTranslated, baseTotalTranslated)
    : baseTotalTranslated;
  const normalizedTotalTranslated = Math.min(liveTotalTranslated, normalizedTotalAssets);

  return {
    percent: normalizedTotalAssets > 0
      ? Math.round((normalizedTotalTranslated / normalizedTotalAssets) * 100)
      : 0,
    totalTranslated: normalizedTotalTranslated,
    totalAssets: normalizedTotalAssets
  };
}

function TranslationRow({ localeObj, index, onTogglePublish, onRemove, isUpdating, isDeleting }) {
  const { locale, name, published, primary, isStatsLoading } = localeObj;
  const { state } = useStore();
  const shopId = state.shop?.id;

  const [status, setStatus] = useState(localeObj.status || null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isStatusLoadingFirestore, setIsStatusLoadingFirestore] = useState(true);
  const [liveStats, setLiveStats] = useState({
    percent: localeObj.percent || 0,
    totalTranslated: localeObj.totalTranslated || 0,
    totalAssets: localeObj.totalAssets || 0
  });

  const countryCode = getLocaleCountryCode(locale);
  const displayName = getLocaleDisplayName(locale, name);
  const resolvedStatus = status ?? localeObj.status ?? null;
  const isSyncing = resolvedStatus === 'syncing' || resolvedStatus === 'pending';
  const hasError = resolvedStatus === 'error';

  const initSyncStatusListener = useCallback((shopId, localeCode) => {
    const docId = `${shopId}_${localeCode}`;
    const docRef = doc(db, 'localeSyncStatuses', docId);

    return onSnapshot(docRef, docSnap => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setStatus(data.status);
        setErrorMessage(data.errorMessage || null);
        
        // Read stats from flat fields
        setLiveStats({
          percent: data.percent ?? 0,
          totalTranslated: data.totalTranslated ?? null,
          totalAssets: data.totalAssets ?? null
        });
      } else {
        setStatus(null);
        setErrorMessage(null);
        setLiveStats(null);
      }
      setIsStatusLoadingFirestore(false);
    },
      error => {
        console.log('Error listening to sync status:', error);
        setIsStatusLoadingFirestore(false);
      }
    );
  }, []);

  useEffect(() => {
    if (!shopId || !locale) {
      setIsStatusLoadingFirestore(false);
      return;
    }

    return initSyncStatusListener(shopId, locale);
  }, [shopId, locale, initSyncStatusListener]);


  const displayStats = buildDisplayStats(localeObj, liveStats);
  const displayPercent = displayStats.percent;
  const displayTotalTranslated = displayStats.totalTranslated;
  const displayTotalAssets = displayStats.totalAssets;

  return (
    <IndexTable.Row id={locale} key={locale} position={index}>
      {/* First column: Language & Thumbnail */}
      <IndexTable.Cell>
        <InlineStack gap="300" blockAlign="center">
          {buildFlagImg({
            countryCode,
            altText: name,
            width: '32px',
            height: '24px',
            cdnWidth: 'w80',
            borderRadius: '4px'
          })}
          <Text variant="bodyMd" fontWeight="bold" as="span">
            {displayName}
          </Text>
        </InlineStack>
      </IndexTable.Cell>

      {/* Second column: Status (Published/Unpublished) */}
      <IndexTable.Cell>
        <InlineStack align="center">
          <Badge tone={published ? 'success' : 'attention'}>
            {published ? 'Published' : 'Unpublished'}
          </Badge>
        </InlineStack>
      </IndexTable.Cell>

      {/* Third column: Translation progress */}
      <IndexTable.Cell>
        {isSyncing || isStatusLoadingFirestore ? (
          <InlineStack gap="200" align="start" blockAlign="center">
            <Spinner size="small" />
            <Text variant="bodySm" tone="subdued" as="span">
              Syncing...
            </Text>
          </InlineStack>
        ) : isStatsLoading ? (
          <InlineStack align="center" blockAlign="center">
            <Spinner size="small" />
          </InlineStack>
        ) : (
          <BlockStack gap="100">
            <InlineStack align="space-between">
              <Tooltip content={hasError ? errorMessage : null}>
                <Text variant="bodySm" tone={hasError ? 'critical' : 'subdued'} as="span">
                  {hasError ? 'Sync failed' : `${displayPercent}% translated`}
                </Text>
              </Tooltip>
              <Text variant="bodySm" tone="subdued" as="span">
                {displayTotalTranslated}/{displayTotalAssets}
              </Text>
            </InlineStack>
            <Box paddingBlockStart="100">
              <ProgressBar
                progress={displayPercent}
                size="small"
                tone={hasError ? 'critical' : 'primary'}
              />
            </Box>
          </BlockStack>
        )}
      </IndexTable.Cell>

      {/* Fourth column: Actions (Translate, Publish, Delete) */}
      <IndexTable.Cell>
        <InlineStack gap="200" wrap={false} align="center">

          {!primary ? (
            <>
              <Box minWidth="120px">
                <Button
                  fullWidth
                  icon={UploadIcon}
                  loading={isUpdating}
                  onClick={() => onTogglePublish(locale, published)}
                  disabled={isSyncing}
                >
                  {published ? 'Unpublish' : 'Publish'}
                </Button>
              </Box>
              <Box minWidth="120px">
                <Button
                  fullWidth
                  icon={DeleteIcon}
                  tone="critical"
                  loading={isDeleting}
                  onClick={() => onRemove(locale)}
                  disabled={isSyncing}
                >
                  Delete
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Box minWidth="120px" />
              <Box minWidth="120px" />
            </>
          )}
        </InlineStack>
      </IndexTable.Cell>
    </IndexTable.Row>
  );
}

export default memo(TranslationRow);
