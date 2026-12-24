import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FeatureProps } from '../types/api';

export type FavoriteItem = FeatureProps & {
  dateAdded: number;
};

type FavoritesMap = Record<string, FavoriteItem>;

type FavoritesContextValue = {
  favorites: FavoriteItem[];
  isFavorite: (id: string) => boolean;
  addFavorite: (item: FeatureProps) => void;
  removeFavorite: (id: string) => void;
  toggleFavorite: (item: FeatureProps) => void;
};

const FavoritesContext = React.createContext<FavoritesContextValue | undefined>(undefined);

const STORAGE_KEY = 'favorites:v2';

/** Read saved favorites, including the older v1 format. Rejects when storage cannot be read. */
async function readStoredFavorites(): Promise<FavoritesMap> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  const oldRaw = raw ? null : await AsyncStorage.getItem('favorites:v1');
  try {
    if (raw) return JSON.parse(raw) as FavoritesMap;
    if (!oldRaw) return {};
    const oldParsed = JSON.parse(oldRaw) as Record<string, FeatureProps> | FeatureProps[];
    const items = Array.isArray(oldParsed) ? oldParsed : Object.values(oldParsed);
    return Object.fromEntries(items.map((item) => [item.id, { ...item, dateAdded: Date.now() }]));
  } catch (e) {
    if (__DEV__) console.warn('[Favorites] Saved favorites are not readable', e);
    return {};
  }
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [map, setMap] = React.useState<FavoritesMap>({});

  // Nothing is written before the saved list has been read: a write from an
  // empty start would replace every saved favorite.
  const [loaded, setLoaded] = React.useState(false);
  const loading = React.useRef<Promise<void> | null>(null);

  const load = React.useCallback(() => {
    loading.current ??= (async () => {
      try {
        const stored = await readStoredFavorites();
        // Keep favorites the user added while the list was still loading.
        setMap((prev) => ({ ...stored, ...prev }));
        setLoaded(true);
      } catch (e) {
        loading.current = null; // try again on the next change
        if (__DEV__) console.warn('[Favorites] Failed to load from AsyncStorage, using in-memory storage', e);
      }
    })();
    return loading.current;
  }, []);

  React.useEffect(() => { load(); }, [load]);

  React.useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map)).catch((e) => {
        if (__DEV__) console.warn('[Favorites] Failed to persist to AsyncStorage', e);
      });
    } else if (Object.keys(map).length) {
      load();
    }
  }, [map, loaded, load]);

  const isFavorite = React.useCallback((id: string) => !!map[id], [map]);

  const addFavorite = React.useCallback(
    (item: FeatureProps) => {
      setMap((prev) => ({ ...prev, [item.id]: { ...item, dateAdded: Date.now() } }));
    },
    []
  );

  const removeFavorite = React.useCallback(
    (id: string) => {
      setMap((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    []
  );

  const toggleFavorite = React.useCallback(
    (item: FeatureProps) => {
      setMap((prev) => {
        const next = { ...prev };
        if (next[item.id]) {
          delete next[item.id];
        } else {
          next[item.id] = { ...item, dateAdded: Date.now() };
        }
        return next;
      });
    },
    []
  );

  const value = React.useMemo(
    () => ({
      favorites: Object.values(map),
      isFavorite,
      addFavorite,
      removeFavorite,
      toggleFavorite,
    }),
    [map, isFavorite, addFavorite, removeFavorite, toggleFavorite]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = React.useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}
