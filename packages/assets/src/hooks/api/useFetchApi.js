import { useEffect, useRef, useState } from 'react';
import { api } from '@assets/helpers';
import stringify from 'qs-stringify';
import { handleError } from '@assets/services/errorService';

/**
 * useFetchApi hook for fetch data from api with url
 *
 * @param {string} url
 * @param defaultData
 * @param {boolean} initLoad
 * @param presentData
 * @param initQueries
 * @returns {{pageInfo: {}, data, setData, count, setCount, total, setTotal, fetchApi, loading, fetched}}
 */
export default function useFetchApi({
  url,
  defaultData = [],
  initLoad = true,
  presentData = null,
  initQueries = {}
}) {
  const [loading, setLoading] = useState(initLoad);
  const [fetched, setFetched] = useState(false);
  const [data, setData] = useState(defaultData);
  const [pageInfo, setPageInfo] = useState({});
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState(0);
  const serializedInitQueries = JSON.stringify(initQueries || {});
  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function fetchApi(apiUrl, params = null, keepPreviousData = false) {
    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);
      const path = apiUrl || url;
      const separateChar = path.includes('?') ? '&' : '?';
      const query = params ? separateChar + stringify(params) : '';
      const resp = await api(path + query);

      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }

      if (resp.hasOwnProperty('pageInfo')) setPageInfo(resp.pageInfo);
      if (resp.hasOwnProperty('count')) setCount(resp.count);
      if (resp.hasOwnProperty('total')) setTotal(resp.total);
      if (resp.hasOwnProperty('data')) {
        let newData = presentData ? presentData(resp.data) : resp.data;
        if (!Array.isArray(newData)) {
          newData = { ...defaultData, ...newData };
        }
        setData(prev => {
          if (!keepPreviousData) {
            return newData;
          }
          return Array.isArray(newData) ? [...prev, ...newData] : { ...prev, ...newData };
        });
      }
    } catch (e) {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      handleError(e);
    } finally {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setLoading(false);
      setFetched(true);
    }
  }

  useEffect(() => {
    if (initLoad) {
      fetchApi(url, initQueries).then(() => { });
    }
  }, [initLoad, url, serializedInitQueries]);

  return {
    fetchApi,
    data,
    setData,
    pageInfo,
    count,
    setCount,
    total,
    setTotal,
    loading,
    fetched,
    setFetched
  };
}
