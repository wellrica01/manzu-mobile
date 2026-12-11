import { queryOptions } from '@tanstack/react-query';
import { File } from 'expo-file-system';

import { apiRequest } from '@/api/client';
import { ApiError } from '@/api/errors';

import type { ChangePinRequest, LogoUploadFile, LogoUploadResponse, OperatingHourDraft, OperatingHoursResponse, ProfileResponse, UpdateProfileRequest } from './types';

export const profileKeys = {
  all: ['profile'] as const,
  operatingHours: () => ['profile', 'operating-hours'] as const,
};

export function getProfile(signal?: AbortSignal): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/api/pharmacy/profile', { signal });
}

export const profileQueryOptions = queryOptions({
  queryKey: profileKeys.all,
  queryFn: ({ signal }) => getProfile(signal),
  staleTime: 5 * 60_000,
});

export function updateProfile(body: UpdateProfileRequest): Promise<{ message: string }> {
  return apiRequest('/api/pharmacy/profile', { method: 'PATCH', body });
}

export function getOperatingHours(signal?: AbortSignal): Promise<OperatingHoursResponse> {
  return apiRequest<OperatingHoursResponse>('/api/pharmacy/operating-hours', { signal });
}

export function saveOperatingHours(hours: OperatingHourDraft[]): Promise<{ message: string }> {
  return apiRequest('/api/pharmacy/operating-hours', { method: 'POST', body: { hours } });
}

export async function uploadLogo(file: LogoUploadFile): Promise<LogoUploadResponse> {
  const form = new FormData();
  // Expo SDK 58 replaces the global fetch with expo/fetch, which cannot send React Native's
  // { uri, name, type } file objects: it throws "Unsupported FormDataPart" before any request is made, and
  // our client reports that as "can't reach the server". A File (it has bytes(), name and type) is what
  // expo/fetch understands. Its name and type come from the picked file, which buildLogoFile has already
  // limited to JPG/PNG.
  form.append('logo', new File(file.uri) as unknown as Blob);
  try {
    return await apiRequest<LogoUploadResponse>('/api/pharmacy/profile/logo', { method: 'POST', formData: form, timeoutMs: 60_000 });
  } catch (err) {
    // A photo is much bigger than any other request, so a dropped connection is most often a weak signal
    // or a size limit on the way to the server. Say that instead of the generic "can't reach the server".
    if (err instanceof ApiError && err.code === 'NETWORK_ERROR') {
      throw new ApiError('The logo couldn\u2019t be uploaded. Check your connection and try again, or choose a smaller image.', 0, 'NETWORK_ERROR');
    }
    throw err;
  }
}

/** Working PIN endpoint (routes/auth.js). Never /api/pharmacy/change-password (G1). */
export function changePin(body: ChangePinRequest): Promise<{ message: string }> {
  return apiRequest('/api/auth/change-password', { method: 'PATCH', body });
}
