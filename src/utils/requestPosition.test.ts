import { Alert } from 'react-native';
import * as Location from 'expo-location';
import { toast } from 'sonner-native';
import { requestPosition } from './requestPosition';

jest.mock('sonner-native', () => ({ toast: { error: jest.fn() } }));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const location = Location as jest.Mocked<typeof Location>;
const permission = (granted: boolean, canAskAgain: boolean) => ({ granted, canAskAgain }) as Location.LocationPermissionResponse;
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

beforeEach(() => {
  jest.clearAllMocks();
  location.getCurrentPositionAsync.mockResolvedValue({ coords: { longitude: 13.4, latitude: 52.5 } } as Location.LocationObject);
  location.getLastKnownPositionAsync.mockResolvedValue(null);
});

test('returns the position without asking when permission exists', async () => {
  location.getForegroundPermissionsAsync.mockResolvedValue(permission(true, true));
  await expect(requestPosition()).resolves.toEqual([13.4, 52.5]);
  expect(location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});

test('asks first, and does not argue with a fresh denial', async () => {
  location.getForegroundPermissionsAsync.mockResolvedValue(permission(false, true));
  location.requestForegroundPermissionsAsync.mockResolvedValue(permission(false, false));
  await expect(requestPosition()).resolves.toBeNull();
  expect(location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
});

test('explains Settings when iOS will not ask again', async () => {
  location.getForegroundPermissionsAsync.mockResolvedValue(permission(false, false));
  await expect(requestPosition()).resolves.toBeNull();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});

test('tells the user when there is no position', async () => {
  location.getForegroundPermissionsAsync.mockResolvedValue(permission(true, true));
  location.getCurrentPositionAsync.mockRejectedValue(new Error('no fix'));
  await expect(requestPosition()).resolves.toBeNull();
  expect(toast.error).toHaveBeenCalledTimes(1);
});
