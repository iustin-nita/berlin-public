import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { FeatureProps } from '../../../types/api';
import { CategoryBar } from './CategoryBar';
import { DetailsSheet } from './DetailsSheet';
import { FilterSheet } from './FilterSheet';
import { ListViewItem } from './ListViewItem';
import { SearchBar } from './SearchBar';

const { act, create } = require('react-test-renderer');

let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true, default: () => ({ width: 393, height: 852, scale: 3, fontScale: mockFontScale }),
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const Sheet = React.forwardRef(({ children }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ expand: jest.fn(), close: jest.fn() }));
    return children;
  });
  return { __esModule: true, default: Sheet, BottomSheetScrollView: ({ children }: any) => children, BottomSheetBackdrop: () => null };
});
jest.mock('@expo/vector-icons', () => ({ Feather: () => null, MaterialCommunityIcons: () => null }));
jest.mock('sonner-native', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('../../../utils/haptics', () => ({ lightImpact: jest.fn(), selectionFeedback: jest.fn() }));
jest.mock('../../../favorites/FavoritesContext', () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }) }));
jest.mock('../../../community/useCommunityStatus', () => ({
  useCommunityStatus: () => ({ status: null, loading: false, submitting: false, error: null, refresh: jest.fn(), submitReport: jest.fn() }),
}));

const toilet: FeatureProps = {
  id: 'toilet_1', title: 'Alexanderplatz 1 / Karl-Liebknecht-Straße', type: 'toilet', coordinates: [13.4, 52.52], toilet: { payment: 'Karte/App' },
};
const noop = () => {};
let renderer: any;
const render = (element: React.ReactElement) => act(async () => { renderer = create(element); });
afterEach(async () => { await act(async () => renderer.unmount()); });

const styleOf = (node: any) => StyleSheet.flatten(node?.props?.style) ?? {};
const textNode = (value: string) => renderer.root.findAllByType(Text).find((node: any) => node.props.children === value);

test('no box around text has a fixed height that would cut it', async () => {
  await render(<>
    <CategoryBar activeCategories={new Set(['toilet'])} onToggle={noop} onOpenFilters={noop} />
    <SearchBar onResult={noop} viewMode="map" onToggleView={noop} />
    <FilterSheet visible activeCategories={new Set(['toilet'])} onToggle={noop} setCategories={noop} onClose={noop} />
    <DetailsSheet refInstance={{ current: null }} selected={toilet} onClose={noop} distanceInfo={null} isOnline />
  </>);
  const cut = new Set<string>();
  for (const node of renderer.root.findAllByType(Text)) {
    for (let box = node.parent; box; box = box.parent) {
      if (typeof styleOf(box).height === 'number') cut.add([node.props.children].flat().join(''));
    }
  }
  expect([...cut]).toEqual([]);
});

test.each([[1, 1, 'row', 110], [2, undefined, 'column', 'auto']])(
  'text size x%s: title lines %s, detail rows as %s',
  async (scale, lines, direction, labelWidth) => {
    mockFontScale = scale as number;
    await render(<>
      <ListViewItem item={toilet} userLocation={null} onPress={noop} />
      <DetailsSheet refInstance={{ current: null }} selected={{ ...toilet, title: 'Sheet' }} onClose={noop} distanceInfo={null} isOnline />
    </>);
    expect(textNode(toilet.title).props.numberOfLines).toBe(lines);
    expect(styleOf(textNode('Payment')).width).toBe(labelWidth);
    expect(styleOf(textNode('Payment').parent.parent).flexDirection ?? styleOf(textNode('Payment').parent).flexDirection).toBe(direction);
  },
);
