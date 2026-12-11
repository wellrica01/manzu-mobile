import { createPublicKey, createSign, createVerify, generateKeyPairSync } from 'crypto';

import DeviceCrypto from 'expo-device-crypto';

import { aliasFor, classifySignFailure, DeviceKeyError, deleteKey, generateAndStore, getDeviceKeySupport, getPublicKeyPem, hasKey, isDeviceKeySupported, sign, spkiBase64ToPem } from '../deviceKey';

jest.mock('expo-device-crypto', () => ({
  __esModule: true,
  default: {
    isAuthCheckAvailable: jest.fn(),
    generateKeyPair: jest.fn(),
    getPublicKey: jest.fn(),
    sign: jest.fn(),
    removeKeyPair: jest.fn(),
  },
  AuthCheckResult: { AVAILABLE: 'AVAILABLE', NO_HARDWARE: 'NO_HARDWARE', UNAVAILABLE: 'UNAVAILABLE' },
  AuthMethod: { PASSCODE: 'PASSCODE', PASSCODE_OR_BIOMETRIC: 'PASSCODE_OR_BIOMETRIC' },
  GenerateKeyPairResult: { KEY_PAIR_GENERATED: 'KEY_PAIR_GENERATED', KEY_PAIR_ALREADY_EXISTS: 'KEY_PAIR_ALREADY_EXISTS', NOT_AVAILABLE: 'NOT_AVAILABLE' },
  SigningAlgorithm: { ECDSA_SECP256R1_SHA256: 'ECDSA_SECP256R1_SHA256' },
}));

const mock = DeviceCrypto as unknown as Record<keyof typeof DeviceCrypto, jest.Mock>;

// A real P-256 SPKI, base64 DER: what the native module returns.
const realKey = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const spkiB64 = (realKey.publicKey.export({ type: 'spki', format: 'der' }) as Buffer).toString('base64');

beforeEach(() => {
  jest.resetAllMocks();
  mock.isAuthCheckAvailable.mockReturnValue('AVAILABLE');
});

describe('aliasFor', () => {
  it('is per user and case/space insensitive', () => {
    expect(aliasFor('  Ada@Pharm.NG ')).toBe('manzu.deviceKey.ada@pharm.ng');
    expect(aliasFor('a@x.ng')).not.toBe(aliasFor('b@x.ng'));
  });
});

describe('spkiBase64ToPem', () => {
  it('wraps in 64-column PEM that Node (the backend verifier) accepts', () => {
    const pem = spkiBase64ToPem(spkiB64);
    expect(pem.startsWith('-----BEGIN PUBLIC KEY-----\n')).toBe(true);
    expect(pem.endsWith('\n-----END PUBLIC KEY-----\n')).toBe(true);
    pem.split('\n').filter((l) => l && !l.startsWith('-----')).forEach((l) => expect(l.length).toBeLessThanOrEqual(64));
    expect(() => createPublicKey(pem)).not.toThrow();
  });

  it('round-trips: a DER signature over a UTF-8 nonce verifies against the wrapped PEM', () => {
    const nonce = 'abc-_123'; // base64url nonce shape from issueChallenge
    const signer = createSign('SHA256');
    signer.update(nonce);
    const sig = signer.sign(realKey.privateKey).toString('base64');
    const verifier = createVerify('SHA256');
    verifier.update(nonce);
    expect(verifier.verify(spkiBase64ToPem(spkiB64), sig, 'base64')).toBe(true);
  });

  it('does not double-wrap input that is already PEM (the library default)', () => {
    const once = spkiBase64ToPem(spkiB64);
    const twice = spkiBase64ToPem(once);
    expect(twice).toBe(once);
    expect(() => createPublicKey(twice)).not.toThrow();
  });
});

describe('isDeviceKeySupported', () => {
  it('is false without a screen lock or on error', () => {
    mock.isAuthCheckAvailable.mockReturnValue('UNAVAILABLE');
    expect(isDeviceKeySupported()).toBe(false);
    mock.isAuthCheckAvailable.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(isDeviceKeySupported()).toBe(false);
  });
});

