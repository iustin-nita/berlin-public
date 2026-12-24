import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { MapScreen } from './Map';
import { MapTopChrome } from './map/MapTopChrome';

const { act, create } = require('react-test-renderer');

const mockFlyTo = jest.fn();
let mockMapProps: any;
let mockOnline = true;
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const pass = ({ children }: any) => children ?? null;
  return {
    Map: ({ children, onDidFinishLoadingStyle, ...props }: any) => {
      mockMapProps = props;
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
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { longitude: 13.4, latitude: 52.5 } })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../MapNavigationContext', () => ({ useMapNavigation: () => ({ pendingFeature: null, clearPendingFeature: jest.fn() }) }));
jest.mock('../../preferences/PreferencesContext', () => ({ usePreferences: () => ({ markerStyle: 'teardrop' }) }));
jest.mock('../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => mockOnline }));
jest.mock('../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('./map/useCachedFountainsData', () => {
  const data = {
    features: [], loading: false, error: null, cacheAge: null, isStale: false, hasCachedData: false,
    activeCategories: new Set(['toilet']), toggleCategory: jest.fn(), setCategories: jest.fn(), refresh: jest.fn(),
  };
  return { useCachedFountainsData: () => data };
});
jest.mock('sonner-native', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('@gorhom/bottom-sheet', () => () => null);
jest.mock('./map/DetailsSheet', () => ({ DetailsSheet: () => null }));
jest.mock('./map/FilterSheet', () => ({ FilterSheet: () => null }));
jest.mock('./map/MapTopChrome', () => ({ MapTopChrome: () => null }));


let renderer: any;
beforeEach(async () => {
  mockOnline = true;
  await act(async () => { renderer = create(<MapScreen />); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });
const labelled = (label: string) => renderer.root.findAll((node: any) => node.props.accessibilityLabel === label);

test('the map and its buttons are hidden from screen readers while the list covers them', async () => {
  expect(mockMapProps.importantForAccessibility).toBe('auto');
  expect(labelled('Recenter map to my location').length).toBeGreaterThan(0);
  await act(async () => { renderer.root.findByType(MapTopChrome).props.onToggleView(); });
  expect(mockMapProps.accessibilityElementsHidden).toBe(true);
  expect(mockMapProps.importantForAccessibility).toBe('no-hide-descendants');
  expect(labelled('Recenter map to my location')).toHaveLength(0);
});

test('going offline is announced once', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
  mockOnline = false;
  await act(async () => { renderer.update(<MapScreen />); });
  await act(async () => { renderer.update(<MapScreen />); });
  expect(announce.mock.calls).toEqual([["You're offline"]]);
  announce.mockRestore();
});
