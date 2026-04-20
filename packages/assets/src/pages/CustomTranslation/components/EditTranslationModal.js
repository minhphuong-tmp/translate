import React from 'react';
import { Modal, BlockStack, Text, TextField, InlineStack, Banner } from '@shopify/polaris';

export default function EditTranslationModal({
  editingItem,
  activeLocales,
  editValues,
  setEditValues,
  onSave,
  onClose,
  saving
}) {
  if (!editingItem) {
    return null;
  }

  return (
    <Modal
      open={!!editingItem}
      onClose={onClose}
      title={`Edit translations - "${editingItem.originalText}"`}
      accessibilityLabel="Edit translations modal"
      primaryAction={{
        content: 'Save translations',
        onAction: onSave,
        loading: saving
      }}
      secondaryActions={[{ content: 'Cancel', onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="400">
          <Text as="p" tone="subdued">
            Provide or edit custom translations for all available locales below.
          </Text>
          <BlockStack gap="300">
            {activeLocales.map(lang => (
              <TextField
                key={lang.locale}
                label={
                  <InlineStack gap="100" blockAlign="center">
                    <Text as="span" fontWeight="medium">
                      {lang.name}
                    </Text>
                  </InlineStack>
                }
                value={editValues[lang.locale] || ''}
                onChange={val => setEditValues(prev => ({ ...prev, [lang.locale]: val }))}
                placeholder={`Translation for ${lang.name}...`}
                autoComplete="off"
              />
            ))}
            {activeLocales.length === 0 && (
              <Banner tone="warning">
                No active locales found. Please enable locales in Settings first.
              </Banner>
            )}
          </BlockStack>
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
