import { useMemo } from 'react';

export default function useTranslationStats(validatedAssets, editedAssets, selectedSection) {
  const sectionGroups = useMemo(() => {
    if (!validatedAssets || validatedAssets.length === 0) return [];

    const sectionMap = validatedAssets.reduce((acc, asset) => {
      const sectionKey = asset.context;
      if (!acc[sectionKey]) {
        acc[sectionKey] = { name: sectionKey, total: 0, translated: 0 };
      }

      acc[sectionKey].total++;
      
      if (editedAssets[asset.id] !== undefined) {
        if (editedAssets[asset.id]) acc[sectionKey].translated++;
        return acc;
      }

      if (asset.translation) {
        acc[sectionKey].translated++;
      }

      return acc;
    }, {});

    return Object.values(sectionMap).sort((a, b) => a.name.localeCompare(b.name));
  }, [validatedAssets, editedAssets]);

  const { translatedCount, translationPercent, totalAssetCount } = useMemo(() => {
    if (!validatedAssets || validatedAssets.length === 0) {
      return { translatedCount: 0, translationPercent: 0, totalAssetCount: 0 };
    }

    const translatedCount = validatedAssets.filter(asset => {
      if (editedAssets[asset.id] !== undefined) return !!editedAssets[asset.id];
      return !!asset.translation;
    }).length;

    const translationPercent = Math.round((translatedCount / validatedAssets.length) * 100);

    let totalAssetCount = validatedAssets.length;
    if (selectedSection) {
      const activeSectionGroup = sectionGroups.find(group => group.name === selectedSection);
      if (activeSectionGroup) {
        totalAssetCount = activeSectionGroup.total;
      }
    }

    return { translatedCount, translationPercent, totalAssetCount };
  }, [validatedAssets, selectedSection, sectionGroups, editedAssets]);

  return { sectionGroups, translatedCount, translationPercent, totalAssetCount };
}
