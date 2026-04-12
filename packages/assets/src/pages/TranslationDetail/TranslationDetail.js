import React, { useState, useEffect, useMemo, useCallback } from 'react';
import useFetchApi from '@assets/hooks/api/useFetchApi';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import useEditApi from '@assets/hooks/api/useEditApi';
import useFilteredAssets from './hooks/useFilteredAssets';
import useTranslationStats from './hooks/useTranslationStats';
import { isValidAsset } from './utils/assetFilters';
import {
  BlockStack, InlineGrid, Box, InlineStack, Text, Button, Icon,
  TextField, Pagination, Tabs, Spinner, Badge
} from '@shopify/polaris';
import { ChevronLeftIcon, SearchIcon, LanguageTranslateIcon } from '@shopify/polaris-icons';
import Sidebar from './sidebar/Sidebar';
import { SIDEBAR_GROUPS } from './sidebar/SidebarGroups';
import AssetTable from './content/AssetTable';

const TABS = [
  { id: 'all', content: 'All assets' },
  { id: 'translated', content: 'Translated' },
  { id: 'not-translated', content: 'Not translated' }
];

export default function TranslationDetail({ item, localeData, targetLocale, onBack }) {

  const [activeItem, setActiveItem] = useState(item);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedAssetIds, setSelectedAssetIds] = useState([]);
  const [editedAssets, setEditedAssets] = useState({});
  const [sourceAssets, setSourceAssets] = useState(() => item?.nodes || []);
  const [currentPage, setCurrentPage] = useState(1);

  const itemLabel = activeItem?.label || activeItem?.subcategory || activeItem?.title || 'Current Item';
  const hasEdits = Object.keys(editedAssets).length > 0;

  const parentGroupTitle = useMemo(() => {
    const activeId = activeItem?.id || activeItem?.resourceId;
    if (!activeId) return 'Store';
    for (const group of SIDEBAR_GROUPS) {
      const items = group.getItems(localeData);
      if (items?.some(i => i.id === activeId)) {
        if (group.key === 'store') return 'Store';
        if (group.key === 'products') return 'Products';
        if (group.key === 'collections') return 'Collections';
        if (group.key === 'marketing') return 'Marketing Content';
        return group.title;
      }
    }
    return 'Store';
  }, [activeItem, localeData]);

  const { validatedAssets, assetsById } = useMemo(() => {
    return sourceAssets.reduce((acc, asset) => {
      if (isValidAsset(asset)) {
        acc.validatedAssets.push(asset);
        acc.assetsById[asset.id] = asset;
      }
      return acc;
    }, { validatedAssets: [], assetsById: {} });
  }, [sourceAssets]);

  const { fetchApi: fetchDetail, loading: isLoadingDetail, data: fetchedDetailData } = useFetchApi({
    url: '/translations/detail',
    initLoad: false,
    defaultData: null
  });

  const { editing: saving, handleEdit: saveApi } = useEditApi({
    url: '/translations',
    fullResp: true,
    successMsg: 'Translations saved successfully',
    successCallback: () => {
      Object.keys(editedAssets).forEach(id => {
        const asset = assetsById[id];
        if (asset && item?.titleKey && asset.key === item.titleKey) {
          item.translatedTitle = editedAssets[id];
        }
      });

      setSourceAssets(prev => prev.map(asset => {
        if (editedAssets[asset.id] !== undefined) {
          return {
            ...asset,
            translation: editedAssets[asset.id],
            translatedAt: 'Just now'
          };
        }
        return asset;
      }));
      setEditedAssets({});
    }
  });

  const { creating: translating, handleCreate: translateApi } = useCreateApi({
    url: '/translations/autotranslate',
    fullResp: true,
    successCallback: res => {
      const newEdits = res.results.reduce((acc, result) => {
        if (result.translation) {
          acc[result.id] = result.translation;
        }
        return acc;
      }, {});
      setEditedAssets(prev => ({
        ...prev,
        ...newEdits
      }));
    }
  });

  const { sectionGroups, translatedCount, translationPercent, totalAssetCount } = useTranslationStats(
    validatedAssets,
    editedAssets,
    selectedSection
  );

  const { filteredAssets, paginatedAssets, totalPages } = useFilteredAssets(
    validatedAssets,
    selectedSection,
    searchQuery,
    selectedTabIndex,
    editedAssets,
    currentPage
  );

  const handleSelectSection = useCallback(section => {
    setSelectedSection(section);
    setSelectedAssetIds([]);
  }, []);

  const handleSave = useCallback(async () => {
    const editsToSave = Object.keys(editedAssets).reduce((acc, id) => {
      const asset = assetsById[id];
      if (asset) {
        acc.push({
          resourceId: asset.resourceId,
          key: asset.key,
          value: editedAssets[id],
          translatableContentDigest: asset.digest
        });
      }
      return acc;
    }, []);

    if (editsToSave.length === 0) return;
    await saveApi({ locale: targetLocale, translations: editsToSave });
  }, [editedAssets, assetsById, targetLocale, saveApi]);

  const handleTranslate = useCallback(async assetsToTranslate => {
    let targets = filteredAssets;
    if (selectedAssetIds.length > 0 && !assetsToTranslate) {
      targets = filteredAssets.filter(asset => selectedAssetIds.includes(asset.id));
    }
    if (assetsToTranslate) {
      targets = assetsToTranslate;
    }

    await translateApi({
      locale: targetLocale,
      sourceLang: 'en',
      items: targets.map(asset => ({
        id: asset.id,
        text: asset.original
      }))
    });
  }, [filteredAssets, selectedAssetIds, targetLocale, translateApi]);

  useEffect(() => {
    setActiveItem(item);
  }, [item]);

  useEffect(() => {
    if (!activeItem) return;

    if (!activeItem.nodes?.length) {
      const payload = { locale: targetLocale };
      if (activeItem.resourceId) {
        payload.resourceId = activeItem.resourceId;
      } else if (activeItem.id) {
        payload.storeBucket = activeItem.id;
      }
      fetchDetail(null, payload);
    } else {
      setSourceAssets(activeItem.nodes);
    }

    setSelectedSection(null);
    setSearchQuery('');
    setCurrentPage(1);
  }, [activeItem]);

  useEffect(() => {
    if (!fetchedDetailData || !activeItem) return;

    let isMatch = false;

    if (activeItem.resourceId) {
      isMatch = activeItem.resourceId === fetchedDetailData.resourceId;
    } else {
      isMatch = activeItem.id === fetchedDetailData.id;
    }

    if (isMatch) {
      setSourceAssets(fetchedDetailData.nodes || []);
    }
  }, [fetchedDetailData, activeItem]);

  useEffect(() => {
    setSelectedAssetIds([]);
  }, [searchQuery, selectedTabIndex, selectedSection]);

  if (!item) {
    return (
      <Box padding="400">
        <BlockStack gap="400">
          <InlineStack gap="300" blockAlign="center">
            <Button
              variant="plain"
              icon={ChevronLeftIcon}
              onClick={onBack}
              accessibilityLabel="Back"
            />
            <Text as="h1" variant="headingLg" fontWeight="bold">
              Translation details
            </Text>
          </InlineStack>
          <Text as="p" tone="critical">
            Error: Item data is missing. Please go back and select a category again.
          </Text>
        </BlockStack>
      </Box>
    );
  }

  return (
    <BlockStack gap="0">
      {/* 1. HEADER */}
      <Box
        padding="400"
        borderBlockEndWidth="025"
        borderColor="border"
        background="bg-surface"
      >
        <InlineStack blockAlign="center" wrap={false} align="space-between">
          <InlineStack gap="300" blockAlign="center">
            <Button
              variant="plain"
              icon={ChevronLeftIcon}
              onClick={onBack}
              accessibilityLabel="Back"
            />
            <Text as="h1" variant="headingLg" fontWeight="bold">
              Translation details
            </Text>
          </InlineStack>
        </InlineStack>
      </Box>

      {/* 2. MAIN LAYOUT */}
      <InlineGrid columns="280px 1fr" gap="0">

        {/* SIDEBAR */}
        <Sidebar
          activeItem={activeItem}
          localeData={localeData}
          sourceAssets={sourceAssets}
          sectionGroups={sectionGroups}
          selectedSection={selectedSection}
          translatedCount={translatedCount}
          translationPercent={translationPercent}
          onSelectSection={handleSelectSection}
          onSelectGlobalItem={setActiveItem}
        />

        {/* RIGHT PANEL */}
        <Box overflowX="auto" overflowY="auto" minWidth="0">

          {/* A. TOOLBAR */}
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

          {/* B. ASSET TABLE */}
          {isLoadingDetail ? (
            <Box padding="1600">
              <InlineStack align="center" blockAlign="center">
                <Spinner size="large" accessibilityLabel="Loading translations" />
              </InlineStack>
            </Box>
          ) : (
            <AssetTable
              paginatedAssets={paginatedAssets}
              selected={selectedAssetIds}
              setSelected={setSelectedAssetIds}
              editedAssets={editedAssets}
              setEditedAssets={setEditedAssets}
              onTranslate={handleTranslate}
            />
          )}
        </Box>
      </InlineGrid>
    </BlockStack>
  );
}
