import { Check, Smartphone, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, SectionList, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Badge, Button, Card, CardContent, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/network';
import { colors } from '@/theme';

import { useApproveTeamDevice, useDenyTeamDevice, useTeamDevices } from '../hooks';
import type { TeamDevice } from '../types';
import { useSecureScreen } from '@/features/lock/useSecureScreen';

/**
 * P-03 slice 8c-1: manager view of team devices. Approve / deny pending
 * devices; approved and denied rows show state only.
 *
 * Both approve and deny are T2 (team.devices.manage). client.ts collects a
 * PIN via the step-up sheet, so no extra UI here.
 */
export function TeamDevicesScreen() {
  useSecureScreen();
  const online = useIsOnline();
  const devices = useTeamDevices();
  const approve = useApproveTeamDevice();
  const deny = useDenyTeamDevice();
  const [busyId, setBusyId] = useState<number | null>(null);

  const grouped = useMemo(() => {
    const byUser = new Map<number, { title: string; subtitle: string; data: TeamDevice[] }>();
    for (const device of devices.data?.devices ?? []) {
      const key = device.user.id;
      const existing = byUser.get(key);
      if (existing) {
        existing.data.push(device);
      } else {
        byUser.set(key, {
          title: device.user.name,
          subtitle: `${device.user.email} · ${device.user.role.toLowerCase()}`,
          data: [device],
        });
      }
    }
    return Array.from(byUser.values()).sort((a, b) => a.title.localeCompare(b.title));
  }, [devices.data]);

  const doApprove = (device: TeamDevice) => {
    setBusyId(device.id);
    approve.mutate(device.id, {
      onSuccess: () => Toast.show({ type: 'success', text1: 'Device approved' }),
      onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not approve device' }),
      onSettled: () => setBusyId(null),
    });
  };

  const doDeny = (device: TeamDevice) => {
    Alert.alert(
      'Deny this device?',
      `${describe(device)} will be signed out immediately and will need to be approved again to sign in.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deny',
          style: 'destructive',
          onPress: () => {
            setBusyId(device.id);
            deny.mutate(device.id, {
              onSuccess: () => Toast.show({ type: 'success', text1: 'Device denied' }),
              onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not deny device' }),
              onSettled: () => setBusyId(null),
            });
          },
        },
      ],
    );
  };

  const state = devices.isPending ? (
    <LoadingState label="Loading team devices..." />
  ) : devices.isError ? (
    <ErrorState error={devices.error} title="Could not load team devices" onRetry={() => void devices.refetch()} />
  ) : grouped.length === 0 ? (
    <EmptyState
      icon={Smartphone}
      title="No team devices yet"
      description="Devices appear here after staff sign in. Approve a new device to let it use the app."
    />
  ) : undefined;

  return (
    <Screen edges={[]} refreshing={devices.isRefetching} onRefresh={() => void devices.refetch()} dataUpdatedAt={devices.dataUpdatedAt || undefined}>
      <View style={styles.header}>
        <Text size="2xl" weight="bold" color={colors.gray900}>
          Team devices
        </Text>
        <Text color={colors.gray600}>Approve or deny new devices for your staff</Text>
      </View>

      {state ? (
        state
      ) : (
        <SectionList
          sections={grouped}
          keyExtractor={(item) => String(item.id)}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text weight="semibold" color={colors.gray900} numberOfLines={1}>
                {section.title}
              </Text>
              <Text size="xs" color={colors.gray500} numberOfLines={1}>
                {section.subtitle}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <Card>
              <CardContent style={styles.row}>
                <View style={styles.flex}>
                  <View style={styles.nameRow}>
                    <Smartphone size={16} color={colors.brandBlue} />
                    <Text weight="semibold" color={colors.gray900} numberOfLines={1} style={styles.shrink}>
                      {describe(item)}
                    </Text>
                    <DeviceStateBadge device={item} />
                  </View>
                  <Text size="xs" color={colors.gray600}>
                    {item.platform ? `${item.platform} · ` : ''}Last seen {formatRelative(item.lastSeenAt)}
                  </Text>
                </View>
                {(!item.trusted || item.revokedAt) || !item.revokedAt ? (
                  <View style={styles.actions}>
                    {(!item.trusted || item.revokedAt) ? (
                      <Button
                        title=""
                        icon={Check}
                        variant="default"
                        disabled={!online || (busyId === item.id)}
                        onPress={() => doApprove(item)}
                        accessibilityLabel={`Approve ${describe(item)}`}
                      />
                    ) : null}
                    {!item.revokedAt ? (
                      <Button
                        title=""
                        icon={X}
                        variant="destructive"
                        disabled={!online || (busyId === item.id)}
                        onPress={() => doDeny(item)}
                        accessibilityLabel={`Deny ${describe(item)}`}
                      />
                    ) : null}
                  </View>
                ) : null}
              </CardContent>
            </Card>
          )}
          ItemSeparatorComponent={Separator}
          SectionSeparatorComponent={SectionSeparator}
          contentContainerStyle={styles.list}
        />
      )}
    </Screen>
  );
}

function isPending(device: TeamDevice): boolean {
  return !device.trusted && !device.revokedAt;
}

function DeviceStateBadge({ device }: { device: TeamDevice }) {
  if (device.revokedAt) return <Badge variant="destructive" label="Denied" />;
  if (device.trusted) return <Badge variant="success" label="Approved" />;
  return <Badge variant="warning" label="Pending" />;
}

function describe(device: TeamDevice): string {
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

function Separator() {
  return <View style={styles.separator} />;
}
function SectionSeparator() {
  return <View style={styles.sectionSeparator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  header: { gap: 4, marginBottom: 4 },
  list: { paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: 8 },
  sectionHeader: { gap: 2, paddingTop: 16, paddingBottom: 8 },
  separator: { height: 8 },
  sectionSeparator: { height: 4 },
});