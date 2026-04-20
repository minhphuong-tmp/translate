import { useState, useEffect, useCallback } from 'react';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import { db } from '@assets/config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

/**
 * Hook to manage AI-powered auto translation and background process monitoring
 * 
 * @param {Object} options - Hook options
 * @param {string} options.targetLocale - Target language
 * @param {Function} options.getResourceType - Function to get resource type string
 * @param {Function} options.setEditedAssets - Function to update editedAssets state
 * @param {Array} options.filteredAssets - Currently visible/filtered assets
 * @param {Array} options.selectedAssetIds - List of selected asset IDs
 * @returns {Object} Translation stats and handlers
 */
export default function useAutoTranslate({ 
  targetLocale, 
  getResourceType, 
  setEditedAssets,
  filteredAssets,
  selectedAssetIds
}) {
  const [activeStatusId, setActiveStatusId] = useState(null);
  const [isTranslatingBackground, setIsTranslatingBackground] = useState(false);

  const { creating: translating, handleCreate: translateApi } = useCreateApi({
    url: '/translations/autotranslate',
    fullResp: true,
    successMsg: 'Translations generated. Review and click Save Changes to apply.',
    errorMsg: 'Failed to auto-translate',
    successCallback: res => {
      if (res.isBackground) {
        if (res.statusId) {
          setActiveStatusId(res.statusId);
          setIsTranslatingBackground(true);
        }
        return;
      }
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

  // Firestore listener for background translation status updates
  useEffect(() => {
    if (!activeStatusId) return;

    const unsubscribe = onSnapshot(
      doc(db, 'translationDetailStatus', activeStatusId),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();

          if (data.results && Object.keys(data.results).length > 0) {
            setEditedAssets(prev => ({
              ...prev,
              ...data.results
            }));
          }

          if (data.status === 'completed' || data.status === 'error') {
            setActiveStatusId(null);
            setIsTranslatingBackground(false);
          }
        }
      },
      (error) => {
        console.warn('[AutoTranslate] Firestore listener error:', error.code);
        setActiveStatusId(null);
        setIsTranslatingBackground(false);
      }
    );

    return () => unsubscribe();
  }, [activeStatusId, setEditedAssets]);

  const handleTranslate = useCallback(async (assetsToTranslate) => {
    let targets = filteredAssets;
    
    if (selectedAssetIds.length > 0 && !assetsToTranslate) {
      targets = filteredAssets.filter(asset => selectedAssetIds.includes(asset.id));
    }
    
    if (assetsToTranslate) {
      targets = assetsToTranslate;
    }

    if (targets.length === 0) return;

    const translateData = {
      locale: targetLocale,
      sourceLang: 'en',
      items: targets.map(asset => ({
        id: asset.id,
        text: asset.original,
        resourceId: asset.resourceId,
        key: asset.key,
        digest: asset.digest
      })),
      resourceType: getResourceType()
    };

    await translateApi(translateData);
  }, [filteredAssets, selectedAssetIds, targetLocale, translateApi, getResourceType]);

  return {
    translating,
    isTranslatingBackground,
    handleTranslate
  };
}
