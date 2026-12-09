/**
 * P-15: pure rules for counter mode (a shared till). No React Native imports, so they are unit-testable in node.
 *
 * Counter mode is a setting on THIS device, not on the pharmacy: a manager turns it on for the shared tablet
 * and every other phone keeps the normal email + PIN login. Turning it off restores the normal login.
 */

export interface CounterMember {
  id: number;
  name: string;
  email: string;
  role: string;
}

/** Idle limit on money screens while counter mode is on (P-14 uses 5 minutes on a personal phone). */
export const COUNTER_IDLE_MS = 2 * 60 * 1000;

/** The picker is a list on a tablet; anything bigger than this is a sign the list is wrong. */
export const MAX_ROSTER = 50;

interface StaffLike {
  id: number;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
}

/** People who can actually sign in. A row with no status is an older ACTIVE row. */
export function buildRoster(users: readonly StaffLike[]): CounterMember[] {
  const seen = new Set<number>();
  const out: CounterMember[] = [];
  for (const u of users) {
    if (!u || typeof u.id !== 'number' || seen.has(u.id)) continue;
    if (u.status && u.status !== 'ACTIVE') continue;
    const email = typeof u.email === 'string' ? u.email.trim().toLowerCase() : '';
    if (!email) continue;
    const name = (typeof u.name === 'string' && u.name.trim()) || email;
    seen.add(u.id);
    out.push({ id: u.id, name, email, role: typeof u.role === 'string' ? u.role : '' });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out.slice(0, MAX_ROSTER);
}

export interface StoredCounter {
  enabled: boolean;
  roster: CounterMember[];
}

export const EMPTY_COUNTER: StoredCounter = { enabled: false, roster: [] };

/** Reads what was saved on the device. Anything malformed means "off", never a half-working picker. */
export function parseStoredCounter(raw: string | null | undefined): StoredCounter {
  if (!raw) return EMPTY_COUNTER;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return EMPTY_COUNTER;
    const { enabled, roster } = data as { enabled?: unknown; roster?: unknown };
    if (enabled !== true || !Array.isArray(roster)) return EMPTY_COUNTER;
    const clean = roster.filter(
      (m): m is CounterMember =>
        !!m && typeof m === 'object' && typeof (m as CounterMember).id === 'number' && typeof (m as CounterMember).name === 'string' && typeof (m as CounterMember).email === 'string' && typeof (m as CounterMember).role === 'string',
    );
    return clean.length > 0 ? { enabled: true, roster: clean.slice(0, MAX_ROSTER) } : EMPTY_COUNTER;
  } catch {
    return EMPTY_COUNTER;
  }
}

/** The login screen shows the picker only when counter mode is on AND there is someone to pick. */
export function showsCounterLogin(state: StoredCounter): boolean {
  return state.enabled && state.roster.length > 0;
}
