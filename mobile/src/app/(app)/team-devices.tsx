import { TeamDevicesScreen } from '@/features/devices/screens/TeamDevicesScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function TeamDevicesRoute() {
  return (
    <RequireCapability cap="team.devices.manage">
      <TeamDevicesScreen />
    </RequireCapability>
  );
}