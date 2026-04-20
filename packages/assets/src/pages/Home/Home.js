import React, { useState, Suspense, lazy, useCallback } from 'react';
import useFetchApi from '@assets/hooks/api/useFetchApi';
import useCreateApi from '@assets/hooks/api/useCreateApi';
import { Page, BlockStack, Card, Box, InlineStack, Text, Button, Banner, Icon, Spinner } from '@shopify/polaris';
import { RefreshIcon, StoreIcon } from '@shopify/polaris-icons';
import useProductsInfinitePagination from './hooks/useProductsInfinitePagination';

import HomeSkeleton from './HomeSkeleton';
import TranslationOverview from './overview/TranslationOverview';
import TranslationDetail from '../TranslationDetail/TranslationDetail';

// Lazy load sections below the fold
const StoreSection = lazy(() => import('./store/StoreSection'));
const CollectionsSection = lazy(() => import('./collections/CollectionsSection'));
const ProductsSection = lazy(() => import('./products/ProductsSection'));
const MarketingSection = lazy(() => import('./marketing-content/MarketingSection'));

const PRODUCTS_PAGE_SIZE = 3;

export default function Home() {
  const [selectedLocale, setSelectedLocale] = useState(null);
  const [detail, setDetail] = useState(null);

  const { data: overviewData, loading: overviewLoading, setData: setOverviewData, fetchApi } = useFetchApi({
    url: `/translations/overview?productsLimit=${PRODUCTS_PAGE_SIZE}`,
    defaultData: null
  });

  const { creating: isSyncing, handleCreate: handleSync } = useCreateApi({
    url: '/translations/sync',
    successMsg: 'Sync task started!',
    errorMsg: 'Failed to queue sync task',
    successCallback: () => {
      const localeCode = selectedLocale || overviewData?.targetLocale || null;
      if (localeCode) {
        fetchApi('/translations/overview', { locale: localeCode, productsLimit: PRODUCTS_PAGE_SIZE });
        return;
      }
      fetchApi('/translations/overview', { productsLimit: PRODUCTS_PAGE_SIZE });
    }
  });

  const shopDomain = overviewData?.shopDomain;
  const currentLocaleCode = selectedLocale || overviewData?.targetLocale;
  const currentLocaleSummary = (overviewData?.locales || []).find(locale => locale.locale === currentLocaleCode) || (overviewData?.locales || [])[0];
  const shouldUseActiveLocaleData = Boolean(
    overviewData?.activeLocaleData &&
    currentLocaleSummary?.locale &&
    overviewData.activeLocaleData.locale === currentLocaleSummary.locale
  );
  const currentLocaleData = shouldUseActiveLocaleData
    ? overviewData.activeLocaleData
    : currentLocaleSummary;
  const currentLocale = {
    value: currentLocaleSummary?.locale,
    data: currentLocaleData
  };
  const isSectionsLoading = Boolean(overviewData) && overviewLoading;
  const productPageInfo = currentLocaleData?.products?.pageInfo || {};
  const hasMoreProducts = Boolean(productPageInfo.hasNextPage);

  const { loadingMoreProducts, handleLoadMoreProducts } = useProductsInfinitePagination({
    currentLocaleValue: currentLocale?.value,
    currentLocaleData,
    hasMoreProducts,
    setOverviewData,
    pageSize: PRODUCTS_PAGE_SIZE
  });

  const fetchOverviewByLocale = useCallback((localeCode = null) => {
    const baseParams = { productsLimit: PRODUCTS_PAGE_SIZE };
    if (localeCode) {
      return fetchApi('/translations/overview', { ...baseParams, locale: localeCode });
    }
    return fetchApi('/translations/overview', baseParams);
  }, [fetchApi]);

  const handleSelectLocale = useCallback((localeCode) => {
    setSelectedLocale(localeCode);
    fetchOverviewByLocale(localeCode).catch(() => { });
  }, [fetchOverviewByLocale]);

  const handleRefreshOverview = useCallback(() => {
    const localeCode = currentLocale?.value || overviewData?.targetLocale || null;
    return fetchOverviewByLocale(localeCode);
  }, [currentLocale?.value, overviewData?.targetLocale, fetchOverviewByLocale]);

  const handleSelectItem = item => {
    setDetail({
      item,
      localeData: currentLocale.data?.overview || currentLocale.data,
      targetLocale: currentLocale.value
    });
  };

  if (overviewLoading && !overviewData) return <HomeSkeleton />;

  if (detail) {
    return (
      <TranslationDetail
        {...detail}
        onBack={() => setDetail(null)}
      />
    );
  }

  return (
    <Page title="Translations">
      <BlockStack gap="500">
        {/* Welcome Card */}
        <Card padding="0">
          <Box
            background="bg-surface-info-subdued"
            padding="500"
          >
            <InlineStack blockAlign="center" wrap={false} align="space-between">
              <InlineStack gap="300" blockAlign="center">
                <Icon source={StoreIcon} tone="info" />
                <BlockStack gap="050">
                  <Text as="h2" variant="headingMd" fontWeight="semibold">
                    Hi, welcome to your store!
                  </Text>
                  <Text as="span" variant="bodySm" tone="subdued">
                    Manage and translate your store content into multiple languages
                  </Text>
                </BlockStack>
              </InlineStack>
              <InlineStack gap="300" blockAlign="center">
                <Button
                  variant="secondary"
                  url={`https://${shopDomain}.myshopify.com`}
                  external
                >
                  View My Store
                </Button>
                <Button
                  variant="primary"
                  icon={RefreshIcon}
                  loading={isSyncing}
                  onClick={() => handleSync({})}
                >
                  Sync from Shopify
                </Button>
              </InlineStack>
            </InlineStack>
          </Box>
        </Card>

        {/* Translation Overview (Languages Table) */}
        {!overviewData ? (
          <Banner tone="critical" title="Failed to load translation data">
            There was a problem fetching the data. Please try refreshing the page.
            <Box paddingBlockStart="200">
              <Button onClick={() => window.location.reload()}>Refresh Page</Button>
            </Box>
          </Banner>
        ) : (
          <TranslationOverview
            overviewData={overviewData}
            setOverviewData={setOverviewData}
            onSelectLocale={handleSelectLocale}
            activeLocale={currentLocale.value}
            onChangeLocale={handleSelectLocale}
            onRefresh={handleRefreshOverview}
          />
        )}

        {/* Content Sections */}
        <Suspense fallback={
          <Box padding="800">
            <InlineStack align="center" blockAlign="center"><Spinner size="large" /></InlineStack>
          </Box>
        }>
          <StoreSection
            activeLocaleData={currentLocale.data}
            onSelectItem={handleSelectItem}
            isLoading={isSectionsLoading}
          />
          <ProductsSection
            activeLocaleData={currentLocale.data}
            onSelectItem={handleSelectItem}
            hasMoreItems={hasMoreProducts}
            loadingMore={loadingMoreProducts}
            onLoadMore={handleLoadMoreProducts}
            isLoading={isSectionsLoading}
          />
          <CollectionsSection
            activeLocaleData={currentLocale.data}
            onSelectItem={handleSelectItem}
            isLoading={isSectionsLoading}
          />
          <MarketingSection
            activeLocaleData={currentLocale.data}
            onSelectItem={handleSelectItem}
            isLoading={isSectionsLoading}
          />
        </Suspense>
      </BlockStack>
    </Page>
  );
}
