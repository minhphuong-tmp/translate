import React from 'react';
import { Card, BlockStack, InlineStack, Text, Button, TextField, Badge, Banner, Box, InlineGrid } from '@shopify/polaris';
import { PlusIcon } from '@shopify/polaris-icons';

export default function CustomTranslationHeader({
  totalCount,
  inputValue,
  onInputChange,
  onAdd,
  creating
}) {
  return (
    <>
      <Banner tone="info">
        Add original text from third-party apps here. Our system will translate it into all your published locales, and seamlessly replace the original text on your storefront.
      </Banner>

      <Card padding="0">
        <Box padding="400">
          <InlineStack blockAlign="center" wrap={false} align="space-between">
            <BlockStack gap="100">
              <Text as="h2" variant="headingMd">
                App Text Dictionary
              </Text>
              <Text as="p" tone="subdued" variant="bodySm">
                Original text from third-party apps
              </Text>
            </BlockStack>
            <Badge tone="attention">{totalCount}</Badge>
          </InlineStack>

          <Box paddingBlockStart="400">
            <InlineGrid columns={['1fr', 'auto']} gap="200" alignItems="end">
              <TextField
                label="Add original text"
                labelHidden
                placeholder="e.g. Write a review"
                value={inputValue}
                onChange={onInputChange}
                autoComplete="off"
                onKeyDown={e => {
                  if (e.key === 'Enter') onAdd();
                }}
                disabled={creating}
              />
              <Button
                icon={PlusIcon}
                variant="primary"
                onClick={onAdd}
                disabled={!inputValue.trim()}
                loading={creating}
              >
                Add Text
              </Button>
            </InlineGrid>
          </Box>
        </Box>
      </Card>
    </>
  );
}
