import { readFileSync } from 'fs';
import { resolve } from 'path';

// P-14: the lock screen must be drawn last (above the Stack and the step-up sheet), and must wrap
// the signed-in app so touches reach the idle timer.
describe('app layout mounts the lock', () => {
  const src = readFileSync(resolve(__dirname, '../(app)/_layout.tsx'), 'utf8');

  it('renders <LockScreen /> after the Stack and the step-up sheet', () => {
    const stackEnd = src.indexOf('</Stack>');
    const sheet = src.indexOf('<StepUpSheet');
    const lock = src.indexOf('<LockScreen');
    expect(lock).toBeGreaterThan(stackEnd);
    expect(lock).toBeGreaterThan(sheet);
  });

  it('feeds touches to the idle timer', () => {
    expect(src).toContain('onTouchStart={onTouch}');
  });
});
