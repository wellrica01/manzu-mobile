import { StyleSheet, View } from 'react-native';

import { PaymentMethodTile } from '@/features/sales/components/PaymentMethodTile';
import { PAYMENT_METHODS } from '@/features/sales/paymentMethods';
import type { SalePaymentMethod } from '@/features/sales/types';

// pos/new-sale PaymentMethodButton group: Cash, Card, Transfer as three equal tiles.
export function PaymentMethodPicker({ value, onChange, disabled }: { value: SalePaymentMethod; onChange: (m: SalePaymentMethod) => void; disabled?: boolean }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {PAYMENT_METHODS.map((meta) => (
        <PaymentMethodTile key={meta.method} meta={meta} selected={value === meta.method} disabled={disabled} onPress={() => onChange(meta.method)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
});
