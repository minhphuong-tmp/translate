import React from 'react';
import {
  Box, InlineStack, Button, Text, Badge, InlineGrid, TextField, Icon, Pagination, Tabs
} from '@shopify/polaris';
import { SearchIcon, LanguageTranslateIcon } from '@shopify/polaris-icons';
import { useTranslationDetail } from '../context/TranslationDetailContext';

const TABS = [
  { id: 'all', content: 'All assets' },
  { id: 'translated', content: 'Translated' },
  { id: 'not-translated', content: 'Not translated' }
];

const TranslationToolbar = () => {
  const {
    onBack,
    parentGroupTitle,
    itemLabel,
    selectedSection,
    handleSelectSection,
    stats,
    handleTranslate,
    translating,
    selectedAssetIds,
    filter,
    hasEdits,
    saving,
    handleSave,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    selectedTabIndex,
    setSelectedTabIndex
  } = useTranslationDetail();

  const { totalAssetCount } = stats;
  const { filteredAssets, totalPages } = filter;

  return (
    <Box background="bg-surface">
      {/* Breadcrumb + Actions */}
      <Box
        padding="300"
        paddingInlineStart="500"
        paddingInlineEnd="500"
        borderBlockEndWidth="025"
        borderColor="border"
      >
        <InlineStack blockAlign="center" wrap={false} align="space-between">
          {/* Breadcrumb */}
          <InlineStack gap="100" blockAlign="center">
            <Button variant="plain" onClick={onBack}>Asset Root</Button>
            <Text as="span" tone="subdued">›</Text>
            <Button variant="plain" onClick={onBack}>{parentGroupTitle}</Button>
            <Text as="span" tone="subdued">›</Text>
            {selectedSection ? (
              <>
                <Button variant="plain" onClick={() => handleSelectSection(null)}>
                  {itemLabel}
                </Button>
                <Text as="span" tone="subdued">›</Text>
                <Text as="span" fontWeight="semibold">{selectedSection}</Text>
              </>
            ) : (
              <Text as="span" fontWeight="semibold">{itemLabel}</Text>
            )}
            <Badge tone="info-tertiary">{totalAssetCount}</Badge>
          </InlineStack>

          {/* Action Buttons */}
          <InlineStack gap="200" blockAlign="center">
            <Button
              variant="primary"
              icon={LanguageTranslateIcon}
              disabled={translating}
              loading={translating}
              onClick={() => handleTranslate()}
            >
              {selectedAssetIds.length > 0
                ? `Translate ${selectedAssetIds.length} selected`
                : `Translate All (${filteredAssets.length})`}
            </Button>
            <Button
              variant="primary"
              disabled={!hasEdits}
              loading={saving}
              onClick={handleSave}
            >
              Save Changes
            </Button>
          </InlineStack>
        </InlineStack>
      </Box>

      {/* Search + Pagination */}
      <Box
        paddingBlockStart="300"
        paddingBlockEnd="300"
        paddingInlineStart="400"
        paddingInlineEnd="400"
      >
        <InlineGrid columns={['1fr', 'auto']} alignItems="center" gap="400">
          <TextField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by keyword"
            prefix={<Icon source={SearchIcon} />}
            clearButton
            onClearButtonClick={() => setSearchQuery('')}
            autoComplete="off"
            label="Search"
            labelHidden
          />
          <Pagination
            hasPrevious={currentPage > 1}
            onPrevious={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            hasNext={currentPage < totalPages}
            onNext={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            label={`${currentPage} / ${totalPages === 0 ? 1 : totalPages}`}
          />
        </InlineGrid>
      </Box>

      <Tabs tabs={TABS} selected={selectedTabIndex} onSelect={setSelectedTabIndex} />
    </Box>
  );
};

export default TranslationToolbar;
