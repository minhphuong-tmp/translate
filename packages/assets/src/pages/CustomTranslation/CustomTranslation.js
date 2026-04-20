import React, { useState } from 'react';
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Button,
  TextField,
  Badge,
  Banner,
  Modal,
  Box,
  IndexTable,
  InlineGrid,
  useIndexResourceState
} from '@shopify/polaris';
import { DeleteIcon, PlusIcon, EditIcon, LanguageTranslateIcon } from '@shopify/polaris-icons';
import CustomTranslationSkeleton from './CustomTranslationSkeleton';

import useFetchApi from '@assets/hooks/api/useFetchApi';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import useEditApi from '@assets/hooks/api/useEditApi';
import useDeleteApi from '@assets/hooks/api/useDeleteApi';
import { useShopLocales } from '@assets/hooks/api/useShopLocales';
import { api } from '@assets/helpers';
import { useStore } from '@assets/reducers/storeReducer';
import { setToast } from '@assets/actions/storeActions';

export default function CustomTranslation() {
  const { dispatch } = useStore();

  // Locales
  const { locales: localesData } = useShopLocales({ autoFetch: true });
  const locales = localesData?.locales || [];
  const activeLocales = locales.filter(locale => locale.published);

  // App Text Data
  const { data: untranslated, loading: loadingData, fetched: fetchedData, fetchApi: refetchData } = useFetchApi({
    url: '/custom-translations',
    defaultData: [],
    initLoad: true
  });
  const [newUntranslatedText, setNewUntranslatedText] = useState('');

  const { creating, handleCreate } = useCreateApi({
    url: '/custom-translations',
    successMsg: 'Added custom translation',
    successCallback: () => refetchData()
  });

  const { deleting, handleDelete } = useDeleteApi({
    url: '/custom-translations',
    successCallback: () => refetchData()
  });

  const { editing: saving, handleEdit: editApi } = useEditApi({
    url: '/custom-translations',
    successMsg: 'Saved translations successfully',
    successCallback: () => {
      refetchData();
      setEditingItem(null);
    }
  });

  const [editingItem, setEditingItem] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [isTranslating, setIsTranslating] = useState(false);

  // Selection state for IndexTable
  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } = useIndexResourceState(untranslated);

  const handleBulkDelete = async () => {
    if (selectedResources.length === 0) return;
    try {
      const promises = selectedResources.map(id => handleDelete({ id }));
      await Promise.all(promises);
      setToast(dispatch, `Deleted ${selectedResources.length} items successfully`);
      clearSelection();
      refetchData();
    } catch (e) {
      setToast(dispatch, 'Failed to delete custom translations', true);
    }
  };

  const handleAddUntranslated = async () => {
    const originalText = newUntranslatedText.trim();
    if (!originalText) return;
    const input = {
      originalText: originalText,
      translations: {},
      status: 'active'
    };
    const success = await handleCreate(input);
    if (success) {
      setNewUntranslatedText('');
    }
  };



  if (loadingData && !fetchedData) return <CustomTranslationSkeleton />;

  const handleSingleDelete = async id => {
    try {
      await handleDelete({ id });
      setToast(dispatch, 'Deleted item successfully');
      refetchData();
    } catch (e) {
      setToast(dispatch, 'Failed to delete custom translation', true);
    }
  };

  // Edit Handlers
  const openEdit = item => {
    setEditingItem(item);
    setEditValues({ ...item.translations });
  };

  const handleSaveEdit = async () => {
    await editApi({ ...editingItem, translations: editValues }, true, editingItem.id);
  };

  const handleBulkTranslate = async () => {
    if (activeLocales.length === 0) {
      setToast(dispatch, 'No active locales found to translate', true);
      return;
    }

    setIsTranslating(true);
    let translatedCount = 0;

    try {
      // Find the specific items selected
      const itemsToTranslate = untranslated.filter(item => selectedResources.includes(item.id));

      // We will loop across locales, sending a bulk POST payload per locale
      for (const locale of activeLocales) {
        const targets = itemsToTranslate.filter(item => {
          const currentTranslation = item.translations?.[locale.locale];
          const isMissing = !currentTranslation;
          const isInvalid = currentTranslation === '[object Object]' || typeof currentTranslation !== 'string';

          return isMissing || isInvalid;
        });

        if (targets.length === 0) continue;

        const res = await api('/custom-translations/autotranslate', {
          method: 'POST',
          body: {
            items: targets.map(item => ({ id: item.id, text: item.originalText })),
            resourceType: 'CUSTOM_TRANSLATIONS',
            sourceLocale: 'en',
            locale: locale.locale
          }
        });

        if (res.success && res.results) {
          res.results.forEach(result => {
            if (result.translation) {
              const originalItem = itemsToTranslate.find(item => item.id === result.id);
              if (originalItem) {
                if (!originalItem.newTranslations) {
                  originalItem.newTranslations = { ...originalItem.translations };
                }
                originalItem.newTranslations[locale.locale] = result.translation;
                originalItem.hasChanges = true;
              }
            }
          });
        }
      }

      // 2. Save modifications
      const changedItems = itemsToTranslate.filter(item => item.hasChanges);
      const saveActions = changedItems.map(async item => {
        const res = await api(`/custom-translations/${item.id}`, {
          method: 'PUT',
          body: { ...item, translations: item.newTranslations }
        });
        if (res.success) {
          translatedCount++;
        }
      });

      await Promise.all(saveActions);

      if (translatedCount > 0) {
        setToast(dispatch, `Successfully translated changes for ${translatedCount} items`);
        refetchData();
      } else {
        setToast(dispatch, 'Selected items are already translated or were skipped');
      }
      clearSelection();
    } catch (e) {
      console.error(e);
      setToast(dispatch, 'Translate failed', true);
    } finally {
      setIsTranslating(false);
    }
  };

  const promotedBulkActions = [
    {
      content: 'Translate',
      onAction: handleBulkTranslate,
      disabled: isTranslating,
      icon: LanguageTranslateIcon
    },
    {
      content: 'Delete',
      onAction: handleBulkDelete,
      destructive: true,
      disabled: deleting,
      icon: DeleteIcon
    }
  ];

  return (
    <Page
      title="Third-Party App Translation"
      subtitle="Manually translate text from third-party apps that cannot be detected automatically."
    >
      <BlockStack gap="500">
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
              <Badge tone="attention">{untranslated.length}</Badge>
            </InlineStack>

            <Box paddingBlockStart="400">
              <InlineGrid columns={['1fr', 'auto']} gap="200" alignItems="end">
                <TextField
                  label="Add original text"
                  labelHidden
                  placeholder="e.g. Write a review"
                  value={newUntranslatedText}
                  onChange={setNewUntranslatedText}
                  autoComplete="off"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAddUntranslated();
                  }}
                  disabled={creating}
                />
                <Button
                  icon={PlusIcon}
                  variant="primary"
                  onClick={handleAddUntranslated}
                  disabled={!newUntranslatedText.trim()}
                  loading={creating}
                >
                  Add Text
                </Button>
              </InlineGrid>
            </Box>
          </Box>

          <IndexTable
            resourceName={{ singular: 'text', plural: 'texts' }}
            itemCount={untranslated.length}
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
            {untranslated.map((item, index) => {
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
                          onClick={() => openEdit(item)}
                        />
                        <Button
                          size="slim"
                          variant="plain"
                          icon={DeleteIcon}
                          tone="critical"
                          accessibilityLabel="Delete"
                          onClick={() => handleSingleDelete(item.id)}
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
      </BlockStack>

      {/* Edit Translations Modal */}
      {editingItem && (
        <Modal
          open={!!editingItem}
          onClose={() => setEditingItem(null)}
          title={`Edit translations — "${editingItem.originalText}"`}
          accessibilityLabel="Edit translations modal"
          primaryAction={{
            content: 'Save translations',
            onAction: handleSaveEdit,
            loading: saving
          }}
          secondaryActions={[{ content: 'Cancel', onAction: () => setEditingItem(null) }]}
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
      )}

    </Page>
  );
}
