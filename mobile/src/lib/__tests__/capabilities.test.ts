import {
  can,
  canWithFallback,
  capVersionChanged,
  sanitizeCapabilities,
  sanitizeCapVersion,
  sanitizeLimits,
} from '../capabilities';

describe('sanitizeCapabilities', () => {
  it('keeps strings and drops everything else', () => {
    expect(sanitizeCapabilities(['orders.view', 5, null, '', 'pos.sell'])).toEqual(['orders.view', 'pos.sell']);
  });

  it('returns null for non-arrays', () => {
    expect(sanitizeCapabilities(undefined)).toBeNull();
    expect(sanitizeCapabilities('orders.view')).toBeNull();
    expect(sanitizeCapabilities({})).toBeNull();
  });

  it('keeps an empty array as empty, not null', () => {
    expect(sanitizeCapabilities([])).toEqual([]);
  });
});

describe('sanitizeLimits', () => {
  it('keeps known numeric keys only', () => {
    expect(sanitizeLimits({ discountCapPct: 5, refundLimitKobo: 5000000, bogus: 1 })).toEqual({
      discountCapPct: 5,
      refundLimitKobo: 5000000,
    });
  });

  it('drops non-finite and non-number values', () => {
    expect(sanitizeLimits({ discountCapPct: '5', voidWindowMinutes: NaN, bankHoldHours: Infinity, priceChangeCapPct: 30 })).toEqual({
      priceChangeCapPct: 30,
    });
  });

  it('returns null for non-objects', () => {
    expect(sanitizeLimits(null)).toBeNull();
    expect(sanitizeLimits([])).toBeNull();
    expect(sanitizeLimits('x')).toBeNull();
  });
});

describe('sanitizeCapVersion', () => {
  it('accepts a 16-char hex hash', () => {
    expect(sanitizeCapVersion('a1b2c3d4e5f60718')).toBe('a1b2c3d4e5f60718');
  });

  it('rejects empty, unsafe and non-strings', () => {
    expect(sanitizeCapVersion('')).toBeNull();
    expect(sanitizeCapVersion('abc def')).toBeNull();
    expect(sanitizeCapVersion(12)).toBeNull();
    expect(sanitizeCapVersion(undefined)).toBeNull();
  });
});

describe('capVersionChanged', () => {
  it('is true when both are known and differ', () => {
    expect(capVersionChanged('aaa', 'bbb')).toBe(true);
  });

  it('is false when equal', () => {
    expect(capVersionChanged('aaa', 'aaa')).toBe(false);
  });

  it('is false on first delivery or when either side is unknown', () => {
    expect(capVersionChanged(null, 'bbb')).toBe(false);
    expect(capVersionChanged(undefined, 'bbb')).toBe(false);
    expect(capVersionChanged('aaa', null)).toBe(false);
    expect(capVersionChanged(null, null)).toBe(false);
  });
});

describe('can', () => {
  it('is true only when the capability is listed', () => {
    expect(can(['orders.view'], 'orders.view')).toBe(true);
    expect(can(['orders.view'], 'dashboard.revenue')).toBe(false);
  });

  it('is false for null, undefined and an empty list', () => {
    expect(can(null, 'orders.view')).toBe(false);
    expect(can(undefined, 'orders.view')).toBe(false);
    expect(can([], 'orders.view')).toBe(false);
  });
});

describe('canWithFallback', () => {
  it('uses the server list when present, ignoring role', () => {
    expect(canWithFallback(['orders.view'], 'MANAGER', 'dashboard.revenue')).toBe(false);
    expect(canWithFallback(['dashboard.revenue'], 'STAFF', 'dashboard.revenue')).toBe(true);
  });

  it('an empty server list denies everything, even for a manager', () => {
    expect(canWithFallback([], 'MANAGER', 'orders.view')).toBe(false);
  });

  it('falls back to the legacy manager check when no list is stored', () => {
    expect(canWithFallback(null, 'MANAGER', 'dashboard.revenue')).toBe(true);
    expect(canWithFallback(null, 'STAFF', 'dashboard.revenue')).toBe(false);
    expect(canWithFallback(undefined, null, 'dashboard.revenue')).toBe(false);
  });
});