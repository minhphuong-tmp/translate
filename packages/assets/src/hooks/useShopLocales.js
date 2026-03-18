import {useState, useEffect, useCallback} from 'react';

/**
 * Hook fetch và manage shop locales từ /api/locales.
 * Returns: { locales, loading, error, enableLocale, updateLocale, disableLocale, refetch }
 *
 * locales shape: [{ locale, name, primary, published }]
 */
export function useShopLocales() {
  const [locales, setLocales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLocales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/locales', {credentials: 'include'});
      const json = await res.json();
      if (json.success) {
        setLocales(json.data.locales);
      } else {
        setError(json.error || 'Failed to load locales');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocales();
  }, [fetchLocales]);

  /**
   * Thêm ngôn ngữ mới
   * @param {string} locale - e.g. "fr"
   * @returns {Promise<{success, error}>}
   */
  const enableLocale = useCallback(async (locale) => {
    try {
      const res = await fetch('/api/locales/enable', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({locale})
      });
      const json = await res.json();
      if (json.success) {
        await fetchLocales(); // refresh list
        return {success: true};
      }
      return {success: false, error: json.error};
    } catch (e) {
      return {success: false, error: e.message};
    }
  }, [fetchLocales]);

  /**
   * Cập nhật published status
   * @param {string} locale - e.g. "fr"
   * @param {boolean} published
   * @returns {Promise<{success, error}>}
   */
  const updateLocale = useCallback(async (locale, published) => {
    try {
      const res = await fetch('/api/locales/update', {
        method: 'PUT',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({locale, published})
      });
      const json = await res.json();
      if (json.success) {
        // Optimistic update
        setLocales(prev =>
          prev.map(l => l.locale === locale ? {...l, published} : l)
        );
        return {success: true};
      }
      return {success: false, error: json.error};
    } catch (e) {
      return {success: false, error: e.message};
    }
  }, []);

  /**
   * Xoá ngôn ngữ khỏi store
   * @param {string} locale - e.g. "fr"
   * @returns {Promise<{success, error}>}
   */
  const disableLocale = useCallback(async (locale) => {
    try {
      const res = await fetch(`/api/locales/${locale}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const json = await res.json();
      if (json.success) {
        setLocales(prev => prev.filter(l => l.locale !== locale));
        return {success: true};
      }
      return {success: false, error: json.error};
    } catch (e) {
      return {success: false, error: e.message};
    }
  }, []);

  return {locales, loading, error, enableLocale, updateLocale, disableLocale, refetch: fetchLocales};
}
