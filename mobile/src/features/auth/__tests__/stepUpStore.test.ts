import { clearStepUpTokens, getStepUpToken, setStepUpToken } from '../stepUpStore';

describe('stepUpStore', () => {
  beforeEach(() => clearStepUpTokens());

  it('returns a stored, unexpired token by scope', () => {
    setStepUpToken({ token: 't1', scope: 'inventory.adjust', tier: 'T1', expiresAt: Date.now() + 60_000 });
    expect(getStepUpToken('inventory.adjust')).toBe('t1');
  });

  it('drops and returns null for an expired token', () => {
    setStepUpToken({ token: 't2', scope: 'inventory.adjust', tier: 'T1', expiresAt: Date.now() - 1 });
    expect(getStepUpToken('inventory.adjust')).toBeNull();
    expect(getStepUpToken('inventory.adjust')).toBeNull();
  });

  it('scopes are independent', () => {
    setStepUpToken({ token: 'a', scope: 'scope.a', tier: 'T1', expiresAt: Date.now() + 60_000 });
    setStepUpToken({ token: 'b', scope: 'scope.b', tier: 'T1', expiresAt: Date.now() + 60_000 });
    expect(getStepUpToken('scope.a')).toBe('a');
    expect(getStepUpToken('scope.b')).toBe('b');
    clearStepUpTokens('scope.a');
    expect(getStepUpToken('scope.a')).toBeNull();
    expect(getStepUpToken('scope.b')).toBe('b');
  });

  it('clearStepUpTokens() with no scope clears everything', () => {
    setStepUpToken({ token: 'x', scope: 's1', tier: 'T2', expiresAt: Date.now() + 60_000 });
    setStepUpToken({ token: 'y', scope: 's2', tier: 'T2', expiresAt: Date.now() + 60_000 });
    clearStepUpTokens();
    expect(getStepUpToken('s1')).toBeNull();
    expect(getStepUpToken('s2')).toBeNull();
  });
});