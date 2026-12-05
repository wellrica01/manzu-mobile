import { AlertTriangle, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage, toApiError } from '@/api/errors';
import { Button, ChipGroup, Input, Sheet, Text } from '@/components/ui';
import { formatNairaShort } from '@/lib/format';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import { REFUND_REASONS, type RefundReasonCode } from '../constants';
import { useRefundSale } from '../hooks';
import type { RefundLineInput, Sale } from '../types';
import { saleItems } from '../utils';

const REASON_OPTIONS = REFUND_REASONS.map((r) => ({ value: r.value, label: r.label }));

interface LineState {
  medicationId: number;
  name: string;
  maxQty: number;
  unitPriceNaira: number;
  quantity: number;
  restock: boolean;
}

/**
 * P-03 slice 12c: refund a sale (partial or full).
 *
 * Per-line quantity + restock choice. The server computes the refund total
 * from SaleItem.unitPriceKobo (which the mobile may not have exact); the
 * estimate shown here uses the JSON-embedded `price` for orientation only.
 * Over PharmacySetting.refundLimitKobo the server refuses with 403
 * APPROVAL_REQUIRED and details { amountKobo, limitKobo }; the sheet keeps
 * the form open and shows both numbers. Step-up is handled by client.ts
 * (stepUpScope 'pos.refund' on refundSale in api.ts).
 *
 * The parent mounts this with key={sale.id}, so per-sale state starts fresh;
 * there is no reset block in this component.
 */
export function RefundSaleSheet({
  sale,
  onClose,
  onRefunded,
}: {
  sale: Sale | null;
  onClose: () => void;
  onRefunded: () => void;
}) {
  const online = useIsOnline();
  const mutation = useRefundSale();
  const [reasonCode, setReasonCode] = useState<RefundReasonCode>('CUSTOMER_RETURN');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const items = useMemo(() => (sale ? saleItems(sale) : []), [sale]);
  const [lines, setLines] = useState<LineState[]>(() =>
    items.map((item) => ({
      medicationId: item.medicationId,
      name: item.name,
      maxQty: item.quantity,
      unitPriceNaira: item.price,
      quantity: 0,
      restock: true,
    })),
  );

  if (!sale) return null;

  const setQty = (medicationId: number, nextQty: number) => {
    setError(null);
    setLines((rows) =>
      rows.map((row) => (row.medicationId === medicationId ? { ...row, quantity: Math.max(0, Math.min(nextQty, row.maxQty)) } : row)),
    );
  };

  const toggleRestock = (medicationId: number) => {
    setLines((rows) => rows.map((row) => (row.medicationId === medicationId ? { ...row, restock: !row.restock } : row)));
  };

  const selected = lines.filter((l) => l.quantity > 0);
  const estimateNaira = selected.reduce((sum, l) => sum + l.quantity * l.unitPriceNaira, 0);

  const submit = () => {
    setError(null);
    if (selected.length === 0) {
      setError('Enter a quantity on at least one line.');
      return;
    }
    const body = {
      lines: selected.map<RefundLineInput>((l) => ({
        medicationId: l.medicationId,
        quantity: l.quantity,
        restock: l.restock,
      })),
      reasonCode,
      note: note.trim() || undefined,
    };
    mutation.mutate(
      { saleId: sale.id, body },
      {
        onSuccess: (res) => {
          const msg = res.full ? 'Full refund processed' : `Refund of ${formatNairaShort(res.refundTotalKobo / 100)} processed`;
          Toast.show({ type: 'success', text1: msg });
          onRefunded();
        },
        onError: (err) => {
          const apiErr = toApiError(err);
          if (apiErr.code === 'APPROVAL_REQUIRED') {
            const d = (apiErr.details ?? {}) as { amountKobo?: number; limitKobo?: number };
            const amt = typeof d.amountKobo === 'number' ? formatNairaShort(d.amountKobo / 100) : 'this amount';
            const lim = typeof d.limitKobo === 'number' ? formatNairaShort(d.limitKobo / 100) : 'the limit';
            setError(`Refund of ${amt} exceeds your limit of ${lim}. A manager must approve it.`);
            return;
          }
          const msg = errorMessage(err) || 'Could not process refund';
          setError(msg);
          Toast.show({ type: 'error', text1: msg });
        },
      },
    );
  };

  return (
    <Sheet visible onClose={onClose} title="Refund sale" locked={mutation.isPending}>
      <View style={styles.warn}>
        <RotateCcw size={16} color={colors.brandBlue} />
        <View style={styles.flex}>
          <Text weight="medium" color={colors.gray900}>
            Receipt #{sale.receiptNo ?? sale.id}
          </Text>
          <Text size="xs" color={colors.gray600}>
            Enter the quantity to refund on each line. Damaged items: uncheck restock.
          </Text>
        </View>
      </View>

      <View style={styles.lines}>
        {lines.map((line) => (
          <View key={line.medicationId} style={styles.line}>
            <View style={styles.flex}>
              <Text weight="medium" color={colors.gray900} numberOfLines={1}>
                {line.name}
              </Text>
              <Text size="xs" color={colors.gray600}>
                Sold: {line.maxQty} · {formatNairaShort(line.unitPriceNaira)} each
              </Text>
            </View>
            <View style={styles.controls}>
              <Button
                title="−"
                variant="outline"
                size="sm"
                disabled={mutation.isPending || line.quantity === 0}
                onPress={() => setQty(line.medicationId, line.quantity - 1)}
              />
              <Text size="lg" weight="semibold" color={colors.gray900} style={styles.qty}>
                {line.quantity}
              </Text>
              <Button
                title="+"
                variant="outline"
                size="sm"
                disabled={mutation.isPending || line.quantity >= line.maxQty}
                onPress={() => setQty(line.medicationId, line.quantity + 1)}
              />
              <Button
                title={line.restock ? 'Restock' : 'No restock'}
                variant={line.restock ? 'default' : 'secondary'}
                size="sm"
                disabled={mutation.isPending || line.quantity === 0}
                onPress={() => toggleRestock(line.medicationId)}
              />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.field}>
        <Text weight="medium" color={colors.gray900}>
          Reason
        </Text>
        <ChipGroup options={REASON_OPTIONS} value={reasonCode} onChange={(v) => setReasonCode(v as RefundReasonCode)} segmented />
      </View>

      <Input
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. customer returned 2 of 3"
        multiline
        editable={!mutation.isPending}
      />

      <View style={styles.total}>
        <Text weight="semibold" color={colors.gray900}>
          Refund total (est.)
        </Text>
        <Text size="xl" weight="bold" color={colors.primary}>
          {formatNairaShort(estimateNaira)}
        </Text>
      </View>

      {error ? (
        <View style={styles.error}>
          <AlertTriangle size={16} color={colors.red600} />
          <Text size="xs" color={colors.red600} style={styles.flex}>
            {error}
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button title="Cancel" variant="secondary" style={styles.flex} disabled={mutation.isPending} onPress={onClose} />
        <Button
          title="Refund"
          loadingTitle="Processing..."
          variant="destructive"
          style={styles.flex}
          loading={mutation.isPending}
          disabled={!online || selected.length === 0}
          onPress={submit}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  field: { gap: 6 },
  warn: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.blue200,
    backgroundColor: colors.blue50,
  },
  lines: { gap: 8 },
  line: { gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.gray50 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qty: { minWidth: 24, textAlign: 'center' },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTopWidth: 2, borderTopColor: colors.gray200 },
  error: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.red200, backgroundColor: colors.red50 },
  actions: { flexDirection: 'row', gap: 12 },
});