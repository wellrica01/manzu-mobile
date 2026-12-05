/**
 * P-03 slice 4a: client-side store for step-up tokens (FND-08).
 *
 * A step-up token is short-lived (5 minutes), scope-bound, and session-bound.
 * Callers fetch it with `authApi.stepUp({ pin, scope })`, then send it in the
 * `x-step-up` header on the retried request. The backend's requireStepUp(scope)
 * checks scope, tier and session.
 *
 * The sheet that collects the PIN ships in slice 4b once a T1/T2 route enforces
 * step-up. This module is the store the sheet will write and callers will read,
 * and it is testable on its own today.
 */
export interface StepUpToken {
  token: string;
  scope: string;
  tier: 'T1' | 'T2' | 'T3';
  expiresAt: number;
}

const tokens = new Map<string, StepUpToken>();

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