import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, Card, CardContent, Text } from '@/components/ui';
import { getStaff } from '@/features/staff/api';
import { colors } from '@/theme';

import { useCounterStore } from './counterStore';

/** P-15: manager-only switch on the More screen. Applies to this device only. */
export function CounterModeCard() {
  const enabled = useCounterStore((s) => s.enabled);
  const rosterSize = useCounterStore((s) => s.roster.length);
  const [busy, setBusy] = useState(false);
  const refreshedOnce = useRef(false);

  // Keep the list current: a manager opening More on a counter device pulls the latest staff once.
  useEffect(() => {
    if (!enabled || refreshedOnce.current) return;
    refreshedOnce.current = true;
    void getStaff()
      .then((r) => useCounterStore.getState().refresh(r.users))
      .catch(() => undefined);
  }, [enabled]);

  const turnOn = async () => {
    setBusy(true);
    try {
      const { users } = await getStaff();
      const ok = await useCounterStore.getState().enable(users);
      Toast.show(ok ? { type: 'success', text1: 'Counter mode is on for this device' } : { type: 'error', text1: 'No active staff to show', text2: 'Add or reactivate staff first.' });
    } catch (e) {
      Toast.show({ type: 'error', text1: errorMessage(e) || 'Could not load your staff list' });
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      await useCounterStore.getState().disable();
      Toast.show({ type: 'success', text1: 'Counter mode is off. Normal sign-in is back.' });
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    try {
      const { users } = await getStaff();
      const ok = await useCounterStore.getState().refresh(users);
      Toast.show(ok ? { type: 'success', text1: 'Staff list updated' } : { type: 'error', text1: 'No active staff to show' });
    } catch (e) {
      Toast.show({ type: 'error', text1: errorMessage(e) || 'Could not load your staff list' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent style={styles.body}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text size="base" weight="semibold" color={colors.gray900}>
              Counter mode
            </Text>
            <Text size="xs" color={colors.gray500}>
              For a shared till. Staff pick their name and enter a PIN. Only this device changes; other phones keep the normal sign-in.
            </Text>
          </View>
          <Switch value={enabled} disabled={busy} onValueChange={(on) => void (on ? turnOn() : turnOff())} accessibilityLabel="Counter mode" />
        </View>
        {enabled ? (
          <View style={styles.row}>
            <Text size="xs" color={colors.gray500} style={styles.flex}>
              {rosterSize} {rosterSize === 1 ? 'person' : 'people'} can sign in here.
            </Text>
            <Button title="Refresh list" variant="outline" size="sm" disabled={busy} onPress={() => void refresh()} />
          </View>
        ) : null}
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
