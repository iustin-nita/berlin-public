import React from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { toast } from 'sonner-native';
import { FeatureProps } from '../../types/api';
import { openDirections } from './map/navigationIntents';
import { MapScreen } from './Map';

const { act, create } = require('react-test-renderer');

const mockFlyTo = jest.fn();
const mockMapMounted = jest.fn();
let mockData: Record<string, unknown>;
let mockNavigation: { pendingFeature: FeatureProps | null; clearPendingFeature: jest.Mock };

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@maplibre/maplibre-react-native', () => {
  const { createElement, forwardRef, useEffect, useImperativeHandle } = require('react');
  const stub = (name: string) => (props: object) => createElement(name, props);
  return {
    Map: (props: object) => {
      useEffect(() => { mockMapMounted(); }, []);
      return createElement('MapView', props);
    },
    Camera: forwardRef((props: object, ref: unknown) => {
      useImperativeHandle(ref, () => ({ flyTo: mockFlyTo }));
      return createElement('Camera', props);
    }),
    GeoJSONSource: forwardRef((props: object, _ref: unknown) => createElement('GeoJSONSource', props)),
    Layer: stub('Layer'),
    Images: stub('Images'),
    UserLocation: stub('UserLocation'),
  };
});
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock('sonner-native', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }));
jest.mock('../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => true }));
jest.mock('../../preferences/PreferencesContext', () => ({ usePreferences: () => ({ markerStyle: 'teardrop' }) }));
jest.mock('../MapNavigationContext', () => ({ useMapNavigation: () => mockNavigation }));
jest.mock('./map/useCachedFountainsData', () => ({ useCachedFountainsData: () => mockData }));
jest.mock('./map/MapTopChrome', () => ({ MapTopChrome: (props: object) => require('react').createElement('TopChrome', props) }));
jest.mock('./map/navigationIntents', () => ({ openDirections: jest.fn(async () => {}) }));
jest.mock('./map/FilterSheet', () => ({ FilterSheet: () => null }));
jest.mock('./map/DetailsSheet', () => ({ DetailsSheet: (props: object) => require('react').createElement('DetailsSheet', props) }));
jest.mock('./map/MapHint', () => ({ MapHint: (props: object) => require('react').createElement('MapHint', props) }));
jest.mock('../../components/CategoryIcon', () => ({ CategoryIcon: () => null }));
jest.mock('@expo/vector-icons', () => ({ Feather: () => null }));

const BERLIN = [13.405, 52.52];
const location = Location as jest.Mocked<typeof Location>;
const place = (id: string): FeatureProps => ({ id, title: id, type: 'toilet', coordinates: [13.41, 52.52] });
const allow = (granted: boolean, canAskAgain = true) =>
  location.getForegroundPermissionsAsync.mockResolvedValue({ granted, canAskAgain } as Location.LocationPermissionResponse);
const standAt = (longitude: number, latitude: number) =>
  location.getCurrentPositionAsync.mockResolvedValue({ coords: { longitude, latitude } } as Location.LocationObject);

let tree: any;
const find = (type: string) => tree.root.findAllByType(type);
const text = (): string => find('Text').flatMap((node: any) => node.props.children).join(' ');
async function open() {
  await act(async () => { tree = create(<MapScreen />); });
  await act(async () => { find('MapView')[0].props.onDidFinishLoadingStyle(); });
  await act(async () => { find('MapView')[0].props.onDidFinishRenderingMapFully(); });
}
const tap = (label: string) => act(async () => {
  tree.root.findAll((node: any) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress();
});
const tapMarkers = (...ids: string[]) => act(async () => {
  await find('GeoJSONSource')[0].props.onPress({ nativeEvent: { features: ids.map((id) => ({ properties: { id } })) } });
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockData = {
    features: [place('a'), place('b')], loading: false, error: null, cacheAge: 0, isStale: false, hasCachedData: true,
    activeCategories: new Set(['toilet']), toggleCategory: jest.fn(), setCategories: jest.fn(), refresh: jest.fn(async () => {}),
  };
  mockNavigation = { pendingFeature: null, clearPendingFeature: jest.fn(() => { mockNavigation = { ...mockNavigation, pendingFeature: null }; }) };
  allow(false);
});
afterEach(async () => { await act(async () => tree.unmount()); });

test('a user in California is taken to Berlin, never to an empty map', async () => {
  allow(true);
  standAt(-122.009, 37.3349);
  await open();
  await tap('Recenter map to my location');
  await tap('Recenter map to my location');
  expect(mockFlyTo.mock.calls.map(([target]) => target.center)).toEqual([BERLIN, BERLIN, BERLIN]);
  expect(toast).toHaveBeenCalledWith('You are outside Berlin', expect.anything());
  await act(async () => find('TopChrome')[0].props.onToggleView());
  expect(text()).toContain('Outside Berlin');
  expect(text()).not.toContain(' km · ');
});

test('recenter uses the newest position in Berlin', async () => {
  allow(true);
  standAt(13.4, 52.52);
  await open();
  standAt(13.3, 52.5);
  await tap('Recenter map to my location');
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [13.3, 52.5] }));
});

