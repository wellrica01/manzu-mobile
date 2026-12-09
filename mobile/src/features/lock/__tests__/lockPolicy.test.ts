import {
  DEFAULT_LOCK_AFTER_SECONDS,
  HARD_LOCK_MS,
  isHardLocked,
  isIdle,
  isMoneyRoute,
  MONEY_IDLE_MS,
  normalizeLockAfterSeconds,
  shouldLock,
} from '../lockPolicy';

describe('normalizeLockAfterSeconds', () => {
  it('keeps whole numbers from 0 to 300', () => {
    expect(normalizeLockAfterSeconds(0)).toBe(0);
    expect(normalizeLockAfterSeconds(120)).toBe(120);
    expect(normalizeLockAfterSeconds(300)).toBe(300);
  });
  it('falls back to 60 for missing, wrong-type, fractional or out-of-range values', () => {
    for (const bad of [undefined, null, '60', NaN, 1.5, -1, 301, Infinity]) {
      expect(normalizeLockAfterSeconds(bad)).toBe(DEFAULT_LOCK_AFTER_SECONDS);
    }
  });
});

describe('shouldLock', () => {
  const now = 1_000_000;
  it('does not lock a short absence', () => expect(shouldLock(now - 30_000, now, 60)).toBe(false));
  it('locks at exactly the limit and beyond', () => {
    expect(shouldLock(now - 60_000, now, 60)).toBe(true);
    expect(shouldLock(now - 90_000, now, 60)).toBe(true);
  });
  it('locks every time when the setting is 0', () => expect(shouldLock(now - 1, now, 0)).toBe(true));
  it('fails closed on unknown or future timestamps', () => {
    expect(shouldLock(null, now, 60)).toBe(true);
    expect(shouldLock(now + 5_000, now, 60)).toBe(true);
    expect(shouldLock(NaN, now, 60)).toBe(true);
  });
});

describe('isHardLocked', () => {
  const now = 10_000_000;
  it('is false before 30 minutes and when never locked', () => {
    expect(isHardLocked(now - (HARD_LOCK_MS - 1), now)).toBe(false);
    expect(isHardLocked(null, now)).toBe(false);
  });
  it('is true from 30 minutes on, and for a backwards clock', () => {
    expect(isHardLocked(now - HARD_LOCK_MS, now)).toBe(true);
    expect(isHardLocked(now + 1000, now)).toBe(true);
  });
});

describe('money routes and idle', () => {
  it('knows the money screens', () => {
    for (const p of ['/', '/pos', '/payment', '/sales-history', '/analytics', '/pos/']) expect(isMoneyRoute(p)).toBe(true);
  });
  it('does not treat other screens as money screens', () => {
    for (const p of ['/orders', '/inventory', '/more', '/profile', '/staff', '', null, undefined]) expect(isMoneyRoute(p)).toBe(false);
  });
  it('is idle after 5 minutes without a touch', () => {
    expect(isIdle(0, MONEY_IDLE_MS - 1, MONEY_IDLE_MS)).toBe(false);
    expect(isIdle(0, MONEY_IDLE_MS, MONEY_IDLE_MS)).toBe(true);
  });
});
