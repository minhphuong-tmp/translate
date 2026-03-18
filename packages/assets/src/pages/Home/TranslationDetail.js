import React, { useState } from 'react';
import {
  Card,
  BlockStack,
  InlineStack,
  Text,
  Button,
  TextField,
  IndexTable,
  Badge,
  Tabs,
  Divider,
  Icon,
  Box,
  Pagination,
  EmptySearchResult
} from '@shopify/polaris';
import { SearchIcon, LanguageTranslateIcon, ChevronLeftIcon, MenuHorizontalIcon } from '@shopify/polaris-icons';

const TABS = [
  { id: 'all', content: 'All assets' },
  { id: 'translated', content: 'Translated' },
  { id: 'not-translated', content: 'Not translated' },
];

export default function TranslationDetail({ item, targetLocale, onBack, onSaveSuccess }) {
  const [search, setSearch] = useState('');
  const [selectedTab, setSelectedTab] = useState(0);
  // targetLocale is now always passed correctly from Home.js locale selector
  const selectedLang = targetLocale;
  const [selected, setSelected] = useState([]);
  const [selectedContext, setSelectedContext] = useState(null); // null means "All"

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // Track user edits { [asset.id]: newTranslation }
  const [editedAssets, setEditedAssets] = useState({});
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);

  // Local copy of nodes so we can update immutably after save (never mutate props!)
  const [localNodes, setLocalNodes] = React.useState(() => item?.nodes || []);

  // Sync if parent passes a new item (e.g. after parent refetch)
  React.useEffect(() => {
    setLocalNodes(item?.nodes || []);
  }, [item]);

  const sourceAssets = localNodes;

  // Derived: List of unique contexts and their stats
  const contextGroups = React.useMemo(() => {
    const groups = {};
    sourceAssets.forEach(asset => {
      const ctx = asset.context || 'Unknown';
      if (!groups[ctx]) groups[ctx] = { name: ctx, total: 0, translated: 0 };
      groups[ctx].total++;
      if (asset.translation) groups[ctx].translated++;
    });
    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name));
  }, [sourceAssets]);

  const filterAssets = () => {
    let list = sourceAssets;

    // Filter by Sidebar Context
    if (selectedContext) {
      list = list.filter(a => a.context === selectedContext);
    }
    if (search) {
      list = list.filter(a =>
        a.original?.toLowerCase().includes(search.toLowerCase()) ||
        a.translation?.toLowerCase().includes(search.toLowerCase())
      );
    }
    if (selectedTab === 1) list = list.filter(a => !!a.translation);
    if (selectedTab === 2) list = list.filter(a => !a.translation);
    return list;
  };

  const assets = filterAssets();

  // Stats specifically for the selected view context (or "All")
  const totalTranslated = selectedContext
    ? contextGroups.find(c => c.name === selectedContext)?.translated || 0
    : sourceAssets.filter(a => !!a.translation).length;

  const totalAll = selectedContext
    ? contextGroups.find(c => c.name === selectedContext)?.total || 0
    : sourceAssets.length;

  const translationPercent = totalAll > 0 ? Math.round((totalTranslated / totalAll) * 100) : 0;

  // Global total translated for the entire subcategory
  const globalTranslated = sourceAssets.filter(a => !!a.translation).length;
  const globalPercent = sourceAssets.length > 0 ? Math.round((globalTranslated / sourceAssets.length) * 100) : 0;

  const handleSelectAll = (checked) => {
    setSelected(checked ? assets.map(a => a.id) : []);
  };

  const handleSelectRow = (id) => {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
    setSelected([]);
  }, [search, selectedTab, selectedContext]);

  // Pagination calculation
  const totalPages = Math.ceil(assets.length / itemsPerPage);
  const paginatedAssets = assets.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleSave = async () => {
    const editsToSave = Object.keys(editedAssets).map(id => {
      const asset = sourceAssets.find(a => a.id === id);
      return {
        resourceId: asset.resourceId,
        key: asset.key,
        value: editedAssets[id],
        translatableContentDigest: asset.digest
      };
    });

    if (editsToSave.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch('/api/translations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          locale: targetLocale || selectedLang,
          translations: editsToSave
        })
      });
      const data = await res.json();
      if (data.success) {
        shopify.toast.show('Translations saved successfully');

        // Immutably update localNodes — never mutate props directly
        const editMap = {};
        editsToSave.forEach(edit => {
          editMap[`${edit.resourceId}#${edit.key}`] = edit.value;
        });
        setLocalNodes(prev =>
          prev.map(asset =>
            editMap[asset.id] !== undefined
              ? { ...asset, translation: editMap[asset.id], translatedAt: 'Just now' }
              : asset
          )
        );

        setEditedAssets({});

        // Notify parent to refetch fresh data from Shopify in the background
        onSaveSuccess?.();
      } else {
        shopify.toast.show('Error saving translations', { isError: true });
        console.error('Save error:', data.errors);
      }
    } catch (e) {
      console.error(e);
      shopify.toast.show('Error saving translations', { isError: true });
    } finally {
      setSaving(false);
    }
  };

  const hasEdits = Object.keys(editedAssets).length > 0;

  const handleTranslate = async (assetsToTranslate) => {
    // assetsToTranslate: array of asset objects to translate.
    // If not provided, translate currently selected assets (or all visible if none selected)
    const targets = assetsToTranslate ||
      (selected.length > 0
        ? paginatedAssets.filter(a => selected.includes(a.id))
        : assets);

    if (targets.length === 0) {
      shopify.toast.show('No assets to translate');
      return;
    }

    setTranslating(true);
    try {
      const res = await fetch('/api/auto-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale: targetLocale,
          sourceLang: 'en',
          items: targets.map(a => ({ id: a.id, text: a.original || '' }))
        })
      });
      const data = await res.json();
      if (data.success) {
        const newEdits = {};
        data.results.forEach(r => {
          if (r.translation) newEdits[r.id] = r.translation;
        });
        setEditedAssets(prev => ({ ...prev, ...newEdits }));
        shopify.toast.show(`Translated ${data.results.filter(r => r.translation).length} items — review and save!`);
      } else {
        shopify.toast.show('AI translation failed: ' + (data.error || 'Unknown error'), { isError: true });
      }
    } catch (e) {
      console.error('[AutoTranslate]', e);
      shopify.toast.show('Network error during translation', { isError: true });
    } finally {
      setTranslating(false);
    }
  };

  const handleDeleteTranslation = () => {
    shopify.toast.show('Delete translation feature is coming soon!');
  };

  const itemLabel = item?.subcategory || item?.title || 'Detail';

  return (
    <BlockStack gap="0">
      {/* Page Header */}
      <div style={{
        padding: '16px 20px',
        borderBottom: '1px solid var(--p-color-border)',
        background: 'var(--p-color-bg-surface)'
      }}>
        <InlineStack blockAlign="center" wrap={false}>
          <InlineStack gap="300" blockAlign="center">
            <Button
              variant="plain"
              icon={ChevronLeftIcon}
              onClick={onBack}
              accessibilityLabel="Back"
            />
            <Text as="h1" variant="headingLg" fontWeight="bold">Translation details</Text>
          </InlineStack>
          <div style={{ flex: 1 }} />
          <InlineStack gap="200" blockAlign="center">
            <Button variant="secondary">View My Store</Button>
            {selectedLang && (
              <Badge tone="info">{selectedLang}</Badge>
            )}
          </InlineStack>
        </InlineStack>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar */}
        <div style={{
          width: 250,
          minWidth: 250,
          borderRight: '1px solid var(--p-color-border)',
          background: 'var(--p-color-bg-surface)',
          padding: '16px 0',
          overflowY: 'auto'
        }}>
          <div style={{ padding: '0 16px 12px' }}>
            <Text as="p" variant="bodySm" tone="subdued" fontWeight="semibold">
              {(item?.subcategory || item?.title || 'CONTENT').toUpperCase()}
            </Text>
          </div>

          <BlockStack gap="0">
            {/* "All" Item */}
            <div
              style={{
                padding: '10px 16px',
                background: selectedContext === null ? 'var(--p-color-bg-surface-selected)' : 'transparent',
                borderLeft: selectedContext === null ? '3px solid var(--p-color-border-interactive)' : '3px solid transparent',
                cursor: 'pointer'
              }}
              onClick={() => { setSelectedContext(null); setSelected([]); }}
            >
              <BlockStack gap="100">
                <InlineStack blockAlign="center">
                  <Text as="span" variant="bodySm" fontWeight={selectedContext === null ? "semibold" : "regular"}>
                    Translated: {globalPercent}% ({globalTranslated} / {sourceAssets.length})
                  </Text>
                </InlineStack>
                <div style={{ height: 4, background: 'var(--p-color-border)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${globalPercent}%`, background: 'var(--p-color-border-interactive)' }} />
                </div>
                <Text as="span" variant="bodySm" tone="subdued">All {itemLabel}</Text>
              </BlockStack>
            </div>

            {/* Context Groups */}
            {contextGroups.map(group => {
              const groupPercent = group.total > 0 ? Math.round((group.translated / group.total) * 100) : 0;
              const isSelected = selectedContext === group.name;
              return (
                <div
                  key={group.name}
                  style={{
                    padding: '10px 16px',
                    background: isSelected ? 'var(--p-color-bg-surface-selected)' : 'transparent',
                    borderLeft: isSelected ? '3px solid var(--p-color-border-interactive)' : '3px solid transparent',
                    cursor: 'pointer'
                  }}
                  onClick={() => { setSelectedContext(group.name); setSelected([]); }}
                >
                  <BlockStack gap="100">
                    <InlineStack blockAlign="center">
                      <Text as="span" variant="bodySm" fontWeight={isSelected ? "semibold" : "regular"}>
                        Translated: {groupPercent}% ({group.translated} / {group.total})
                      </Text>
                    </InlineStack>
                    <div style={{ height: 4, background: 'var(--p-color-border)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${groupPercent}%`, background: 'var(--p-color-border-interactive)' }} />
                    </div>
                    <Text as="span" variant="bodySm" tone="subdued">{group.name}</Text>
                  </BlockStack>
                </div>
              );
            })}
          </BlockStack>
        </div>

        {/* Main content */}
        <div style={{ flex: 1, minWidth: 0, overflow: 'auto' }}>
          {/* Breadcrumb + bulk actions */}
          <div style={{
            padding: '12px 20px',
            borderBottom: '1px solid var(--p-color-border)',
            background: 'var(--p-color-bg-surface)'
          }}>
            <InlineStack blockAlign="center" wrap={false}>
              <InlineStack gap="100" blockAlign="center">
                <Button variant="plain" onClick={onBack}>Asset Root</Button>
                <Text as="span" tone="subdued">›</Text>
                <Button variant="plain" onClick={onBack}>Store</Button>
                <Text as="span" tone="subdued">›</Text>

                {selectedContext ? (
                  <>
                    <Button variant="plain" onClick={() => setSelectedContext(null)}>{itemLabel}</Button>
                    <Text as="span" tone="subdued">›</Text>
                    <Text as="span">{selectedContext}</Text>
                  </>
                ) : (
                  <Text as="span">{itemLabel}</Text>
                )}

                <Text as="span" tone="subdued">({totalAll} assets)</Text>
              </InlineStack>
              <div style={{ flex: 1 }} />
              <InlineStack gap="200" blockAlign="center">
                <Button
                  variant="primary"
                  icon={LanguageTranslateIcon}
                  disabled={translating}
                  loading={translating}
                  onClick={() => handleTranslate()}
                >
                  {selected.length > 0 ? `Translate ${selected.length} selected` : `Translate All (${assets.length})`}
                </Button>
                <Button
                  variant="secondary"
                  tone="critical"
                  disabled={selected.length === 0}
                  onClick={handleDeleteTranslation}
                >
                  Bulk Delete Translation
                </Button>
                <div style={{ width: '1px', height: '24px', background: 'var(--p-color-border)', margin: '0 8px' }} />
                <Button
                  variant="primary"
                  tone="success"
                  disabled={!hasEdits}
                  loading={saving}
                  onClick={handleSave}
                >
                  Save Changes
                </Button>
              </InlineStack>
            </InlineStack>
          </div>

          {/* Selected info bar */}
          {selected.length > 0 && (
            <div style={{
              padding: '8px 20px',
              background: 'var(--p-color-bg-surface-info)',
              borderBottom: '1px solid var(--p-color-border)'
            }}>
              <InlineStack blockAlign="center">
                <Text as="span" variant="bodySm">
                  Selected: {selected.length} assets, {selected.length} words
                </Text>
                <div style={{ flex: 1 }} />
                <InlineStack gap="200">
                  <Button size="slim" variant="primary" icon={LanguageTranslateIcon} loading={translating} onClick={() => handleTranslate()}>Translate</Button>
                  <Button size="slim" variant="secondary" tone="critical" onClick={handleDeleteTranslation}>Delete Translations</Button>
                </InlineStack>
              </InlineStack>
            </div>
          )}

          {/* Search + Tabs */}
          <div style={{ background: 'var(--p-color-bg-surface)' }}>
            <InlineStack blockAlign="center" wrap={false}>
              <div style={{ padding: '12px 16px', flex: 1 }}>
                <TextField
                  value={search}
                  onChange={setSearch}
                  placeholder="Search by Keyword"
                  prefix={<Icon source={SearchIcon} />}
                  clearButton
                  onClearButtonClick={() => setSearch('')}
                  autoComplete="off"
                />
              </div>
              <div style={{ paddingRight: '16px' }}>
                <Pagination
                  hasPrevious={currentPage > 1}
                  onPrevious={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  hasNext={currentPage < totalPages}
                  onNext={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  label={`${currentPage} / ${totalPages === 0 ? 1 : totalPages}`}
                />
              </div>
            </InlineStack>
            <Tabs
              tabs={TABS}
              selected={selectedTab}
              onSelect={setSelectedTab}
            />
          </div>

          {/* Table */}
          <div className="TranslationDetailTable">
            <style>{`
              .TranslationDetailTable table {
                table-layout: fixed !important;
                width: 100% !important;
              }
              .TranslationDetailTable th:nth-child(1),
              .TranslationDetailTable td:nth-child(1) {
                width: 44px !important;
              }
              .TranslationDetailTable th:nth-child(2),
              .TranslationDetailTable td:nth-child(2) {
                width: 36% !important;
              }
              .TranslationDetailTable th:nth-child(3),
              .TranslationDetailTable td:nth-child(3) {
                width: 36% !important;
              }
              .TranslationDetailTable th:nth-child(4),
              .TranslationDetailTable td:nth-child(4) {
                width: 17% !important;
              }
              .TranslationDetailTable th:nth-child(5),
              .TranslationDetailTable td:nth-child(5) {
                width: 72px !important;
              }
            `}</style>
            <Card padding="0">
            <IndexTable
              condensed={false}
              resourceName={{ singular: 'asset', plural: 'assets' }}
              itemCount={paginatedAssets.length}
              selectedItemsCount={selected.length === paginatedAssets.length && paginatedAssets.length > 0 ? 'All' : selected.length}
              onSelectionChange={(selectionType, checked) => {
                if (selectionType === 'all') {
                  setSelected(checked ? paginatedAssets.map(a => a.id) : []);
                }
              }}
              emptyState={
                <EmptySearchResult
                  title="No assets available"
                  description="This category does not have any translatable assets."
                  withIllustration
                />
              }
              headings={[
                { title: 'Assets' },
                { title: 'Translation' },
                { title: 'Matched Glossaries' },
                { title: '' }
              ]}
            >
              {paginatedAssets.map((asset, index) => (
                <IndexTable.Row
                  id={asset.id}
                  key={asset.id}
                  position={index}
                  selected={selected.includes(asset.id)}
                  onNavigation={() => handleSelectRow(asset.id)}
                >
                  {/* Assets column */}
                  <IndexTable.Cell>
                    <div style={{ wordBreak: 'break-word', whiteSpace: 'normal', paddingRight: '12px' }}>
                      <BlockStack gap="100">
                        <Text as="span" variant="bodyMd">{asset.original}</Text>
                        <InlineStack gap="150" blockAlign="center" wrap>
                          <Badge size="small">{asset.context}</Badge>
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            background: 'var(--p-color-bg-surface-secondary)',
                            borderRadius: 4,
                            padding: '2px 6px'
                          }}>
                            <Text as="span" variant="bodySm" fontWeight="semibold" tone="subdued">KEY</Text>
                            <Text as="span" variant="bodySm" tone="subdued">{asset.key}</Text>
                          </div>
                        </InlineStack>
                      </BlockStack>
                    </div>
                  </IndexTable.Cell>

                  {/* Translation column */}
                  <IndexTable.Cell>
                    <div onClick={(e) => e.stopPropagation()} style={{ wordBreak: 'break-word', whiteSpace: 'normal', paddingRight: '12px' }}>
                      <BlockStack gap="050">
                        <TextField
                          value={editedAssets[asset.id] !== undefined ? editedAssets[asset.id] : (asset.translation || '')}
                          onChange={(val) => setEditedAssets(prev => ({ ...prev, [asset.id]: val }))}
                          autoComplete="off"
                          multiline={asset.original && asset.original.length > 60 ? 3 : false}
                          placeholder="Enter translation"
                        />
                        {(asset.translatedAt || asset.fetchedAt) && (
                          <InlineStack gap="200">
                            {asset.translatedAt && (
                              <Text as="span" tone="subdued" variant="bodySm">
                                Translation / Edit: {asset.translatedAt}
                              </Text>
                            )}
                            {asset.fetchedAt && (
                              <Text as="span" tone="subdued" variant="bodySm">
                                Fetch: {asset.fetchedAt}
                              </Text>
                            )}
                          </InlineStack>
                        )}
                      </BlockStack>
                    </div>
                  </IndexTable.Cell>

                  {/* Glossaries column */}
                  <IndexTable.Cell>
                    <Text as="span" tone="subdued">0 matched</Text>
                  </IndexTable.Cell>

                  {/* Actions column */}
                  <IndexTable.Cell>
                    <Button size="slim" variant="plain" icon={MenuHorizontalIcon} accessibilityLabel="More actions" />
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
          </div>
        </div>
      </div>
    </BlockStack>
  );
}
