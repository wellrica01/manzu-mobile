import { enrollCardCopy } from '../enrollCardCopy';

const base = { denied: false, keyReady: false };

describe('enrollCardCopy', () => {
  it('available: explains fingerprint/face OR screen lock, plus PIN, and offers setup', () => {
    const c = enrollCardCopy({ ...base, support: 'available' });
    expect(c.intro).toMatch(/fingerprint or face/);
    expect(c.intro).toMatch(/screen lock/);
    expect(c.intro).toMatch(/PIN/);
    expect(c.detail).toMatch(/stays on your phone/);
    expect(c.buttonTitle).toBe('Set up this phone');
    expect(c.buttonDisabled).toBe(false);
    expect(c.showSettings).toBe(false);
  });

  it('never claims the app enrols a fingerprint or uses jargon', () => {
    const all = JSON.stringify(enrollCardCopy({ ...base, support: 'available' }));
    expect(all).not.toMatch(/enrol|device key|biometric|credential/i);
  });

  it('set up: says so and offers to set up again', () => {
    const c = enrollCardCopy({ denied: false, keyReady: true, support: 'available' });
    expect(c.status).toEqual({ text: 'This phone is set up.', tone: 'good' });
    expect(c.buttonTitle).toBe('Set up again');
  });

  it('denied: blocks the button and tells the person what to do', () => {
    const c = enrollCardCopy({ denied: true, keyReady: false, support: 'available' });
    expect(c.buttonDisabled).toBe(true);
    expect(c.status?.tone).toBe('bad');
    expect(c.status?.text).toMatch(/manager/);
  });

  it('no screen lock: explains, disables setup and offers phone Settings', () => {
    const c = enrollCardCopy({ ...base, support: 'no_lock' });
    expect(c.intro).toMatch(/screen lock/);
    expect(c.buttonDisabled).toBe(true);
    expect(c.showSettings).toBe(true);
  });

  it('lock removed after setup: warns that sign-in will stop working', () => {
    const c = enrollCardCopy({ denied: false, keyReady: true, support: 'no_lock' });
    expect(c.status?.tone).toBe('bad');
    expect(c.status?.text).toMatch(/screen lock is now off/);
  });

  it('no hardware: PIN still works, T3 actions need another phone, no Settings shortcut', () => {
    const c = enrollCardCopy({ ...base, support: 'no_hardware' });
    expect(c.detail).toMatch(/PIN/);
    expect(c.detail).toMatch(/another phone/);
    expect(c.buttonDisabled).toBe(true);
    expect(c.showSettings).toBe(false);
  });
});
