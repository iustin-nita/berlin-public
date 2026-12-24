import React from 'react';
import { Text } from 'react-native';
import { DetailsSheet } from './DetailsSheet';
import { FeatureProps } from '../../../types/api';

const { act, create } = require('react-test-renderer');

jest.mock('@gorhom/bottom-sheet', () => {
  const pass = ({ children }: any) => children;
  return { __esModule: true, default: pass, BottomSheetScrollView: pass };
});
jest.mock('@expo/vector-icons', () => ({ Feather: () => null, MaterialCommunityIcons: () => null }));
jest.mock('sonner-native', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('../../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('../../../favorites/FavoritesContext', () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }) }));
jest.mock('../../../community/useCommunityStatus', () => ({
  useCommunityStatus: () => ({ status: null, loading: false, submitting: false, error: null, refresh: jest.fn(), submitReport: jest.fn() }),
}));

async function visibleTexts(restrictions?: string): Promise<string[]> {
  const fountain: FeatureProps = {
    id: 'drink_1', title: 'Sangerhauser Weg', coordinates: [13.415, 52.431], type: 'drinking',
    drinking: { fountainType: 'Kaiser', restrictions },
  };
  let renderer: any;
  await act(async () => {
    renderer = create(
      <DetailsSheet refInstance={{ current: null }} selected={fountain} onClose={() => {}} distanceInfo={null} isOnline />
    );
  });
  const texts = renderer.root.findAllByType(Text).map((node: any) => [node.props.children].flat().join(''));
  await act(async () => renderer.unmount());
  return texts;
}

test('a fountain the city reports as broken says so', async () => {
  const notice = 'zur Zeit wegen Reparatur außer Betrieb';
  const texts = await visibleTexts(notice);
  expect(texts).toContain(notice);
  expect(texts).toContain('Out of service');
});

test('a normal fountain shows no notice', async () => {
  const texts = await visibleTexts();
  expect(texts).toContain('Kaiser');
  expect(texts).not.toContain('Notice');
  expect(texts).not.toContain('Out of service');
});
