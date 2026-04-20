import React from 'react';
import { Card, InlineStack, Text, Button, Badge, Box, IndexTable } from '@shopify/polaris';
import { DeleteIcon, EditIcon, LanguageTranslateIcon } from '@shopify/polaris-icons';

export default function CustomTranslationTable({
  items,
  activeLocales,
  selectedResources,
  allResourcesSelected,
  handleSelectionChange,
  onBulkTranslate,
  onBulkDelete,
  onEdit,
  onDelete,
  loadingData,
  isTranslating,
  deleting
}) {
  const promotedBulkActions = [
    {
      content: 'Translate',
      onAction: onBulkTranslate,
      disabled: isTranslating,
      icon: LanguageTranslateIcon
    },
    {
      content: 'Delete',
      onAction: onBulkDelete,
      destructive: true,
      disabled: deleting,
      icon: DeleteIcon
    }
  ];

  return (
    <Card padding="0">
      <IndexTable
        resourceName={{ singular: 'text', plural: 'texts' }}
        itemCount={items.length}
        selectedItemsCount={allResourcesSelected ? 'All' : selectedResources.length}
        onSelectionChange={handleSelectionChange}
        promotedBulkActions={promotedBulkActions}
        headings={[
          { title: 'Original Text' },
          { title: 'Status', alignment: 'center' },
          { title: 'Locales', alignment: 'center' },
          { title: 'Actions', alignment: 'center' }
        ]}
        loading={loadingData || isTranslating || deleting}
      >
        {items.map((item, index) => {
          const isAllTranslated = activeLocales.length > 0 && activeLocales.every(
            locale => item.translations && item.translations[locale.locale]
          );

          return (
            <IndexTable.Row
              id={item.id}
              key={item.id}
              selected={selectedResources.includes(item.id)}
              position={index}
            >
              <IndexTable.Cell>
                <Box paddingInlineEnd="400" minWidth="200px" maxWidth="450px">
                  <Text as="span" variant="bodyMd" fontWeight="semibold" breakWord>
                    {item.originalText}
                  </Text>
                </Box>
              </IndexTable.Cell>

              <IndexTable.Cell>
                <Box minWidth="150px">
                  <InlineStack align="center">
                    <Badge tone={isAllTranslated ? 'success' : 'warning'}>
                      {isAllTranslated ? 'Translated' : 'Needs Translation'}
                    </Badge>
                  </InlineStack>
                </Box>
              </IndexTable.Cell>

              <IndexTable.Cell>
                <Box minWidth="200px">
                  <InlineStack align="center" gap="100" wrap>
                    {activeLocales.map(lang => (
                      <Badge key={lang.locale} tone="info">
                        {lang.name}
                      </Badge>
                    ))}
                    {activeLocales.length === 0 && (
                      <Text as="span" tone="subdued" variant="bodySm">No active locales</Text>
                    )}
                  </InlineStack>
                </Box>
              </IndexTable.Cell>

              <IndexTable.Cell>
                <Box minWidth="100px">
                  <InlineStack align="center" gap="100">
                    <Button
                      size="slim"
                      variant="plain"
                      icon={EditIcon}
                      accessibilityLabel="Edit translations"
                      onClick={() => onEdit(item)}
                    />
                    <Button
                      size="slim"
                      variant="plain"
                      icon={DeleteIcon}
                      tone="critical"
                      accessibilityLabel="Delete"
                      onClick={() => onDelete(item.id)}
                      loading={deleting}
                    />
                  </InlineStack>
                </Box>
              </IndexTable.Cell>
            </IndexTable.Row>
          );
        })}
      </IndexTable>
    </Card>
  );
}
