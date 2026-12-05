import { SalesHistoryScreen } from '@/features/sales/screens/SalesHistoryScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function SalesHistoryRoute() {
  return (
    <RequireCapability cap="sales.view.own">
      <SalesHistoryScreen />
    </RequireCapability>
  );
}