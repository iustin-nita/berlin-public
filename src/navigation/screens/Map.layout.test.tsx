import React from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { MapScreen } from './Map';
import { MapHint } from './map/MapHint';
import { MapTopChrome } from './map/MapTopChrome';
import { StatusBanner } from './map/StatusBanner';

const { act, create } = require('react-test-renderer');

const mockFlyTo = jest.fn();
let mockData: any;
let mockOnline = true;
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
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../MapNavigationContext', () => ({ useMapNavigation: () => ({ pendingFeature: null, clearPendingFeature: jest.fn() }) }));
jest.mock('../../preferences/PreferencesContext', () => ({ usePreferences: () => ({ markerStyle: 'teardrop' }) }));
jest.mock('../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => mockOnline }));
jest.mock('../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('./map/useCachedFountainsData', () => ({ useCachedFountainsData: () => mockData }));
jest.mock('@gorhom/bottom-sheet', () => () => null);
jest.mock('./map/DetailsSheet', () => ({ DetailsSheet: () => null }));
jest.mock('./map/FilterSheet', () => ({ FilterSheet: () => null }));
jest.mock('./map/MapTopChrome', () => ({ MapTopChrome: () => null }));


const place = { id: 'toilet_1', title: 'Alexanderplatz 1', type: 'toilet', coordinates: [13.4, 52.52] };
const data = (over: object) => ({
  features: [place], loading: false, error: null, cacheAge: null, isStale: false, hasCachedData: true,
  activeCategories: new Set(['toilet']), toggleCategory: jest.fn(), setCategories: jest.fn(), refresh: jest.fn(), ...over,
});
let renderer: any;
const open = async (over: object = {}) => {
  mockData = data(over);
  await act(async () => { renderer = create(<MapScreen />); });
  // At double text size the search bar and chips take 240 points.
  await act(async () => { renderer.root.findByType(MapTopChrome).props.onHeight?.(240); });
};
beforeEach(() => { mockOnline = true; });
afterEach(async () => { await act(async () => renderer.unmount()); });

/** Top edge of the nearest absolutely placed box around a node. */
function topOf(node: any): number {
  for (let current = node; current; current = current.parent) {
    const style = StyleSheet.flatten(current.props?.style);
    if (style?.position === 'absolute' && typeof style.top === 'number') return style.top;
  }
  throw new Error('not placed');
}
const text = (value: string) => renderer.root.findAllByType(Text).find((node: any) => node.props.children === value);

test('the load failure message starts below the search bar and is not covered by a banner', async () => {
  await open({ features: [], error: 'Could not refresh: Toilets.', hasCachedData: false });
  expect(topOf(text('Unable to load amenities'))).toBeGreaterThanOrEqual(240);
  expect(renderer.root.findAllByType(StatusBanner)).toHaveLength(0);
});

test('list, banner and hint start below the search bar at any text size', async () => {
  mockOnline = false;
  await open();
  expect(topOf(text("You're offline"))).toBeGreaterThanOrEqual(240);
  if (renderer.root.findAllByType(MapHint).length) expect(topOf(text('Tap any marker'))).toBeGreaterThanOrEqual(240);
  await act(async () => { renderer.root.findByType(MapTopChrome).props.onToggleView(); });
  const list = StyleSheet.flatten(renderer.root.findByType(FlatList).props.contentContainerStyle);
  expect(list.paddingTop).toBeGreaterThanOrEqual(240);
});
