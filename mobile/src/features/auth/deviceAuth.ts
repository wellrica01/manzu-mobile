import Toast from 'react-native-toast-message';

import { ApiError, errorMessage, toApiError } from '@/api/errors';
import { listMyDevices } from '@/features/devices/api';

import * as authApi from './api';
import { DeviceKeyError, generateAndStore, hasKey, sign } from './deviceKey';
import { performStepUp as performPinStepUp, requestStepUp } from './stepUpStore';
import { useSession } from './store';
import type { LoginRequest, LoginResponse } from './types';

/**
 * P-16 mobile: everything that combines the hardware device key with the API.
 * Plain async functions so they are unit-testable; hooks.ts and the app shell wrap them.
 *
 * Contract (manzu-backend, C1-C5):
 *  - Login:    POST /auth/login-challenge {email}  ->  sign(nonce)  ->  POST /auth/login {email, pin, signature, nonce}
 *  - Enrol:    POST /auth/challenge  ->  sign(nonce)  ->  POST /auth/devices/:rowId/key {publicKey(PEM), signature, nonce}
 *  - T3:       the PIN sheet collects the PIN, then POST /auth/challenge -> sign(nonce) ->
 *              POST /auth/step-up {pin, scope, signature, nonce}. PIN AND signature are both required.
 */

/** Mirrors T3_SCOPES in manzu-backend stepup.service.js. Keep the two in step. */
export const T3_SCOPES: ReadonlySet<string> = new Set(['manager.transfer', 'banking.update']);

export function isT3Scope(scope: string): boolean {
  return T3_SCOPES.has(scope);
}

function currentEmail(): string {
  return useSession.getState().user?.email ?? '';
}

export type DeviceFailureContext = 'login' | 'stepup';

/** One place that turns a device-key or server failure into text safe to show. */
export function deviceFailureMessage(err: unknown, context: DeviceFailureContext): string {
  if (err instanceof DeviceKeyError) return err.message;
  const apiErr = toApiError(err);
  if (apiErr.code === 'SIGNATURE_INVALID') {
    return context === 'login'
      ? 'This device\u2019s key is not recognised. Turn off \u201CSign in with this device\u201D to use your PIN only, or set up this device again.'
      : 'This device\u2019s key is not recognised. Set up this device again, then retry.';
  }
  if (apiErr.code === 'SIGNATURE_REQUIRED') {
    return 'This phone is set up for device sign-in. Turn on \u201CSign in with this device\u201D and try again.';
  }
  if (context === 'login' && apiErr.code === 'STEP_UP_INVALID') {
    return 'Device sign-in did not verify. Try again, or turn off \u201CSign in with this device\u201D to use your PIN only.';
  }
  return errorMessage(err) || (context === 'login' ? 'Login failed. Please try again.' : 'Could not confirm this action.');
}

function showNeedsTrustedDevice(): void {
  Toast.show({
    type: 'error',
    text1: 'This action needs a trusted device',
    text2: 'Set up this device first, then try again.',
  });
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

/**
 * PIN-only when `useDevice` is false or this phone has no key for the email.
 * With a key and `useDevice`, the signature is added. The PIN is always sent.
 * A cancelled or failed biometric prompt rejects: there is no silent fallback to
 * PIN-only, because the person can switch the toggle off themselves.
 */
export async function loginWithDevice(values: LoginRequest & { useDevice?: boolean }): Promise<LoginResponse> {
  const { useDevice, ...credentials } = values;
  if (!useDevice || !hasKey(credentials.email)) return authApi.login(credentials);

  const { nonce } = await authApi.getLoginChallenge(credentials.email);
  const signature = await sign(credentials.email, nonce, { title: 'Sign in', subtitle: 'Confirm it is you' });
  return authApi.login({ ...credentials, signature, nonce });
}

// ---------------------------------------------------------------------------
// Enrolment
// ---------------------------------------------------------------------------

/**
 * Creates (or reuses) this phone's key and registers it for the signed-in user.
 * Idempotent: running it again re-registers the same key (the backend treats a
 * second registration as a rotation), which also repairs an enrolment that created
 * the key but failed to reach the server.
 */
export async function enrollThisDevice(email: string): Promise<{ deviceRowId: number }> {
  if (!email) throw new ApiError('Sign in again to set up this device.', 401, 'UNAUTHORIZED');

  // Look the row up first so a failure here never leaves a key behind.
  const { devices } = await listMyDevices();
  const current = devices.find((d) => d.current);
  if (!current) {
    throw new ApiError('This device is not registered yet. Sign out, sign in again, then retry.', 404, 'NOT_FOUND');
  }
  if (current.revokedAt) {
    throw new ApiError('A manager denied this device. Ask them to approve it again.', 403, 'DEVICE_DENIED');
  }

  const { publicKeyPem } = await generateAndStore(email);
  const { nonce } = await authApi.getChallenge();
  const signature = await sign(email, nonce, {
    title: 'Set up this device',
    subtitle: 'Confirm to use this phone for secure sign-in',
  });
  await authApi.registerDeviceKey(current.id, { publicKey: publicKeyPem, signature, nonce });
  return { deviceRowId: current.id };
}

// ---------------------------------------------------------------------------
// Step-up (app shell hooks: onStepUpRequired / performStepUp)
// ---------------------------------------------------------------------------

/**
 * T2: ask for the PIN. T3 without a key on this phone: say so now, instead of
 * collecting a PIN that cannot succeed.
 */
export async function requestStepUpForScope(scope: string): Promise<string | null> {
  if (isT3Scope(scope)) {
    const email = currentEmail();
    if (!email || !hasKey(email)) {
      showNeedsTrustedDevice();
      return null;
    }
  }
  return requestStepUp(scope);
}

/**
 * T2: exchange the PIN. T3: exchange PIN + a fresh device signature. A T3 token is
 * single-use on the server, so it is returned for the retry but never cached.
 * Failures are shown here, because the shared T2 path swallows them.
 */
export async function performStepUpForScope(scope: string, pin: string): Promise<string | null> {
  if (!isT3Scope(scope)) return performPinStepUp(scope, pin);

  const email = currentEmail();
  if (!email || !hasKey(email)) {
    showNeedsTrustedDevice();
    return null;
  }
  try {
    const { nonce } = await authApi.getChallenge();
    const signature = await sign(email, nonce, {
      title: 'Confirm this action',
      subtitle: 'Use your fingerprint or phone passcode',
    });
    const granted = await authApi.stepUp({ pin, scope, signature, nonce });
    return granted.token;
  } catch (err) {
    Toast.show({ type: 'error', text1: deviceFailureMessage(err, 'stepup') });
    return null;
  }
}
