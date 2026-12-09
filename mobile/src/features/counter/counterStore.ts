import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { buildRoster, EMPTY_COUNTER, parseStoredCounter, type CounterMember } from './counterPolicy';

/**
 * P-15: this device's counter-mode setting. It survives sign-out on purpose: the next cashier needs the picker.
 * Stored in SecureStore because it holds staff names and emails.
 */
const KEY = 'manzu.counterMode';
const secureOptions: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

interface CounterState {
  hydrated: boolean;
  enabled: boolean;
  roster: CounterMember[];
  hydrate: () => Promise<void>;
  /** Turns counter mode on with the people who may sign in here. Returns false when nobody can. */
  enable: (staff: Parameters<typeof buildRoster>[0]) => Promise<boolean>;
  /** Replaces the roster; keeps counter mode on. */
  refresh: (staff: Parameters<typeof buildRoster>[0]) => Promise<boolean>;
  /** Back to the normal email + PIN login, and forgets the names. */
  disable: () => Promise<void>;
}

async function save(enabled: boolean, roster: CounterMember[]): Promise<void> {
  if (!enabled) {
    await SecureStore.deleteItemAsync(KEY, secureOptions);
    return;
  }
  await SecureStore.setItemAsync(KEY, JSON.stringify({ enabled, roster }), secureOptions);
}

export const useCounterStore = create<CounterState>()((set, get) => ({
  hydrated: false,
  enabled: false,
  roster: [],
  hydrate: async () => {
    let parsed = EMPTY_COUNTER;
    try {
      parsed = parseStoredCounter(await SecureStore.getItemAsync(KEY, secureOptions));
    } catch {
      parsed = EMPTY_COUNTER;
    }
    set({ hydrated: true, enabled: parsed.enabled, roster: parsed.roster });
  },
  enable: async (staff) => {
    const roster = buildRoster(staff);
    if (roster.length === 0) return false;
    await save(true, roster);
    set({ enabled: true, roster });
    return true;
  },
  refresh: async (staff) => {
    if (!get().enabled) return false;
    const roster = buildRoster(staff);
    if (roster.length === 0) return false;
    await save(true, roster);
    set({ roster });
    return true;
  },
  disable: async () => {
    await save(false, []);
    set({ enabled: false, roster: [] });
  },
}));
