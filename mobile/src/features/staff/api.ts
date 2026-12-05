import { apiRequest } from '@/api/client';

import type {
  AcceptInviteRequest,
  AcceptInviteResponse,
  AddStaffRequest,
  CreateInviteUserRequest,
  EditStaffRequest,
  InviteCodeResponse,
  InviteStaffResponse,
  StaffListResponse,
  StaffMutationResponse,
  SuspendStaffResponse,
  TransferManagerRequest,
  TransferManagerResponse,
} from './types';

export const staffKeys = {
  all: ['staff'] as const,
};

export function getStaff(signal?: AbortSignal): Promise<StaffListResponse> {
  return apiRequest<StaffListResponse>('/api/pharmacy/users', { signal });
}

/**
 * Legacy POST /auth/add-user. Kept while old builds exist; the invite flow
 * below is the supported path. See Doc 2 §5.2.
 */
export function addStaff(body: AddStaffRequest): Promise<StaffMutationResponse> {
  return apiRequest<StaffMutationResponse>('/api/auth/add-user', { method: 'POST', body });
}

/** PATCH /auth/users/:id. Now accepts `role`. */
export function editStaff(userId: number, body: EditStaffRequest): Promise<StaffMutationResponse> {
  return apiRequest<StaffMutationResponse>(`/api/auth/users/${userId}`, { method: 'PATCH', body });
}

/**
 * P-06b: create an INVITED user and issue the first code in one call.
 * Distinct from addStaff (shadow-mode ACTIVE + manager-set PIN) and from
 * inviteStaff (re-issues a code for an existing user).
 */
export function createInvitedStaff(body: CreateInviteUserRequest): Promise<InviteStaffResponse> {
  return apiRequest<InviteStaffResponse>('/api/auth/users', { method: 'POST', body });
}

/** Soft-delete (REMOVED) is a suspend with a confirm dialog; the backend keeps the row. */
export function deleteStaff(userId: number): Promise<{ message: string }> {
  return apiRequest(`/api/auth/users/${userId}`, { method: 'DELETE' });
}

/** POST /auth/users/:userId/invite — issues (or re-issues) the invite code. */
export function inviteStaff(userId: number): Promise<InviteStaffResponse> {
  return apiRequest<InviteStaffResponse>(`/api/auth/users/${userId}/invite`, { method: 'POST' });
}

/** POST /auth/users/:userId/suspend — revokes sessions immediately. */
export function suspendStaff(userId: number): Promise<SuspendStaffResponse> {
  return apiRequest<SuspendStaffResponse>(`/api/auth/users/${userId}/suspend`, { method: 'POST' });
}

/** POST /auth/users/:userId/reactivate — returns a fresh one-time code (must set new PIN). */
export function reactivateStaff(userId: number): Promise<InviteCodeResponse> {
  return apiRequest<InviteCodeResponse>(`/api/auth/users/${userId}/reactivate`, { method: 'POST' });
}

/** POST /auth/users/:userId/pin-reset — returns a one-time code. */
export function resetStaffPin(userId: number): Promise<InviteCodeResponse> {
  return apiRequest<InviteCodeResponse>(`/api/auth/users/${userId}/pin-reset`, { method: 'POST' });
}

/**
 * POST /auth/manager/transfer — T3. The step-up exchange currently returns
 * APPROVAL_REQUIRED (FND-08 does not issue T3); the caller surfaces that as
 * "needs manager approval" and does not retry. Scoped so the client will
 * automatically collect a PIN once T3 becomes issuable.
 */
export function transferManager(body: TransferManagerRequest): Promise<TransferManagerResponse> {
  return apiRequest<TransferManagerResponse>('/api/auth/manager/transfer', {
    method: 'POST',
    body,
    stepUpScope: 'manager.transfer',
  });
}

/** POST /auth/invite/accept — public. Called from the invite-accept screen. */
export function acceptInvite(body: AcceptInviteRequest): Promise<AcceptInviteResponse> {
  return apiRequest<AcceptInviteResponse>('/api/auth/invite/accept', { method: 'POST', body, auth: false });
}