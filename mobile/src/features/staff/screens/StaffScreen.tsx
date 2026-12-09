import { Mail, MoreHorizontal, Pencil, UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, CardContent, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { useSession } from '@/features/auth/store';
import { useIsOnline } from '@/lib/network';
import { roleLabel } from '@/lib/roles';
import { colors } from '@/theme';

import { StaffActionsSheet } from '../components/StaffActionsSheet';
import { StaffCodeSheet } from '../components/StaffCodeSheet';
import { StaffFormSheet } from '../components/StaffFormSheet';
import { useStaff } from '../hooks';
import type { StaffStatus, StaffUser } from '../types';
import { useSecureScreen } from '@/features/lock/useSecureScreen';

const STATUS_LABEL: Record<StaffStatus, string> = {
  ACTIVE: 'Active',
  INVITED: 'Invited',
  SUSPENDED: 'Suspended',
  DISABLED: 'Disabled',
  REMOVED: 'Removed',
};

const STATUS_VARIANT: Record<StaffStatus, 'default' | 'secondary' | 'info' | 'warning' | 'destructive'> = {
  ACTIVE: 'secondary',
  INVITED: 'info',
  SUSPENDED: 'warning',
  DISABLED: 'secondary',
  REMOVED: 'destructive',
};

// No web page exists; built on GET /pharmacy/users + the P-06 invite flow.
export function StaffScreen() {
  useSecureScreen();
  const online = useIsOnline();
  const currentUserId = useSession((s) => s.user?.id);
  const staff = useStaff();
  const [sheet, setSheet] = useState<{ open: boolean; user: StaffUser | null }>({ open: false, user: null });
  const [actionsFor, setActionsFor] = useState<StaffUser | null>(null);
  const [codeSheet, setCodeSheet] = useState<{ title: string; code: string; expiresAt: string } | null>(null);

  // Removed rows are soft-deleted: hide them from the default list. The
  // backend keeps them so sales and audit history still resolve a name.
  const users = (staff.data?.users ?? []).filter((u) => u.status !== 'REMOVED');

  return (
    <Screen edges={['bottom']} refreshing={staff.isRefetching} onRefresh={() => void staff.refetch()} dataUpdatedAt={staff.dataUpdatedAt || undefined}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text size="2xl" weight="bold" color={colors.gray900}>
            Staff
          </Text>
          <Text color={colors.gray600}>Manage who can sign in to your pharmacy</Text>
        </View>
        <Button title="Add" icon={UserPlus} variant="gradient" disabled={!online} onPress={() => setSheet({ open: true, user: null })} accessibilityLabel="Invite staff member" />
      </View>

      {staff.isPending ? (
        <LoadingState label="Loading staff..." />
      ) : staff.isError ? (
        <ErrorState error={staff.error} onRetry={() => void staff.refetch()} />
      ) : users.length === 0 ? (
        <EmptyState title="No staff yet" description="Invite pharmacists, technicians and staff so they can sign in." icon={Users} actionTitle="Invite Staff Member" onAction={() => setSheet({ open: true, user: null })} />
      ) : (
        users.map((user) => {
          const self = user.id === currentUserId;
          const status: StaffStatus = user.status ?? 'ACTIVE';
          return (
            <Card key={user.id}>
              <CardContent style={styles.row}>
                <View style={styles.flex}>
                  <View style={styles.nameRow}>
                    <Text size="base" weight="semibold" color={colors.gray900} numberOfLines={1} style={styles.shrink}>
                      {user.name}
                    </Text>
                    {self ? <Badge variant="info" label="You" /> : null}
                    {status !== 'ACTIVE' ? <Badge variant={STATUS_VARIANT[status]} label={STATUS_LABEL[status]} /> : null}
                    {user.mustChangePin && status === 'ACTIVE' ? <Badge variant="warning" label="PIN reset pending" /> : null}
                  </View>
                  <View style={styles.nameRow}>
                    <Mail size={12} color={colors.gray500} />
                    <Text size="xs" color={colors.gray600} numberOfLines={1} style={styles.shrink}>
                      {user.email}
                    </Text>
                  </View>
                  <Badge variant={user.role === 'MANAGER' ? 'default' : 'secondary'} label={roleLabel(user.role)} />
                </View>
                {self ? null : (
                  <View style={styles.actions}>
                    <Button title="" icon={Pencil} variant="outline" disabled={!online} onPress={() => setSheet({ open: true, user })} accessibilityLabel={`Edit ${user.name}`} />
                    <Button title="" icon={MoreHorizontal} variant="outline" disabled={!online} onPress={() => setActionsFor(user)} accessibilityLabel={`More actions for ${user.name}`} />
                  </View>
                )}
              </CardContent>
            </Card>
          );
        })
      )}

      <StaffFormSheet visible={sheet.open} user={sheet.user} onClose={() => setSheet((s) => ({ ...s, open: false }))} />

      <StaffActionsSheet
        user={actionsFor}
        onClose={() => setActionsFor(null)}
        onCode={(title, code, expiresAt) => {
          setActionsFor(null);
          setCodeSheet({ title, code, expiresAt });
        }}
      />

      <StaffCodeSheet
        visible={!!codeSheet}
        code={codeSheet?.code ?? null}
        expiresAt={codeSheet?.expiresAt ?? null}
        title={codeSheet?.title ?? ''}
        onClose={() => setCodeSheet(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  shrink: { flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: 8 },
});