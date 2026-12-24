import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FavoritesProvider, useFavorites } from './FavoritesContext';
import { FeatureProps } from '../types/api';

const { act, create } = require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const place = (id: string): FeatureProps => ({ id, title: id, coordinates: [13.4, 52.5] });
const KEY = 'favorites:v2';
const savedIds = async () => Object.keys(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}')).sort();

let value: ReturnType<typeof useFavorites>;
let renderer: any;
function Harness() { value = useFavorites(); return null; }
const mount = () => act(async () => { renderer = create(<FavoritesProvider><Harness /></FavoritesProvider>); });
const shownIds = () => value.favorites.map((item) => item.id).sort();

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEY, JSON.stringify({ home: { ...place('home'), dateAdded: 1 }, work: { ...place('work'), dateAdded: 2 } }));
});
afterEach(async () => { await act(async () => renderer.unmount()); });

test('a favorite added before the saved list has loaded does not erase that list', async () => {
  const stored = await AsyncStorage.getItem(KEY);
  let finishRead!: () => void;
  (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(() =>
    new Promise((resolve) => { finishRead = () => resolve(stored); }));
  await mount();
  await act(async () => { value.toggleFavorite(place('new')); });
  await act(async () => { finishRead(); });
  expect(shownIds()).toEqual(['home', 'new', 'work']);
  expect(await savedIds()).toEqual(['home', 'new', 'work']);
});

test('a failed read at startup does not erase the saved list on the next change', async () => {
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('storage busy'));
  await mount();
  await act(async () => { value.toggleFavorite(place('new')); });
  expect(await savedIds()).toEqual(['home', 'new', 'work']);
  expect(shownIds()).toEqual(['home', 'new', 'work']);
});

test('adding and removing are saved', async () => {
  await mount();
  await act(async () => { value.toggleFavorite(place('new')); });
  await act(async () => { value.removeFavorite('home'); });
  expect(await savedIds()).toEqual(['new', 'work']);
  await act(async () => { value.toggleFavorite(place('new')); value.removeFavorite('work'); });
  expect(await savedIds()).toEqual([]);
});

test('favorites from the first app version are kept', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('favorites:v1', JSON.stringify([place('old')]));
  await mount();
  expect(shownIds()).toEqual(['old']);
  expect(await savedIds()).toEqual(['old']);
});
