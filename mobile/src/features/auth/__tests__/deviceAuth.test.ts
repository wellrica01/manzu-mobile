import Toast from 'react-native-toast-message';

import { ApiError } from '@/api/errors';
import { listMyDevices } from '@/features/devices/api';

import * as authApi from '../api';
import {
  deviceFailureMessage,
  enrollThisDevice,
  isT3Scope,
  loginWithDevice,
  performStepUpForScope,
  requestStepUpForScope,
} from '../deviceAuth';
import { DeviceKeyError, deleteKey, generateAndStore, hasKey, sign } from '../deviceKey';
import { performStepUp, requestStepUp } from '../stepUpStore';
import { useSession } from '../store';

jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));
jest.mock('@/features/devices/api', () => ({ listMyDevices: jest.fn() }));
jest.mock('../api', () => ({
  login: jest.fn(),
  getLoginChallenge: jest.fn(),
  getChallenge: jest.fn(),
  registerDeviceKey: jest.fn(),
  stepUp: jest.fn(),
}));
jest.mock('../stepUpStore', () => ({ requestStepUp: jest.fn(), performStepUp: jest.fn() }));
jest.mock('../store', () => ({ useSession: { getState: jest.fn() } }));
jest.mock('../deviceKey', () => {
  class DeviceKeyError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return { DeviceKeyError, hasKey: jest.fn(), sign: jest.fn(), generateAndStore: jest.fn(), deleteKey: jest.fn() };
});

const m = {
  toast: Toast.show as jest.Mock,
  listMyDevices: listMyDevices as jest.Mock,
  api: authApi as unknown as Record<'login' | 'getLoginChallenge' | 'getChallenge' | 'registerDeviceKey' | 'stepUp', jest.Mock>,
  requestStepUp: requestStepUp as jest.Mock,
  performStepUp: performStepUp as jest.Mock,
  getState: (useSession as unknown as { getState: jest.Mock }).getState,
  hasKey: hasKey as jest.Mock,
  sign: sign as jest.Mock,
  generate: generateAndStore as jest.Mock,
  deleteKey: deleteKey as jest.Mock,
};

const EMAIL = 'ada@pharm.ng';
const T3 = 'banking.update';

beforeEach(() => {
  jest.resetAllMocks();
  m.getState.mockReturnValue({ user: { email: EMAIL } });
  m.hasKey.mockReturnValue(true);
  m.sign.mockResolvedValue('c2ln');
  m.api.getChallenge.mockResolvedValue({ nonce: 'n-1', expiresAt: 'x' });
  m.api.getLoginChallenge.mockResolvedValue({ nonce: 'ln-1', expiresAt: 'x' });
});

describe('isT3Scope', () => {
  it('knows the two T3 scopes only', () => {
    expect(isT3Scope('banking.update')).toBe(true);
    expect(isT3Scope('manager.transfer')).toBe(true);
    expect(isT3Scope('team.manage')).toBe(false);
  });
});

describe('loginWithDevice', () => {
  const creds = { email: EMAIL, pin: '123456' };

  it('PIN-only when the toggle is off: no challenge, no prompt', async () => {
    m.api.login.mockResolvedValue({ token: 't' });
    await loginWithDevice({ ...creds, useDevice: false });
    expect(m.api.getLoginChallenge).not.toHaveBeenCalled();
    expect(m.sign).not.toHaveBeenCalled();
    expect(m.api.login).toHaveBeenCalledWith(creds);
  });

  it('PIN-only when this phone has no key, even if the toggle is on', async () => {
    m.hasKey.mockReturnValue(false);
    m.api.login.mockResolvedValue({ token: 't' });
    await loginWithDevice({ ...creds, useDevice: true });
    expect(m.sign).not.toHaveBeenCalled();
    expect(m.api.login).toHaveBeenCalledWith(creds);
  });

  it('with a key: public challenge, sign it, then login with PIN + signature + nonce', async () => {
    m.api.login.mockResolvedValue({ token: 't' });
    await loginWithDevice({ ...creds, useDevice: true });
    expect(m.api.getLoginChallenge).toHaveBeenCalledWith(EMAIL);
    expect(m.sign).toHaveBeenCalledWith(EMAIL, 'ln-1', expect.any(Object));
    expect(m.api.login).toHaveBeenCalledWith({ ...creds, signature: 'c2ln', nonce: 'ln-1' });
  });

  it('a cancelled prompt rejects and never falls back to PIN-only silently', async () => {
    m.sign.mockRejectedValue(new DeviceKeyError('CANCELLED', 'Biometric prompt cancelled.'));
    await expect(loginWithDevice({ ...creds, useDevice: true })).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(m.api.login).not.toHaveBeenCalled();
  });
});

