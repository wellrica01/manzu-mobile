import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  approveTeamDevice,
  denyTeamDevice,
  deviceKeys,
  listMyDevices,
  listTeamDevices,
  revokeMyDevice,
} from './api';

export function useMyDevices() {
  return useQuery({ queryKey: deviceKeys.self(), queryFn: ({ signal }) => listMyDevices(signal), meta: { persist: false } });
}

export function useRevokeMyDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceRowId: number) => revokeMyDevice(deviceRowId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: deviceKeys.self() }),
  });
}

export function useTeamDevices() {
  return useQuery({
    queryKey: deviceKeys.team(),
    queryFn: ({ signal }) => listTeamDevices(signal),
    meta: { persist: false },
  });
}

function usePatchTeamDevice() {
  const queryClient = useQueryClient();
  return (deviceRowId: number, updated: import('./types').Device) => {
    queryClient.setQueryData<import('./types').TeamDevicesListResponse>(deviceKeys.team(), (old) =>
      old ? { devices: old.devices.map((d) => (d.id === deviceRowId ? { ...d, ...updated } : d)) } : old,
    );
  };
}

export function useApproveTeamDevice() {
  const patch = usePatchTeamDevice();
  return useMutation({
    mutationFn: (deviceRowId: number) => approveTeamDevice(deviceRowId),
    onSuccess: (res, deviceRowId) => patch(deviceRowId, res.device),
  });
}

export function useDenyTeamDevice() {
  const patch = usePatchTeamDevice();
  return useMutation({
    mutationFn: (deviceRowId: number) => denyTeamDevice(deviceRowId),
    onSuccess: (res, deviceRowId) => patch(deviceRowId, res.device),
  });
}