/** Makes the next position wait until the returned function is called. */
const delayPosition = () => {
  let resolvePosition!: (value: Location.LocationObject) => void;
  location.getCurrentPositionAsync.mockReturnValue(new Promise((resolve) => { resolvePosition = resolve; }));
  return (longitude: number, latitude: number) =>
    act(async () => resolvePosition({ coords: { longitude, latitude } } as Location.LocationObject));
};

test('a late position does not move the map away from the chosen place', async () => {
  allow(true);
  const arrive = delayPosition();
  await open();
  await act(async () => find('TopChrome')[0].props.onSearchResult([13.45, 52.5]));
  await arrive(13.4, 52.52);
  expect(mockFlyTo).toHaveBeenCalledTimes(1);
});

test('a late position does not move the map away from a tapped marker', async () => {
  allow(true);
  const arrive = delayPosition();
  await open();
  await tapMarkers('a');
  await arrive(13.4, 52.52);
  expect(mockFlyTo).not.toHaveBeenCalled();
});

test('recenter answers at once and ignores the new position when the user moved on', async () => {
  allow(true);
  standAt(13.4, 52.52);
  await open();
  mockFlyTo.mockClear();
  const arrive = delayPosition();
  await tap('Recenter map to my location');
  expect(mockFlyTo.mock.calls.map(([target]) => target.center)).toEqual([[13.4, 52.52]]);
  await act(async () => find('MapView')[0].props.onRegionWillChange({ nativeEvent: { userInteraction: true } }));
  await arrive(13.3, 52.5);
  expect(mockFlyTo).toHaveBeenCalledTimes(1);
});

test('a second recenter tap still ends at the new position', async () => {
  allow(true);
  standAt(13.4, 52.52);
  await open();
  const arrive = delayPosition();
  await tap('Recenter map to my location');
  await act(async () => find('MapView')[0].props.onRegionWillChange({ nativeEvent: { userInteraction: true } }));
  await tap('Recenter map to my location');
  await arrive(13.3, 52.5);
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [13.3, 52.5] }));
});

test('recenter shows that it is waiting for the first position', async () => {
  await open();
  allow(true);
  const arrive = delayPosition();
  await tap('Recenter map to my location');
  await tap('Recenter map to my location');
  expect(location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
  expect(find('ActivityIndicator')).toHaveLength(1);
  await arrive(13.4, 52.52);
  expect(find('ActivityIndicator')).toHaveLength(0);
  expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [13.4, 52.52] }));
});

test('a favorite opens with the current details, not the saved ones', async () => {
  mockNavigation.pendingFeature = { ...place('a'), title: 'old title', coordinates: [13.2, 52.4] };
  mockData = { ...mockData, features: [] };
  await open();
  expect(find('DetailsSheet')[0].props.selected.title).toBe('old title');
  mockData = { ...mockData, features: [place('a')] };
  await act(async () => tree.update(<MapScreen />));
  expect(find('DetailsSheet')[0].props.selected.title).toBe('a');
  await act(async () => find('DetailsSheet')[0].props.onNavigate());
  expect(openDirections).toHaveBeenCalledWith({ latitude: 52.52, longitude: 13.41, name: 'a' });
});

test('permission given in Settings is picked up when the app returns', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  await open();
  expect(find('UserLocation')).toHaveLength(0);
  allow(true);
  standAt(13.4, 52.52);
  await act(async () => { listen.mock.calls.forEach(([, listener]) => listener('active')); });
  expect(find('UserLocation')).toHaveLength(1);
});

test('stacked markers offer a choice before opening details', async () => {
  await open();
  await tapMarkers('a', 'b', 'b');
  expect(find('DetailsSheet')[0].props.selected).toBeNull();
  expect(text()).toContain('Select a place:');
  await act(async () => find('TopChrome')[0].props.onToggleView());
  expect(text()).not.toContain('Select a place:');
  await act(async () => find('TopChrome')[0].props.onToggleView());
  expect(text()).toContain('Select a place:');
  await tapMarkers('a');
  expect(find('DetailsSheet')[0].props.selected.id).toBe('a');
  expect(text()).not.toContain('Select a place:');
});

