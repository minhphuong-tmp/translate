import React from 'react';
import { InlineStack, BlockStack, Text, Icon, Box } from '@shopify/polaris';
import { InfoIcon } from '@shopify/polaris-icons';

const TONE_TO_BG = {
  info: 'bg-surface-info',
  success: 'bg-surface-success',
  warning: 'bg-surface-warning',
  magic: 'bg-surface-magic',
  brand: 'bg-surface-brand'
};

const TONE_TO_ICON_TONE = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  magic: 'magic',
  brand: 'base'
};

export default function SectionHeader({ icon, title, tone = 'info', infoLabel, totalAssets, awaiting }) {
  const bg = TONE_TO_BG[tone] || TONE_TO_BG.brand;
  const iconTone = TONE_TO_ICON_TONE[tone] || 'base';

  return (
    <Box
      background={bg}
      padding="300"
      paddingInlineStart="400"
      paddingInlineEnd="400"
      borderBlockEndWidth="025"
      borderColor="border-secondary"
    >
      <Box color={iconTone === 'base' ? 'text' : `text-${iconTone}`}>
        <InlineStack blockAlign="center" wrap={false} align="space-between">
          <InlineStack gap="300" blockAlign="center">
            <Box>
              <Icon source={icon} tone={iconTone} />
            </Box>
            <BlockStack gap="050">
              <InlineStack gap="100" blockAlign="center">
                <Text variant="headingMd" as="h3">
                  {title}
                </Text>
                <Box>
                  <Icon source={InfoIcon} tone={iconTone} />
                </Box>
              </InlineStack>
              <Text variant="bodySm" as="span">
                {infoLabel ? `${infoLabel}, ` : ''}Total assets: {totalAssets}, Awaiting: {awaiting}
              </Text>
            </BlockStack>
          </InlineStack>
        </InlineStack>
      </Box>
    </Box>
  );
}
