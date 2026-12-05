import { Search } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { formatNairaShort } from '@/lib/format';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import { useSaleLookup } from '../hooks';
import { saleItems } from '../utils';
import { SaleDetailSheet } from './SaleDetailSheet';
import type { Sale } from '../types';

/**
 * P-03 slice 12d-1: receipt lookup for returns (sales.lookup, T0).
 * The server enforces a 7-day window and returns the full sale; a manager
 * can void/refund from the same detail sheet the history screen uses.
 *
 * `useSaleLookup` is a query keyed on the receipt number. The screen waits
 * for the user to submit, so the query is enabled with the *submitted*
 * value, not the text input.
 */
export function SaleLookupSheet({ onClose }: { onClose: () => void }) {
  const online = useIsOnline();
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState<number | null>(null);
  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const query = useSaleLookup(submitted);

  const submit = () => {
    const n = parseInt(input.trim(), 10);
    if (!Number.isInteger(n) || n <= 0) return;
    setSubmitted(n);
  };

  const close = () => {
    setSubmitted(null);
    setInput('');
    onClose();
  };

  return (
    <>
      <Sheet visible={!detailSale} onClose={close} title="Look up receipt" locked={query.isFetching}>
        <Input
          label="Receipt number"
          required
          value={input}
          onChangeText={(v) => setInput(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          placeholder="e.g. 1042"
          editable={!query.isFetching}
        />
        <Button
          title="Look up"
          loadingTitle="Searching..."
          icon={Search}
          variant="gradient"
          fullWidth
          loading={query.isFetching}
          disabled={!online || input.trim() === ''}
          onPress={submit}
        />

        {submitted !== null && query.isError ? (
          <View style={styles.error}>
            <Text size="sm" color={colors.red600}>
              {errorMessage(query.error) || 'No sale found within the last 7 days.'}
            </Text>
          </View>
        ) : null}

        {query.data ? (
          <View style={styles.result}>
            <Text weight="semibold" color={colors.gray900}>
              Receipt #{query.data.sale.receiptNo ?? query.data.sale.id}
            </Text>
            <Text size="xs" color={colors.gray600}>
              {new Date(query.data.sale.createdAt).toLocaleString()}
            </Text>
            <Text size="xs" color={colors.gray600}>
              {saleItems(query.data.sale).length} items · {query.data.sale.paymentMethod}
            </Text>
            <Text size="xl" weight="bold" color={colors.primary}>
              {formatNairaShort(query.data.sale.total)}
            </Text>
            <Text size="xs" color={colors.gray500}>
              Status: {query.data.sale.status ?? 'COMPLETED'}
            </Text>
            <Button
              title="Open sale"
              variant="default"
              fullWidth
              onPress={() => setDetailSale(query.data!.sale)}
            />
          </View>
        ) : null}
      </Sheet>

      {detailSale ? (
        <SaleDetailSheet
          sale={detailSale}
          onClose={() => {
            setDetailSale(null);
            close();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  result: { gap: 4, padding: 12, borderRadius: radius.lg, backgroundColor: colors.gray50 },
  error: { padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.red200, backgroundColor: colors.red50 },
});