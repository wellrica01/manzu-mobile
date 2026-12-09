import * as LocalAuthentication from 'expo-local-authentication';

import { withLockSuspended } from './lockStore';

/** True when this phone has biometric hardware and at least one enrolled biometric. */
export async function biometricAvailable(): Promise<boolean> {
  try {
    const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

/**
 * Local biometric check. The phone's own screen-lock is allowed as the fallback (disableDeviceFallback: false),
 * the app PIN is always available on the lock screen as well.
 */
export async function promptBiometric(): Promise<boolean> {
  try {
    const result = await withLockSuspended(() =>
      LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Manzu Pharmacy',
        disableDeviceFallback: false,
      }),
    );
    return result.success;
  } catch {
    return false;
  }
}
