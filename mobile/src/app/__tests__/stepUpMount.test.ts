import { readFileSync } from 'fs';
import { resolve } from 'path';

// Regression: <StepUpSheet /> was placed INSIDE <Stack>. A Stack only renders Stack.Screen
// children, so the PIN sheet never mounted and every step-up (bank verify, manager transfer)
// waited forever with a spinning button. The sheet must be a sibling of the Stack.
describe('app layout mounts the step-up sheet', () => {
  const src = readFileSync(resolve(__dirname, '../(app)/_layout.tsx'), 'utf8');

  it('renders <StepUpSheet /> after the Stack closes, not inside it', () => {
    const stackEnd = src.indexOf('</Stack>');
    const sheet = src.indexOf('<StepUpSheet');
    expect(stackEnd).toBeGreaterThan(-1);
    expect(sheet).toBeGreaterThan(stackEnd);
  });
});
