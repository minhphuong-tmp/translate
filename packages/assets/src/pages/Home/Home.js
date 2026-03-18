import React, { useState, useCallback } from 'react';
import { useTranslationOverview } from '../../hooks/useTranslationOverview';
import { useShopLocales } from '../../hooks/useShopLocales';
import TranslationDetail from './TranslationDetail';
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Button,
  TextField,
  IndexTable,
  Icon,
  SkeletonPage,
  SkeletonBodyText,
  Box,
  Divider,
  Thumbnail,
  Modal,
  Select,
  Banner,
  Spinner
} from '@shopify/polaris';
import { SearchIcon, StoreIcon, CollectionIcon, ProductIcon, InfoIcon, ImageIcon, RefreshIcon, LanguageTranslateIcon, UploadIcon } from '@shopify/polaris-icons';
import './Home.scss';

const MOCK_CREDITS = 1750;

function HomeSkeleton() {
  return (
    <SkeletonPage primaryAction>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <Card><SkeletonBodyText lines={2} /></Card>
            <Card><SkeletonBodyText lines={8} /></Card>
            <Card><SkeletonBodyText lines={6} /></Card>
            <Card><SkeletonBodyText lines={6} /></Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}

const SectionHeader = ({ icon, title, bgColor, infoLabel, textColor, iconColor, totalAssets, awaiting }) => (
  <div className="Home__SectionHeader" style={{ backgroundColor: bgColor }}>
    <InlineStack blockAlign="center" wrap={false}>
      <InlineStack gap="300" blockAlign="center">
        <div className="Home__SectionHeader-Icon" style={{ color: iconColor || textColor }}>
          <Icon source={icon} />
        </div>
        <BlockStack gap="050">
          <InlineStack gap="100" blockAlign="center">
            <Text as="h3" variant="headingMd" fontWeight="semibold" tone="inherit">
              <span style={{ color: textColor }}>{title}</span>
            </Text>
            <span style={{ color: textColor, display: 'flex' }}><Icon source={InfoIcon} /></span>
            <Button variant="plain">
              <span style={{ color: textColor }}>View All Assets</span>
            </Button>
          </InlineStack>
          <Text as="span" variant="bodySm" tone="inherit">
            <span style={{ color: textColor }}>
              {infoLabel ? `${infoLabel}, ` : ''}Total assets: {totalAssets}, Awaiting translation: {awaiting}
            </span>
          </Text>
        </BlockStack>
      </InlineStack>
      <div style={{ flex: 1 }} />
      <InlineStack gap="200">
        <Button size="slim">
          <Text as="span" fontWeight="medium">ATranslate</Text>
        </Button>
        <Button size="slim">
          <Text as="span" fontWeight="medium">↑ Publish</Text>
        </Button>
      </InlineStack>
    </InlineStack>
  </div>
);

const LangHeader = ({ percent, label }) => (
  <div className="Home__LangHeader">
    <InlineStack gap="200" blockAlign="center">
      <Text as="span" variant="bodySm">{percent}%</Text>
      <Text as="span" fontWeight="semibold">{label || 'Translation'}</Text>
    </InlineStack>
  </div>
);

// Icon map cho resource types
const TYPE_ICON_MAP = {
  PRODUCT: ProductIcon,
  COLLECTION: CollectionIcon,
  ONLINE_STORE_THEME: StoreIcon,
  ONLINE_STORE_PAGE: StoreIcon,
  ONLINE_STORE_BLOG: StoreIcon,
  ONLINE_STORE_ARTICLE: StoreIcon
};

function getLocaleFlag(locale) {
  const flags = {
    'zh-CN': '🇨🇳', 'zh-TW': '🇹🇼', 'ja': '🇯🇵', 'ko': '🇰🇷',
    'fr': '🇫🇷', 'de': '🇩🇪', 'es': '🇪🇸', 'it': '🇮🇹',
    'pt': '🇵🇹', 'pt-BR': '🇧🇷', 'ru': '🇷🇺', 'ar': '🇸🇦',
    'vi': '🇻🇳', 'th': '🇹🇭', 'id': '🇮🇩', 'nl': '🇳🇱',
    'pl': '🇵🇱', 'sv': '🇸🇪', 'da': '🇩🇰', 'fi': '🇫🇮',
    'nb': '🇳🇴', 'cs': '🇨🇿', 'tr': '🇹🇷'
  };
  return flags[locale] || '🌐';
}

function StatusDot({ status }) {
  const colorMap = {
    done: 'var(--p-color-text-success)',
    pending: 'var(--p-color-text-caution)',
    idle: 'var(--p-color-border)'
  };
  return (
    <span
      style={{
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        backgroundColor: colorMap[status] || colorMap.idle
      }}
    />
  );
}

// Danh sách các ngôn ngữ phổ biến mà merchant có thể thêm
const AVAILABLE_LOCALES = [
  { value: 'zh-CN', label: '🇨🇳 Chinese (Simplified)' },
  { value: 'zh-TW', label: '🇹🇼 Chinese (Traditional)' },
  { value: 'ja', label: '🇯🇵 Japanese' },
  { value: 'ko', label: '🇰🇷 Korean' },
  { value: 'fr', label: '🇫🇷 French' },
  { value: 'de', label: '🇩🇪 German' },
  { value: 'es', label: '🇪🇸 Spanish' },
  { value: 'it', label: '🇮🇹 Italian' },
  { value: 'pt', label: '🇵🇹 Portuguese' },
  { value: 'pt-BR', label: '🇧🇷 Portuguese (Brazil)' },
  { value: 'ru', label: '🇷🇺 Russian' },
  { value: 'ar', label: '🇸🇦 Arabic' },
  { value: 'vi', label: '🇻🇳 Vietnamese' },
  { value: 'th', label: '🇹🇭 Thai' },
  { value: 'id', label: '🇮🇩 Indonesian' },
  { value: 'nl', label: '🇳🇱 Dutch' },
  { value: 'pl', label: '🇵🇱 Polish' },
  { value: 'sv', label: '🇸🇪 Swedish' },
  { value: 'da', label: '🇩🇰 Danish' },
  { value: 'fi', label: '🇫🇮 Finnish' },
  { value: 'nb', label: '🇳🇴 Norwegian' },
  { value: 'cs', label: '🇨🇿 Czech' },
  { value: 'tr', label: '🇹🇷 Turkish' },
];

function AddLanguageModal({ open, onClose, existingLocales, onAdd }) {
  const [selectedLocale, setSelectedLocale] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState(null);

  // Lọc bỏ các locale đã tồn tại
  const availableOptions = AVAILABLE_LOCALES.filter(
    l => !existingLocales.includes(l.value)
  );

  const options = [
    { value: '', label: '-- Select a language --', disabled: true },
    ...availableOptions
  ];

  const handleAdd = useCallback(async () => {
    if (!selectedLocale) return;
    setAdding(true);
    setAddError(null);
    const result = await onAdd(selectedLocale);
    setAdding(false);
    if (result?.success) {
      setSelectedLocale('');
      onClose();
    } else {
      setAddError(result?.error || 'Failed to add language');
    }
  }, [selectedLocale, onAdd, onClose]);

  const handleClose = useCallback(() => {
    setSelectedLocale('');
    setAddError(null);
    onClose();
  }, [onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Language"
      primaryAction={{
        content: 'Add Language',
        onAction: handleAdd,
        loading: adding,
        disabled: !selectedLocale || adding
      }}
      secondaryActions={[{ content: 'Cancel', onAction: handleClose }]}
    >
      <Modal.Section>
        <BlockStack gap="400">
          {addError && (
            <Banner tone="critical">
              <p>{addError}</p>
            </Banner>
          )}
          <Select
            label="Select a language to add"
            options={options}
            value={selectedLocale}
            onChange={setSelectedLocale}
          />
          {availableOptions.length === 0 && (
            <Text as="p" tone="subdued">
              All supported languages are already added to your store.
            </Text>
          )}
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}

function TranslationOverview({ overviewData, loading, onRefresh, onSelectLocale }) {
  const [showAddLang, setShowAddLang] = useState(false);
  const { enableLocale, updateLocale } = useShopLocales();
  const [testData, setTestData] = useState('');
  const [testing, setTesting] = useState(false);
  const [updatingLocale, setUpdatingLocale] = useState(null);

  // Sau khi add locale thành công → refresh translation overview
  const handleAddLocale = useCallback(async (locale) => {
    const result = await enableLocale(locale);
    if (result?.success && onRefresh) {
      await onRefresh();
    }
    return result;
  }, [enableLocale, onRefresh]);

  const handleTogglePublish = async (locale, currentPublished) => {
    setUpdatingLocale(locale);
    const newPublished = !currentPublished;
    const res = await updateLocale(locale, newPublished);
    if (res?.success) {
      shopify.toast.show(newPublished ? 'Language published successfully' : 'Language unpublished successfully');
      if (onRefresh) await onRefresh();
    } else {
      shopify.toast.show('Failed to update language status: ' + (res?.error || 'Unknown error'), { isError: true });
    }
    setUpdatingLocale(null);
  };

  if (loading) {
    return (
      <BlockStack gap="400">
        <Card><SkeletonBodyText lines={4} /></Card>
        <Card><SkeletonBodyText lines={4} /></Card>
      </BlockStack>
    );
  }

  const languages = overviewData?.languages || [];
  const existingLocales = languages.map(l => l.locale);

  return (
    <>
      <Modal
        open={!!testData}
        onClose={() => setTestData('')}
        title="API Test Result (Please Copy This)"
        primaryAction={{ content: 'Close', onAction: () => setTestData('') }}
      >
        <Modal.Section>
          <TextField multiline={15} value={testData} onChange={() => { }} />
        </Modal.Section>
      </Modal>

      <AddLanguageModal
        open={showAddLang}
        onClose={() => setShowAddLang(false)}
        existingLocales={existingLocales}
        onAdd={handleAddLocale}
      />
      <BlockStack gap="400">
        {/* Languages Card */}
        <Card>
          <BlockStack gap="400">
            <InlineStack blockAlign="center" wrap={false}>
              <InlineStack gap="200" blockAlign="center">
                <Text as="h2" variant="headingMd">Languages</Text>
                <Badge>{languages.length}</Badge>
              </InlineStack>
              <div style={{ flex: 1 }} />
              <InlineStack gap="200">
                <Button loading={testing} onClick={async () => {
                  setTesting(true);
                  try {
                    const r = await fetch('/api/test-mutation', { credentials: 'include' });
                    const d = await r.json();
                    setTestData(JSON.stringify(d, null, 2));
                  } catch (e) {
                    setTestData('Error: ' + e.message);
                  } finally {
                    setTesting(false);
                  }
                }}>Test API Mutation</Button>
                <Button variant="secondary" onClick={() => setShowAddLang(true)}>Add Languages</Button>
                <Button variant="primary" icon={UploadIcon}>Publish All Translations</Button>
              </InlineStack>
            </InlineStack>

            {languages.length === 0 ? (
              <Text as="p" tone="subdued">No target languages configured. Click "Add Languages" to get started.</Text>
            ) : (
              <IndexTable
                condensed={false}
                resourceName={{ singular: 'language', plural: 'languages' }}
                itemCount={languages.length}
                selectable={false}
                headings={[
                  { title: 'Language' },
                  { title: 'Translation %' },
                  { title: 'Translated / Total' },
                  { title: 'Status' },
                  { title: 'Action' }
                ]}
              >
                {languages.map((lang, index) => (
                  <IndexTable.Row id={lang.locale} key={lang.locale} position={index}>
                    <IndexTable.Cell>
                      <InlineStack gap="200" blockAlign="center">
                        <Text as="span" variant="bodyLg">{getLocaleFlag(lang.locale)}</Text>
                        <Button variant="plain">{lang.name}</Button>
                      </InlineStack>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodySm" fontWeight="semibold">{lang.percent}%</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodySm">{lang.totalTranslated} / {lang.totalAssets}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Badge tone={lang.published ? 'success' : 'attention'}>
                        {lang.published ? 'Published' : 'Unpublished'}
                      </Badge>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <InlineStack gap="200">
                        <Button 
                          size="slim" 
                          icon={LanguageTranslateIcon}
                          onClick={() => {
                            onSelectLocale(lang.locale);
                            shopify.toast.show('Select a category below to start translating');
                          }}
                        >
                          Translate
                        </Button>
                        <Button 
                          size="slim" 
                          onClick={() => handleTogglePublish(lang.locale, lang.published)}
                          loading={updatingLocale === lang.locale}
                        >
                          {lang.published ? 'Unpublish' : 'Publish'}
                        </Button>
                      </InlineStack>
                    </IndexTable.Cell>
                  </IndexTable.Row>
                ))}
              </IndexTable>
            )}
          </BlockStack>
        </Card>
      </BlockStack>
    </>
  );
}

export default function Home() {
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [reloadingItemId, setReloadingItemId] = useState(null);
  const [selectedLocale, setSelectedLocale] = useState(null); // null = use first available
  const { data: overviewData, loading: overviewLoading, refetch: refetchOverview } = useTranslationOverview();

  // Determine which locale to display/edit — defaults to first non-primary locale
  const languages = overviewData?.languages || [];
  const activeLocale = selectedLocale || overviewData?.targetLocale || languages[0]?.locale;
  const firstLang = languages.find(l => l.locale === activeLocale) || languages[0];

  // Lấy tên store từ shopLocales primary locale (fallback về domain)
  const shopDomain = overviewData?.shopLocales
    ? 'avada-4945' // fallback — sẽ lấy từ session sau
    : 'my-store';

  // Show detail view when an item is selected
  if (selectedItem) {
    return <TranslationDetail
      item={selectedItem}
      targetLocale={activeLocale}
      onBack={() => setSelectedItem(null)}
      onSaveSuccess={() => {
        setReloadingItemId(selectedItem.id || selectedItem.resourceId);
        setSelectedItem(null);
        refetchOverview(true).then(() => setReloadingItemId(null));
      }}
    />;
  }


  return (
    <Page>
      <BlockStack gap="500">
        <Card padding="0">
          <div className="Home__Welcome">
            <InlineStack blockAlign="center" wrap={false}>
              <BlockStack gap="100">
                <Text as="h2" variant="headingLg">Hi, welcome to your store!</Text>
                <Text as="span" tone="subdued">Manage your store translations</Text>
              </BlockStack>
              <div style={{ flex: 1 }} />
              <InlineStack gap="300" blockAlign="center">
                <Button variant="secondary" url={`https://${shopDomain}.myshopify.com`} external>
                  View My Store
                </Button>
                <InlineStack gap="100" blockAlign="center">
                  <Text as="span">🪙</Text>
                  <Text as="span" fontWeight="semibold">{MOCK_CREDITS.toLocaleString()} credits</Text>
                  <Badge>Free</Badge>
                </InlineStack>
              </InlineStack>
            </InlineStack>
          </div>
        </Card>

        {/* Search bar */}
        <Card>
          <TextField
            value={search}
            onChange={setSearch}
            placeholder="Search assets"
            prefix={<Icon source={SearchIcon} />}
            clearButton
            onClearButtonClick={() => setSearch('')}
            autoComplete="off"
          />
        </Card>

        {/* Translation Overview */}
        <TranslationOverview 
          overviewData={overviewData} 
          loading={overviewLoading} 
          onRefresh={refetchOverview} 
          onSelectLocale={(loc) => setSelectedLocale(loc)}
        />

        {/* Detailed sections — locale selector + data from selected locale */}
        {(() => {
          if (!firstLang) return null;
          // Locale selector options from all available languages
          const localeOptions = languages.map(l => ({ label: `${getLocaleFlag(l.locale)} ${l.name}`, value: l.locale }));

          const productStats = firstLang.stats?.find(s => s.type === 'PRODUCT');
          const collectionStats = firstLang.stats?.find(s => s.type === 'COLLECTION');
          const themeStats = firstLang.stats?.find(s => s.type === 'ONLINE_STORE_THEME');
          const pageStats = firstLang.stats?.find(s => s.type === 'ONLINE_STORE_PAGE');
          const blogStats = firstLang.stats?.find(s => s.type === 'ONLINE_STORE_BLOG');
          const articleStats = firstLang.stats?.find(s => s.type === 'ONLINE_STORE_ARTICLE');

          const langPercent = firstLang.percent;
          const langFlag = getLocaleFlag(firstLang.locale);
          const langLabel = `${langFlag} ${firstLang.name}`;

          // Store: subcategories giờ đến từ firstLang.store.subcategories
          // Mỗi subcategory là tổng của nhiều resource types (PAGE+BLOG+MENU+LINK+SHOP_POLICY = Website, etc.)
          const storeSubcategories = (firstLang.store?.subcategories || []).map(s => ({
            id: s.id,
            subcategory: s.label,
            assets: s.total,
            awaiting: s.total - s.translated,
            nodes: s.nodes || []
          }));

          const storeTotal = firstLang.store?.total || storeSubcategories.reduce((s, r) => s + r.assets, 0);
          const storeAwaiting = storeTotal - (firstLang.store?.translated || 0);

          const products = firstLang.products?.nodes || [];
          const collections = firstLang.collections?.nodes || [];

          return (
            <>
              {/* Locale Selector — controls which language is displayed and edited */}
              <Card>
                <InlineStack blockAlign="center" gap="300" wrap={false}>
                  <Text as="span" fontWeight="semibold">Editing language:</Text>
                  <Select
                    label=""
                    labelHidden
                    options={localeOptions}
                    value={activeLocale}
                    onChange={(val) => setSelectedLocale(val)}
                  />
                  <Text as="span" tone="subdued" variant="bodySm">
                    Click › to view and edit translations for each category
                  </Text>
                </InlineStack>
              </Card>

              {/* Store Block */}
              <Card padding="0">
                <SectionHeader
                  icon={StoreIcon}
                  title="Store"
                  bgColor="#E8F1FF"
                  textColor="#005BD3"
                  totalAssets={storeTotal}
                  awaiting={storeAwaiting}
                />
                <IndexTable
                  condensed={false}
                  resourceName={{ singular: 'subcategory', plural: 'subcategories' }}
                  itemCount={storeSubcategories.length}
                  selectable={false}
                  headings={[
                    { title: <LangHeader percent={langPercent} label={langLabel} /> },
                    { title: 'Subcategory' },
                    { title: 'Assets' },
                    { title: 'Awaiting translation' },
                    { title: '' }
                  ]}
                >
                  {storeSubcategories.map((row, index) => (
                    <IndexTable.Row id={row.id} key={row.id} position={index}>
                      <IndexTable.Cell></IndexTable.Cell>
                      <IndexTable.Cell><Text as="span">{row.subcategory}</Text></IndexTable.Cell>
                      <IndexTable.Cell><Text as="span" tone="subdued">{row.assets}</Text></IndexTable.Cell>
                      <IndexTable.Cell><Text as="span" tone="subdued">{row.awaiting}</Text></IndexTable.Cell>
                      <IndexTable.Cell>
                        {row.id === reloadingItemId ? (
                          <Spinner size="small" />
                        ) : (
                          <Button variant="plain" onClick={() => setSelectedItem(row)}>
                            <Text as="span" tone="subdued">›</Text>
                          </Button>
                        )}
                      </IndexTable.Cell>
                    </IndexTable.Row>
                  ))}
                </IndexTable>
              </Card>

              {/* Collections Block */}
              {collections.length > 0 && (
                <Card padding="0">
                  <SectionHeader
                    icon={CollectionIcon}
                    title="Collections"
                    bgColor="#FFF6D5"
                    textColor="#916A00"
                    infoLabel={`Number of collections: ${collectionStats?.resourceCount || 0}`}
                    totalAssets={collectionStats?.total || 0}
                    awaiting={collectionStats ? collectionStats.total - collectionStats.translated : 0}
                  />
                  <LangHeader percent={collectionStats ? Math.round((collectionStats.translated / Math.max(collectionStats.total, 1)) * 100) : 0} />
                  <div className="Home__ItemList">
                    <BlockStack gap="0">
                      {collections.map((col, idx) => (
                        <div key={col.resourceId} className={idx < collections.length - 1 ? 'Home__Item Home__Item--border' : 'Home__Item'}
                          style={{ cursor: 'pointer' }} onClick={() => setSelectedItem(col)}>
                          <InlineStack blockAlign="center" wrap={false}>
                            <InlineStack gap="300" blockAlign="center">
                              <div className="Home__Spacer" />
                              <div style={{ color: 'var(--p-color-icon-subdued)' }}>
                                <Icon source={ImageIcon} />
                              </div>
                              <BlockStack gap="050">
                                <Text as="span" variant="bodyMd">{col.title}</Text>
                                {col.translatedTitle && <Text as="span" variant="bodySm" tone="subdued">{col.translatedTitle}</Text>}
                              </BlockStack>
                            </InlineStack>
                            <div style={{ flex: 1 }} />
                            {col.resourceId === reloadingItemId ? <Spinner size="small" /> : <Text as="span" tone="subdued">›</Text>}
                          </InlineStack>
                        </div>
                      ))}
                    </BlockStack>
                  </div>
                </Card>
              )}

              {/* Products Block */}
              {products.length > 0 && (
                <Card padding="0">
                  <SectionHeader
                    icon={ProductIcon}
                    title="Products"
                    bgColor="#E3F7F2"
                    textColor="#008060"
                    infoLabel={`Translatable Products: ${productStats?.resourceCount || 0}, Translatable Assets: ${productStats?.total || 0}`}
                    totalAssets={productStats?.total || 0}
                    awaiting={productStats ? productStats.total - productStats.translated : 0}
                  />
                  <LangHeader percent={productStats ? Math.round((productStats.translated / Math.max(productStats.total, 1)) * 100) : 0} />
                  <div className="Home__ItemList">
                    <BlockStack gap="0">
                      {products.map((prod, idx) => (
                        <div key={prod.resourceId} className={idx < products.length - 1 ? 'Home__Item Home__Item--border' : 'Home__Item'}
                          style={{ cursor: 'pointer' }} onClick={() => setSelectedItem(prod)}>
                          <InlineStack blockAlign="center" wrap={false}>
                            <InlineStack gap="300" blockAlign="center">
                              <div className="Home__Spacer" />
                              {prod.imageUrl ? (
                                <Thumbnail size="small" source={prod.imageUrl} alt={prod.title} />
                              ) : (
                                <div className="Home__ProductPlaceholder" />
                              )}
                              <BlockStack gap="050">
                                <Text as="span" variant="bodyMd">{prod.title}</Text>
                                {prod.translatedTitle && <Text as="span" variant="bodySm" tone="subdued">{prod.translatedTitle}</Text>}
                              </BlockStack>
                            </InlineStack>
                            <div style={{ flex: 1 }} />
                            {prod.resourceId === reloadingItemId ? <Spinner size="small" /> : <Text as="span" tone="subdued">›</Text>}
                          </InlineStack>
                        </div>
                      ))}
                    </BlockStack>
                  </div>
                </Card>
              )}
              {(() => {
                const marketingRows = [
                  { id: 'pages', subcategory: 'Pages', assets: pageStats?.total || 0, awaiting: pageStats ? pageStats.total - pageStats.translated : 0 },
                  { id: 'blogs', subcategory: 'Blog titles', assets: blogStats?.total || 0, awaiting: blogStats ? blogStats.total - blogStats.translated : 0 },
                  { id: 'articles', subcategory: 'Blog posts', assets: articleStats?.total || 0, awaiting: articleStats ? articleStats.total - articleStats.translated : 0 }
                ];
                const marketingTotal = marketingRows.reduce((s, r) => s + r.assets, 0);
                const marketingAwaiting = marketingRows.reduce((s, r) => s + r.awaiting, 0);
                const marketingTranslated = marketingTotal - marketingAwaiting;
                const marketingPct = marketingTotal > 0 ? Math.round((marketingTranslated / marketingTotal) * 100) : 0;
                return (
                  <Card padding="0">
                    <SectionHeader
                      icon={CollectionIcon}
                      title="Marketing Content"
                      bgColor="#F3EFFF"
                      textColor="#6D4FC2"
                      totalAssets={marketingTotal}
                      awaiting={marketingAwaiting}
                    />
                    <IndexTable
                      condensed={false}
                      resourceName={{ singular: 'subcategory', plural: 'subcategories' }}
                      itemCount={marketingRows.length}
                      selectable={false}
                      headings={[
                        { title: <LangHeader percent={marketingPct} /> },
                        { title: 'Subcategory' },
                        { title: 'Assets' },
                        { title: 'Awaiting translation' },
                        { title: '' }
                      ]}
                    >
                      {marketingRows.map((row, index) => (
                        <IndexTable.Row id={row.id} key={row.id} position={index}>
                          <IndexTable.Cell></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span">{row.subcategory}</Text></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span" tone="subdued">{row.assets}</Text></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span" tone="subdued">{row.awaiting}</Text></IndexTable.Cell>
                          <IndexTable.Cell>
                            {row.id === reloadingItemId ? (
                              <Spinner size="small" />
                            ) : (
                              <Button variant="plain" onClick={() => setSelectedItem(row)}>
                                <Text as="span" tone="subdued">›</Text>
                              </Button>
                            )}
                          </IndexTable.Cell>
                        </IndexTable.Row>
                      ))}
                    </IndexTable>
                  </Card>
                );
              })()}

              {/* Third-Party & Non-Standard Content Block — luôn hiển thị */}
              {(() => {
                const themeRows = [
                  { id: 'theme-tpl', subcategory: 'Theme Templates (liquid)', assets: themeStats?.total || 0, awaiting: themeStats ? themeStats.total - themeStats.translated : 0 }
                ];
                const tpTotal = themeRows.reduce((s, r) => s + r.assets, 0);
                const tpAwaiting = themeRows.reduce((s, r) => s + r.awaiting, 0);
                const tpTranslated = tpTotal - tpAwaiting;
                const tpPct = tpTotal > 0 ? Math.round((tpTranslated / tpTotal) * 100) : 0;
                return (
                  <Card padding="0">
                    <SectionHeader
                      icon={StoreIcon}
                      title="Third-Party & Non-Standard Content"
                      bgColor="#F1F1F1"
                      textColor="#4A4A4A"
                      totalAssets={tpTotal}
                      awaiting={tpAwaiting}
                    />
                    <IndexTable
                      condensed={false}
                      resourceName={{ singular: 'subcategory', plural: 'subcategories' }}
                      itemCount={themeRows.length}
                      selectable={false}
                      headings={[
                        { title: <LangHeader percent={tpPct} /> },
                        { title: 'Subcategory' },
                        { title: 'Assets' },
                        { title: 'Awaiting translation' },
                        { title: '' }
                      ]}
                    >
                      {themeRows.map((row, index) => (
                        <IndexTable.Row id={row.id} key={row.id} position={index}>
                          <IndexTable.Cell></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span">{row.subcategory}</Text></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span" tone="subdued">{row.assets}</Text></IndexTable.Cell>
                          <IndexTable.Cell><Text as="span" tone="subdued">{row.awaiting}</Text></IndexTable.Cell>
                          <IndexTable.Cell>
                            {row.id === reloadingItemId ? (
                              <Spinner size="small" />
                            ) : (
                              <Button variant="plain" onClick={() => setSelectedItem(row)}>
                                <Text as="span" tone="subdued">›</Text>
                              </Button>
                            )}
                          </IndexTable.Cell>
                        </IndexTable.Row>
                      ))}
                    </IndexTable>
                  </Card>
                );
              })()}
            </>
          );
        })()}
      </BlockStack>
    </Page>
  );
}
