import { stepUp as stepUpApi } from '../api';
import { clearStepUpTokens, getStepUpToken, performStepUp, toEpochMs } from '../stepUpStore';

jest.mock('../api', () => ({ stepUp: jest.fn() }));

const stepUpMock = stepUpApi as unknown as jest.Mock;

describe('toEpochMs', () => {
  it('parses the ISO string the backend sends', () => {
    expect(toEpochMs('2026-12-07T10:00:00.000Z')).toBe(Date.parse('2026-12-07T10:00:00.000Z'));
  });
  it('passes epoch milliseconds through (older fixtures)', () => {
    expect(toEpochMs(1_800_000_000_000)).toBe(1_800_000_000_000);
  });
  it('falls back to a 5-minute lifetime for garbage', () => {
    const before = Date.now();
    const ms = toEpochMs('not a date');
    expect(ms).toBeGreaterThanOrEqual(before + 5 * 60 * 1000 - 50);
    expect(ms).toBeLessThanOrEqual(Date.now() + 5 * 60 * 1000 + 50);
  });
});

describe('performStepUp stores a token that really expires', () => {
  afterEach(() => {
    clearStepUpTokens();
    jest.restoreAllMocks();
  });

  it('is returned before the ISO expiry and gone after it', async () => {
    const now = Date.now();
    const expiresAt = new Date(now + 60_000).toISOString();
    stepUpMock.mockResolvedValue({ token: 'tok', scope: 'team.manage', tier: 'T2', expiresAt });

    await expect(performStepUp('team.manage', '123456')).resolves.toBe('tok');
    expect(getStepUpToken('team.manage')).toBe('tok');

    jest.spyOn(Date, 'now').mockReturnValue(now + 61_000);
    expect(getStepUpToken('team.manage')).toBeNull();
  });
});
