import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  acceptInvite,
  addStaff,
  createInvitedStaff,
  deleteStaff,
  editStaff,
  getStaff,
  inviteStaff,
  reactivateStaff,
  resetStaffPin,
  staffKeys,
  suspendStaff,
  transferManager,
} from './api';
import type { AcceptInviteRequest, EditStaffRequest, TransferManagerRequest, CreateInviteUserRequest } from './types';

export function useStaff() {
  return useQuery({ queryKey: staffKeys.all, queryFn: ({ signal }) => getStaff(signal), meta: { persist: false } });
}

function useInvalidateStaff() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: staffKeys.all });
}

/** Legacy shadow-mode create. Prefer useInviteStaff. */
export function useAddStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: addStaff, onSuccess });
}

/** P-06b: create INVITED user + first invite code. Code is not cached. */
export function useCreateInvitedStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({
    mutationFn: (body: CreateInviteUserRequest) => createInvitedStaff(body),
    onSuccess,
    meta: { persist: false },
  });
}

export function useEditStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: ({ userId, body }: { userId: number; body: EditStaffRequest }) => editStaff(userId, body), onSuccess });
}

/** Legacy hard delete; prefer useSuspendStaff (soft remove). */
export function useDeleteStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: deleteStaff, onSuccess });
}

/** Issue (or re-issue) the invite code. The code is returned once; do not cache it. */
export function useInviteStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({
    mutationFn: (userId: number) => inviteStaff(userId),
    onSuccess,
    meta: { persist: false },
  });
}

export function useSuspendStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: (userId: number) => suspendStaff(userId), onSuccess });
}

/** Returns a one-time code the manager passes to the user; do not cache it. */
export function useReactivateStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({
    mutationFn: (userId: number) => reactivateStaff(userId),
    onSuccess,
    meta: { persist: false },
  });
}

/** Returns a one-time code; do not cache it. */
export function useResetStaffPin() {
  const onSuccess = useInvalidateStaff();
  return useMutation({
    mutationFn: (userId: number) => resetStaffPin(userId),
    onSuccess,
    meta: { persist: false },
  });
}

/**
 * T3. Today the backend returns APPROVAL_REQUIRED (FND-08 does not issue T3),
 * which the caller shows as "needs manager approval". The `stepUpScope` on the
 * request means the client will automatically collect a PIN once T3 is
 * issuable (P-16), with no further change here.
 */
export function useTransferManager() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: (body: TransferManagerRequest) => transferManager(body), onSuccess });
}

/** Public: accept the invite, set a PIN, and receive a session. */
export function useAcceptInvite() {
  return useMutation({ mutationFn: (body: AcceptInviteRequest) => acceptInvite(body) });
}