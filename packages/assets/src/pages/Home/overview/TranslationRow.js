import { IndexTable, InlineStack, Text, Badge, BlockStack, Tooltip, Button, Spinner, ProgressBar, Box } from '@shopify/polaris';
import { LanguageTranslateIcon, UploadIcon, DeleteIcon } from '@shopify/polaris-icons';
import { getLocaleCountryCode } from '@assets/const/locales';
import { buildFlagImg } from '@assets/helpers/utils/buildFlagImg';
import { useEffect, useState, useCallback, memo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@assets/config/firebase';
import { useStore } from '@assets/reducers/storeReducer';

function TranslationRow({ localeObj, index, onEdit, onTogglePublish, onRemove, isUpdating, isDeleting }) {
  const { locale, name, published, percent, totalTranslated, totalAssets, primary, isStatsLoading } = localeObj;
  const { state } = useStore();
  const shopId = state.shop?.id;

  const [status, setStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isStatusLoadingFirestore, setIsStatusLoadingFirestore] = useState(true);
  const [liveStats, setLiveStats] = useState(null);

  const countryCode = getLocaleCountryCode(locale);
  const isSyncing = status === 'syncing';
  const hasError = status === 'error';

  /**
   * Initialize real-time listener for locale sync status
   *
   * @param {string} shopId
   * @param {string} localeCode
   * @returns {Unsubscribe}
   */
  const initSyncStatusListener = useCallback((shopId, localeCode) => {
    const docId = `${shopId}_${localeCode}`;
    const docRef = doc(db, 'localeSyncStatuses', docId);

    return onSnapshot(docRef, docSnap => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setStatus(data.status);
        setErrorMessage(data.errorMessage || null);
        if (data.overviewStats) {
          setLiveStats({
            percent: data.overviewStats.percent || 0,
            totalTranslated: data.overviewStats.totalTranslated || 0,
            totalAssets: data.overviewStats.totalAssets || 0
          });
        }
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


  const displayPercent = liveStats !== null ? liveStats.percent : percent;
  const displayTotalTranslated = liveStats !== null ? liveStats.totalTranslated : totalTranslated;
  const displayTotalAssets = liveStats !== null ? liveStats.totalAssets : totalAssets;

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
            {name}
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
          <Box minWidth="120px">
            <Button
              fullWidth
              icon={LanguageTranslateIcon}
              onClick={() => onEdit(locale)}
              variant="secondary"
              disabled={isSyncing}
            >
              Translate
            </Button>
          </Box>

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
