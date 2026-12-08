import { AlertTriangle } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, ChipGroup, Input, Sheet, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import { VOID_REASONS, type VoidReasonCode } from '../constants';
import { useVoidSale } from '../hooks';
import type { Sale } from '../types';

const REASON_OPTIONS = VOID_REASONS.map((r) => ({ value: r.value, label: r.label }));

/**
 * P-03 slice 12b: void a sale. pos.void with a PIN confirmation (stepUpScope). Restores stock.
 *
 * The server refuses if the sale is already voided or refunded (CONFLICT)
 * or if the caller lacks pos.void (FORBIDDEN_CAPABILITY). The sheet shows
 * the raw error message from those; a cashier can only reach it for a
 * COMPLETED sale they can see.
 */
export function VoidSaleSheet({
  sale,
  onClose,
  onVoided,
}: {
  sale: Sale | null;
  onClose: () => void;
  onVoided: () => void;
}) {
  const online = useIsOnline();
  const mutation = useVoidSale();
  const [reasonCode, setReasonCode] = useState<VoidReasonCode>('MISTAKE');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!sale) return null;

  const submit = () => {
    setError(null);
    mutation.mutate(
      {
        saleId: sale.id,
        body: { reasonCode, note: note.trim() || undefined },
      },
      {
        onSuccess: () => {
          setNote('');
          Toast.show({ type: 'success', text1: 'Sale voided' });
          onVoided();
        },
        onError: (err) => {
          const msg = errorMessage(err) || 'Could not void sale';
          setError(msg);
          Toast.show({ type: 'error', text1: msg });
        },
      },
    );
  };

  return (
    <Sheet visible onClose={onClose} title="Void sale" locked={mutation.isPending}>
      <View style={styles.warn}>
        <AlertTriangle size={16} color={colors.orange600} />
        <View style={styles.flex}>
          <Text weight="medium" color={colors.orange600}>
            Void receipt #{sale.receiptNo ?? sale.id}?
          </Text>
          <Text size="xs" color={colors.orange600}>
            Stock is restored and the sale stops counting toward revenue. This cannot be undone.
          </Text>
        </View>
      </View>

      <View style={styles.field}>
        <Text weight="medium" color={colors.gray900}>
          Reason
        </Text>
        <ChipGroup
          options={REASON_OPTIONS}
          value={reasonCode}
          onChange={(v) => setReasonCode(v as VoidReasonCode)}
          segmented
        />
      </View>

      <Input
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. cashier rang the wrong item"
        multiline
        editable={!mutation.isPending}
      />

      {error ? (
        <Text size="xs" color={colors.red600}>
          {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button title="Cancel" variant="secondary" style={styles.flex} disabled={mutation.isPending} onPress={onClose} />
        <Button
          title="Void"
          loadingTitle="Voiding..."
          variant="destructive"
          style={styles.flex}
          loading={mutation.isPending}
          disabled={!online}
          onPress={submit}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: 6 },
  warn: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.orange200,
    backgroundColor: colors.orange50,
  },
  actions: { flexDirection: 'row', gap: 12 },
});