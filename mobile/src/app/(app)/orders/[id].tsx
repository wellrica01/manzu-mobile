import { OrderDetailScreen } from '@/features/orders/screens/OrderDetailScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function OrderDetailRoute() {
  return (
    <RequireCapability cap="orders.view">
      <OrderDetailScreen />
    </RequireCapability>
  );
}