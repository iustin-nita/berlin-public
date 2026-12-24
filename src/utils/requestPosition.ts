import { Alert, Linking } from 'react-native';
import * as Location from 'expo-location';
import { toast } from 'sonner-native';
import { getCurrentLngLat } from './currentPosition';

/**
 * Current [lng, lat] after a tap on a location feature. Asks for permission
 * while iOS still allows it. Returns null, and tells the user why, when there
 * is no position.
 */
export async function requestPosition(): Promise<[number, number] | null> {
  try {
    const { granted, canAskAgain } = await Location.getForegroundPermissionsAsync();
    if (!granted) {
      if (!canAskAgain) {
        Alert.alert('Location access is off', 'Enable location in Settings to find amenities near you. You can still browse Berlin without it.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => { Linking.openSettings().catch(() => {}); } },
        ]);
        return null;
      }
      // Respect a "no" given just now; Settings is only explained on a later tap.
      if (!(await Location.requestForegroundPermissionsAsync()).granted) return null;
    }
    return await getCurrentLngLat();
  } catch {
    toast.error('Location not found', { description: 'Check that Location Services are on, then try again.' });
    return null;
  }
}
