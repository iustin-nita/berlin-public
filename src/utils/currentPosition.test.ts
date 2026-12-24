import * as Location from 'expo-location';
import { getCurrentLngLat } from './currentPosition';

jest.mock('expo-location', () => ({
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const current = Location.getCurrentPositionAsync as jest.Mock;
const lastKnown = Location.getLastKnownPositionAsync as jest.Mock;
const at = (longitude: number, latitude: number) => ({ coords: { longitude, latitude } });

beforeEach(() => jest.resetAllMocks());

test('returns the current position as [lng, lat]', async () => {
  current.mockResolvedValue(at(13.4, 52.5));
  expect(await getCurrentLngLat()).toEqual([13.4, 52.5]);
  expect(lastKnown).not.toHaveBeenCalled();
});

test('a fix that never arrives falls back to the last known position', async () => {
  current.mockReturnValue(new Promise(() => {}));
  lastKnown.mockResolvedValue(at(13.1, 52.4));
  expect(await getCurrentLngLat(5)).toEqual([13.1, 52.4]);
});

test('no position at all is reported instead of hanging', async () => {
  current.mockRejectedValue(new Error('kCLErrorDomain 0'));
  lastKnown.mockResolvedValue(null);
  await expect(getCurrentLngLat()).rejects.toThrow('Location unavailable');
});
