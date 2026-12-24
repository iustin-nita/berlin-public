import { readFileSync } from 'node:fs';
import React from 'react';
import { Text } from 'react-native';
import { FeatureProps } from '../../../types/api';
import { hoursInEnglish, valueInEnglish } from './cityEnglish';
import { DetailsSheet } from './DetailsSheet';

const { act, create } = require('react-test-renderer');
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const Sheet = React.forwardRef(({ children }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ expand: jest.fn(), close: jest.fn() }));
    return children;
  });
  return { __esModule: true, default: Sheet, BottomSheetScrollView: ({ children }: any) => children };
});
jest.mock('@expo/vector-icons', () => ({ Feather: () => null, MaterialCommunityIcons: () => null }));
jest.mock('sonner-native', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('../../../utils/haptics', () => ({ lightImpact: jest.fn() }));
jest.mock('../../../favorites/FavoritesContext', () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }) }));
jest.mock('../../../community/useCommunityStatus', () => ({
  useCommunityStatus: () => ({ status: null, loading: false, submitting: false, error: null, refresh: jest.fn(), submitReport: jest.fn() }),
}));

/** The tables in docs/city-values.md list every value the feeds contain. */
const documented = readFileSync('docs/city-values.md', 'utf8').split('\n### ').slice(1).flatMap((section) => {
  const translate = /^(Toilet opening hours|Fountain season)/.test(section) ? hoursInEnglish : valueInEnglish;
  return section.split('\n').flatMap((line) => {
    const row = line.match(/^\| (.+) \| (.+) \| \d+ \|$/);
    if (!row) return [];
    const [german, english] = [row[1], row[2]].map((cell) => cell.replace(/<br>/g, '\n'));
    return [{ german, english: english === '(stays)' ? german : english, translate }];
  });
});

test('every documented city value is shown as documented', () => {
  expect(documented.length).toBeGreaterThan(90);
  for (const { german, english, translate } of documented) expect(translate(german)).toBe(english);
});

test.each([
  'Mo-Fr nach Vereinbarung', // an unknown word
  'Mai 2027', // a year is not a time
  '01.06.-31.08.', // neither is a date
  'Mo 8-18 Uhr, Tel. 030 1234',
])('"%s" stays in German as a whole', (text) => {
  expect(hoursInEnglish(text)).toBe(text);
});

test('names and new notices stay as they are', () => {
  for (const text of ['Wall GmbH', 'Zum Frosch', 'wegen Wasserrohrbruch außer Betrieb']) expect(valueInEnglish(text)).toBe(text);
});

async function visibleTexts(selected: Partial<FeatureProps>): Promise<string[]> {
  let renderer: any;
  const place = { id: 'x', title: 'Britzer Garten', coordinates: [13.4, 52.5], ...selected } as FeatureProps;
  await act(async () => { renderer = create(<DetailsSheet selected={place} onClose={() => {}} distanceInfo={null} isOnline />); });
  const texts = renderer.root.findAllByType(Text).map((node: any) => [node.props.children].flat().join(''));
  await act(async () => renderer.unmount());
  return texts;
}

test('the details of a fountain and a toilet are in English', async () => {
  expect(await visibleTexts({
    type: 'drinking',
    drinking: { restrictions: 'zur Zeit wegen Reparatur außer Betrieb', fountainType: 'Kaiser', info: 'Betriebszeit: Mai bis Oktober, Link: https://www.bwb.de', infoUrl: 'https://www.bwb.de' },
  })).toEqual(expect.arrayContaining(['Out of service for repair', 'Kaiser', 'May to October']));
  expect(await visibleTexts({ type: 'toilet', toilet: { hours: '24h', payment: 'Karte/App', operator: 'Bezirk' } }))
    .toEqual(expect.arrayContaining(['24 hours', '24/7', 'Card or app', 'District']));
});
