import { InventoryFormScreen } from '@/features/inventory/screens/InventoryFormScreen';
import { RequireCapability } from '@/components/RequireCapability';

export default function InventoryFormRoute() {
  return (
    <RequireCapability cap="inventory.view">
      <InventoryFormScreen />
    </RequireCapability>
  );
}