import type { PharmacyUserRole } from '@/features/auth/types';
import type { AssignableRole } from '@/lib/roles';

/**
 * Pharmacy user states (Doc 2 §5.1). The backend's GET /pharmacy/users
 * selects these columns on every row; `removedLabel` is the frozen display
 * name of a soft-deleted user.
 */
export type StaffStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DISABLED' | 'REMOVED';

/** GET /api/pharmacy/users → pharmacy-users.repository findPharmacyUsers. */
export interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: PharmacyUserRole;
  status?: StaffStatus;
  lastLoginAt?: string | null;
  phone?: string | null;
  invitedAt?: string | null;
  suspendedAt?: string | null;
  removedAt?: string | null;
  removedLabel?: string | null;
  mustChangePin?: boolean;
}

export interface StaffListResponse {
  message: string;
  users: StaffUser[];
}

/**
 * Legacy POST /auth/add-user. Creates an ACTIVE user with a PIN the manager
 * knows. Shadow-mode only while old builds exist (X-Min-App-Version retires
 * it). The invite flow is the supported path (Doc 2 §5.2).
 */
export interface AddStaffRequest {
  name: string;
  email: string;
  pin: string;
  role: AssignableRole;
}

/**
 * PATCH /api/auth/users/:id. The backend now accepts `role` (P-06); name and
 * email always. `pin` is optional and rare — use pin-reset instead.
 */
export interface EditStaffRequest {
  name: string;
  email: string;
  pin?: string;
  role?: AssignableRole;
}

/**
 * P-06b: create an INVITED user and issue the first invite code. No PIN —
 * the invitee sets it at accept time (Doc 2 §5.2). Response reuses
 * InviteStaffResponse because the code/expiry shape is identical.
 */
export interface CreateInviteUserRequest {
  name: string;
  email: string;
  role: AssignableRole;
}

export interface StaffMutationResponse {
  message: string;
  user: StaffUser;
}

/** POST /auth/users/:userId/invite. The code is returned once; the app must not cache it. */
export interface InviteStaffResponse {
  message: string;
  code: string;
  expiresAt: string;
}

/** POST /auth/users/:userId/reactivate and /pin-reset. */
export interface InviteCodeResponse {
  message: string;
  code: string;
  expiresAt: string;
}

/** POST /auth/users/:userId/suspend (or remove, same call with confirm dialog). */
export interface SuspendStaffResponse {
  message: string;
}

/** POST /auth/manager/transfer. T3; returns APPROVAL_REQUIRED today (FND-08 does not issue T3). */
export interface TransferManagerRequest {
  fromUserId: number;
  toUserId: number;
}

export interface TransferManagerResponse {
  message: string;
  user: StaffUser;
}

/** POST /auth/invite/accept. Public route; the invitee sets their own PIN. */
export interface AcceptInviteRequest {
  email: string;
  code: string;
  pin: string;
  deviceId?: string;
  deviceInfo?: string;
}

export interface AcceptInviteResponse {
  message: string;
  token: string;
  refreshToken: string;
  user: { id: number; email: string; name: string; role: PharmacyUserRole };
  pharmacy: { id: number; name: string; status?: string; isActive?: boolean };
}