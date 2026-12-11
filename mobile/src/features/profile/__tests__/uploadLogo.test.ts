import { File } from 'expo-file-system';

import { apiRequest } from '@/api/client';
import { ApiError } from '@/api/errors';

import { uploadLogo } from '../api';

jest.mock('@/api/client', () => ({ apiRequest: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: class MockFile { constructor(public uri: string) {} } }));

const file = { uri: 'file:///x/logo.jpg', type: 'image/jpeg', name: 'logo.jpg' };
const request = apiRequest as jest.Mock;

describe('uploadLogo', () => {
  beforeEach(() => request.mockReset());

  it('posts multipart form data to the logo endpoint with the long timeout', async () => {
    request.mockResolvedValue({ message: 'ok', logoUrl: 'u' });
    await uploadLogo(file);
    const [path, opts] = request.mock.calls[0];
    expect(path).toBe('/api/pharmacy/profile/logo');
    expect(opts).toMatchObject({ method: 'POST', timeoutMs: 60_000 });
    expect(opts.formData).toBeInstanceOf(FormData);
  });

  // Regression: expo/fetch throws on { uri, name, type } parts, which surfaced as "can't reach the server".
  it('appends the image as a File, never as a { uri, name, type } object', async () => {
    request.mockResolvedValue({ message: 'ok', logoUrl: 'u' });
    const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => undefined);
    try {
      await uploadLogo(file);
      const [field, value] = append.mock.calls[0] as unknown as [string, { uri?: string; name?: string; type?: string }];
      expect(field).toBe('logo');
      expect(value).toBeInstanceOf(File);
      expect(value.uri).toBe(file.uri);
      expect(value).not.toHaveProperty('name');
    } finally {
      append.mockRestore();
    }
  });

  it('turns a dropped connection into a message about the photo, not the server', async () => {
    request.mockRejectedValue(new ApiError("Can't reach the server. Check your connection and try again.", 0, 'NETWORK_ERROR'));
    await expect(uploadLogo(file)).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringContaining('smaller image') });
  });

  it('leaves real server answers alone', async () => {
    request.mockRejectedValue(new ApiError('Only JPG or PNG images are allowed.', 400, 'VALIDATION_ERROR'));
    await expect(uploadLogo(file)).rejects.toMatchObject({ status: 400, message: 'Only JPG or PNG images are allowed.' });
  });
});
