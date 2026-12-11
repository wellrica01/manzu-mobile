import DeviceCrypto, { AuthCheckResult, AuthMethod, GenerateKeyPairResult, SigningAlgorithm } from 'expo-device-crypto';

/**
 * P-16 slice 1: hardware-backed device key (Doc 2 section 5.6).
 *
 * Verified against expo-device-crypto@1.3.0 native source:
 *  - getPublicKey returns base64 SPKI DER on both platforms (NOT PEM).
 *    The backend (device-key.service.js registerDeviceKey) requires PEM SPKI,
 *    so spkiBase64ToPem() wraps it.
 *  - sign() signs the UTF-8 bytes of the string and returns base64 DER ECDSA
 *    (Android SHA256withECDSA, iOS ecdsaSignatureMessageX962SHA256). This is what
 *    Node's createVerify('SHA256').verify(pem, sig, 'base64') expects by default.
 *  - One alias per user (keyed by email). Counter devices (P-15) are shared by
 *    several users, so a single global alias would let one user's key stand in
 *    for another's. The login screen only knows the email, so the email is the key.
 */

const ALGORITHM = SigningAlgorithm.ECDSA_SECP256R1_SHA256;
const AUTH_METHOD = AuthMethod.PASSCODE_OR_BIOMETRIC;
const ALIAS_PREFIX = 'manzu.deviceKey.';

export type DeviceKeyErrorCode =
  /** No screen lock / biometric on this phone, or the module reported NOT_AVAILABLE. */
  | 'NOT_AVAILABLE'
  /** The user dismissed the biometric / passcode prompt. */
  | 'CANCELLED'
  /** Too many failed biometric attempts; the OS has locked the prompt. */
  | 'LOCKED_OUT'
  /** No private key under this alias (never enrolled, deleted, or invalidated). */
  | 'KEY_MISSING'
  /** Anything else. */
  | 'SIGN_FAILED';

export class DeviceKeyError extends Error {
  readonly code: DeviceKeyErrorCode;

  constructor(code: DeviceKeyErrorCode, message: string) {
    super(message);
    this.name = 'DeviceKeyError';
    this.code = code;
  }
}

// Plain-language text: these reach the person as toasts and form errors.
const MESSAGES: Record<DeviceKeyErrorCode, string> = {
  NOT_AVAILABLE: 'This phone needs a screen lock first. Turn one on in your phone\u2019s Settings (a PIN, pattern, fingerprint or face), then try again.',
  CANCELLED: 'Not confirmed. Try again when you\u2019re ready.',
  LOCKED_OUT: 'Too many tries. Wait a few minutes, or unlock your phone with its screen lock, then try again.',
  KEY_MISSING: 'This phone\u2019s secure sign-in was reset. This can happen after you change your phone\u2019s lock or add a fingerprint. Set up this phone again.',
  SIGN_FAILED: 'We couldn\u2019t confirm it\u2019s you. Please try again.',
};

export function aliasFor(email: string): string {
  return `${ALIAS_PREFIX}${String(email).trim().toLowerCase()}`;
}

/** SPKI key material -> PEM ("-----BEGIN PUBLIC KEY-----", 64-column body).
 *  Tolerates input that is already PEM (the library's default) by stripping any
 *  header/footer first, so it can never double-wrap. */
export function spkiBase64ToPem(input: string): string {
  const b64 = input
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const body = b64.match(/.{1,64}/g)?.join('\n') ?? '';
  return `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----\n`;
}

/**
 * Maps a native signing failure to one of our codes.
 *
 * Verified against the native source of expo-device-crypto 1.3.0: Android rejects with
 * AUTH_FAILED and the system BiometricPrompt's error text (localised by the phone's language, and
 * the error code is not passed on), and an invalidated key surfaces the Java message
 * ("Key permanently invalidated"). iOS surfaces LocalAuthentication text ("Canceled by user",
 * "Biometry is locked out"). Matching on text is therefore best effort: anything unrecognised
 * becomes SIGN_FAILED, whose message is safe for any cause.
 */
