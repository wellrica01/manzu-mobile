// Regression: a responseType 'text' request (CSV export) threw away the JSON body of an error
// response, so 403 STEP_UP_REQUIRED had no code and the PIN prompt never opened.
jest.mock('../config', () => ({
  API_BASE_URL: 'https://api.test',
  REQUEST_TIMEOUT_MS: 5000,
  FORBIDDEN_PATHS: [],
}));
jest.mock('../device', () => ({ getDeviceId: jest.fn(async () => null), getAppVersion: jest.fn(() => null) }));

import { apiRequest, configureApiClient } from '../client';

const reply = (status: number, body: string) => ({ ok: status >= 200 && status < 300, status, text: async () => body });

describe('step-up on a text download', () => {
  const fetchMock = jest.fn();
  const onStepUpRequired = jest.fn(async () => '123456');
  const performStepUp = jest.fn(async () => 'step-up-token');

  beforeEach(() => {
    fetchMock.mockReset();
    onStepUpRequired.mockClear();
    performStepUp.mockClear();
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    configureApiClient({ getToken: () => 'tok', onUnauthorized: async () => false, onStepUpRequired, performStepUp });
  });

  it('asks for the PIN, then retries the CSV with the step-up token', async () => {
    fetchMock
      .mockResolvedValueOnce(
        reply(403, JSON.stringify({ error: 'STEP_UP_REQUIRED', code: 'STEP_UP_REQUIRED', message: 'Please confirm your PIN to continue.', details: { tier: 'T2', scope: 'sales.export' } })),
      )
      .mockResolvedValueOnce(reply(200, 'Transaction ID,Date\n1,2026-12-08'));

    const csv = await apiRequest<string>('/api/pharmacy/sales/export', { responseType: 'text', stepUpScope: 'sales.export' });

    expect(csv).toContain('Transaction ID');
    expect(onStepUpRequired).toHaveBeenCalledWith('sales.export');
    expect(performStepUp).toHaveBeenCalledWith('sales.export', '123456');
    expect(fetchMock.mock.calls[1][1].headers['x-step-up']).toBe('step-up-token');
  });

  it('still returns the CSV text untouched on success', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, '{"looks":"like json but is the file"}'));
    const csv = await apiRequest<string>('/api/pharmacy/sales/export', { responseType: 'text' });
    expect(csv).toBe('{"looks":"like json but is the file"}');
  });
});
