import { AlertTriangle, AlertCircle, Clock, CreditCard, KeyRound, Smartphone, UserX } from 'lucide-react-native';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Badge, Card, CardContent, CardHeader, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { colors, radius } from '@/theme';

import { useSecurityOverview } from '../hooks';
import type { PendingBankChange } from '../types';

/**
 * P-03 slice 9c: manager-only "what's exposed right now" panel.
 *
 * GET /pharmacy/activity/security/overview returns five counts (oldPinHash,
 * dormantUsers, staleDevices, openCriticalAlerts) plus the pendingBankChanges
 * list. The screen renders them as five stat cards and one list; all counts
 * are drawn verbatim from the server. There is no drill-down yet — the data
 * below each count is visible in the team and devices screens.
 */
export function SecurityOverviewScreen() {
  const overview = useSecurityOverview();

  if (overview.isPending) {
    return (
      <Screen edges={[]}>
        <LoadingState label="Loading security overview..." />
      </Screen>
    );
  }

  if (overview.isError) {
    return (
      <Screen edges={[]}>
        <ErrorState error={overview.error} title="Could not load overview" onRetry={() => void overview.refetch()} />
      </Screen>
    );
  }

  const data = overview.data;
  if (!data) return null;

  return (
    <Screen edges={[]} contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={overview.isRefetching} onRefresh={() => void overview.refetch()} />}
      >
        <View style={styles.header}>
          <Text size="2xl" weight="bold" color={colors.gray900}>
            Security
          </Text>
          <Text color={colors.gray600}>What's exposed right now</Text>
        </View>

        <View style={styles.grid}>
          <StatCard
            icon={UserX}
            label="Dormant users"
            value={data.dormantUsers}
            hint="No activity in 90 days"
            tone={data.dormantUsers > 0 ? 'warning' : 'good'}
          />
          <StatCard
            icon={KeyRound}
            label="PINs to upgrade"
            value={data.oldPinHash}
            hint="Still on the old PIN format"
            tone={data.oldPinHash > 0 ? 'warning' : 'good'}
          />
          <StatCard
            icon={Smartphone}
            label="Stale devices"
            value={data.staleDevices}
            hint="Not seen in 30 days"
            tone={data.staleDevices > 0 ? 'warning' : 'good'}
          />
          <StatCard
            icon={AlertCircle}
            label="Open critical alerts"
            value={data.openCriticalAlerts}
            hint="Detection events needing review"
            tone={data.openCriticalAlerts > 0 ? 'critical' : 'good'}
          />
        </View>

        <Card>
          <CardHeader>
            <CreditCard size={16} color={colors.brandBlue} />
            <Text weight="semibold" color={colors.gray900}>
              Pending bank changes
            </Text>
          </CardHeader>
          <CardContent>
            {data.pendingBankChanges.length === 0 ? (
              <Text size="sm" color={colors.gray500}>
                No pending changes.
              </Text>
            ) : (
              data.pendingBankChanges.map((change) => <PendingBankRow key={change.id} change={change} />)
            )}
          </CardContent>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof UserX;
  label: string;
  value: number;
  hint: string;
  tone: 'good' | 'warning' | 'critical';
}) {
  const color = tone === 'critical' ? colors.red600 : tone === 'warning' ? colors.orange600 : colors.green600;
  return (
    <Card style={styles.card}>
      <View style={styles.statRow}>
        <Icon size={20} color={color} />
        <Text size="2xl" weight="bold" color={color}>
          {value}
        </Text>
      </View>
      <Text size="sm" weight="medium" color={colors.gray900}>
        {label}
      </Text>
      <Text size="xs" color={colors.gray500}>
        {hint}
      </Text>
    </Card>
  );
}

function PendingBankRow({ change }: { change: PendingBankChange }) {
  const tone = change.nameMatch === 'MISMATCH' ? 'destructive' : change.nameMatch === 'PARTIAL' ? 'warning' : 'success';
  return (
    <View style={styles.bankRow}>
      <View style={styles.flex}>
        <View style={styles.bankTop}>
          <Text weight="medium" color={colors.gray900}>
            •••• {change.last4}
          </Text>
          <Badge variant={tone} label={change.nameMatch} />
        </View>
        <View style={styles.bankMeta}>
          <Clock size={12} color={colors.gray500} />
          <Text size="xs" color={colors.gray500}>
            Holds until {formatDateTime(change.holdUntil)} · {change.status}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0, gap: 0 },
  content: { gap: 16, padding: 16 },
  header: { gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexBasis: '48%', flexGrow: 1, gap: 4, padding: 16 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  flex: { flex: 1, minWidth: 0 },
  bankRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100 },
  bankTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  bankMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});