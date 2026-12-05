import { AnalyticsScreen } from '@/features/analytics/screens/AnalyticsScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function AnalyticsRoute() {
  return (
    <RequireCapability cap="dashboard.revenue">
      <AnalyticsScreen />
    </RequireCapability>
  );
}