import {useState, useEffect} from 'react';

/**
 * Hook để fetch translation overview data từ /api/translation-overview.
 * Trả về: { data, loading, error, refetch }
 *
 * data shape:
 * {
 *   shopLocales: [...],
 *   primaryLocale: 'en',
 *   languages: [
 *     {
 *       locale, name, published, totalAssets, totalTranslated, percent,
 *       stats: [
 *         { type, label, color, bgColor, total, translated, outdated, resourceCount, nodes? }
 *       ]
 *     }
 *   ]
 * }
 */
export function useTranslationOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function fetchData(silent = false) {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/translation-overview', {credentials: 'include'});
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        setError(json.error || 'Unknown error');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  return {data, loading, error, refetch: fetchData};
}
