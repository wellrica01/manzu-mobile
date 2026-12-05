import { PaymentScreen } from '@/features/payouts/screens/PaymentScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function PaymentRoute() {
  return (
    <RequireCapability cap="payouts.view">
      <PaymentScreen />
    </RequireCapability>
  );
}