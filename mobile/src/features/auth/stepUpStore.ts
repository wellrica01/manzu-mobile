/**
 * P-03 slice 4a: client-side store for step-up tokens (FND-08).
 *
 * A step-up token is short-lived (5 minutes), scope-bound, and session-bound.
 * Callers fetch it with `authApi.stepUp({ pin, scope })`, then send it in the
 * `x-step-up` header on the retried request. The backend's requireStepUp(scope)
 * checks scope, tier and session.
 *
 * P-03 slice 4b adds the pending-request slice the reconfirm sheet subscribes
 * to. The client (api/client.ts) never imports this module; the app shell wires
 * `onStepUpRequired` to `requestStepUp` and `performStepUp` to the exchange.
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { stepUp as stepUpApi } from './api';

export interface StepUpToken {
  token: string;
  scope: string;
  tier: 'T1' | 'T2' | 'T3';
  expiresAt: number;
}

const tokens = new Map<string, StepUpToken>();

/** The backend sends expiresAt as an ISO string; older fixtures pass epoch ms. Garbage falls back to the 5-minute TTL. */
export function toEpochMs(expiresAt: string | number): number {
  const ms = typeof expiresAt === 'number' ? expiresAt : Date.parse(expiresAt);
  return Number.isFinite(ms) ? ms : Date.now() + 5 * 60 * 1000;
}

export function setStepUpToken(entry: StepUpToken): void {
  tokens.set(entry.scope, entry);
}

/** Returns the token for this scope if it exists and has not expired; otherwise null. */
export function getStepUpToken(scope: string): string | null {
  const entry = tokens.get(scope);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    tokens.delete(scope);
    return null;
  }
  return entry.token;
}

/** Clears one scope or all scopes. Called on sign-out and on capVersion change. */
export function clearStepUpTokens(scope?: string): void {
  if (scope) tokens.delete(scope);
  else tokens.clear();
}

// ---------------------------------------------------------------------------
// Pending step-up request: the sheet subscribes; the client asks for a PIN.
// ---------------------------------------------------------------------------

interface PendingStepUp {
  scope: string;
  resolve: (pin: string | null) => void;
}

interface StepUpRequestState {
  pending: PendingStepUp | null;
  request: (scope: string) => Promise<string | null>;
  resolve: (pin: string | null) => void;
}

const stepUpRequestStore = createStore<StepUpRequestState>()((set, get) => ({
  pending: null,
  request: (scope) =>
    new Promise<string | null>((resolve) => {
      const existing = get().pending;
      if (existing) {
        // One sheet at a time: resolve the earlier request as cancelled.
        existing.resolve(null);
      }
      set({ pending: { scope, resolve } });
    }),
  resolve: (pin) => {
    const pending = get().pending;
    if (!pending) return;
    set({ pending: null });
    pending.resolve(pin);
  },
}));

/**
 * Ask the host to collect a PIN for this scope. Resolves the PIN, or null if
 * the user cancelled. Called by the app shell's `onStepUpRequired` hook; the
 * sheet calls `useStepUpRequest().resolve(pin)` when the user submits.
 */
export function requestStepUp(scope: string): Promise<string | null> {
  return stepUpRequestStore.getState().request(scope);
}

/** The sheet reads this; it re-renders when a request arrives or is cleared. */
export function useStepUpRequest(): StepUpRequestState {
  return useStore(stepUpRequestStore, (s) => s);
}

/**
 * App shell's `performStepUp` hook: exchange the PIN for a token, persist it,
 * and return it so apiRequest can set x-step-up. Returns null when the exchange
 * failed in a way the caller should see (APPROVAL_REQUIRED, ACCOUNT_LOCKED, ...).
 */
export async function performStepUp(scope: string, pin: string): Promise<string | null> {
  try {
    const granted = await stepUpApi({ pin, scope });
    setStepUpToken({ ...granted, scope, expiresAt: toEpochMs(granted.expiresAt) });
    return granted.token;
  } catch {
    return null;
  }
}