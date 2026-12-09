/**
 * P-14: pure rules for the app lock. No React Native imports, so they are unit-testable in node.
 *
 * Contract (Doc 2 P-14 section 2):
 *  - Lock when the app comes back to the foreground after more than `lockAfterSeconds` in the background
 *    (manager setting PharmacySetting.lockAfterSeconds, 0-300, default 60). 0 means "lock every time".
 *  - Money screens lock after 5 minutes without a touch.
 *  - After 30 minutes locked, biometrics alone are not enough: a fresh server-checked PIN is required.
 */

import { COUNTER_IDLE_MS } from '@/features/counter/counterPolicy';

export const DEFAULT_LOCK_AFTER_SECONDS = 60;
export const MIN_LOCK_AFTER_SECONDS = 0;
export const MAX_LOCK_AFTER_SECONDS = 300;

/** Locked for this long: biometric unlock is disabled and the query cache is cleared. */
export const HARD_LOCK_MS = 30 * 60 * 1000;

/** Idle limit on money screens. P-15 (counter mode) will lower this to 2 minutes. */
export const MONEY_IDLE_MS = 5 * 60 * 1000;

/** Idle limit for money screens: 2 minutes on a counter device (P-15), 5 minutes otherwise. */
export function idleLimitMs(counterMode: boolean): number {
  return counterMode ? COUNTER_IDLE_MS : MONEY_IDLE_MS;
}

/** Screens that show revenue, sales, payouts or take payment. expo-router pathnames omit route groups. */
const MONEY_ROUTES: readonly string[] = ['/', '/pos', '/payment', '/sales-history', '/analytics'];

/** Accepts only a finite whole number in range; anything else (missing, string, NaN) falls back to the default. */
export function normalizeLockAfterSeconds(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return DEFAULT_LOCK_AFTER_SECONDS;
  if (raw < MIN_LOCK_AFTER_SECONDS || raw > MAX_LOCK_AFTER_SECONDS) return DEFAULT_LOCK_AFTER_SECONDS;
  return raw;
}

/**
 * Should the app lock now? `lastActiveAt` is when the app last left the foreground.
 * Unknown (null) or in the future (clock moved back) fails closed: lock.
 */
export function shouldLock(lastActiveAt: number | null, now: number, lockAfterSeconds: number): boolean {
  if (lastActiveAt == null || !Number.isFinite(lastActiveAt)) return true;
  const away = now - lastActiveAt;
  if (away < 0) return true;
  if (lockAfterSeconds <= 0) return true;
  return away >= lockAfterSeconds * 1000;
}

/** True once the app has been locked for HARD_LOCK_MS or more. A backwards clock also fails closed. */
export function isHardLocked(lockedAt: number | null, now: number): boolean {
  if (lockedAt == null || !Number.isFinite(lockedAt)) return false;
  const locked = now - lockedAt;
  return locked < 0 || locked >= HARD_LOCK_MS;
}

export function isMoneyRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return MONEY_ROUTES.includes(clean);
}

export function isIdle(lastTouchAt: number, now: number, limitMs: number): boolean {
  const idle = now - lastTouchAt;
  return idle < 0 || idle >= limitMs;
}
