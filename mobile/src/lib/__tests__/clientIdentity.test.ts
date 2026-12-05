import { isValidDeviceId, normalizeAppVersion } from '../clientIdentity';

describe('isValidDeviceId', () => {
  it('accepts a v4 UUID', () => {
    expect(isValidDeviceId('3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b')).toBe(true);
  });

  it('accepts exactly 64 characters', () => {
    expect(isValidDeviceId('a'.repeat(64))).toBe(true);
  });

  it('rejects 65 characters', () => {
    expect(isValidDeviceId('a'.repeat(65))).toBe(false);
  });

  it('rejects empty, spaces, slashes and quotes', () => {
    expect(isValidDeviceId('')).toBe(false);
    expect(isValidDeviceId('abc def')).toBe(false);
    expect(isValidDeviceId('abc/def')).toBe(false);
    expect(isValidDeviceId('abc"def')).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isValidDeviceId(null)).toBe(false);
    expect(isValidDeviceId(undefined)).toBe(false);
    expect(isValidDeviceId(123)).toBe(false);
  });
});

describe('normalizeAppVersion', () => {
  it('accepts plain and suffixed versions', () => {
    expect(normalizeAppVersion('1.0.0')).toBe('1.0.0');
    expect(normalizeAppVersion('1.2.3-beta.1')).toBe('1.2.3-beta.1');
  });

  it('trims whitespace', () => {
    expect(normalizeAppVersion(' 1.0.0 ')).toBe('1.0.0');
  });

  it('rejects empty, too long and unsafe characters', () => {
    expect(normalizeAppVersion('')).toBeNull();
    expect(normalizeAppVersion('1'.repeat(33))).toBeNull();
    expect(normalizeAppVersion('1.0.0 beta')).toBeNull();
    expect(normalizeAppVersion('1.0.0;x')).toBeNull();
  });

  it('rejects non-strings', () => {
    expect(normalizeAppVersion(undefined)).toBeNull();
    expect(normalizeAppVersion(null)).toBeNull();
    expect(normalizeAppVersion(1)).toBeNull();
  });
});