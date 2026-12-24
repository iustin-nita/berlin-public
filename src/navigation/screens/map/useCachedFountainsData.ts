import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FeatureProps } from '../../../types/api';
import { CategoryKey, CATEGORIES, DEFAULT_ACTIVE_CATEGORIES } from '../../../constants/categories';
import { fetchJson } from '../../../constants/datasets';
import { parseAmenities } from './parseAmenities';

const CACHE_KEY_PREFIX = 'category:cache:';
const SELECTION_KEY = 'category:selection:v1';
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // 24h
// Switching categories must not download the others again (up to 8 MB).
const REFETCH_AFTER = 10 * 60 * 1000;
const RETRY_AFTER = 15 * 1000;
const RETRY_AFTER_MAX = 60 * 1000;
// The playgrounds (1.1 MB) need this on a slow mobile connection.
const RETRY_TIMEOUT = 2 * 60 * 1000;

type CacheData = {
  data: FeatureProps[];
  timestamp: number;
};

type UseCachedDataReturn = {
  features: FeatureProps[];
  loading: boolean;
  error: string | null;
  cacheAge: number | null;
  isStale: boolean;
  hasCachedData: boolean;
  activeCategories: Set<CategoryKey>;
  toggleCategory: (key: CategoryKey) => void;
  setCategories: (keys: CategoryKey[]) => void;
  refresh: () => Promise<void>;
};

export function useCachedFountainsData(): UseCachedDataReturn {
  const [records, setRecords] = useState<Partial<Record<CategoryKey, CacheData>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategories, setActiveCategories] = useState<Set<CategoryKey>>(
    new Set(DEFAULT_ACTIVE_CATEGORIES)
  );
  const [selectionLoaded, setSelectionLoaded] = useState(false);
  const requests = useRef(new Map<CategoryKey, Promise<void>>());
  const downloaded = useRef(new Map<CategoryKey, number>());

  const activeRecords = useMemo(() => Array.from(activeCategories).map((key) => records[key]), [activeCategories, records]);
  const features = useMemo(() => activeRecords.flatMap((record) => record?.data ?? []), [activeRecords]);
  const timestamps = activeRecords.flatMap((record) => record ? [record.timestamp] : []);
  const cacheAge = timestamps.length ? Date.now() - Math.min(...timestamps) : null;
  const hasCachedData = features.length > 0;
  const isStale = cacheAge !== null && cacheAge > CACHE_MAX_AGE;

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SELECTION_KEY);
        const saved: unknown = raw ? JSON.parse(raw) : null;
        if (Array.isArray(saved)) {
          const valid = saved.filter((key): key is CategoryKey =>
            typeof key === 'string' && Object.prototype.hasOwnProperty.call(CATEGORIES, key)
              && CATEGORIES[key as CategoryKey].enabled
          );
          if (mounted && valid.length) setActiveCategories(new Set(valid));
        }
      } catch {}
      finally { if (mounted) setSelectionLoaded(true); }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (selectionLoaded) {
      AsyncStorage.setItem(SELECTION_KEY, JSON.stringify(Array.from(activeCategories))).catch(() => {});
    }
  }, [activeCategories, selectionLoaded]);

  const toggleCategory = useCallback((key: CategoryKey) => {
    setActiveCategories((previous) => {
      const next = new Set(previous);
      if (next.has(key)) {
        if (next.size === 1) return previous;
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  // Selection persistence is handled by the same effect as individual toggles.
  const setCategories = useCallback((keys: CategoryKey[]) => {
    setActiveCategories(new Set(keys.length ? keys : DEFAULT_ACTIVE_CATEGORIES));
  }, []);

  // Share promises between refreshes and category changes so no result is lost.
  const fetchCategory = useCallback((key: CategoryKey, timeoutMs?: number): Promise<void> => {
    const pending = requests.current.get(key);
    if (pending) return pending;
    const request = (async () => {
      const cat = CATEGORIES[key];
      const geo = (await fetchJson(cat.wfsUrl, timeoutMs)) as { type?: string; features?: unknown } | null;
      if (geo?.type !== 'FeatureCollection' || !Array.isArray(geo.features)) {
        throw new Error('Invalid amenity response');
      }
      const record = { data: parseAmenities(geo.features, cat), timestamp: Date.now() };
      // Show each category as soon as it arrives; another one may take 30 seconds.
      downloaded.current.set(key, record.timestamp);
      setRecords((previous) => ({ ...previous, [key]: record }));
      // Storage failure must not discard a successful network response.
      await AsyncStorage.setItem(CACHE_KEY_PREFIX + key, JSON.stringify(record)).catch(() => {});
    })().finally(() => { requests.current.delete(key); });
    requests.current.set(key, request);
    return request;
  }, []);

  /** Returns the error to show, or null. */
  const fetchActive = useCallback(async (force: boolean, timeoutMs?: number): Promise<string | null> => {
    const keys = Array.from(activeCategories).filter((key) =>
      force || Date.now() - (downloaded.current.get(key) ?? 0) > REFETCH_AFTER);
    const results = await Promise.allSettled(keys.map((key) => fetchCategory(key, timeoutMs)));
    const failed = keys.filter((_, index) => results[index].status === 'rejected');
    return failed.length ? 'Could not load: ' + failed.map((key) => CATEGORIES[key].label).join(', ') + '.' : null;
  }, [activeCategories, fetchCategory]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    setError(await fetchActive(true));
    setLoading(false);
  }, [fetchActive]);

  useEffect(() => {
    if (!selectionLoaded) return;
    let mounted = true;
    setLoading(true);
    setError(null);
    (async () => {
      const cached: Partial<Record<CategoryKey, CacheData>> = {};
      await Promise.all(Array.from(activeCategories).map(async (key) => {
        try {
          const raw = await AsyncStorage.getItem(CACHE_KEY_PREFIX + key);
          const record = raw ? JSON.parse(raw) : null;
          if (Array.isArray(record?.data) && Number.isFinite(record?.timestamp)
            && record.data.every((item: FeatureProps) => typeof item?.id === 'string'
              && Array.isArray(item.coordinates) && item.coordinates.length === 2
              && item.coordinates.every(Number.isFinite))) {
            cached[key] = record;
          }
        } catch {}
      }));
      if (!mounted) return;
      setRecords((previous) => ({ ...cached, ...previous }));
      const missing = Array.from(activeCategories).some((key) => !cached[key] && !downloaded.current.has(key));
      if (!missing) setLoading(false);
      const failure = await fetchActive(false);
      if (!mounted) return;
      setError(failure);
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, [activeCategories, selectionLoaded, fetchActive]);

  // The connection can return without any action by the user, so failed categories are tried again.
  useEffect(() => {
    if (!error) return;
    let current = true;
    let wait = RETRY_AFTER;
    let timer = setTimeout(async function retry() {
      const failure = await fetchActive(false, RETRY_TIMEOUT);
      if (!current) return;
      setError(failure);
      wait = Math.min(wait * 2, RETRY_AFTER_MAX);
      timer = setTimeout(retry, wait);
    }, wait);
    return () => { current = false; clearTimeout(timer); };
  }, [error, fetchActive]);

  return { features, loading, error, cacheAge, isStale, hasCachedData, activeCategories, toggleCategory, setCategories, refresh };
}
