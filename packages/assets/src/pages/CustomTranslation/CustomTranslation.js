import React, { useState } from 'react';
import {
  Page,
  BlockStack,
  useIndexResourceState
} from '@shopify/polaris';
import CustomTranslationSkeleton from './CustomTranslationSkeleton';
import CustomTranslationHeader from './components/CustomTranslationHeader';
import CustomTranslationTable from './components/CustomTranslationTable';
import EditTranslationModal from './components/EditTranslationModal';

import useFetchApi from '@assets/hooks/api/useFetchApi';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import useEditApi from '@assets/hooks/api/useEditApi';
import useDeleteApi from '@assets/hooks/api/useDeleteApi';
import { useShopLocales } from '@assets/hooks/api/useShopLocales';
import { api } from '@assets/helpers';
import { useStore } from '@assets/reducers/storeReducer';
import { setToast } from '@assets/actions/storeActions';

const AUTO_TRANSLATE_BATCH_SIZE = 5;

async function runInBatches(items, batchSize, worker) {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(worker));
  }
}

export default function CustomTranslation() {
  const { dispatch } = useStore();

  const { locales: localesData } = useShopLocales({ autoFetch: true });
  const locales = localesData?.locales || [];
  const activeLocales = locales.filter(locale => locale.published);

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
      originalText,
      translations: {},
      status: 'active'
    };

    const success = await handleCreate(input);
    if (success) {
      setNewUntranslatedText('');
    }
  };

  const handleSingleDelete = async id => {
    try {
      await handleDelete({ id });
      setToast(dispatch, 'Deleted item successfully');
      refetchData();
    } catch (e) {
      setToast(dispatch, 'Failed to delete custom translation', true);
    }
  };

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
      const itemsToTranslate = untranslated.filter(item => selectedResources.includes(item.id));
      const pendingTranslationsByItem = {};

      const localeJobs = activeLocales
        .map(localeInfo => {
          const targets = itemsToTranslate.filter(item => {
            const currentTranslation = item.translations?.[localeInfo.locale];
            const isMissing = !currentTranslation;
            const isInvalid = currentTranslation === '[object Object]' || typeof currentTranslation !== 'string';

            return isMissing || isInvalid;
          });

          return {
            locale: localeInfo.locale,
            targets
          };
        })
        .filter(job => job.targets.length > 0);

      await runInBatches(localeJobs, AUTO_TRANSLATE_BATCH_SIZE, async ({ locale, targets }) => {
        const res = await api('/custom-translations/autotranslate', {
          method: 'POST',
          body: {
            items: targets.map(item => ({ id: item.id, text: item.originalText })),
            resourceType: 'CUSTOM_TRANSLATIONS',
            sourceLocale: 'en',
            locale
          }
        });

        if (!res.success || !res.results) {
          return;
        }

        res.results.forEach(result => {
          if (!result.translation) return;

          const originalItem = itemsToTranslate.find(item => item.id === result.id);
          if (!originalItem) return;

          const currentTranslations = pendingTranslationsByItem[result.id] || { ...(originalItem.translations || {}) };
          pendingTranslationsByItem[result.id] = {
            ...currentTranslations,
            [locale]: result.translation
          };
        });
      });

      const changedItems = itemsToTranslate.filter(item => pendingTranslationsByItem[item.id]);

      await runInBatches(changedItems, AUTO_TRANSLATE_BATCH_SIZE, async item => {
        const res = await api(`/custom-translations/${item.id}`, {
          method: 'PUT',
          body: { ...item, translations: pendingTranslationsByItem[item.id] }
        });

        if (res.success) {
          translatedCount += 1;
        }
      });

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

  if (loadingData && !fetchedData) return <CustomTranslationSkeleton />;

  return (
    <Page
      title="Third-Party App Translation"
      subtitle="Manually translate text from third-party apps that cannot be detected automatically."
    >
      <BlockStack gap="500">
        <CustomTranslationHeader
          totalCount={untranslated.length}
          inputValue={newUntranslatedText}
          onInputChange={setNewUntranslatedText}
          onAdd={handleAddUntranslated}
          creating={creating}
        />

        <CustomTranslationTable
          items={untranslated}
          activeLocales={activeLocales}
          selectedResources={selectedResources}
          allResourcesSelected={allResourcesSelected}
          handleSelectionChange={handleSelectionChange}
          onBulkTranslate={handleBulkTranslate}
          onBulkDelete={handleBulkDelete}
          onEdit={openEdit}
          onDelete={handleSingleDelete}
          loadingData={loadingData}
          isTranslating={isTranslating}
          deleting={deleting}
        />
      </BlockStack>

      <EditTranslationModal
        editingItem={editingItem}
        activeLocales={activeLocales}
        editValues={editValues}
        setEditValues={setEditValues}
        onSave={handleSaveEdit}
        onClose={() => setEditingItem(null)}
        saving={saving}
      />

    </Page>
  );
}
