import React from 'react';
import { StoreIcon } from '@shopify/polaris-icons';
import SubcategoryBlock from '../components/SubcategoryBlock';

export default function StoreSection({ activeLocaleData, reloadingItemId, onSelectItem, isLoading = false }) {
  const storeSubcategories = (activeLocaleData?.store?.subcategories || []).map(subcategory => ({
    id: subcategory.id,
    subcategory: subcategory.label,
    assets: subcategory.total,
    awaiting: subcategory.total - subcategory.translated,
    nodes: subcategory.nodes || []
  }));

  const storeTotal = activeLocaleData?.store?.total || storeSubcategories.reduce((sum, row) => sum + row.assets, 0);
  const translatedCount = activeLocaleData?.store?.translated || 0;
  const storeAwaiting = storeTotal - translatedCount;
  const storePercent = storeTotal > 0 ? Math.round((translatedCount / storeTotal) * 100) : 0;

  return (
    <SubcategoryBlock
      icon={StoreIcon}
      title="Store"
      tone="info"
      totalAssets={storeTotal}
      awaiting={storeAwaiting}
      rows={storeSubcategories}
      isLoading={isLoading}
      localePercent={storePercent}
      localeLabel={activeLocaleData?.name}
      localeCode={activeLocaleData?.locale}
      reloadingItemId={reloadingItemId}
      onSelectItem={onSelectItem}
    />
  );
}
