jest.mock('react-native', () => ({
  Keyboard: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
  Platform: { OS: 'android' },
  TextInput: { State: {} },
}));

import { overlapWithKeyboard, scrollDeltaToReveal } from '../keyboard';

describe('overlapWithKeyboard', () => {
  it('is the part of the container the keyboard covers', () => {
    expect(overlapWithKeyboard(2400, 1500)).toBe(900);
  });
  it('is 0 when the window already resized above the keyboard', () => {
    expect(overlapWithKeyboard(1500, 1500)).toBe(0);
    expect(overlapWithKeyboard(1400, 1500)).toBe(0);
  });
});

describe('scrollDeltaToReveal', () => {
  it('scrolls a hidden field above the keyboard with a margin', () => {
    // field ends at 1800, keyboard starts at 1500: needs 1800 + 96 - 1500
    expect(scrollDeltaToReveal(1800, 1500)).toBe(396);
  });
  it('does nothing for a field that is already clear', () => {
    expect(scrollDeltaToReveal(800, 1500)).toBe(0);
  });
});
