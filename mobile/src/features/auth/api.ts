import { apiRequest } from '@/api/client';

import type {
  LoginRequest,
  LoginResponse,
  LogoutRequest,
  MeResponse,
  RefreshRequest,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
} from './types';

export function login(credentials: LoginRequest): Promise<LoginResponse> {
  // Same sanitising as manzu-f pharmacyAuthAPI.login.
  const body: LoginRequest = {
    email: String(credentials.email).trim().toLowerCase().slice(0, 200),
    pin: String(credentials.pin).trim(),
  };
  return apiRequest<LoginResponse>('/api/auth/login', { method: 'POST', body, auth: false });
}

export function register(body: RegisterRequest): Promise<RegisterResponse> {
  const user = { ...body.user, email: body.user.email.trim().toLowerCase() };
  return apiRequest<RegisterResponse>('/api/auth/register', { method: 'POST', body: { ...body, user }, auth: false });
}

/** G2: rotates the refresh token. `auth: false` — must not carry the (possibly expired) access token. */
export function refreshToken(body: RefreshRequest): Promise<RefreshResponse> {
  return apiRequest<RefreshResponse>('/api/auth/refresh', { method: 'POST', body, auth: false });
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
}

export interface StepUpResponse {
  message: string;
  token: string;
  scope: string;
  tier: 'T1' | 'T2' | 'T3';
  expiresAt: number;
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