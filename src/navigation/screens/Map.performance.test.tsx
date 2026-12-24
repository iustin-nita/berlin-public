import React from 'react';
import { FlatList } from 'react-native';
import { MapScreen } from './Map';
import { DetailsSheet } from './map/DetailsSheet';
import { MapTopChrome } from './map/MapTopChrome';
import * as utils from './map/utils';

const { act, create } = require('react-test-renderer');

const mockFlyTo = jest.fn();
const mockSourceRender = jest.fn();
let mockMoveMap: (zoom: number) => void;
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const pass = ({ children }: any) => children ?? null;
  return {
    Map: ({ children, onDidFinishLoadingStyle, onRegionDidChange }: any) => {
      mockMoveMap = (zoom) => onRegionDidChange({ nativeEvent: { zoom, center: [13.4, 52.5] } });
      React.useEffect(() => { onDidFinishLoadingStyle(); }, []);
      return children;
    },
    Camera: ({ ref }: any) => {
      React.useImperativeHandle(ref, () => ({ flyTo: mockFlyTo }));
      return null;
    },
    // Like the real component: memoized, so new props mean new work.
    GeoJSONSource: React.memo((props: any) => { mockSourceRender(props); return null; }),
    Layer: pass, Images: pass, UserLocation: pass,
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
jest.mock('../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => true }));
jest.mock('../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('./map/useCachedFountainsData', () => {
  const data = {
    features: [
      { id: 'far', title: 'Far', type: 'toilet', coordinates: [13.6, 52.6] },
      { id: 'near', title: 'Near', type: 'toilet', coordinates: [13.401, 52.501] },
    ], loading: false, error: null, cacheAge: null, isStale: false, hasCachedData: false,
    activeCategories: new Set(['toilet']), toggleCategory: jest.fn(), setCategories: jest.fn(), refresh: jest.fn(),
  };
  return { useCachedFountainsData: () => data };
});
jest.mock('sonner-native', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('@gorhom/bottom-sheet', () => () => null);
jest.mock('./map/DetailsSheet', () => ({ DetailsSheet: () => null }));
jest.mock('./map/FilterSheet', () => ({ FilterSheet: () => null }));
jest.mock('./map/MapTopChrome', () => ({ MapTopChrome: () => null }));


const measure = jest.spyOn(utils, 'haversineDistance');
let renderer: any;
beforeEach(async () => {
  jest.clearAllMocks();
  await act(async () => { renderer = create(<MapScreen />); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });
const source = () => mockSourceRender.mock.calls[mockSourceRender.mock.calls.length - 1][0];

test('moving the map does not send all places to the map again', async () => {
  mockSourceRender.mockClear();
  await act(async () => { mockMoveMap(14); });
  await act(async () => { mockMoveMap(15); });
  expect(mockSourceRender).not.toHaveBeenCalled();
});

test('places reach the map as ready text', () => {
  expect(typeof source().data).toBe('string');
  const { type, features } = JSON.parse(source().data);
  expect(type).toBe('FeatureCollection');
  expect(features[1]).toEqual({
    type: 'Feature', id: 'near', properties: { id: 'near', title: 'Near', description: '', type: 'toilet' },
    geometry: { type: 'Point', coordinates: [13.401, 52.501] },
  });
});

test('taps still work after the map has moved', async () => {
  await act(async () => { mockMoveMap(16); });
  await act(async () => { await source().onPress({ nativeEvent: { features: [{ properties: { id: 'near' } }] } }); });
  expect(renderer.root.findByType(DetailsSheet).props.selected.title).toBe('Near');
  const cluster = { properties: { cluster: true }, geometry: { type: 'Point', coordinates: [13.4, 52.5] } };
  await act(async () => { await source().onPress({ nativeEvent: { features: [cluster] } }); });
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 17 }));
});

test('distances are not computed while only the map is visible', () => {
  expect(measure).not.toHaveBeenCalled();
});

test('the list shows the nearest place first', async () => {
  await act(async () => { renderer.root.findByType(MapTopChrome).props.onToggleView(); });
  expect(renderer.root.findByType(FlatList).props.data.map((item: any) => item.id)).toEqual(['near', 'far']);
});
