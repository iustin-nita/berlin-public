import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWithTimeout } from '../../../constants/datasets';
import { CATEGORIES, CategoryKey } from '../../../constants/categories';
import { useCachedFountainsData } from './useCachedFountainsData';

const { act, create } = require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../../constants/datasets', () => ({ fetchWithTimeout: jest.fn() }));

let value: ReturnType<typeof useCachedFountainsData>;
let renderer: any;
function Harness() { value = useCachedFountainsData(); return null; }
const request = fetchWithTimeout as jest.Mock;
const downloads = (key: CategoryKey) => request.mock.calls.filter(([url]) => url === CATEGORIES[key].wfsUrl).length;
const respond = async (url: string) => ({
  json: async () => ({ type: 'FeatureCollection', features: [{ id: url, geometry: { type: 'Point', coordinates: [13.4, 52.5] }, properties: {} }] }),
});

beforeEach(async () => {
  jest.clearAllMocks();
  request.mockImplementation(respond);
  await AsyncStorage.clear();
  await AsyncStorage.setItem('category:selection:v1', JSON.stringify(['drinking', 'evCharging']));
  await act(async () => { renderer = create(React.createElement(Harness)); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });

test('switching one category on or off downloads only what is missing', async () => {
  await act(async () => { value.toggleCategory('toilet'); });
  await act(async () => { value.toggleCategory('drinking'); });
  await act(async () => { value.toggleCategory('drinking'); });
  expect([downloads('drinking'), downloads('evCharging'), downloads('toilet')]).toEqual([1, 1, 1]);
  expect(value.features).toHaveLength(3);
  expect(value.loading).toBe(false);
});

test('a manual refresh still downloads every active category', async () => {
  await act(async () => { await value.refresh(); });
  expect([downloads('drinking'), downloads('evCharging')]).toEqual([2, 2]);
});

test('a category that failed is tried again on the next change', async () => {
  request.mockImplementation((url: string) => url === CATEGORIES.toilet.wfsUrl ? Promise.reject(new Error('offline')) : respond(url));
  await act(async () => { value.toggleCategory('toilet'); });
  expect(value.error).toContain('Toilets');
  request.mockImplementation(respond);
  await act(async () => { value.toggleCategory('bbq'); });
  expect(downloads('toilet')).toBe(2);
  expect(value.error).toBeNull();
});

test('a download that finishes while the selection changes is not lost', async () => {
  await act(async () => renderer.unmount());
  request.mockClear();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('category:selection:v1', JSON.stringify(['drinking']));
  // Storage is still writing when the user taps another category.
  let finishWrite!: () => void;
  const setItem = jest.spyOn(AsyncStorage, 'setItem').mockImplementation((key: string) =>
    key === 'category:cache:drinking' ? new Promise<void>((resolve) => { finishWrite = resolve; }) : Promise.resolve());
  await act(async () => { renderer = create(React.createElement(Harness)); });
  await act(async () => { value.toggleCategory('toilet'); });
  await act(async () => { finishWrite(); });
  setItem.mockRestore();
  expect(value.features.map((item) => item.type).sort()).toEqual(['drinking', 'toilet']);
  expect(downloads('drinking')).toBe(1);
});
