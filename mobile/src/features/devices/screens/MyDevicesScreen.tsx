import { LogOut, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, Card, CardContent, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { EnrollDeviceKeyCard } from '@/features/auth/EnrollDeviceKeyCard';
import { useIsOnline } from '@/lib/network';
import { colors } from '@/theme';

import { useMyDevices, useRevokeMyDevice } from '../hooks';
import type { Device } from '../types';

/**
 * P-03 slice 8b: "Your devices" — self-service list with sign-out per row.
 *
 * The backend returns one row per install. It does not flag which row this
 * request came from yet (see 8a follow-up); the screen does not try to. Signing
 * out this device from here is allowed — the server revokes the device row and
 * every session from it, and the next request gets SESSION_REVOKED, which signs
 * the app out cleanly. That's an acceptable "sign out this device" flow.
 */
export function MyDevicesScreen() {
  const online = useIsOnline();
  const devices = useMyDevices();
  const revoke = useRevokeMyDevice();
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const list = devices.data?.devices ?? [];

  const confirmRevoke = (device: Device) => {
    Alert.alert(
      'Sign out this device?',
      `${describe(device)} will be signed out immediately and will need to sign in again.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () => {
            setConfirmId(device.id);
            revoke.mutate(device.id, {
              onSuccess: () => Toast.show({ type: 'success', text1: 'Device signed out' }),
              onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not sign out device' }),
              onSettled: () => setConfirmId(null),
            });
          },
        },
      ],
    );
  };

  return (
    <Screen edges={[]} refreshing={devices.isRefetching} onRefresh={() => void devices.refetch()} dataUpdatedAt={devices.dataUpdatedAt || undefined}>
      <View style={styles.header}>
        <Text size="2xl" weight="bold" color={colors.gray900}>
          Your devices
        </Text>
        <Text color={colors.gray600}>Devices signed in to your account</Text>
      </View>

      <EnrollDeviceKeyCard />

      {devices.isPending ? (
        <LoadingState label="Loading devices..." />
      ) : devices.isError ? (
        <ErrorState error={devices.error} title="Could not load devices" onRetry={() => void devices.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title="No devices yet"
          description="Devices appear here after you sign in from them."
        />
      ) : (
        list.map((device) => (
          <Card key={device.id}>
            <CardContent style={styles.row}>
              <View style={styles.flex}>
                <View style={styles.nameRow}>
                  <Smartphone size={16} color={colors.brandBlue} />
                  <Text weight="semibold" color={colors.gray900} numberOfLines={1} style={styles.shrink}>
                    {describe(device)}
                  </Text>
                </View>
                <Text size="xs" color={colors.gray600}>
                  {device.platform ? `${device.platform} · ` : ''}Last seen {formatRelative(device.lastSeenAt)}
                </Text>
                <Text size="xs" color={colors.gray500}>
                  First seen {formatRelative(device.firstSeenAt)}
                  {device.revokedAt ? ' · Denied' : device.trusted ? ' · Approved' : ' · Pending approval'}
                </Text>
              </View>
              <Button
                title=""
                icon={LogOut}
                variant="outline"
                disabled={!online || (revoke.isPending && confirmId === device.id)}
                onPress={() => confirmRevoke(device)}
                accessibilityLabel={`Sign out ${describe(device)}`}
              />
            </CardContent>
          </Card>
        ))
      )}

      <Text size="xs" color={colors.gray400} align="center">
        If a device is not on this list, it has already been signed out.
      </Text>
    </Screen>
  );
}

function describe(device: Device): string {
  if (device.label) return device.label;
  if (device.platform) return `${device.platform} device`;
  return `Device #${device.id}`;
}

function formatRelative(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 'unknown';
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  header: { gap: 4, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});