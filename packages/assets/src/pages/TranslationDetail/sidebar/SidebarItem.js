import React from 'react';
import { BlockStack, InlineStack, Text, ProgressBar, Button, Box } from '@shopify/polaris';
import { ChevronDownIcon, ChevronRightIcon } from '@shopify/polaris-icons';
import { useTranslationDetail } from '../context/TranslationDetailContext';

export default function SidebarItem({ item, groupTitle, collapsedItems, toggleItem, setCollapsedItems }) {
  const { activeItem, selectedSection, stats, sourceAssets, isLoadingDetail, setActiveItem: onSelectGlobalItem, handleSelectSection: onSelectSection } = useTranslationDetail();

  const { sectionGroups, translatedCount, translationPercent } = stats;
  const sourceAssetsLength = sourceAssets?.length || 0;
  const activeId = activeItem?.id || activeItem?.resourceId;
  const isItemActive = activeId === item.id;
  const isLoadingActive = isItemActive && isLoadingDetail;

  const handleRowClick = () => {
    if (!isItemActive) {
      onSelectGlobalItem(item.data);
      setCollapsedItems((prev) => ({ ...prev, [item.id]: false }));
    } else {
      onSelectSection(null);
    }
  };

  return (
    <>
      {/* Main Item Row */}
      <Box
        paddingBlockStart="200"
        paddingBlockEnd="200"
        paddingInlineStart="400"
        paddingInlineEnd="400"
        background={isItemActive && selectedSection === null ? 'bg-surface-selected' : undefined}
        borderColor={isItemActive && selectedSection === null ? 'border-info' : 'transparent'}
        borderInlineStartWidth="050"
        as="button"
        onClick={handleRowClick}
        width="100%"
      >
        <InlineStack blockAlign="center" align="space-between" wrap={false} gap="200">
          <Text
            as="span"
            variant="bodyMd"
            fontWeight={isItemActive && selectedSection === null ? 'semibold' : 'regular'}
            tone={isItemActive ? undefined : 'subdued'}
            truncate
          >
            {item.label}
          </Text>

          {/* Section Toggle Button */}
          {isItemActive && sectionGroups.length > 0 && groupTitle !== 'PRODUCTS' ? (
            <Box as="span" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="plain"
                icon={collapsedItems[item.id] ? ChevronRightIcon : ChevronDownIcon}
                onClick={() => toggleItem(item.id)}
                accessibilityLabel="Toggle contexts"
              />
            </Box>
          ) : null}
        </InlineStack>

        {/* Main Item Progress */}
        {isItemActive && selectedSection === null ? (
          <Box paddingBlockStart="100">
            {isLoadingActive ? (
              <Text as="span" variant="bodySm" tone="subdued">
                Loading...
              </Text>
            ) : (
              <>
                <Text as="span" variant="bodySm" tone="subdued">
                  {translationPercent}% ({translatedCount}/{sourceAssetsLength})
                </Text>
                <Box paddingBlockStart="100">
                  <ProgressBar progress={translationPercent} size="small" tone="primary" />
                </Box>
              </>
            )}
          </Box>
        ) : null}
      </Box>

      {/* Section Rows for Active Item */}
      {isItemActive &&
        sectionGroups.length > 0 &&
        groupTitle !== 'PRODUCTS' &&
        !collapsedItems[item.id] ? (
        <Box background="bg-surface-secondary">
          {isLoadingActive ? (
            <Box
              paddingBlockStart="200"
              paddingBlockEnd="200"
              paddingInlineStart="800"
              paddingInlineEnd="400"
            >
              <Text as="span" variant="bodySm" tone="subdued">
                Loading...
              </Text>
            </Box>
          ) : (
            sectionGroups.map((sectionGroup) => {
              const groupPercent =
                sectionGroup.total > 0 ? Math.round((sectionGroup.translated / sectionGroup.total) * 100) : 0;
              const isSectionSelected = selectedSection === sectionGroup.name;

              return (
                <Box
                  key={sectionGroup.name}
                  paddingBlockStart="200"
                  paddingBlockEnd="200"
                  paddingInlineStart="800"
                  paddingInlineEnd="400"
                  background={isSectionSelected ? 'bg-surface-selected' : undefined}
                  borderInlineStartWidth="050"
                  borderColor={isSectionSelected ? 'border-info' : 'transparent'}
                  as="button"
                  onClick={(e) => { e.stopPropagation(); onSelectSection(sectionGroup.name); }}
                  width="100%"
                >
                  <BlockStack gap="100">
                    <Text
                      as="span"
                      variant="bodySm"
                      tone={isSectionSelected ? undefined : 'subdued'}
                      fontWeight={isSectionSelected ? 'semibold' : 'regular'}
                    >
                      {sectionGroup.name}
                    </Text>
                    {isSectionSelected && (
                      <>
                        <Text as="span" variant="bodySm" tone="subdued">
                          {groupPercent}% ({sectionGroup.translated}/{sectionGroup.total})
                        </Text>
                        <Box paddingBlockStart="100">
                          <ProgressBar progress={groupPercent} size="small" tone="primary" />
                        </Box>
                      </>
                    )}
                  </BlockStack>
                </Box>
              );
            })
          )}
        </Box>
      ) : null}
    </>
  );
}
