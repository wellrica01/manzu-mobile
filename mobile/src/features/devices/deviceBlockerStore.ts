import { create } from 'zustand';

/**
 * P-03 slice 8c-2: global state for the two 403 device blockers.
 *
 * 'pending'  — server answered DEVICE_APPROVAL_REQUIRED. The DeviceBlocker
 *              overlay shows a "waiting for manager approval" screen with a
 *              "Check again" poll. Every request from a pending device
 *              returns this code, so the overlay covers the whole app.
 * 'denied'   — server answered DEVICE_DENIED. The overlay signs out on mount.
 *
 * Not persisted: this is per-app-launch state, cleared by a successful
 * /auth/me poll (pending → none) or by sign-out (denied → none).
 */
export type DeviceBlockerState = 'none' | 'pending' | 'denied';

interface Store {
  state: DeviceBlockerState;
  setState: (state: DeviceBlockerState) => void;
}

export const useDeviceBlocker = create<Store>()((set) => ({
  state: 'none',
  setState: (state) => set({ state }),
}));