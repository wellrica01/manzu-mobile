import { MyDevicesScreen } from '@/features/devices/screens/MyDevicesScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function MyDevicesRoute() {
  return (
    <RequireCapability cap="self.devices">
      <MyDevicesScreen />
    </RequireCapability>
  );
}