describe('enrollThisDevice', () => {
  beforeEach(() => {
    m.listMyDevices.mockResolvedValue({ devices: [{ id: 3, current: false }, { id: 9, current: true, revokedAt: null }] });
    m.generate.mockResolvedValue({ publicKeyPem: 'PEM', created: true });
    m.api.registerDeviceKey.mockResolvedValue({ message: 'ok' });
  });

  it('registers the PEM key against THIS device row with a signed nonce', async () => {
    await expect(enrollThisDevice(EMAIL)).resolves.toEqual({ deviceRowId: 9 });
    expect(m.generate).toHaveBeenCalledWith(EMAIL);
    expect(m.sign).toHaveBeenCalledWith(EMAIL, 'n-1', expect.any(Object));
    expect(m.api.registerDeviceKey).toHaveBeenCalledWith(9, { publicKey: 'PEM', signature: 'c2ln', nonce: 'n-1' });
  });

  it('no current row: fails BEFORE creating any key', async () => {
    m.listMyDevices.mockResolvedValue({ devices: [{ id: 3, current: false }] });
    await expect(enrollThisDevice(EMAIL)).rejects.toBeInstanceOf(ApiError);
    expect(m.generate).not.toHaveBeenCalled();
  });

  it('a revoked current row is rejected with DEVICE_DENIED', async () => {
    m.listMyDevices.mockResolvedValue({ devices: [{ id: 9, current: true, revokedAt: '2026-01-01' }] });
    await expect(enrollThisDevice(EMAIL)).rejects.toMatchObject({ code: 'DEVICE_DENIED' });
    expect(m.generate).not.toHaveBeenCalled();
  });

  it('a cancelled prompt does not register anything', async () => {
    m.sign.mockRejectedValue(new DeviceKeyError('CANCELLED', 'Biometric prompt cancelled.'));
    await expect(enrollThisDevice(EMAIL)).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(m.api.registerDeviceKey).not.toHaveBeenCalled();
  });

  it('an invalidated key (new fingerprint, lock changed) is deleted and replaced once, then registered', async () => {
    m.sign.mockRejectedValueOnce(new DeviceKeyError('KEY_MISSING', 'reset')).mockResolvedValueOnce('bmV3');
    m.generate.mockResolvedValueOnce({ publicKeyPem: 'OLD', created: false }).mockResolvedValueOnce({ publicKeyPem: 'NEW', created: true });
    await expect(enrollThisDevice(EMAIL)).resolves.toEqual({ deviceRowId: 9 });
    expect(m.deleteKey).toHaveBeenCalledWith(EMAIL);
    expect(m.generate).toHaveBeenCalledTimes(2);
    expect(m.api.registerDeviceKey).toHaveBeenCalledWith(9, { publicKey: 'NEW', signature: 'bmV3', nonce: 'n-1' });
  });

  it('a second failure after the replacement is surfaced, not looped', async () => {
    m.sign.mockRejectedValue(new DeviceKeyError('KEY_MISSING', 'reset'));
    await expect(enrollThisDevice(EMAIL)).rejects.toMatchObject({ code: 'KEY_MISSING' });
    expect(m.deleteKey).toHaveBeenCalledTimes(1);
    expect(m.api.registerDeviceKey).not.toHaveBeenCalled();
  });

  it('needs a signed-in email', async () => {
    await expect(enrollThisDevice('')).rejects.toMatchObject({ status: 401 });
    expect(m.listMyDevices).not.toHaveBeenCalled();
  });
});

