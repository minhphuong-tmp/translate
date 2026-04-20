import { useState, useEffect } from 'react';
import useFetchApi from '@assets/hooks/api/useFetchApi';

/**
 * Hook to manage fetching and syncing translation source assets
 * 
 * @param {Object} item - Initial item from props
 * @param {string} targetLocale - The target language
 * @returns {Object} State and fetch status
 */
export default function useTranslationData(item, targetLocale) {
  const [activeItem, setActiveItem] = useState(item);
  const [sourceAssets, setSourceAssets] = useState(() => item?.nodes || []);

  const { fetchApi: fetchDetail, loading: isLoadingDetail, data: fetchedDetailData } = useFetchApi({
    url: '/translations/detail',
    initLoad: false,
    defaultData: null
  });

  // Sync activeItem when item prop changes
  useEffect(() => {
    setActiveItem(item);
  }, [item]);

  // Fetch detail data when activeItem changes
  useEffect(() => {
    if (!activeItem) return;

    const payload = { locale: targetLocale };
    if (activeItem.resourceId) {
      payload.resourceId = activeItem.resourceId;
    } else if (activeItem.id) {
      payload.storeBucket = activeItem.id;
    }
    
    fetchDetail(null, payload);
  }, [activeItem, targetLocale]);

  // Sync sourceAssets when fetch finishes and matches current item
  useEffect(() => {
    if (!fetchedDetailData || !activeItem) return;

    const isMatch = activeItem.resourceId 
      ? activeItem.resourceId === fetchedDetailData.resourceId
      : activeItem.id === fetchedDetailData.id;

    if (isMatch) {
      setSourceAssets(fetchedDetailData.nodes || []);
    }
  }, [fetchedDetailData, activeItem]);

  return {
    activeItem,
    setActiveItem,
    sourceAssets,
    setSourceAssets,
    isLoadingDetail
  };
}
