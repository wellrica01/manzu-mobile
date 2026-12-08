// Regression: on some Android builds expo-device's osName is the whole build fingerprint.
// The label must never include it, and must stay short and readable.
jest.mock('@/api/client', () => ({ apiRequest: jest.fn() }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-device', () => ({
  manufacturer: 'INFINIX',
  modelName: 'Infinix X6728B',
  osName: 'Infinix/X6728B-OP/Infinix-X6728B:15/AP3A.240905.015.A2/185001:user/release-keys',
  osVersion: '15',
}));

import { deviceLabel } from '../api';

describe('deviceLabel', () => {
  it('ignores osName, does not repeat the maker, and reads like a phone name', () => {
    const label = deviceLabel();
    expect(label).toBe('Infinix X6728B (Android 15)');
    expect(label).not.toContain('/');
    expect(label.length).toBeLessThanOrEqual(100);
  });
});
