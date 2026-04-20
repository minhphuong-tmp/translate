import { useMemo } from 'react';

export const ASSET_TABS = {
  ALL: 0,
  TRANSLATED: 1,
  NOT_TRANSLATED: 2
};

const PAGE_SIZE = 20;

export default function useFilteredAssets(
  validatedAssets,
  selectedSection,
  searchQuery,
  selectedTabIndex,
  editedAssets,
  currentPage
) {
  const searchQueryLower = searchQuery ? searchQuery.toLowerCase() : '';

  const filteredAssets = useMemo(() => {
    return validatedAssets.filter(asset => {
      if (selectedSection && asset.context !== selectedSection) return false;

      const currentTranslation = editedAssets[asset.id] !== undefined ? editedAssets[asset.id] : asset.translation;

      // search filter
      if (searchQueryLower) {
        const matchOriginal = asset.original && asset.original.toLowerCase().includes(searchQueryLower);
        const matchTranslation = currentTranslation && currentTranslation.toLowerCase().includes(searchQueryLower);
        if (!matchOriginal && !matchTranslation) return false;
      }

      // tab filter
      if (selectedTabIndex === ASSET_TABS.TRANSLATED && !currentTranslation) return false;
      if (selectedTabIndex === ASSET_TABS.NOT_TRANSLATED && !!currentTranslation) return false;

      return true;
    });
  }, [validatedAssets, selectedSection, searchQueryLower, selectedTabIndex, editedAssets]);

  const totalPages = Math.ceil(filteredAssets.length / PAGE_SIZE);
  
  const paginatedAssets = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredAssets.slice(start, start + PAGE_SIZE);
  }, [filteredAssets, currentPage]);

  return { filteredAssets, paginatedAssets, totalPages };
}
