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

const slots = (...power: (string | null)[]) => Object.fromEntries(
  [0, 1, 2, 3].map((i) => [`ladeleistung_${i + 1}`, power[i] ?? null]),
);

test.each([
  [['3,7'], 3.7],
  [['11', '7,4'], 11],
  [['49,9', '22'], 49.9],
  [['150', '150'], 150],
  [[], null],
])('charging power %j is shown as %s kW', async (power, expected) => {
  const feature = await load('evCharging', { adresse: 'Teststr. 1', ...slots(...power) });
  expect(feature.evCharging?.powerKw).toBe(expected);
});
