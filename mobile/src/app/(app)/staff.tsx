import { StaffScreen } from '@/features/staff/screens/StaffScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function StaffRoute() {
  return (
    <RequireCapability cap="team.view">
      <StaffScreen />
    </RequireCapability>
  );
}