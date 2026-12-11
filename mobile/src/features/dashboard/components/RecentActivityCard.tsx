import { Activity } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { formatNairaShort, formatShortDateTime } from '@/lib/format';
import { colors, radius } from '@/theme';

import type { RecentActivity } from '../types';
import { DashCard } from './DashCard';

/** The backend already caps at 10; this keeps the card bounded if that ever changes. Lower it to shorten the card. */
const MAX_ENTRIES = 10;

// Status chip colours copied from the web dashboard. Sale rows carry their payment method as the status.
function statusColors(status: string): { bg: string; fg: string } {
  if (status === 'VOIDED' || status === 'REFUNDED') return { bg: colors.red100, fg: colors.red800 };
  if (status === 'CONFIRMED' || status === 'PAID' || status === 'CASH' || status === 'CARD' || status === 'TRANSFER') return { bg: colors.green100, fg: colors.green800 };
  if (status === 'PROCESSING') return { bg: colors.blue100, fg: colors.blue800 };
  if (status === 'READY_FOR_PICKUP') return { bg: colors.purple100, fg: colors.purple800 };
  return { bg: colors.gray100, fg: colors.gray700 };
}

/** The chip text for a row: orders show their status; a normal sale shows how it was paid; a voided or refunded sale says so. */
function rowStatus(item: RecentActivity): string {
  if (item.type === 'SALE' && item.saleStatus && item.saleStatus !== 'COMPLETED') return item.saleStatus;
  return item.status;
}

function Chip({ label, bg, fg, pill }: { label: string; bg: string; fg: string; pill?: boolean }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg, borderRadius: pill ? radius.full : 4 }]}>
      <Text size="xs" weight="semibold" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function RecentActivityCard({ activity }: { activity: RecentActivity[] }) {
  const shown = activity.slice(0, MAX_ENTRIES);
  return (
    <DashCard gradient={[colors.white, colors.white]}>
      <View style={styles.header}>
        <Text size="xl" weight="bold" color={colors.gray900}>
          Recent Activity
        </Text>
        <View style={styles.count}>
          <Activity size={14} color={colors.gray500} />
          <Text size="xs" color={colors.gray500}>
            Last {shown.length} transactions
          </Text>
        </View>
      </View>

      {shown.length === 0 ? (
        <View style={styles.empty}>
          <Activity size={40} color={colors.gray300} />
          <Text size="base" weight="medium" color={colors.gray400}>
            No recent activity
          </Text>
        </View>
      ) : (
        <View>
          {shown.map((item, index) => {
            const typeColors = item.type === 'ORDER' ? { bg: colors.blue100, fg: colors.blue700 } : { bg: colors.purple100, fg: colors.purple700 };
            const shownStatus = rowStatus(item);
            const status = statusColors(shownStatus);
            const reversed = shownStatus === 'VOIDED' || shownStatus === 'REFUNDED';
            return (
              <View key={`${item.type}-${item.id}-${index}`} style={[styles.row, index > 0 && styles.divider]}>
                <View style={styles.line}>
                  <View style={styles.main}>
                    <Chip label={item.type} bg={typeColors.bg} fg={typeColors.fg} />
                    <Text weight="medium" color={colors.gray800} numberOfLines={1} style={styles.name}>
                      {item.name || 'Walk-in'}
                    </Text>
                  </View>
                  {item.amount !== undefined && item.amount !== null ? (
                    <Text size="base" weight="bold" color={reversed ? colors.gray400 : colors.green600} numberOfLines={1} style={reversed ? styles.reversedAmount : undefined}>
                      {formatNairaShort(item.amount)}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.line}>
                  <Text size="xs" color={colors.gray500} numberOfLines={1} style={styles.meta}>
                    #{item.id} · {formatShortDateTime(item.time)}
                  </Text>
                  <Chip label={shownStatus.replace(/_/g, ' ')} bg={status.bg} fg={status.fg} pill />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </DashCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  // Every row is two fixed lines in a fixed-height slot, so rows are the same height with or without an amount.
  row: { minHeight: 60, justifyContent: 'center', gap: 4, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.gray200 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 22 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1 },
  meta: { flex: 1, minWidth: 0 },
  chip: { paddingHorizontal: 8, paddingVertical: 2 },
  reversedAmount: { textDecorationLine: 'line-through' },
});