describe('generateAndStore', () => {
  it('creates a key with authentication required and returns PEM', async () => {
    mock.generateKeyPair.mockResolvedValue('KEY_PAIR_GENERATED');
    mock.getPublicKey.mockReturnValue(spkiB64);
    const out = await generateAndStore('a@x.ng');
    expect(out.created).toBe(true);
    expect(out.publicKeyPem).toContain('BEGIN PUBLIC KEY');
    expect(mock.generateKeyPair).toHaveBeenCalledWith(
      'manzu.deviceKey.a@x.ng',
      expect.objectContaining({ algorithmType: 'ECDSA_SECP256R1_SHA256', requireAuthentication: true, authMethod: 'PASSCODE_OR_BIOMETRIC' }),
    );
  });

  it('treats KEY_PAIR_ALREADY_EXISTS as success (re-register after a failed enrolment)', async () => {
    mock.generateKeyPair.mockResolvedValue('KEY_PAIR_ALREADY_EXISTS');
    mock.getPublicKey.mockReturnValue(spkiB64);
    await expect(generateAndStore('a@x.ng')).resolves.toMatchObject({ created: false });
  });

  it('throws NOT_AVAILABLE when no screen lock, and never calls generateKeyPair', async () => {
    mock.isAuthCheckAvailable.mockReturnValue('NO_HARDWARE');
    await expect(generateAndStore('a@x.ng')).rejects.toMatchObject({ code: 'NOT_AVAILABLE' });
    expect(mock.generateKeyPair).not.toHaveBeenCalled();
  });

  it('maps a native throw and a NOT_AVAILABLE result to NOT_AVAILABLE', async () => {
    mock.generateKeyPair.mockRejectedValue(new Error('auth unavailable'));
    await expect(generateAndStore('a@x.ng')).rejects.toMatchObject({ code: 'NOT_AVAILABLE' });
    mock.generateKeyPair.mockResolvedValue('NOT_AVAILABLE');
    await expect(generateAndStore('a@x.ng')).rejects.toMatchObject({ code: 'NOT_AVAILABLE' });
  });
});

describe('sign', () => {
  it('passes the algorithm and the raw nonce string, returns the signature', async () => {
    mock.sign.mockResolvedValue('c2ln');
    await expect(sign('a@x.ng', 'nonce123')).resolves.toBe('c2ln');
    expect(mock.sign).toHaveBeenCalledWith(
      'manzu.deviceKey.a@x.ng',
      'nonce123',
      expect.objectContaining({ algorithmType: 'ECDSA_SECP256R1_SHA256', authMethod: 'PASSCODE_OR_BIOMETRIC' }),
    );
  });

  it('null signature means the key is gone', async () => {
    mock.sign.mockResolvedValue(null);
    await expect(sign('a@x.ng', 'n')).rejects.toMatchObject({ code: 'KEY_MISSING' });
  });

  it.each([
    ['User cancelled the prompt', 'CANCELLED'],
    ['Biometric lockout, too many attempts', 'LOCKED_OUT'],
    ['Key permanently invalidated', 'KEY_MISSING'],
    ['something unexpected', 'SIGN_FAILED'],
  ])('classifies "%s" as %s', async (message, code) => {
    mock.sign.mockRejectedValue(new Error(message));
    const err = await sign('a@x.ng', 'n').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DeviceKeyError);
    expect((err as DeviceKeyError).code).toBe(code);
  });
});

describe('hasKey / getPublicKeyPem / deleteKey', () => {
  it('reflect the native store and never throw', () => {
    mock.getPublicKey.mockReturnValue(null);
    expect(hasKey('a@x.ng')).toBe(false);
    mock.getPublicKey.mockReturnValue(spkiB64);
    expect(hasKey('a@x.ng')).toBe(true);
    expect(getPublicKeyPem('a@x.ng')).toContain('END PUBLIC KEY');
    mock.getPublicKey.mockImplementation(() => {
      throw new Error('keystore error');
    });
    expect(hasKey('a@x.ng')).toBe(false);
    mock.removeKeyPair.mockReturnValue(true);
    expect(deleteKey('a@x.ng')).toBe(true);
    expect(mock.removeKeyPair).toHaveBeenCalledWith('manzu.deviceKey.a@x.ng');
  });
});

describe('getDeviceKeySupport', () => {
  it.each([
    ['AVAILABLE', 'available'],
    ['UNAVAILABLE', 'no_lock'],
    ['NO_HARDWARE', 'no_hardware'],
  ])('%s -> %s', (native, expected) => {
    mock.isAuthCheckAvailable.mockReturnValue(native);
    expect(getDeviceKeySupport()).toBe(expected);
    expect(isDeviceKeySupported()).toBe(expected === 'available');
  });

  it('a throwing native module is treated as unsupported hardware', () => {
    mock.isAuthCheckAvailable.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(getDeviceKeySupport()).toBe('no_hardware');
  });
});

describe('classifySignFailure', () => {
  it.each([
    ['Key permanently invalidated', 'KEY_MISSING'],
    ['Biometry is locked out.', 'LOCKED_OUT'],
    ['Too many attempts. Try again later.', 'LOCKED_OUT'],
    ['Canceled by user.', 'CANCELLED'],
    ['Authentication canceled', 'CANCELLED'],
    ['No active FragmentActivity found', 'SIGN_FAILED'],
    ['Autenticazione annullata', 'SIGN_FAILED'],
  ])('%s -> %s', (raw, code) => {
    expect(classifySignFailure(new Error(raw)).code).toBe(code);
  });

  it('never leaves the raw native text in the message shown to people', () => {
    expect(classifySignFailure(new Error('java.lang.IllegalStateException: x')).message).toMatch(/couldn.t confirm/i);
  });
});
