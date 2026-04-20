import { useState, useCallback, useMemo } from 'react';
import useEditApi from '@assets/hooks/api/useEditApi';

/**
 * Hook to manage translation editing and saving
 * @param {Object} options - Hook options
 * @param {Array} options.sourceAssets - The current list of assets
 * @param {string} options.targetLocale - Target language
 * @param {Object} options.activeItem - Current item (for title update)
 * @param {Function} options.setSourceAssets - Function to update sourceAssets list
 * @returns {Object} State and save handlers
 */
export default function useTranslationEdit({ sourceAssets, targetLocale, activeItem, setSourceAssets }) {
  const [editedAssets, setEditedAssets] = useState({});

  const assetsById = useMemo(() => {
    return sourceAssets.reduce((acc, asset) => {
      acc[asset.id] = asset;
      return acc;
    }, {});
  }, [sourceAssets]);

  const { editing: saving, handleEdit: saveApi } = useEditApi({
    url: '/translations',
    fullResp: true,
    successMsg: 'Translations saved successfully',
    successCallback: () => {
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

      Object.keys(editedAssets).forEach(id => {
        const asset = assetsById[id];
        if (asset && activeItem?.titleKey && asset.key === activeItem.titleKey) {
          activeItem.translatedTitle = editedAssets[id];
        }
      });

      setEditedAssets({});
    }
  });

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

  const hasEdits = Object.keys(editedAssets).length > 0;

  return {
    editedAssets,
    setEditedAssets,
    handleSave,
    saving,
    hasEdits,
    assetsById
  };
}
