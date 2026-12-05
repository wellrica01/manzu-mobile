import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { StepUpSheet } from '../StepUpSheet';

const mockResolve = jest.fn();
let mockPending: { scope: string; resolve: (pin: string | null) => void } | null = null;

jest.mock('../stepUpStore', () => ({
  useStepUpRequest: () => ({ pending: mockPending, resolve: mockResolve }),
}));

describe('StepUpSheet', () => {
  beforeEach(() => {
    mockResolve.mockReset();
    mockPending = null;
  });

  it('renders nothing when there is no pending request', async () => {
    const { queryByText } = await render(<StepUpSheet />);
    expect(queryByText('Confirm your PIN')).toBeNull();
  });

  it('submits the PIN via the hidden TextInput when six digits are entered', async () => {
    mockPending = { scope: 'manager.transfer', resolve: mockResolve };
    const { getByDisplayValue } = await render(<StepUpSheet />);
    const input = getByDisplayValue('');
    fireEvent.changeText(input, '123456');
    await waitFor(() => expect((input.props as { value?: string }).value).toBe('123456'));
    fireEvent(input, 'submitEditing');
    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('123456'));
  });

  it('resolves null on cancel', async () => {
    mockPending = { scope: 'manager.transfer', resolve: mockResolve };
    const { getByText } = await render(<StepUpSheet />);
    fireEvent.press(getByText('Cancel'));
    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith(null));
  });
});