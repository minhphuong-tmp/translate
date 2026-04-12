import React, { useCallback } from 'react';
import {
  Card,
  IndexTable,
  EmptySearchResult,
  Box
} from '@shopify/polaris';
import AssetTableRow from './AssetTableRow';
import 'react-quill/dist/quill.snow.css';
import './AssetTable.scss';

export default function AssetTable({
  paginatedAssets,
  selected,
  setSelected,
  editedAssets,
  setEditedAssets
}) {

  const handleSelectionChange = useCallback((selectionType, isSelecting, selection) => {
    const allAssetIds = paginatedAssets.map((asset) => asset.id);

    if (selectionType === 'all' || selectionType === 'page') {
      if (isSelecting) {
        setSelected(allAssetIds);
      } else {
        setSelected([]);
      }
      return;
    }

    if (selectionType === 'single') {
      setSelected((previousSelectedIds) => {
        if (isSelecting) {
          return [...previousSelectedIds, selection];
        } else {
          return previousSelectedIds.filter((assetId) => assetId !== selection);
        }
      });
      return;
    }

    if (selectionType === 'multi') {
      setSelected((previousSelectedIds) => {
        if (isSelecting) {
          return [...new Set([...previousSelectedIds, ...selection])];
        } else {
          return previousSelectedIds.filter((assetId) => !selection.includes(assetId));
        }
      });
    }
  }, [paginatedAssets, setSelected]);

  const handleTranslationChange = useCallback((changedAsset, newTranslationValue) => {
    setEditedAssets((previousEditedAssets) => {
      const updatedList = { ...previousEditedAssets };
      paginatedAssets.forEach(siblingAsset => {
        if (siblingAsset.original === changedAsset.original) {
          updatedList[siblingAsset.id] = newTranslationValue;
        }
      });

      updatedList[changedAsset.id] = newTranslationValue;

      return updatedList;
    });
  }, [paginatedAssets, setEditedAssets]);

  let selectedItemsCount = selected.length;
  if (selected.length === paginatedAssets.length && paginatedAssets.length > 0) {
    selectedItemsCount = 'All';
  }

  return (
    <Box className="asset-table">
      <Card padding="0">
        <IndexTable
          condensed={false}
          resourceName={{ singular: 'asset', plural: 'assets' }}
          itemCount={paginatedAssets.length}
          selectedItemsCount={selectedItemsCount}
          onSelectionChange={handleSelectionChange}
          emptyState={
            <EmptySearchResult
              title="No assets available"
              description="This category does not have any translatable assets."
              withIllustration
            />
          }
          headings={[
            { title: 'Assets', width: '50%' },
            { title: 'Translation', width: '50%' }
          ]}
        >
          {paginatedAssets.map((asset, assetIndex) => {
            const isAssetSelected = selected.includes(asset.id);

            let currentTranslationValue = asset.translation || '';
            if (editedAssets[asset.id] !== undefined) {
              currentTranslationValue = editedAssets[asset.id];
            }

            return (
              <AssetTableRow
                key={asset.id}
                asset={asset}
                position={assetIndex}
                isSelected={isAssetSelected}
                currentTranslationValue={currentTranslationValue}
                onTranslationChange={handleTranslationChange}
              />
            );
          })}
        </IndexTable>
      </Card>
    </Box>
  );
}

