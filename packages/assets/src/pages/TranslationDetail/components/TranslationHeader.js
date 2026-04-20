import React from 'react';
import { Box, InlineStack, Button, Text } from '@shopify/polaris';
import { ChevronLeftIcon } from '@shopify/polaris-icons';

import { useTranslationDetail } from '../context/TranslationDetailContext';

const TranslationHeader = () => {
  const { onBack } = useTranslationDetail();
  return (
    <Box
      padding="400"
      borderBlockEndWidth="025"
      borderColor="border"
      background="bg-surface"
    >
      <InlineStack blockAlign="center" wrap={false} align="space-between">
        <InlineStack gap="300" blockAlign="center">
          <Button
            variant="plain"
            icon={ChevronLeftIcon}
            onClick={onBack}
            accessibilityLabel="Back"
          />
          <Text as="h1" variant="headingLg" fontWeight="bold">
            Translation details
          </Text>
        </InlineStack>
      </InlineStack>
    </Box>
  );
};

export default TranslationHeader;
