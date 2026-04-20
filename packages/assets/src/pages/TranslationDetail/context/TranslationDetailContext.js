import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';

// Hooks
import useTranslationData from '../hooks/useTranslationData';
import useTranslationEdit from '../hooks/useTranslationEdit';
import useAutoTranslate from '../hooks/useAutoTranslate';
import useResourceMeta from '../hooks/useResourceMeta';
import useTranslationStats from '../hooks/useTranslationStats';
import useFilteredAssets from '../hooks/useFilteredAssets';

// Utils
import { isValidAsset } from '../utils/assetFilters';

const TranslationDetailContext = createContext(null);
export const TranslationDetailProvider = ({ children, item, localeData, targetLocale, onBack }) => {
  const { activeItem, setActiveItem, sourceAssets, setSourceAssets, isLoadingDetail } = useTranslationData(item, targetLocale);

  const { editedAssets, setEditedAssets, handleSave, saving, hasEdits, assetsById } = useTranslationEdit({
    sourceAssets,
    targetLocale,
    activeItem,
    setSourceAssets
  });

  const { getResourceType, parentGroupTitle, itemLabel } = useResourceMeta(activeItem, localeData);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedAssetIds, setSelectedAssetIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);

  const validatedAssets = useMemo(() => sourceAssets.filter(isValidAsset), [sourceAssets]);

  const stats = useTranslationStats(validatedAssets, editedAssets, selectedSection);

  const filter = useFilteredAssets(validatedAssets, selectedSection, searchQuery, selectedTabIndex, editedAssets, currentPage);

  const { translating, isTranslatingBackground, handleTranslate } = useAutoTranslate({
    targetLocale,
    getResourceType,
    setEditedAssets,
    filteredAssets: filter.filteredAssets,
    selectedAssetIds
  });

  const handleSelectSection = useCallback(section => {
    setSelectedSection(section);
    setSelectedAssetIds([]);
  }, []);

  useEffect(() => {
    setSelectedAssetIds([]);
  }, [searchQuery, selectedTabIndex, selectedSection]);

  useEffect(() => {
    setSelectedSection(null);
    setSearchQuery('');
    setCurrentPage(1);
  }, [activeItem]);

  const contextValue = {
    // Data
    item,
    localeData,
    targetLocale,
    activeItem,
    sourceAssets,
    isLoadingDetail,

    // Edits
    editedAssets,
    saving,
    hasEdits,
    assetsById,

    // Filtering/UI State
    searchQuery,
    selectedTabIndex,
    selectedSection,
    selectedAssetIds,
    currentPage,
    validatedAssets,
    stats,
    filter,

    // Translation Logic
    translating,
    isTranslatingBackground,

    // Metadata/Helpers
    parentGroupTitle,
    itemLabel,

    // Handlers
    onBack,
    setActiveItem,
    setSearchQuery,
    setSelectedTabIndex,
    setSelectedSection,
    setSelectedAssetIds,
    setCurrentPage,
    setEditedAssets,
    handleSave,
    handleTranslate,
    handleSelectSection
  };

  return (
    <TranslationDetailContext.Provider value={contextValue}>
      {children}
    </TranslationDetailContext.Provider>
  );
};

/**
 * Hook to consume Translation Detail context
 */
export const useTranslationDetail = () => {
  const context = useContext(TranslationDetailContext);
  if (!context) {
    throw new Error('useTranslationDetail must be used within a TranslationDetailProvider');
  }
  return context;
};
