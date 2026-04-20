import { IndexTable, InlineStack, Text, Badge, BlockStack, Tooltip, Button, Spinner, ProgressBar, Box } from '@shopify/polaris';
import { UploadIcon, DeleteIcon } from '@shopify/polaris-icons';
import { getLocaleCountryCode } from '@assets/const/locales';
import { getLocaleDisplayName } from '@assets/const/locales';
import { useMemo, memo } from 'react';
import LocaleFlag from '../components/LocaleFlag';

function buildDisplayStats(localeObj, stats) {
  const baseTotalAssets = Number(localeObj.totalAssets ?? 0);
  const baseTotalTranslated = Math.min(Number(localeObj.totalTranslated ?? 0), baseTotalAssets);

  if (!stats) {
    return {
      percent: baseTotalAssets > 0 ? Math.round((baseTotalTranslated / baseTotalAssets) * 100) : 0,
      totalTranslated: baseTotalTranslated,
      totalAssets: baseTotalAssets
    };
  }

  const statsTotalAssets = Number(stats.totalAssets ?? baseTotalAssets);
  const normalizedTotalAssets = Math.max(baseTotalAssets, statsTotalAssets);

  const statsTotalTranslated = Number(stats.totalTranslated ?? baseTotalTranslated);
  const normalizedTotalTranslated = Math.min(statsTotalTranslated, normalizedTotalAssets);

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

  const countryCode = getLocaleCountryCode(locale);
  const displayName = getLocaleDisplayName(locale, name);
  const resolvedStatus = localeObj.status ?? null;
  const isSyncing = resolvedStatus === 'syncing' || resolvedStatus === 'pending';
  const hasError = resolvedStatus === 'error';
  const displayStats = useMemo(() => buildDisplayStats(localeObj, localeObj), [localeObj]);
  const errorMessage = localeObj.errorMessage || null;
  const displayPercent = displayStats.percent;
  const displayTotalTranslated = displayStats.totalTranslated;
  const displayTotalAssets = displayStats.totalAssets;

  return (
    <IndexTable.Row id={locale} key={locale} position={index}>
      {/* First column: Language & Thumbnail */}
      <IndexTable.Cell>
        <InlineStack gap="300" blockAlign="center">
          <LocaleFlag
            countryCode={countryCode}
            altText={name}
            variant="table"
          />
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
        {isSyncing ? (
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
