import React from 'react';
import { ProductIcon } from '@shopify/polaris-icons';
import ItemListBlock from '../components/ItemListBlock';

export default function ProductsSection({ activeLocaleData, reloadingItemId, onSelectItem, isLoading = false }) {
  const productStats = activeLocaleData?.stats?.find(stat => stat.type === 'PRODUCT');
  const products = activeLocaleData?.products?.nodes || [];

  const productsAwaiting = productStats?.total - productStats?.translated;
  const productsPercent = productStats?.total > 0 ? Math.round((productStats?.translated / productStats?.total) * 100) : 0;
  const resourceCount = productStats?.resourceCount || 0;

  return (
    <ItemListBlock
      icon={ProductIcon}
      title="Products"
      tone="success"
      infoLabel={`Translatable Products: ${resourceCount}, Translatable Assets: ${productStats?.total}`}
      totalAssets={productStats?.total}
      awaiting={productsAwaiting}
      statPercent={productsPercent}
      items={products}
      isLoading={isLoading}
      reloadingItemId={reloadingItemId}
      onSelectItem={onSelectItem}
      localeLabel={activeLocaleData?.name}
      localeCode={activeLocaleData?.locale}
    />
  );
}