describe('requestStepUpForScope', () => {
  it('T2 scope: just asks for the PIN', async () => {
    m.requestStepUp.mockResolvedValue('123456');
    await expect(requestStepUpForScope('team.manage')).resolves.toBe('123456');
  });

  it('T3 scope without a key: tells the person now and never asks for a PIN', async () => {
    m.hasKey.mockReturnValue(false);
    await expect(requestStepUpForScope(T3)).resolves.toBeNull();
    expect(m.requestStepUp).not.toHaveBeenCalled();
    expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', text1: 'This needs a phone that\u2019s set up' }));
  });

  it('T3 scope with a key: asks for the PIN', async () => {
    m.requestStepUp.mockResolvedValue('123456');
    await expect(requestStepUpForScope(T3)).resolves.toBe('123456');
    expect(m.requestStepUp).toHaveBeenCalledWith(T3);
  });
});

describe('performStepUpForScope', () => {
  it('T2 scope: the existing PIN-only exchange, no challenge', async () => {
    m.performStepUp.mockResolvedValue('tok2');
    await expect(performStepUpForScope('team.manage', '123456')).resolves.toBe('tok2');
    expect(m.api.getChallenge).not.toHaveBeenCalled();
    expect(m.sign).not.toHaveBeenCalled();
  });

  it('T3: challenge, sign, then exchange PIN + signature + nonce; token returned and not cached', async () => {
    m.api.stepUp.mockResolvedValue({ token: 'tok3', scope: T3, tier: 'T3', expiresAt: '2026-12-07T10:00:00.000Z' });
    await expect(performStepUpForScope(T3, '123456')).resolves.toBe('tok3');
    expect(m.api.stepUp).toHaveBeenCalledWith({ pin: '123456', scope: T3, signature: 'c2ln', nonce: 'n-1' });
    expect(m.performStepUp).not.toHaveBeenCalled();
  });

  it('T3 without a key: toast, null, no network', async () => {
    m.hasKey.mockReturnValue(false);
    await expect(performStepUpForScope(T3, '123456')).resolves.toBeNull();
    expect(m.api.getChallenge).not.toHaveBeenCalled();
    expect(m.toast).toHaveBeenCalled();
  });

  it('T3 cancelled prompt: shows the key message and does not call the server', async () => {
    m.sign.mockRejectedValue(new DeviceKeyError('CANCELLED', 'Biometric prompt cancelled.'));
    await expect(performStepUpForScope(T3, '123456')).resolves.toBeNull();
    expect(m.api.stepUp).not.toHaveBeenCalled();
    expect(m.toast).toHaveBeenCalledWith({ type: 'error', text1: 'Biometric prompt cancelled.' });
  });

  it('T3 revoked key (SIGNATURE_INVALID): tells the person to set the device up again', async () => {
    m.api.stepUp.mockRejectedValue(new ApiError('Device not available', 403, 'SIGNATURE_INVALID'));
    await expect(performStepUpForScope(T3, '123456')).resolves.toBeNull();
    expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ text1: expect.stringContaining('recognise this phone') }));
  });

  it('T3 wrong PIN (STEP_UP_INVALID): shows the server message', async () => {
    m.api.stepUp.mockRejectedValue(new ApiError('PIN is incorrect.', 403, 'STEP_UP_INVALID'));
    await expect(performStepUpForScope(T3, '000000')).resolves.toBeNull();
    expect(m.toast).toHaveBeenCalledWith({ type: 'error', text1: 'PIN is incorrect.' });
  });
});

describe('deviceFailureMessage', () => {
  it('SIGNATURE_REQUIRED tells the user to turn the device switch on', () => {
    const msg = deviceFailureMessage(new ApiError('x', 403, 'SIGNATURE_REQUIRED'), 'login');
    expect(msg).toContain('Sign in with this device');
    expect(msg.toLowerCase()).toContain('turn on');
  });
  it('login: unverified device sign-in points to the PIN-only toggle', () => {
    const msg = deviceFailureMessage(new ApiError('x', 403, 'STEP_UP_INVALID'), 'login');
    expect(msg).toContain('PIN only');
  });
  it('login: wrong PIN is left to the normal message', () => {
    expect(deviceFailureMessage(new ApiError('Invalid credentials', 401, 'INVALID_CREDENTIALS'), 'login')).toBe('Invalid credentials');
  });
  it('DeviceKeyError text is used as is', () => {
    expect(deviceFailureMessage(new DeviceKeyError('LOCKED_OUT', 'Biometrics locked out.'), 'login')).toBe('Biometrics locked out.');
  });
});
