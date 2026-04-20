import React from 'react';
import { Card, IndexTable, Text, Button, Spinner, InlineGrid, Box, InlineStack, Scrollable } from '@shopify/polaris';
import { ChevronRightIcon } from '@shopify/polaris-icons';
import SectionHeader from './SectionHeader';
import LocaleHeader from './LocaleHeader';

export default function SubcategoryBlock({
  icon,
  title,
  tone,
  infoLabel,
  totalAssets,
  awaiting,
  rows,
  isLoading = false,
  localePercent,
  localeLabel,
  localeCode,
  reloadingItemId,
  onSelectItem
}) {
  const handleSelectRow = row => {
    if (!onSelectItem) return;
    if (row.id === reloadingItemId) return;
    onSelectItem(row);
  };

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
        {/* Left: LocaleHeader — fixed width, border right */}
        <Box
          paddingBlockStart="300"
          paddingBlockEnd="300"
          paddingInlineStart="400"
          paddingInlineEnd="300"
          borderInlineEndWidth="025"
          borderColor="border"
        >
          <LocaleHeader percent={localePercent} label={localeLabel} locale={localeCode} />
        </Box>

        {/* Right: subcategory data */}
        <Box padding="0">
          {isLoading ? (
            <Box padding="500">
              <InlineStack align="center" blockAlign="center" gap="200">
                <Spinner size="small" accessibilityLabel={`${title} loading`} />
                <Text as="span" tone="subdued">Loading assets...</Text>
              </InlineStack>
            </Box>
          ) : rows.length === 0 ? (
            <Box padding="500">
              <Text as="p" tone="subdued" alignment="center">No assets found</Text>
            </Box>
          ) : (
            <IndexTable
              condensed={false}
              resourceName={{ singular: 'subcategory', plural: 'subcategories' }}
              itemCount={rows.length}
              selectable={false}
              headings={[
                { title: 'Subcategory', id: 'subcategory' },
                { title: 'Assets', id: 'assets' },
                { title: 'Awaiting', id: 'awaiting' },
                { title: '', id: 'action', alignment: 'end' }
              ]}
            >
              {rows.map((row, index) => (
                <IndexTable.Row
                  id={row.id || String(index)}
                  key={row.id || String(index)}
                  position={index}
                  onClick={() => handleSelectRow(row)}
                >
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" fontWeight="medium">
                      {row.subcategory}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" tone="subdued">
                      {row.assets}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" tone={row.awaiting > 0 ? 'caution' : 'subdued'}>
                      {row.awaiting}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell alignment="end">
                    <InlineStack align="end">
                      {row.id === reloadingItemId ? (
                        <Spinner size="small" />
                      ) : (
                        <Button
                          variant="plain"
                          icon={ChevronRightIcon}
                          onClick={(event) => {
                            event?.stopPropagation?.();
                            handleSelectRow(row);
                          }}
                          accessibilityLabel={`View ${row.subcategory}`}
                        />
                      )}
                    </InlineStack>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Box>
      </InlineGrid>
    </Card>
  );
}
