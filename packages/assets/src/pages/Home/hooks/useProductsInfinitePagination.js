import { useCallback, useState } from 'react';
import { api } from '@assets/helpers';
import stringify from 'qs-stringify';

function mergeUniqueProducts(previousProducts, nextProducts) {
  return [...previousProducts, ...nextProducts].filter((item, index, self) =>
    self.findIndex(other => other.resourceId === item.resourceId) === index
  );
}

function updateOverviewProducts(overviewData, localeCode, products) {
  if (!overviewData) return overviewData;
  if (overviewData.activeLocaleData?.locale !== localeCode) return overviewData;

  const updatedActiveLocaleData = {
    ...overviewData.activeLocaleData,
    products: {
      ...(overviewData.activeLocaleData?.products || {}),
      ...products
    }
  };

  const updatedLocales = (overviewData.locales || []).map(localeItem => {
    if (localeItem.locale !== localeCode) return localeItem;
    return {
      ...localeItem,
      products: updatedActiveLocaleData.products
    };
  });

  return {
    ...overviewData,
    activeLocaleData: updatedActiveLocaleData,
    locales: updatedLocales
  };
}

export default function useProductsInfinitePagination({
  currentLocaleValue,
  currentLocaleData,
  hasMoreProducts,
  setOverviewData,
  pageSize
}) {
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);

  const handleLoadMoreProducts = useCallback(async () => {
    if (!currentLocaleValue) return;
    if (!hasMoreProducts) return;
    if (loadingMoreProducts) return;

    const currentProducts = currentLocaleData?.products?.nodes || [];
    if (currentProducts.length === 0) return;

    setLoadingMoreProducts(true);
    try {
      const lastItem = currentProducts[currentProducts.length - 1];
      const nextQuery = stringify({
        locale: currentLocaleValue,
        productsLimit: pageSize,
        productsCursor: lastItem.resourceId
      });
      const nextPageResp = await api(`/translations/overview?${nextQuery}`);

      const nextPageData = nextPageResp?.data;
      const nextProducts = nextPageData?.activeLocaleData?.products?.nodes || [];
      const nextPageInfo = nextPageData?.activeLocaleData?.products?.pageInfo || {};
      const totalCount = nextPageData?.activeLocaleData?.products?.totalCount || currentProducts.length;

      setOverviewData(previousOverview => {
        const previousNodes = previousOverview?.activeLocaleData?.products?.nodes || [];
        const mergedNodes = nextProducts.length > 0
          ? mergeUniqueProducts(previousNodes, nextProducts)
          : previousNodes;

        return updateOverviewProducts(previousOverview, currentLocaleValue, {
          nodes: mergedNodes,
          pageInfo: nextPageInfo,
          totalCount
        });
      });
    } catch (error) {
      // Error handling is centralized by API caller behavior.
    } finally {
      setLoadingMoreProducts(false);
    }
  }, [
    currentLocaleValue,
    hasMoreProducts,
    loadingMoreProducts,
    currentLocaleData?.products?.nodes,
    pageSize,
    setOverviewData
  ]);

  return {
    loadingMoreProducts,
    handleLoadMoreProducts
  };
}
