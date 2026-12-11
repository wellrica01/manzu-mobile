import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getDeviceKeySupport, type DeviceKeySupport } from './deviceKey';

/**
 * Whether this phone can protect a device key. Re-checks every time the app comes back to the
 * foreground, so it updates right after the person turns on a screen lock in Settings.
 */
export function useDeviceKeySupport(): DeviceKeySupport {
  const [support, setSupport] = useState<DeviceKeySupport>(getDeviceKeySupport);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setSupport(getDeviceKeySupport());
    });
    return () => sub.remove();
  }, []);
  return support;
}
