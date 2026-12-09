import { buildRoster, COUNTER_IDLE_MS, EMPTY_COUNTER, MAX_ROSTER, parseStoredCounter, showsCounterLogin } from '../counterPolicy';
import { idleLimitMs, MONEY_IDLE_MS } from '../../lock/lockPolicy';

describe('buildRoster', () => {
  it('keeps only people who can sign in, sorted by name, emails lower-cased', () => {
    const roster = buildRoster([
      { id: 3, name: 'Zainab', email: 'Z@x.ng', role: 'STAFF', status: 'ACTIVE' },
      { id: 1, name: 'Aisha', email: 'a@x.ng', role: 'MANAGER', status: 'ACTIVE' },
      { id: 2, name: 'Bala', email: 'b@x.ng', role: 'STAFF', status: 'SUSPENDED' },
      { id: 4, name: 'Chidi', email: 'c@x.ng', role: 'STAFF', status: 'INVITED' },
      { id: 5, name: 'Dayo', email: 'd@x.ng', role: 'STAFF', status: 'REMOVED' },
    ]);
    expect(roster.map((m) => m.name)).toEqual(['Aisha', 'Zainab']);
    expect(roster[1]?.email).toBe('z@x.ng');
  });
  it('treats a row with no status as active, drops duplicates and rows without an email', () => {
    const roster = buildRoster([
      { id: 1, name: 'Old row', email: 'o@x.ng', role: 'STAFF' },
      { id: 1, name: 'Duplicate', email: 'o@x.ng', role: 'STAFF' },
      { id: 2, name: 'No email', email: '', role: 'STAFF' },
    ]);
    expect(roster).toHaveLength(1);
    expect(roster[0]?.name).toBe('Old row');
  });
  it('falls back to the email when a name is missing, and caps the list', () => {
    expect(buildRoster([{ id: 1, name: '  ', email: 'n@x.ng', role: 'STAFF' }])[0]?.name).toBe('n@x.ng');
    const many = Array.from({ length: MAX_ROSTER + 10 }, (_, i) => ({ id: i + 1, name: `P${i}`, email: `p${i}@x.ng`, role: 'STAFF' }));
    expect(buildRoster(many)).toHaveLength(MAX_ROSTER);
  });
});

describe('parseStoredCounter', () => {
  const member = { id: 1, name: 'Aisha', email: 'a@x.ng', role: 'MANAGER' };
  it('reads a saved setting', () => {
    expect(parseStoredCounter(JSON.stringify({ enabled: true, roster: [member] }))).toEqual({ enabled: true, roster: [member] });
  });
  it('means "off" for nothing, garbage, an empty roster, or enabled that is not exactly true', () => {
    for (const raw of [null, undefined, '', 'not json', '{}', '[]', JSON.stringify({ enabled: true, roster: [] }), JSON.stringify({ enabled: 'yes', roster: [member] }), JSON.stringify({ enabled: true, roster: [{ id: 'x' }] })]) {
      expect(parseStoredCounter(raw)).toEqual(EMPTY_COUNTER);
    }
  });
});

describe('showsCounterLogin', () => {
  it('shows the picker only when on and someone can be picked, so off always means normal login', () => {
    const m = { id: 1, name: 'A', email: 'a@x.ng', role: 'STAFF' };
    expect(showsCounterLogin({ enabled: false, roster: [m] })).toBe(false);
    expect(showsCounterLogin({ enabled: true, roster: [] })).toBe(false);
    expect(showsCounterLogin({ enabled: true, roster: [m] })).toBe(true);
  });
});

describe('idle limit', () => {
  it('is 2 minutes on a counter device and 5 otherwise', () => {
    expect(idleLimitMs(true)).toBe(COUNTER_IDLE_MS);
    expect(idleLimitMs(false)).toBe(MONEY_IDLE_MS);
    expect(COUNTER_IDLE_MS).toBe(120_000);
  });
});
