import { render } from '@testing-library/react-native';
import { Text } from 'react-native';

jest.mock('lucide-react-native', () => ({
  ShieldAlert: () => null,
}));

jest.mock('@/features/auth/store', () => ({
  useCan: jest.fn(),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const storeMock = require('@/features/auth/store') as { useCan: jest.Mock };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { RequireCapability } = require('../RequireCapability') as typeof import('../RequireCapability');
const useCan = storeMock.useCan;

function Child() {
  return <Text>secret content</Text>;
}

describe('RequireCapability', () => {
  beforeEach(() => {
    useCan.mockReset();
  });

  it('renders children when the capability is held', async () => {
    useCan.mockReturnValue(true);
    const { getByText } = await render(
      <RequireCapability cap="inventory.view">
        <Child />
      </RequireCapability>,
    );
    expect(getByText('secret content')).toBeTruthy();
    expect(useCan).toHaveBeenCalledWith('inventory.view');
  });

  it('renders the calm fallback when the capability is missing', async () => {
    useCan.mockReturnValue(false);
    const { queryByText, getByText } = await render(
      <RequireCapability cap="dashboard.revenue">
        <Child />
      </RequireCapability>,
    );
    expect(queryByText('secret content')).toBeNull();
    expect(getByText('Not available for your role')).toBeTruthy();
  });

  it('passes the capability key through verbatim', async () => {
    useCan.mockReturnValue(true);
    await render(
      <RequireCapability cap="team.view">
        <Child />
      </RequireCapability>,
    );
    expect(useCan).toHaveBeenCalledTimes(1);
    expect(useCan).toHaveBeenCalledWith('team.view');
  });
});