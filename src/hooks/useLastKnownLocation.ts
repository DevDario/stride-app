import { useLocationStore } from '@screens/map/store/locationStore';
import * as Location from 'expo-location';
import { useEffect, useMemo } from 'react';

/**
 * The user's last known position as `[lng, lat]`, or null.
 * Never prompts: it only reads the location when permission was already
 * granted (onboarding asks for it), and shares it through the location store.
 */
export function useLastKnownLocation(): [number, number] | null {
  const latitude = useLocationStore((s) => s.lastKnownLatitude);
  const longitude = useLocationStore((s) => s.lastKnownLongitude);
  const setLastKnownLocation = useLocationStore((s) => s.setLastKnownLocation);
  const hasLocation = latitude !== null && longitude !== null;

  useEffect(() => {
    if (hasLocation) return;
    let cancelled = false;

    (async () => {
      try {
        const { granted } = await Location.getForegroundPermissionsAsync();
        if (!granted || cancelled) return;
        const position =
          (await Location.getLastKnownPositionAsync()) ??
          (await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }));
        if (!cancelled) {
          setLastKnownLocation(
            position.coords.latitude,
            position.coords.longitude
          );
        }
      } catch {
        // Location is optional here; distances simply stay unknown.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasLocation, setLastKnownLocation]);

  return useMemo(
    () => (hasLocation ? [longitude, latitude] : null),
    [hasLocation, longitude, latitude]
  );
}
