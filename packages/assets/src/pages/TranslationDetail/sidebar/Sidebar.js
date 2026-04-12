import React, { useState } from 'react';
import { BlockStack, Box, InlineStack, Text, Icon } from '@shopify/polaris';
import { ChevronDownIcon, ChevronRightIcon } from '@shopify/polaris-icons';
import SidebarItem from './SidebarItem';
import { SIDEBAR_GROUPS } from './SidebarGroups';

const TONE_TO_BG = {
  info: 'bg-surface-info',
  success: 'bg-surface-success',
  warning: 'bg-surface-warning',
  caution: 'bg-surface-caution',
  critical: 'bg-surface-critical',
  magic: 'bg-surface-magic'
};

export default function DetailSidebar({
  activeItem,
  localeData,
  sourceAssets,
  sectionGroups,
  selectedSection,
  translatedCount,
  translationPercent,
  onSelectSection,
  onSelectGlobalItem
}) {
  const [collapsedItems, setCollapsedItems] = useState({});
  const [visibleGroups, setVisibleGroups] = useState({});

  const toggleItem = id => setCollapsedItems(prev => ({
    ...prev,
    [id]: !prev[id]
  }));

  const toggleGroup = key => setVisibleGroups(prev => ({
    ...prev,
    [key]: !prev[key]
  }));

  const activeId = activeItem?.id || activeItem?.resourceId;

  return (
    <Box
      borderInlineEndWidth="025"
      borderColor="border"
      background="bg-surface"
      paddingBlockStart="400"
      paddingBlockEnd="400"
      overflowY="auto"
      minHeight="0"
    >
      <BlockStack gap="0">
        {SIDEBAR_GROUPS.map(group => {
          const items = group.getItems(localeData);
          if (!items || items.length === 0) return null;

          const isVisible = visibleGroups[group.key] !== false;
          const groupBg = TONE_TO_BG[group.tone] || TONE_TO_BG.info;

          return (
            <Box key={group.key}>
              {/* Group Header - clickable */}
              <Box
                background={groupBg}
                paddingBlockStart="150"
                paddingBlockEnd="150"
                paddingInlineStart="400"
                paddingInlineEnd="400"
                borderBlockEndWidth="025"
                borderColor="border"
                as="button"
                onClick={() => toggleGroup(group.key)}
                width="100%"
              >
                <InlineStack blockAlign="center" align="space-between">
                  <Text as="p" variant="bodySm" fontWeight="semibold" tone={group.tone}>
                    {group.title}
                  </Text>
                  <Icon
                    source={isVisible ? ChevronDownIcon : ChevronRightIcon}
                    tone={group.tone}
                  />
                </InlineStack>
              </Box>

              {isVisible && (
                <BlockStack gap="0">
                  {items.map(item => (
                    <SidebarItem
                      key={item.id}
                      item={item}
                      groupTitle={group.title}
                      activeId={activeId}
                      selectedSection={selectedSection}
                      translatedCount={translatedCount}
                      translationPercent={translationPercent}
                      sourceAssetsLength={sourceAssets?.length || 0}
                      sectionGroups={sectionGroups}
                      collapsedItems={collapsedItems}
                      toggleItem={toggleItem}
                      onSelectGlobalItem={onSelectGlobalItem}
                      onSelectSection={onSelectSection}
                      setCollapsedItems={setCollapsedItems}
                    />
                  ))}
                </BlockStack>
              )}
            </Box>
          );
        })}
      </BlockStack>
    </Box>
  );
}
