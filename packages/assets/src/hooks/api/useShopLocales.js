import { useCallback } from 'react';
import useFetchApi from '@assets/hooks/api/useFetchApi';
import { api } from '@assets/helpers';

/**
 * Custom hook for managing Shopify store locales.
 *
 * @param {Object}  [options]
 * @param {boolean} [options.autoFetch=false]
 * @returns {{ locales, loading, addLocale, updateLocale, removeLocale }}
 */
export function useShopLocales({ autoFetch = false } = {}) {
  const { data: locales, loading, fetchApi } = useFetchApi({
    url: '/locales',
    defaultData: [],
    initLoad: autoFetch
  });

  /**
   * Adds a new locale to the store.
   * @param {string} locale - e.g. "fr"
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  const addLocale = useCallback(
    async locale => {
      try {
        const res = await api('/locales', { method: 'POST', body: { locale } });
        if (res.success && autoFetch) {
          await fetchApi('/locales');
        }
        return res;
      } catch (e) {
        console.error(e);
        return { success: false, error: e.message };
      }
    },
    [autoFetch, fetchApi]
  );

  /**
   * Updates the published status of a locale.
   * @param {string} locale - e.g. "fr"
   * @param {boolean} published
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  const updateLocale = useCallback(
    async (locale, published) => {
      try {
        const res = await api(`/locales/${locale}`, {
          method: 'PUT',
          body: { published }
        });
        if (res.success && autoFetch) {
          await fetchApi('/locales');
        }
        return res;
      } catch (e) {
        console.error(e);
        return { success: false, error: e.message };
      }
    },
    [autoFetch, fetchApi]
  );

  /**
   * Removes a locale from the store.
   * @param {string} locale - e.g. "fr"
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  const removeLocale = useCallback(
    async locale => {
      try {
        const res = await api(`/locales/${locale}`, { method: 'DELETE' });
        if (res.success && autoFetch) {
          await fetchApi('/locales');
        }
        return res;
      } catch (e) {
        console.error(e);
        return { success: false, error: e.message };
      }
    },
    [autoFetch, fetchApi]
  );

  return {
    locales,
    loading,
    addLocale,
    updateLocale,
    removeLocale
  };
}