export function classifySignFailure(err: unknown): DeviceKeyError {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (/invalidated|key.*(removed|missing)|not found|no such/i.test(raw)) return new DeviceKeyError('KEY_MISSING', MESSAGES.KEY_MISSING);
  if (/lock(ed)?\s?out|too many|try again later|temporar/i.test(raw)) return new DeviceKeyError('LOCKED_OUT', MESSAGES.LOCKED_OUT);
  if (/cancel|negative|dismiss|user_cancel|not authenticated|press(ed)? back/i.test(raw)) return new DeviceKeyError('CANCELLED', MESSAGES.CANCELLED);
  return new DeviceKeyError('SIGN_FAILED', MESSAGES.SIGN_FAILED);
}

/** Why the key can or cannot be used on this phone. */
export type DeviceKeySupport = 'available' | 'no_lock' | 'no_hardware';

/**
 * The OS check behind this is "a biometric OR a screen lock is set" (Android BIOMETRIC_STRONG |
 * DEVICE_CREDENTIAL; iOS device-owner authentication). So a phone with only a PIN or pattern passes,
 * and `no_lock` really means "nothing is set up". `no_hardware` is rare and not reported on iOS.
 */
export function getDeviceKeySupport(): DeviceKeySupport {
  try {
    const result = DeviceCrypto.isAuthCheckAvailable();
    if (result === AuthCheckResult.AVAILABLE) return 'available';
    if (result === AuthCheckResult.NO_HARDWARE) return 'no_hardware';
    return 'no_lock';
  } catch {
    return 'no_hardware';
  }
}

/** True when the phone has a screen lock or biometric that can protect the key. */
export function isDeviceKeySupported(): boolean {
  return getDeviceKeySupport() === 'available';
}

/** Public key (PEM SPKI) for this user on this phone, or null when none exists. */
export function getPublicKeyPem(email: string): string | null {
  try {
    const b64 = DeviceCrypto.getPublicKey(aliasFor(email), { format: 'BASE64' });
    return b64 ? spkiBase64ToPem(b64) : null;
  } catch {
    return null;
  }
}

export function hasKey(email: string): boolean {
  return getPublicKeyPem(email) !== null;
}

/**
 * Creates the key if it does not exist, and returns its PEM public key.
 * Idempotent: KEY_PAIR_ALREADY_EXISTS reuses the existing key, which also covers a
 * previous enrolment that created the key but failed to register it with the server.
 */
export async function generateAndStore(email: string): Promise<{ publicKeyPem: string; created: boolean }> {
  if (!isDeviceKeySupported()) throw new DeviceKeyError('NOT_AVAILABLE', MESSAGES.NOT_AVAILABLE);

  const alias = aliasFor(email);
  let result: GenerateKeyPairResult;
  try {
    result = await DeviceCrypto.generateKeyPair(alias, {
      algorithmType: ALGORITHM,
      requireAuthentication: true,
      authMethod: AUTH_METHOD,
      preferStrongBox: true,
    });
  } catch {
    // The module throws when authentication is required but unavailable.
    throw new DeviceKeyError('NOT_AVAILABLE', MESSAGES.NOT_AVAILABLE);
  }
  if (result === GenerateKeyPairResult.NOT_AVAILABLE) throw new DeviceKeyError('NOT_AVAILABLE', MESSAGES.NOT_AVAILABLE);

  const publicKeyPem = getPublicKeyPem(email);
  if (!publicKeyPem) throw new DeviceKeyError('KEY_MISSING', MESSAGES.KEY_MISSING);
  return { publicKeyPem, created: result === GenerateKeyPairResult.KEY_PAIR_GENERATED };
}

/**
 * Signs the server nonce (UTF-8 bytes) and returns base64 DER ECDSA.
 * Triggers the biometric / passcode prompt. Throws DeviceKeyError.
 */
export async function sign(email: string, nonce: string, prompt?: { title?: string; subtitle?: string }): Promise<string> {
  let signature: string | null;
  try {
    signature = await DeviceCrypto.sign(aliasFor(email), nonce, {
      algorithmType: ALGORITHM,
      authMethod: AUTH_METHOD,
      promptTitle: prompt?.title ?? 'Confirm it\u2019s you',
      promptSubtitle: prompt?.subtitle ?? 'Use your fingerprint, face or phone screen lock',
    });
  } catch (err) {
    throw classifySignFailure(err);
  }
  if (!signature) throw new DeviceKeyError('KEY_MISSING', MESSAGES.KEY_MISSING);
  return signature;
}

export function deleteKey(email: string): boolean {
  try {
    return DeviceCrypto.removeKeyPair(aliasFor(email));
  } catch {
    return false;
  }
}