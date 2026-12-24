import React from 'react';
import * as Location from 'expo-location';
import { MapScreen } from './Map';
import { RecenterButton } from './map/RecenterButton';

const { act, create } = require('react-test-renderer');

const mockFlyTo = jest.fn();
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const pass = ({ children }: any) => children ?? null;
  return {
    Map: ({ children, onDidFinishLoadingStyle }: any) => {
      React.useEffect(() => { onDidFinishLoadingStyle(); }, []);
      return children;
    },
    Camera: ({ ref }: any) => {
      React.useImperativeHandle(ref, () => ({ flyTo: mockFlyTo }));
      return null;
    },
    GeoJSONSource: pass, Layer: pass, Images: pass, UserLocation: pass,
  };
});
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../MapNavigationContext', () => ({ useMapNavigation: () => ({ pendingFeature: null, clearPendingFeature: jest.fn() }) }));
jest.mock('../../preferences/PreferencesContext', () => ({ usePreferences: () => ({ markerStyle: 'teardrop' }) }));
jest.mock('../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => true }));
jest.mock('../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('./map/useCachedFountainsData', () => {
  const data = {
    features: [], loading: false, error: null, cacheAge: null, isStale: false, hasCachedData: false,
    activeCategories: new Set(['toilet']), toggleCategory: jest.fn(), setCategories: jest.fn(), refresh: jest.fn(),
  };
  return { useCachedFountainsData: () => data };
});
jest.mock('@gorhom/bottom-sheet', () => () => null);
jest.mock('./map/DetailsSheet', () => ({ DetailsSheet: () => null }));
jest.mock('./map/FilterSheet', () => ({ FilterSheet: () => null }));
jest.mock('./map/MapTopChrome', () => ({ MapTopChrome: () => null }));

const getPosition = Location.getCurrentPositionAsync as jest.Mock;
const at = (longitude: number, latitude: number) => ({ coords: { longitude, latitude } });
const ALEXANDERPLATZ: [number, number] = [13.4132, 52.5219];
const TIERGARTEN: [number, number] = [13.35, 52.5145];

let renderer: any;
beforeEach(async () => {
  jest.clearAllMocks();
  getPosition.mockResolvedValue(at(...ALEXANDERPLATZ));
  await act(async () => { renderer = create(<MapScreen />); });
  mockFlyTo.mockClear();
});
afterEach(async () => { await act(async () => renderer.unmount()); });

test('recenter goes to where the user is now, not where the app was opened', async () => {
  getPosition.mockResolvedValue(at(...TIERGARTEN));
  await act(async () => { await renderer.root.findByType(RecenterButton).props.onPress(); });
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: TIERGARTEN }));
});

test('recenter falls back to the last known location when no new fix is available', async () => {
  getPosition.mockRejectedValue(new Error('no fix'));
  await act(async () => { await renderer.root.findByType(RecenterButton).props.onPress(); });
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: ALEXANDERPLATZ }));
});

test('recenter does not hang when the device never returns a fix', async () => {
  jest.useFakeTimers();
  try {
    getPosition.mockReturnValue(new Promise(() => {}));
    await act(async () => {
      const done = renderer.root.findByType(RecenterButton).props.onPress();
      await jest.advanceTimersByTimeAsync(3000);
      await done;
    });
    expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: ALEXANDERPLATZ }));
  } finally { jest.useRealTimers(); }
});
