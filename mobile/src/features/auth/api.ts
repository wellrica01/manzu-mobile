import { apiRequest } from '@/api/client';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import type {
  ChallengeResponse,
  LoginRequest,
  LoginResponse,
  LogoutRequest,
  MeResponse,
  RefreshRequest,
  RefreshResponse,
  RegisterDeviceKeyRequest,
  RegisterRequest,
  RegisterResponse,
  AcceptInviteRequest,
} from './types';

/**
 * Human-readable label for this phone, e.g. "Infinix X6728B (Android 15)".
 * Do NOT use Device.osName: on some Android builds it is Build.VERSION.BASE_OS, which can be
 * the whole build fingerprint ("Infinix/X6728B-OP/Infinix-X6728B:15/AP3A...").
 * Some phones repeat the maker in the model name, so it is added only when missing.
 * The DB column is VarChar(120); capped at 100 to leave headroom.
 */
export function deviceLabel(): string {
  const maker = (Device.manufacturer ?? '').trim();
  const model = (Device.modelName ?? '').trim();
  const name = maker && model && !model.toLowerCase().startsWith(maker.toLowerCase()) ? `${maker} ${model}` : model || maker;
  const os = Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iOS' : '';
  const osVersion = (Device.osVersion ?? '').trim();
  const system = os && osVersion ? `${os} ${osVersion}` : os;
  const label = system ? (name ? `${name} (${system})` : system) : name;
  return (label || 'Unknown device').slice(0, 100);
}

export function login(credentials: LoginRequest): Promise<LoginResponse> {
  // Same sanitising as manzu-f pharmacyAuthAPI.login.
  const body: LoginRequest = {
    email: String(credentials.email).trim().toLowerCase().slice(0, 200),
    pin: String(credentials.pin).trim(),
  };
  // P-16: device signature, additive to the PIN.
  if (credentials.signature && credentials.nonce) {
    body.signature = credentials.signature;
    body.nonce = credentials.nonce;
  }
  // Issue 7: readable device name instead of the okhttp user-agent.
  body.deviceInfo = deviceLabel();
  return apiRequest<LoginResponse>('/api/auth/login', { method: 'POST', body, auth: false });
}

export function register(body: RegisterRequest): Promise<RegisterResponse> {
  const user = { ...body.user, email: body.user.email.trim().toLowerCase() };
  return apiRequest<RegisterResponse>('/api/auth/register', { method: 'POST', body: { ...body, user }, auth: false });
}

/** P-06: an invited user sets their PIN with the manager's code. Returns a full session, like login. */
export function acceptInvite(body: AcceptInviteRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/invite/accept', {
    method: 'POST',
    body: { email: body.email.trim().toLowerCase(), code: body.code.trim().toUpperCase(), pin: body.pin },
    auth: false,
  });
}

/** G2: rotates the refresh token. `auth: false` — must not carry the (possibly expired) access token. */
export function refreshToken(body: RefreshRequest): Promise<RefreshResponse> {
  // Issue 7: keep the label fresh across refreshes too.
  const withInfo: RefreshRequest = { ...body, deviceInfo: deviceLabel() };
  return apiRequest<RefreshResponse>('/api/auth/refresh', { method: 'POST', body: withInfo, auth: false });
}

/** G2: revokes the login chain. Idempotent, so a stale token is fine. */
export function logout(body: LogoutRequest): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/api/auth/logout', { method: 'POST', body, auth: false });
}

/** G1: who am I, straight from the database. Role and pharmacy status are read fresh. */
export function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me');
}

export interface StepUpRequest {
  pin: string;
  scope: string;
  /** T3 scopes only (P-16): the PIN is still required, plus a signed nonce from the device key. */
  signature?: string;
  nonce?: string;
}

export interface StepUpResponse {
  message: string;
  token: string;
  scope: string;
  tier: 'T1' | 'T2' | 'T3';
  /** The backend sends an ISO string. (Was typed number, so client-side expiry never worked.) */
  expiresAt: string | number;
}

/**
 * FND-08: exchange the caller's PIN for a short-lived, scope-bound step-up token.
 *
 * Requires the access token (`auth` defaults to true) because the token is bound
 * to the current session (`sid`). Backend: POST /auth/step-up in manzu-backend.
 * The returned token goes in the `x-step-up` header on the retried request.
 * T3 scopes return APPROVAL_REQUIRED (409) — FND-08 does not issue T3 yet.
 */
export function stepUp(body: StepUpRequest): Promise<StepUpResponse> {
  return apiRequest<StepUpResponse>('/api/auth/step-up', { method: 'POST', body });
}

/** P-16: nonce for the signed-in user's device. Used to register a key and for T3 step-up. Backend: POST /auth/challenge. */
export function getChallenge(): Promise<ChallengeResponse> {
  return apiRequest<ChallengeResponse>('/api/auth/challenge', { method: 'POST', body: {} });
}

/** P-16 C5: nonce for device-bound LOGIN. No session yet, so `auth: false`. Backend: POST /auth/login-challenge. */
export function getLoginChallenge(email: string): Promise<ChallengeResponse> {
  return apiRequest<ChallengeResponse>('/api/auth/login-challenge', {
    method: 'POST',
    body: { email: String(email).trim().toLowerCase().slice(0, 200) },
    auth: false,
  });
}

/** P-16 C3: register (or rotate) this device's public key. `deviceRowId` is the Device.id of the current device. */
export function registerDeviceKey(deviceRowId: number, body: RegisterDeviceKeyRequest): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/api/auth/devices/${deviceRowId}/key`, { method: 'POST', body });
}