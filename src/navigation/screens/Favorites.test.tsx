import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Favorites } from './Favorites';

const { act, create } = require('react-test-renderer');

const mockFavorites = [
  { id: 'far', title: 'far', type: 'toilet', coordinates: [13.6, 52.52], dateAdded: 2 },
  { id: 'near', title: 'near', type: 'toilet', coordinates: [13.4, 52.52], dateAdded: 1 },
];

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { longitude: 13.4, latitude: 52.52 } })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock('sonner-native', () => ({ toast: { error: jest.fn() } }));
jest.mock('@react-navigation/elements', () => ({ Text: 'Text' }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Feather: () => null, MaterialCommunityIcons: () => null }));
jest.mock('../../components/CategoryIcon', () => ({ CategoryIcon: () => null }));
jest.mock('../../favorites/FavoritesContext', () => ({ useFavorites: () => ({ favorites: mockFavorites, toggleFavorite: jest.fn() }) }));
jest.mock('../MapNavigationContext', () => ({ useMapNavigation: () => ({ navigateToFeature: jest.fn() }) }));

let tree: any;
const order = (): string[] => tree.root
  .findAll((node: any) => typeof node.type === 'string' && node.props.accessibilityHint === 'Shows this place on the map')
  .map((node: any) => node.props.accessibilityLabel.split(',')[0]);
const tapDistance = () => act(async () => {
  tree.root.findAll((node: any) => node.props.accessibilityState && node.props.onPress)
    .find((node: any) => node.findAll((child: any) => child.props.children === 'Distance').length)
    .props.onPress();
});

afterEach(async () => { await act(async () => tree.unmount()); });

test('allowing location on a saved Distance sort shows the nearest place first', async () => {
  await AsyncStorage.setItem('favorites:sort:v1', JSON.stringify({ by: 'distance', order: 'asc' }));
  await act(async () => { tree = create(<Favorites />); });
  await tapDistance();
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(order()).toEqual(['near', 'far']);
  await tapDistance();
  expect(order()).toEqual(['far', 'near']);
});
