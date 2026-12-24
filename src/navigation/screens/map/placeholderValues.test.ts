import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWithTimeout } from '../../../constants/datasets';
import { CategoryKey } from '../../../constants/categories';
import { FeatureProps } from '../../../types/api';
import { useCachedFountainsData } from './useCachedFountainsData';

const { act, create } = require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../../constants/datasets', () => ({ fetchWithTimeout: jest.fn() }));

let value: ReturnType<typeof useCachedFountainsData>;
function Harness() { value = useCachedFountainsData(); return null; }

/** Run one city record through the same path the app uses. */
async function load(category: CategoryKey, properties: Record<string, unknown>): Promise<FeatureProps> {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('category:selection:v1', JSON.stringify([category]));
  (fetchWithTimeout as jest.Mock).mockResolvedValue({
    json: async () => ({ type: 'FeatureCollection', features: [{ id: 'x.1', geometry: { type: 'Point', coordinates: [13.4, 52.5] }, properties }] }),
  });
  let renderer: any;
  await act(async () => { renderer = create(React.createElement(Harness)); });
  const [feature] = value.features;
  await act(async () => renderer.unmount());
  return feature;
}

test('a BBQ area without a booking page has no booking link', async () => {
  const feature = await load('bbq', { bezeichn: 'Grillwiese ', buchen: '-', gebuehr: 'nein' });
  expect(feature.bbq?.bookingUrl).toBeUndefined();
  expect(feature.title).toBe('Grillwiese');
});

test('a real booking page is kept', async () => {
  const feature = await load('bbq', { bezeichn: 'Grillwiese', buchen: 'https://www.neuer-hain.de/grillen-im-volkspark' });
  expect(feature.bbq?.bookingUrl).toBe('https://www.neuer-hain.de/grillen-im-volkspark');
});

test('a playground without details has no blank equipment row', async () => {
  const feature = await load('playground', { namenr: 'Schillerpark', namezusatz: ' ', katasterfl: 909 });
  expect(feature.playground?.equipment).toBeUndefined();
  expect(feature.playground?.area).toBe(909);
});