test('chargers that read the same open directly instead of asking', async () => {
  const charger = (id: string): FeatureProps => ({ ...place(id), title: 'Altstädter Ring 20', type: 'evCharging', evCharging: { powerKw: 11 } });
  mockData = { ...mockData, features: [charger('x'), charger('y')] };
  await open();
  await tapMarkers('y', 'x');
  expect(text()).not.toContain('Select a place:');
  expect(find('DetailsSheet')[0].props.selected.title).toBe('Altstädter Ring 20');
});

test('a map that is still blank shows a spinner until it is drawn', async () => {
  await act(async () => { tree = create(<MapScreen />); });
  expect(find('ActivityIndicator')).toHaveLength(1);
  await act(async () => find('TopChrome')[0].props.onToggleView());
  expect(find('ActivityIndicator')).toHaveLength(0);
  await act(async () => find('TopChrome')[0].props.onToggleView());
  await act(async () => { find('MapView')[0].props.onDidFailLoadingMap(); });
  expect(find('ActivityIndicator')).toHaveLength(0);
  expect(text()).toContain('Map failed to load');
  await tap('Retry loading amenity data');
  expect(find('ActivityIndicator')).toHaveLength(1);
  await act(async () => { find('MapView')[0].props.onDidFinishLoadingStyle(); });
  expect(find('ActivityIndicator')).toHaveLength(1);
  await act(async () => { find('MapView')[0].props.onDidFinishRenderingMapFully(); });
  expect(find('ActivityIndicator')).toHaveLength(0);
});

test('the hint waits for a drawn map, and missing tiles do not keep the map loading', async () => {
  jest.useFakeTimers();
  try {
    await act(async () => { tree = create(<MapScreen />); });
    await act(async () => { find('MapView')[0].props.onDidFinishLoadingStyle(); });
    expect(find('MapHint')).toHaveLength(0);
    await act(async () => { jest.advanceTimersByTime(15000); });
    expect(find('ActivityIndicator')).toHaveLength(0);
    expect(find('MapHint')).toHaveLength(1);
  } finally {
    jest.useRealTimers();
  }
});

test('a map that failed to load is opened again by itself', async () => {
  jest.useFakeTimers();
  try {
    await act(async () => { tree = create(<MapScreen />); });
    await act(async () => { find('MapView')[0].props.onDidFailLoadingMap(); });
    await act(async () => { jest.advanceTimersByTime(15000); });
    expect(mockMapMounted).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Map failed to load');
    await act(async () => { find('MapView')[0].props.onDidFinishLoadingStyle(); });
    expect(text()).not.toContain('Map failed to load');
    await act(async () => { jest.advanceTimersByTime(120000); });
    expect(mockMapMounted).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

test('a saved map stays usable when its update fails', async () => {
  await open();
  await act(async () => { find('MapView')[0].props.onDidFailLoadingMap(); });
  expect(text()).not.toContain('Map failed to load');
  expect(find('GeoJSONSource')).toHaveLength(1);
});

test('without saved places the failed map does not promise any', async () => {
  mockData = { ...mockData, features: [], error: 'Could not load: Toilets.', cacheAge: null, hasCachedData: false };
  await act(async () => { tree = create(<MapScreen />); });
  await act(async () => { find('MapView')[0].props.onDidFailLoadingMap(); });
  expect(text()).toContain('Check your connection');
  expect(text()).not.toContain('Saved amenities');
});

test('a favorite opens while the map is still missing', async () => {
  await act(async () => { tree = create(<MapScreen />); });
  mockNavigation = { ...mockNavigation, pendingFeature: place('a') };
  await act(async () => tree.update(<MapScreen />));
  expect(find('DetailsSheet')[0].props.selected.id).toBe('a');
  expect(mockNavigation.pendingFeature).toBeNull();
});

test('a failed first load shows one card with a working Retry', async () => {
  mockData = { ...mockData, features: [], error: 'Could not load: Toilets.', cacheAge: null, hasCachedData: false };
  await open();
  expect(text()).toContain('Unable to load amenities');
  expect(text()).not.toContain('Some amenities could not be updated');
  await tap('Retry loading amenity data');
  expect(mockData.refresh).toHaveBeenCalledTimes(1);
});

test('the last active category stays on', async () => {
  await open();
  await act(async () => find('TopChrome')[0].props.onToggleCategory('toilet'));
  expect(mockData.toggleCategory).not.toHaveBeenCalled();
  await act(async () => find('TopChrome')[0].props.onToggleCategory('bbq'));
  expect(mockData.toggleCategory).toHaveBeenCalledWith('bbq');
});
