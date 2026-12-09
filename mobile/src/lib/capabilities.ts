import { isManager } from './roles';

// Shape of the actor payload the backend attaches to /auth/login, /auth/refresh and /auth/me
// (manzu-b src/domains/auth/pharmacy/actor-payload.js). Every field is optional so older
// responses and malformed data degrade to "unknown" instead of crashing.
export const LIMIT_KEYS = [
  'discountCapPct',
  'voidWindowMinutes',
  'adjustThresholdUnits',
  'adjustApprovalUnits',
  'priceChangeCapPct',
  'refundLimitKobo',
  'bankHoldHours',
  // P-14: idle lock. Not sent by the backend yet; the app falls back to 60 seconds.
  'lockAfterSeconds',
] as const;

export type LimitKey = (typeof LIMIT_KEYS)[number];
export type ActorLimits = Partial<Record<LimitKey, number>>;

export interface ActorPayload {
  capabilities?: string[];
  limits?: ActorLimits;
  capVersion?: string;
}

export function sanitizeCapabilities(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length <= 100);
}

export function sanitizeLimits(raw: unknown): ActorLimits | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const out: ActorLimits = {};
  for (const key of LIMIT_KEYS) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

export function sanitizeCapVersion(raw: unknown): string | null {
  return typeof raw === 'string' && /^[A-Za-z0-9]{1,64}$/.test(raw) ? raw : null;
}

/** True only when both versions are known and differ. The first delivery (null to a value) is not a change. */
export function capVersionChanged(previous: string | null | undefined, next: string | null | undefined): boolean {
  return !!previous && !!next && previous !== next;
}

export function can(capabilities: readonly string[] | null | undefined, key: string): boolean {
  return !!capabilities && capabilities.includes(key);
}

/**
 * Server capabilities when we have them; otherwise the legacy role check, so sessions that were
 * signed in before this build keep working until the first /me or refresh delivers capabilities.
 */
export function canWithFallback(capabilities: readonly string[] | null | undefined, role: string | null | undefined, key: string): boolean {
  if (capabilities) return can(capabilities, key);
  return isManager(role);
}