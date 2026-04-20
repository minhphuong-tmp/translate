import React from 'react';
import { Box, InlineStack, Spinner, Text } from '@shopify/polaris';
import AssetTable from '../content/AssetTable';
import { useTranslationDetail } from '../context/TranslationDetailContext';

const TranslationContent = () => {
  const {
    isLoadingDetail,
    isTranslatingBackground,
    filter,
    selectedAssetIds,
    setSelectedAssetIds,
    editedAssets,
    setEditedAssets,
    handleTranslate
  } = useTranslationDetail();

  const { paginatedAssets } = filter;

  if (isLoadingDetail) {
    return (
      <Box padding="1600">
        <InlineStack align="center" blockAlign="center">
          <Spinner size="large" accessibilityLabel="Loading translations" />
        </InlineStack>
      </Box>
    );
  }

  return (
    <Box>
      {isTranslatingBackground && (
        <Box
          padding="400"
          background="bg-surface-secondary"
          borderBlockEndWidth="025"
          borderColor="border"
        >
          <InlineStack align="center" gap="300">
            <Spinner size="small" accessibilityLabel="Translating" />
            <Text as="span" tone="subdued">Translating with AI... This may take a moment.</Text>
          </InlineStack>
        </Box>
      )}
      <AssetTable
        paginatedAssets={paginatedAssets}
        selected={selectedAssetIds}
        setSelected={setSelectedAssetIds}
        editedAssets={editedAssets}
        setEditedAssets={setEditedAssets}
        onTranslate={handleTranslate}
      />
    </Box>
  );
};

export default TranslationContent;
