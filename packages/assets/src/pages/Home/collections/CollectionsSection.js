import React from 'react';
import { CollectionIcon } from '@shopify/polaris-icons';
import ItemListBlock from '../components/ItemListBlock';

export default function CollectionsSection({ activeLocaleData, reloadingItemId, onSelectItem, isLoading = false }) {
  const collectionStats = activeLocaleData?.stats?.find(stat => stat.type === 'COLLECTION');
  const collections = activeLocaleData?.collections?.nodes || [];

  const collectionsAwaiting = collectionStats?.total - collectionStats?.translated;
  const collectionsPercent = collectionStats?.total > 0 ? Math.round((collectionStats?.translated / collectionStats?.total) * 100) : 0;
  const resourceCount = collectionStats?.resourceCount || 0;

  return (
    <ItemListBlock
      icon={CollectionIcon}
      title="Collections"
      tone="warning"
      infoLabel={`Number of collections: ${resourceCount}`}
      totalAssets={collectionStats?.total}
      awaiting={collectionsAwaiting}
      statPercent={collectionsPercent}
      items={collections}
      isLoading={isLoading}
      reloadingItemId={reloadingItemId}
      onSelectItem={onSelectItem}
      localeLabel={activeLocaleData?.name}
      localeCode={activeLocaleData?.locale}
    />
  );
}
