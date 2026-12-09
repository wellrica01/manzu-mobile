import * as SecureStore from 'expo-secure-store';
import type { Href } from 'expo-router';
import { create } from 'zustand';

/**
 * P-14: app-lock state. "Locked unless proven otherwise": the store starts locked, so a cold start of a
 * restored session never shows data before useAppLock has checked how long the app was away.
 * A fresh sign-in calls beginSession(), which unlocks and stamps the activity time.
 *
 * Must not import the auth store (the auth store imports this module).
 */

const LAST_ACTIVE_KEY = 'manzu.lastActiveAt';
const secureOptions: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

interface LockState {
  locked: boolean;
  /** When the lock began (epoch ms). Drives the 30-minute hard lock. */
  lockedAt: number | null;
  /** When the app last left the foreground (or the session began). In memory; mirrored to SecureStore. */
  lastActiveAt: number | null;
  /** A notification tap received while locked. Opened after unlock. */
  pendingHref: Href | null;
  lock: (at?: number) => void;
  unlock: () => void;
  setPendingHref: (href: Href | null) => void;
  beginSession: (now?: number) => void;
  endSession: () => void;
  stampActive: (at: number) => void;
}

function persistLastActive(at: number): void {
  void SecureStore.setItemAsync(LAST_ACTIVE_KEY, String(at), secureOptions).catch(() => undefined);
}

export const useLockStore = create<LockState>()((set, get) => ({
  locked: true,
  lockedAt: null,
  lastActiveAt: null,
  pendingHref: null,
  lock: (at = Date.now()) => {
    if (get().locked && get().lockedAt != null) return;
    set({ locked: true, lockedAt: at });
  },
  unlock: () => set({ locked: false, lockedAt: null }),
  setPendingHref: (pendingHref) => set({ pendingHref }),
  beginSession: (now = Date.now()) => {
    set({ locked: false, lockedAt: null, lastActiveAt: now });
    persistLastActive(now);
  },
  endSession: () => {
    set({ locked: true, lockedAt: null, lastActiveAt: null, pendingHref: null });
    void SecureStore.deleteItemAsync(LAST_ACTIVE_KEY, secureOptions).catch(() => undefined);
  },
  stampActive: (at) => {
    set({ lastActiveAt: at });
    persistLastActive(at);
  },
}));

/** Memory first (set by this run), then the value left by the previous run. Null when never recorded. */
export async function readLastActive(): Promise<number | null> {
  const mem = useLockStore.getState().lastActiveAt;
  if (mem != null) return mem;
  try {
    const raw = await SecureStore.getItemAsync(LAST_ACTIVE_KEY, secureOptions);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Suspension: system UI (biometric prompt, image picker) backgrounds the app briefly.
// That must not count as "left the app".
// ---------------------------------------------------------------------------

let suspendCount = 0;

export function isLockSuspended(): boolean {
  return suspendCount > 0;
}

export async function withLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  suspendCount += 1;
  try {
    return await fn();
  } finally {
    // Release after the foreground event that follows system UI has been delivered.
    setTimeout(() => {
      suspendCount = Math.max(0, suspendCount - 1);
    }, 500);
  }
}
