import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { deviceKeys } from '@/features/devices/api';
import { profileQueryOptions } from '@/features/profile/api';
import { isManager } from '@/lib/roles';

import { enrollThisDevice, loginWithDevice } from './deviceAuth';
import { useRole, useSession } from './store';
import { acceptInvite, getMe, register } from './api';
import type { AcceptInviteRequest, LoginRequest, RegisterRequest } from './types';

export function useLogin() {
  const signIn = useSession((s) => s.signIn);
  return useMutation({
    mutationFn: (values: LoginRequest & { useDevice?: boolean }) => loginWithDevice(values),
    onSuccess: (data) => signIn(data),
  });
}

/** Registration returns a session token for the new MANAGER, so the user lands signed in. */
export function useRegister() {
  const signIn = useSession((s) => s.signIn);
  return useMutation({
    mutationFn: (values: RegisterRequest) => register(values),
    onSuccess: (data) => signIn(data),
  });
}

/** P-06: an invited user sets their PIN with the manager's code; the server returns a session. */
export function useAcceptInvite() {
  const signIn = useSession((s) => s.signIn);
  return useMutation({
    mutationFn: (values: AcceptInviteRequest) => acceptInvite(values),
    onSuccess: (data) => signIn(data),
  });
}

/**
 * Validates the stored session on launch / foreground via GET /api/auth/me (G1).
 * The refresh flow handles expired access tokens automatically; if refresh fails, the
 * store transitions to signedOut with a message and the router guard switches to (auth).
 * Also re-applies the profile data via the profile query (unchanged behaviour for the UI).
 */
export function useSessionValidation() {
  const status = useSession((s) => s.status);
  const applyProfile = useSession((s) => s.applyProfile);
  const applyMe = useSession((s) => s.applyMe);

  const me = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => getMe(),
    enabled: status === 'signedIn',
    staleTime: 60_000,
    // Never restore a stale /me from the persisted cache: it carries capabilities.
    meta: { persist: false },
    retry: 1,
  });

  // Keep the profile cache warm too: many screens read `profileQueryOptions` for pharmacy extras
  // (operating hours, licenseNumber, etc.). /me is smaller and refreshes the session-critical fields.
  const profile = useQuery({
    ...profileQueryOptions,
    enabled: status === 'signedIn',
  });

  // /me is the source of truth for role, pharmacy status, capabilities, limits and capVersion.
  useEffect(() => {
    if (me.data) void applyMe(me.data);
  }, [me.data, applyMe]);

  useEffect(() => {
    if (profile.data) void applyProfile(profile.data);
  }, [profile.data, applyProfile]);

  return { me, profile };
}

/** P-16: create this phone's key and register it for the signed-in user. Safe to run again. */
export function useRegisterDeviceKey() {
  const email = useSession((s) => s.user?.email ?? '');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => enrollThisDevice(email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: deviceKeys.self() }),
  });
}

export function useIsManager(): boolean {
  return isManager(useRole());
}