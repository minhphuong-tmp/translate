import React from 'react';
import { Card, InlineStack, BlockStack, Text, Thumbnail, Spinner, Box, InlineGrid, Icon, Scrollable, ResourceList, ResourceItem } from '@shopify/polaris';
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
  isLoading = false,
  reloadingItemId,
  onSelectItem,
  localeLabel,
  localeCode
}) {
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
        <Scrollable shadow={!isLoading} style={{ height: '280px' }} focusable>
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
                items={items}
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
          </BlockStack>
        </Scrollable>
      </InlineGrid>
    </Card>
  );
}
