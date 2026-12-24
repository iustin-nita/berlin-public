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

test.each([
  ['rollstuhlgerecht', true, false],
  ['eingeschränkt rollstuhlgerecht', false, true],
  ['nicht rollstuhlgerecht', false, false],
])('"%s" gives full access %s, limited access %s', async (text, accessible, limited) => {
  const feature = await load('coolSpace', { kuehle_raeume: 'Lindenkirche', rollstuhlgerechter_zugang: text });
  expect(feature.coolSpace?.wheelchairAccessible).toBe(accessible);
  expect(Boolean(feature.coolSpace?.wheelchairLimited)).toBe(limited);
});
