import React, { useState, useCallback, useMemo } from 'react';
import {
  Banner, Card, BlockStack, InlineStack,
  Text, Badge, Select, IndexTable, Box,
  Button, Popover, ActionList, Thumbnail,
  Modal
} from '@shopify/polaris';
import { UploadIcon, ChevronDownIcon } from '@shopify/polaris-icons';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import useEditApi from '@assets/hooks/api/useEditApi';
import useDeleteApi from '@assets/hooks/api/useDeleteApi';
import { AVAILABLE_LOCALES } from '@assets/const/locales';
import useInput from '@assets/hooks/form/useInput';
import TranslationRow from './TranslationRow';
import { buildFlagImg } from '@assets/helpers/utils/buildFlagImg';

export default function TranslationOverview({
  overviewData,
  setOverviewData,
  onSelectLocale,
  activeLocale,
  onRefresh
}) {
  const [input, handleInputChange] = useInput({ locale: '' });
  const [popoverActive, setPopoverActive] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [targetActionLocale, setTargetActionLocale] = useState(null);

  const togglePopoverActive = useCallback(() => {
    setPopoverActive(active => !active)
  }, []);

  const openAddModal = useCallback(() => {
    handleInputChange('locale', '');
    setIsAddModalOpen(true);
  }, [handleInputChange]);

  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    handleInputChange('locale', '');
  }, [handleInputChange]);

  const { creating: addingLocale, handleCreate: handleAddLocale } = useCreateApi({
    url: '/locales',
    fullResp: true,
    successCallback: () => {
      if (onRefresh) onRefresh();
      handleInputChange('locale', '');
    }
  });

  const { editing: updatingLocale, handleEdit: handleUpdateLocaleStatus } = useEditApi({
    url: '/locales',
    fullResp: true,
    successMsg: 'Locale status updated',
    errorMsg: 'Failed to update locale status'
  });

  const { deleting: deletingLocale, handleDelete: handleRemoveLocale } = useDeleteApi({
    url: '/locales',
    fullResp: true
  });

  const handleConfirmAddLocale = async () => {
    if (!input.locale) return;
    const res = await handleAddLocale({ locale: input.locale });
    if (res?.success) {
      closeAddModal();
    }
  };

  const handleDeleteLocale = async (localeCode) => {
    setTargetActionLocale(localeCode);
    const res = await handleRemoveLocale({ id: localeCode });
    if (res?.success && setOverviewData) {
      setOverviewData(prev => ({
        ...prev,
        locales: prev.locales.filter(shopLocale => shopLocale.locale !== localeCode)
      }));
    }
    setTargetActionLocale(null);
  };

  const handleTogglePublish = async (locale, currentPublished) => {
    setTargetActionLocale(locale);
    const newPublished = !currentPublished;
    const res = await handleUpdateLocaleStatus({ published: newPublished }, true, locale);

    if (res?.success && setOverviewData) {
      setOverviewData(prev => {
        const newLocales = prev.locales.map(shopLocale => {
          if (shopLocale.locale === locale) {
            return {
              ...shopLocale,
              published: newPublished,
              isStatsLoading: true
            };
          }
          return shopLocale;
        });

        return {
          ...prev,
          locales: newLocales
        };
      });
    }
    setTargetActionLocale(null);
  };

  const currentLocale = overviewData.locales.find(locale => locale.locale === activeLocale) || overviewData.locales[0];

  return (
    <BlockStack gap="400">
      <Card padding="0">
        <Box padding="400" borderBlockEndWidth="025" borderColor="border-secondary">
          {/* --- TOP HEADER BAR --- */}
          <InlineStack align="space-between" blockAlign="center">

            {/* 1. Title & Count Badge */}
            <InlineStack gap="200" blockAlign="center">
              <Text variant="headingMd" as="h2">
                Languages
              </Text>
              <Badge tone="info-tertiary">{overviewData.locales.length}</Badge>
            </InlineStack>

            {/* 2. Top Right Actions (Switcher, Add, Publish) */}
            <InlineStack gap="200" blockAlign="center">
              {/* 2A. Language Switcher Dropdown */}
              <Text variant="bodyMd" tone="subdued">
                Choose language
              </Text>
              <Popover
                active={popoverActive}
                activator={
                  <Button
                    onClick={togglePopoverActive}
                    icon={ChevronDownIcon}
                    iconPosition="right"
                  >
                    <InlineStack gap="200" blockAlign="center">
                      {buildFlagImg({ locale: currentLocale?.locale, altText: 'Flag' })}
                      <Text as="span">{currentLocale?.name || 'Select Language'}</Text>
                    </InlineStack>
                  </Button>
                }
                onClose={togglePopoverActive}
                autofocusTarget="first-node"
              >
                <ActionList
                  items={overviewData.locales.map(locale => ({
                    content: locale.name,
                    prefix: buildFlagImg({
                      locale: locale.locale,
                      altText: locale.name
                    }),
                    onAction: () => {
                      onSelectLocale(locale.locale);
                      setPopoverActive(false);
                    },
                    active: activeLocale === locale.locale,
                  }))}
                />
              </Popover>

              {/* 2B. Add Language Trigger & Modal */}
              <Box>
                <Button onClick={openAddModal}>Add Language</Button>
                <Modal
                  open={isAddModalOpen}
                  onClose={closeAddModal}
                  title="Add Language"
                  accessibilityLabel="Add Language Modal"
                  primaryAction={{
                    content: 'Add',
                    onAction: handleConfirmAddLocale,
                    loading: addingLocale,
                    disabled: !input.locale
                  }}
                  secondaryActions={[
                    {
                      content: 'Cancel',
                      onAction: closeAddModal,
                    },
                  ]}
                >
                  <Modal.Section>
                    <BlockStack gap="400">
                      <Select
                        label="Choose secondary language"
                        options={[
                          { label: 'Select a language...', value: '', disabled: true },
                          ...AVAILABLE_LOCALES.filter(
                            availableLocale => !overviewData.locales.some(
                              shopLocale => shopLocale.locale === availableLocale.value
                            )
                          )
                        ]}
                        value={input.locale}
                        onChange={val => handleInputChange('locale', val)}
                      />
                      <Text as="p" tone="subdued">
                        After adding, you can start translating your store content into this language.
                      </Text>
                    </BlockStack>
                  </Modal.Section>
                </Modal>
              </Box>

              {/* 2C. Bulk Publish Button */}
              <Button variant="primary" icon={UploadIcon}>
                Publish All Translations
              </Button>
            </InlineStack>
          </InlineStack>
        </Box>

        {/* --- MAIN DATA TABLE: Languages List --- */}
        <IndexTable
          resourceName={{ singular: 'language', plural: 'languages' }}
          itemCount={overviewData.locales.length}
          selectable={false}
          headings={[
            { title: 'Language' },
            { title: 'Status', alignment: 'center' },
            { title: 'Progress' },
            { title: 'Actions', alignment: 'center' }
          ]}
        >
          {overviewData.locales.map((localeObj, index) => (
            <TranslationRow
              key={localeObj.locale}
              localeObj={localeObj}
              index={index}
              activeLocale={activeLocale}
              onEdit={onSelectLocale}
              onTogglePublish={handleTogglePublish}
              onRemove={handleDeleteLocale}
              isUpdating={updatingLocale && targetActionLocale === localeObj.locale}
              isDeleting={deletingLocale && targetActionLocale === localeObj.locale}
            />
          ))}
        </IndexTable>
      </Card>
    </BlockStack>
  );
}
