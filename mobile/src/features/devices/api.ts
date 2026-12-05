import { apiRequest } from '@/api/client';

import type {
  DeviceMutationResponse,
  DevicesListResponse,
  TeamDevicesListResponse,
} from './types';

export const deviceKeys = {
  all: ['devices'] as const,
  self: () => [...deviceKeys.all, 'self'] as const,
  team: () => [...deviceKeys.all, 'team'] as const,
};

/** GET /api/auth/devices. self.devices. */
export function listMyDevices(signal?: AbortSignal): Promise<DevicesListResponse> {
  return apiRequest<DevicesListResponse>('/api/auth/devices', { signal });
}

/** DELETE /api/auth/devices/:id. self.devices. */
export function revokeMyDevice(deviceRowId: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/api/auth/devices/${deviceRowId}`, { method: 'DELETE' });
}

/** GET /api/pharmacy/team/devices. team.devices.manage. */
export function listTeamDevices(signal?: AbortSignal): Promise<TeamDevicesListResponse> {
  return apiRequest<TeamDevicesListResponse>('/api/pharmacy/team/devices', { signal });
}

/** POST /api/pharmacy/team/devices/:id/approve. T2. */
export function approveTeamDevice(deviceRowId: number): Promise<DeviceMutationResponse> {
  return apiRequest<DeviceMutationResponse>(`/api/pharmacy/team/devices/${deviceRowId}/approve`, { method: 'POST' });
}

/** POST /api/pharmacy/team/devices/:id/deny. T2. */
export function denyTeamDevice(deviceRowId: number): Promise<DeviceMutationResponse> {
  return apiRequest<DeviceMutationResponse>(`/api/pharmacy/team/devices/${deviceRowId}/deny`, { method: 'POST' });
}