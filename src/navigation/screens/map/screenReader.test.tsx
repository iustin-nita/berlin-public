import React from 'react';
import { AccessibilityInfo, TextInput } from 'react-native';
import { FeatureProps } from '../../../types/api';
import { ChoiceBar } from './ChoiceBar';
import { DetailsSheet } from './DetailsSheet';
import { FilterSheet } from './FilterSheet';
import { ListViewItem } from './ListViewItem';
import { MapHint } from './MapHint';
import { MapScaleBar } from './MapScaleBar';
import { SearchBar } from './SearchBar';
import { Favorites } from '../Favorites';

const { act, create } = require('react-test-renderer');

const mockToggleFavorite = jest.fn();
const mockToilet = {
  id: 'toilet_1', title: 'Alexanderplatz 1', description: 'Mitte', type: 'toilet', coordinates: [13.4, 52.52], dateAdded: 1,
};
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const Sheet = React.forwardRef(({ children }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ expand: jest.fn(), close: jest.fn() }));
    return children;
  });
  return { __esModule: true, default: Sheet, BottomSheetScrollView: ({ children }: any) => children, BottomSheetBackdrop: () => null };
});
jest.mock('@expo/vector-icons', () => ({ Feather: () => null, MaterialCommunityIcons: () => null }));
jest.mock('@react-navigation/elements', () => ({ Text: require('react-native').Text }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('sonner-native', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('expo-location', () => ({ getForegroundPermissionsAsync: async () => ({ status: 'denied' }) }));
jest.mock('../../../utils/haptics', () => ({ lightImpact: jest.fn(), selectionFeedback: jest.fn() }));
jest.mock('../../MapNavigationContext', () => ({ useMapNavigation: () => ({ navigateToFeature: jest.fn() }) }));
jest.mock('../../../favorites/FavoritesContext', () => ({
  useFavorites: () => ({ favorites: [mockToilet], isFavorite: () => false, toggleFavorite: mockToggleFavorite }),
}));
jest.mock('../../../community/useCommunityStatus', () => ({
  useCommunityStatus: () => ({
    status: { totals: { working: 3, notWorking: 1 }, myVote: 'working', confidence: 1 },
    loading: false, submitting: false, error: null, refresh: jest.fn(), submitReport: jest.fn(),
  }),
}));

const toilet = mockToilet as unknown as FeatureProps;
let renderer: any;
const render = (element: React.ReactElement) => act(async () => { renderer = create(element); });
afterEach(async () => { await act(async () => renderer.unmount()); });

/** Everything a screen reader treats as a button, with what it reads out. */
const buttons = () => renderer.root
  .findAll((node: any) => typeof node.type === 'string' && typeof node.props.onClick === 'function')
  .map((node: any) => node.props);
const texts = (node: any): string => typeof node === 'string' ? node : (node.children ?? []).map(texts).join('');

test('vote buttons say their count and which one is my vote', async () => {
  await render(<DetailsSheet refInstance={{ current: null }} selected={toilet} onClose={() => {}} distanceInfo={null} isOnline />);
  const open = buttons().find((props: any) => props.accessibilityLabel === 'Open, 3 reports');
  const closed = buttons().find((props: any) => props.accessibilityLabel === 'Closed, 1 report');
  expect(open?.accessibilityState).toMatchObject({ selected: true, disabled: false });
  expect(closed?.accessibilityState).toMatchObject({ selected: false });
});

test('a list row says what the place is and how far away', async () => {
  await render(<ListViewItem item={toilet} userLocation={[13.4, 52.521]} onPress={() => {}} />);
  expect(buttons()[0].accessibilityLabel).toBe('Alexanderplatz 1, Toilets, Mitte, 111 m · 1 min');
});

test('a favorite says what it is and can be removed without the star button', async () => {
  await render(<Favorites />);
  const card = renderer.root.findAll((node: any) => typeof node.type === 'string' && node.props.accessibilityActions)[0];
  expect(card.props.accessibilityLabel).toBe('Alexanderplatz 1, Toilets, Mitte');
  expect(card.props.accessibilityActions).toEqual([{ name: 'remove', label: 'Remove from favorites' }]);
  await act(async () => { card.props.onAccessibilityAction({ nativeEvent: { actionName: 'remove' } }); });
  expect(mockToggleFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: 'toilet_1' }));
});

test('every tappable control is announced as a button', async () => {
  const noop = () => {};
  await render(<>
    <ChoiceBar candidates={[toilet, { ...toilet, id: 'b' }]} onPick={noop} />
    <FilterSheet visible activeCategories={new Set(['toilet'])} onToggle={noop} setCategories={noop} onClose={noop} />
    <SearchBar onResult={noop} viewMode="map" onToggleView={noop} />
  </>);
  const input = renderer.root.findByType(TextInput);
  await act(async () => { input.props.onChangeText('Alex'); });
  const silent = renderer.root
    .findAll((node: any) => typeof node.type === 'string' && typeof node.props.onClick === 'function' && node.props.accessibilityRole !== 'button' && !node.props.onChangeText)
    .map((node: any) => node.props.accessibilityLabel ?? texts(node));
  expect(silent).toEqual([]);
});

test('the scale bar reads as one phrase', async () => {
  await render(<MapScaleBar zoomLevel={15} latitude={52.52} />);
  expect(renderer.root.findAll((node: any) => /^Map scale: \d+ m$/.test(node.props.accessibilityLabel ?? '')).length).toBeGreaterThan(0);
});

test.each([[true, 0], [false, 1]])('hint with screen reader %s closes by itself %s times', async (enabled, times) => {
  jest.useFakeTimers();
  const spy = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(enabled);
  const onDismiss = jest.fn();
  await render(<MapHint onDismiss={onDismiss} />);
  await act(async () => { await jest.advanceTimersByTimeAsync(6000); });
  expect(onDismiss).toHaveBeenCalledTimes(times);
  spy.mockRestore();
  jest.useRealTimers();
});
