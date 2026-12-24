import * as Location from 'expo-location';

const POSITION_TIMEOUT_MS = 10_000;

/**
 * Current [lng, lat]. iOS can take very long, or never answer, without a GPS
 * fix, so fall back to the last known position and then fail with an error the
 * caller can show.
 */
export async function getCurrentLngLat(timeoutMs: number = POSITION_TIMEOUT_MS): Promise<[number, number]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const position =
      (await Promise.race([Location.getCurrentPositionAsync({}).catch(() => null), timeout])) ??
      (await Location.getLastKnownPositionAsync().catch(() => null));
    if (!position) throw new Error('Location unavailable');
    return [position.coords.longitude, position.coords.latitude];
  } finally {
    clearTimeout(timer);
  }
}
