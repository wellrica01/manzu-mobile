import { Clock, LogIn, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { formatNairaShort } from '@/lib/format';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import { useCloseShift, useCurrentShift, useOpenShift } from '../hooks';

/**
 * P-03 slice 12d-2: POS shift open/close.
 *
 * Shadow mode: a sale without an open shift is allowed and flagged by the
 * server. This screen is for the cashier's own bookkeeping — opening cash
 * float, then counted cash at close. The server rejects a second open
 * (CONFLICT) and a close without an open (NOT_FOUND), so this sheet
 * reflects state rather than guesses it.
 */
export function ShiftSheet({ onClose }: { onClose: () => void }) {
  const online = useIsOnline();
  const current = useCurrentShift();
  const open = useOpenShift();
  const close = useCloseShift();

  const [openingCash, setOpeningCash] = useState('');
  const [countedCash, setCountedCash] = useState('');
  const [lastClose, setLastClose] = useState<{ expected: string; counted: string; difference: string } | null>(null);

  const shift = current.data?.shift ?? null;
  const pending = open.isPending || close.isPending;

  const doOpen = () => {
    const naira = parseInt(openingCash.replace(/\D/g, ''), 10) || 0;
    open.mutate(
      { openingCashKobo: naira * 100 },
      {
        onSuccess: () => {
          Toast.show({ type: 'success', text1: 'Shift opened' });
          setOpeningCash('');
        },
        onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not open shift' }),
      },
    );
  };

  const doClose = () => {
    const naira = parseInt(countedCash.replace(/\D/g, ''), 10) || 0;
    close.mutate(
      { countedCashKobo: naira * 100 },
      {
        onSuccess: (res) => {
          setLastClose({
            expected: res.shift.expectedCashKobo,
            counted: res.shift.countedCashKobo,
            difference: res.shift.differenceKobo,
          });
          setCountedCash('');
          Toast.show({ type: 'success', text1: 'Shift closed' });
        },
        onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not close shift' }),
      },
    );
  };

  return (
    <Sheet visible onClose={onClose} title="Shift" locked={pending}>
      {shift ? (
        <>
          <View style={styles.openBanner}>
            <Clock size={16} color={colors.green600} />
            <View style={styles.flex}>
              <Text weight="medium" color={colors.green800}>
                Shift open
              </Text>
              <Text size="xs" color={colors.green700}>
                Opened {new Date(shift.openedAt).toLocaleString()} · Opening cash {formatNairaShort(Number(shift.openingCashKobo) / 100)}
              </Text>
            </View>
          </View>
          <Input
            label="Counted cash at close (₦)"
            value={countedCash}
            onChangeText={(v) => setCountedCash(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            placeholder="0"
            editable={!pending}
          />
          <Button
            title="Close shift"
            loadingTitle="Closing..."
            icon={LogOut}
            variant="default"
            fullWidth
            loading={close.isPending}
            disabled={!online}
            onPress={doClose}
          />
        </>
      ) : (
        <>
          <View style={styles.info}>
            <Text size="sm" color={colors.gray600}>
              Shifts are optional in this version — you can still sell without one.
            </Text>
          </View>
          <Input
            label="Opening cash (₦)"
            value={openingCash}
            onChangeText={(v) => setOpeningCash(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            placeholder="0"
            editable={!pending}
          />
          <Button
            title="Open shift"
            loadingTitle="Opening..."
            icon={LogIn}
            variant="gradient"
            fullWidth
            loading={open.isPending}
            disabled={!online}
            onPress={doOpen}
          />
        </>
      )}

      {lastClose ? (
        <View style={styles.result}>
          <Text size="sm" weight="semibold" color={colors.gray900}>
            Last shift closed
          </Text>
          <View style={styles.resultRow}>
            <Text size="xs" color={colors.gray600}>Expected</Text>
            <Text size="xs" weight="semibold" color={colors.gray900}>{formatNairaShort(Number(lastClose.expected) / 100)}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text size="xs" color={colors.gray600}>Counted</Text>
            <Text size="xs" weight="semibold" color={colors.gray900}>{formatNairaShort(Number(lastClose.counted) / 100)}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text size="xs" color={colors.gray600}>Difference</Text>
            <Text
              size="xs"
              weight="bold"
              color={Number(lastClose.difference) === 0 ? colors.green600 : colors.red600}
            >
              {formatNairaShort(Number(lastClose.difference) / 100)}
            </Text>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  info: { padding: 12, borderRadius: radius.lg, backgroundColor: colors.gray50 },
  openBanner: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.green200, backgroundColor: colors.green50 },
  result: { gap: 4, padding: 12, borderRadius: radius.lg, backgroundColor: colors.gray50 },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between' },
});