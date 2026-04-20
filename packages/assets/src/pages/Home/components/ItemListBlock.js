import React, { useCallback, useRef } from 'react';
import { Card, InlineStack, BlockStack, Text, Thumbnail, Spinner, Box, InlineGrid, Icon, ResourceList, ResourceItem } from '@shopify/polaris';
import { ImageIcon, ChevronRightIcon } from '@shopify/polaris-icons';
import SectionHeader from './SectionHeader';
import LocaleHeader from './LocaleHeader';

export default function ItemListBlock({
  icon,
  title,
  tone,
  infoLabel,
  totalAssets,
  awaiting,
  statPercent,
  items,
  enableInfiniteScroll = false,
  totalItemCount,
  hasMoreItems = false,
  loadingMore = false,
  onLoadMore,
  isLoading = false,
  reloadingItemId,
  onSelectItem,
  localeLabel,
  localeCode
}) {
  const wasNearBottomRef = useRef(false);
  const totalCount = totalItemCount ?? items.length;
  const visibleItems = items;

  const handleScrolledToBottom = useCallback(async () => {
    if (!enableInfiniteScroll) return;
    if (!hasMoreItems) return;
    if (loadingMore) return;
    if (!onLoadMore) return;

    await onLoadMore();
  }, [enableInfiniteScroll, hasMoreItems, loadingMore, onLoadMore]);

  const isShowingPartialList = enableInfiniteScroll && hasMoreItems;
  const listMaxHeight = enableInfiniteScroll ? '220px' : '280px';
  const scrollBottomOffset = 24;

  const handleListScroll = useCallback((event) => {
    if (!enableInfiniteScroll) return;
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
    const isNearBottom = scrollTop + clientHeight >= scrollHeight - scrollBottomOffset;

    if (!isNearBottom) {
      wasNearBottomRef.current = false;
      return;
    }

    if (wasNearBottomRef.current) return;
    wasNearBottomRef.current = true;
    handleScrolledToBottom();
  }, [enableInfiniteScroll, handleScrolledToBottom]);

  const handleListWheel = useCallback((event) => {
    if (!enableInfiniteScroll) return;
    if (event.deltaY <= 0) return;
    if (!isShowingPartialList) return;
    if (loadingMore) return;
    handleScrolledToBottom();
  }, [enableInfiniteScroll, isShowingPartialList, loadingMore, handleScrolledToBottom]);

  return (
    <Card padding="0">
      <SectionHeader
        icon={icon}
        title={title}
        tone={tone}
        infoLabel={infoLabel}
        totalAssets={totalAssets}
        awaiting={awaiting}
      />
      <InlineGrid columns="240px 1fr">
        {/* Left column */}
        <Box
          paddingBlockStart="300"
          paddingBlockEnd="300"
          paddingInlineStart="400"
          paddingInlineEnd="300"
          borderInlineEndWidth="025"
          borderColor="border"
        >
          <LocaleHeader percent={statPercent} label={localeLabel} locale={localeCode} />
        </Box>

        {/* Right column: scrollable items list */}
        <div
          style={{
            maxHeight: listMaxHeight,
            overflowY: 'auto',
            overscrollBehavior: 'contain'
          }}
          onScroll={handleListScroll}
          onWheel={handleListWheel}
        >
          <BlockStack gap="0">
            {isLoading ? (
              <Box padding="500">
                <InlineStack align="center" blockAlign="center" gap="200">
                  <Spinner size="small" accessibilityLabel={`${title} loading`} />
                  <Text as="span" tone="subdued">Loading assets...</Text>
                </InlineStack>
              </Box>
            ) : items.length === 0 ? (
              <Box padding="500">
                <Text as="p" tone="subdued" alignment="center">No assets found</Text>
              </Box>
            ) : (
              <ResourceList
                resourceName={{ singular: 'asset', plural: 'assets' }}
                items={visibleItems}
                renderItem={(item) => (
                  <ResourceItem
                    id={item.resourceId}
                    media={<Thumbnail size="small" source={item.imageUrl || ImageIcon} alt={item.title || 'asset'} />}
                    onClick={() => onSelectItem(item)}
                  >
                    <InlineGrid columns="1fr auto" alignItems="center">
                      <BlockStack gap="050">
                        {item.title ? (
                          <Text as="span" variant="bodyMd" fontWeight="medium">
                            {item.title}
                          </Text>
                        ) : (
                          <Text as="span" variant="bodyMd" tone="subdued">
                            No Title
                          </Text>
                        )}
                        {item.translatedTitle && (
                          <Text as="span" variant="bodySm" tone="subdued">
                            {item.translatedTitle}
                          </Text>
                        )}
                      </BlockStack>
                      <Box>
                        {item.resourceId === reloadingItemId ? (
                          <Spinner size="small" />
                        ) : (
                          <Icon source={ChevronRightIcon} tone="subdued" />
                        )}
                      </Box>
                    </InlineGrid>
                  </ResourceItem>
                )}
              />
            )}
            {enableInfiniteScroll && items.length > 0 ? (
              <Box paddingBlockStart="150" paddingBlockEnd="200" paddingInlineStart="400" paddingInlineEnd="400">
                <Text as="p" variant="bodySm" tone="subdued" alignment="center">
                  {loadingMore
                    ? 'Loading more...'
                    : `Showing ${visibleItems.length}/${totalCount}${isShowingPartialList ? ' - scroll to load more' : ''}`}
                </Text>
                {loadingMore ? (
                  <Box paddingBlockStart="100">
                    <InlineStack align="center" blockAlign="center">
                      <Spinner size="small" accessibilityLabel="Loading more products" />
                    </InlineStack>
                  </Box>
                ) : null}
              </Box>
            ) : null}
          </BlockStack>
        </div>
      </InlineGrid>
    </Card>
  );
}
