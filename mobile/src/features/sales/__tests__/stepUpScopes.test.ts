// The server answers 403 STEP_UP_REQUIRED for these routes. Unless the call declares its
// stepUpScope, client.ts never collects the PIN and the user just sees a permission error.
const apiRequest = jest.fn().mockResolvedValue({});
jest.mock('@/api/client', () => ({ apiRequest: (...a: unknown[]) => apiRequest(...a) }));

import { exportSalesCsv, refundSale, voidSale } from '../api';

describe('sales calls that need a PIN declare their step-up scope', () => {
  beforeEach(() => apiRequest.mockClear());

  it('void -> pos.void', async () => {
    await voidSale(5, { reasonCode: 'ERROR' } as never);
    expect(apiRequest.mock.calls[0][1]).toMatchObject({ stepUpScope: 'pos.void' });
  });
  it('export -> sales.export', async () => {
    await exportSalesCsv({} as never);
    expect(apiRequest.mock.calls[0][1]).toMatchObject({ stepUpScope: 'sales.export', responseType: 'text' });
  });
  it('refund -> pos.refund', async () => {
    await refundSale(5, {} as never);
    expect(apiRequest.mock.calls[0][1]).toMatchObject({ stepUpScope: 'pos.refund' });
  });
});
