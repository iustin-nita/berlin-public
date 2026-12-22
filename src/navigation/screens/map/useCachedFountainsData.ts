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
  const requests = useRef(new Map<CategoryKey, Promise<CacheData>>());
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
  const fetchCategory = useCallback((key: CategoryKey): Promise<CacheData> => {
    const pending = requests.current.get(key);
    if (pending) return pending;
    const request = (async () => {
      const cat = CATEGORIES[key];
      const geo = (await fetchJson(cat.wfsUrl)) as { type?: string; features?: unknown } | null;
      if (geo?.type !== 'FeatureCollection' || !Array.isArray(geo.features)) {
        throw new Error('Invalid amenity response');
      }
      const record = { data: parseAmenities(geo.features, cat), timestamp: Date.now() };
      // Storage failure must not discard a successful network response.
      await AsyncStorage.setItem(CACHE_KEY_PREFIX + key, JSON.stringify(record)).catch(() => {});
      return record;
    })().finally(() => { requests.current.delete(key); });
    requests.current.set(key, request);
    return request;
  }, []);

  const fetchActive = useCallback(async (force: boolean) => {
    const keys = Array.from(activeCategories).filter((key) =>
      force || Date.now() - (downloaded.current.get(key) ?? 0) > REFETCH_AFTER);
    const results = await Promise.allSettled(keys.map(fetchCategory));
    const updates: Partial<Record<CategoryKey, CacheData>> = {};
    const failed: string[] = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') updates[keys[index]] = result.value;
      else failed.push(CATEGORIES[keys[index]].label);
    });
    return { updates, error: failed.length ? 'Could not load: ' + failed.join(', ') + '.' : null };
  }, [activeCategories, fetchCategory]);

  const showResult = useCallback((result: Awaited<ReturnType<typeof fetchActive>>) => {
    for (const [key, record] of Object.entries(result.updates)) downloaded.current.set(key as CategoryKey, record.timestamp);
    setRecords((previous) => ({ ...previous, ...result.updates }));
    setError(result.error);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    showResult(await fetchActive(true));
  }, [fetchActive, showResult]);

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
      const result = await fetchActive(false);
      if (mounted) showResult(result);
    })();
    return () => { mounted = false; };
  }, [activeCategories, selectionLoaded, fetchActive, showResult]);

  return { features, loading, error, cacheAge, isStale, hasCachedData, activeCategories, toggleCategory, setCategories, refresh };
}
