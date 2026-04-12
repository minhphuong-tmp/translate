import React from 'react';
import { InlineStack, BlockStack, Text, Button, Icon, Box } from '@shopify/polaris';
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

/**
 * Renders a header section with an icon, title, and statistical info.
 * 
 * @param {Object} props
 * @param {string|Function} props.icon - The Polaris icon source to display.
 * @param {string} props.title - The main heading title.
 * @param {'info'|'success'|'warning'|'magic'|'brand'} [props.tone='info'] - The visual tone which dictates background and icon colors.
 * @param {string} [props.infoLabel] - Optional text label to display before statistics.
 * @param {number} props.totalAssets - Total number of translatable assets.
 * @param {number} props.awaiting - Number of assets awaiting translation.
 * @returns {React.ReactElement}
 */
export default function SectionHeader({
  icon,
  title,
  tone = 'info',
  infoLabel,
  totalAssets,
  awaiting
}) {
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
          <Button size="slim" variant="primary">
            Translate All
          </Button>
        </InlineStack>
      </Box>
    </Box>
  );
}
