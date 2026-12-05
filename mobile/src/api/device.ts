import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { isValidDeviceId, normalizeAppVersion } from '@/lib/clientIdentity';

// Not part of the auth store's wipe list on purpose: the device identity must survive sign-out
// so the backend can recognise the same handset (device approval, P-04).
const DEVICE_ID_KEY = 'manzu.deviceId';
const secureOptions: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

let cached: string | null = null;
let inFlight: Promise<string | null> | null = null;

async function loadOrCreate(): Promise<string | null> {
  try {
    const stored = await SecureStore.getItemAsync(DEVICE_ID_KEY, secureOptions);
    if (isValidDeviceId(stored)) return stored;
    const fresh = Crypto.randomUUID();
    await SecureStore.setItemAsync(DEVICE_ID_KEY, fresh, secureOptions);
    return fresh;
  } catch {
    // Never invent a per-request id: an unstable id would create a new device record on every login.
    return null;
  }
}

/** Stable per-install UUID, or null if it cannot be persisted (the header is then omitted). Single-flight. */
export function getDeviceId(): Promise<string | null> {
  if (cached) return Promise.resolve(cached);
  if (!inFlight) {
    inFlight = loadOrCreate()
      .then((id) => {
        cached = id;
        return id;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

/** expo.version from app.json, or null if the server would not accept it. */
export function getAppVersion(): string | null {
  return normalizeAppVersion(Constants.expoConfig?.version);
}