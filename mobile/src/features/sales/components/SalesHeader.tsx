import { DollarSign, Download, Filter, Receipt, TrendingUp } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, StatCard, Text } from '@/components/ui';
import { useCan } from '@/features/auth/store';
import { formatNairaShort } from '@/lib/format';
import { colors, radius } from '@/theme';

import { PAYMENT_METHODS } from '../paymentMethods';
import type { SalePaymentMethod, SalesStats } from '../types';
import type { QuickDate } from '../utils';
import { PaymentMethodTile } from './PaymentMethodTile';

const QUICK: { type: QuickDate; label: string }[] = [
  { type: 'today', label: 'Today' },
  { type: 'yesterday', label: 'Yesterday' },
  { type: 'week', label: 'Last 7 Days' },
  { type: 'month', label: 'This Month' },
];

interface Props {
  totalSales: number;
  stats: SalesStats | undefined;
  activeQuick: QuickDate | null;
  hasDateFilter: boolean;
  onQuickDate: (type: QuickDate | 'clear') => void;
  onOpenFilters: () => void;
  activeFilterCount: number;
  onExport: () => void;
  exporting: boolean;
  exportDisabled: boolean;
  shownCount: number;
}

const pct = (n: number, total: number) => `${total > 0 ? Math.round((n / total) * 100) : 0}% of total`;

// sales-history/page.jsx header, stat cards and quick date filters.
export function SalesHeader({ totalSales, stats, activeQuick, hasDateFilter, onQuickDate, onOpenFilters, activeFilterCount, onExport, exporting, exportDisabled, shownCount }: Props) {
  // Staff see only their own sales and the backend sends them no revenue, so hide those cards instead of showing ₦0.
  const canSeeRevenue = useCan('sales.view.all');
  const revenue = stats?.totalRevenue ?? 0;
  const methodCounts: Record<SalePaymentMethod, number> = {
    CASH: stats?.cashSales ?? 0,
    CARD: stats?.cardSales ?? 0,
    TRANSFER: stats?.transferSales ?? 0,
  };
  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Text size="2xl" weight="bold" color={colors.brandBlue}>
            Sales Records
          </Text>
          <Text color={colors.gray600}>Track and analyze your POS sales history</Text>
        </View>
        <Button title="Export" loadingTitle="Exporting..." icon={Download} size="sm" loading={exporting} disabled={exportDisabled} onPress={onExport} style={{ backgroundColor: colors.brandBlue }} />
      </View>

      <View style={styles.grid}>
        {canSeeRevenue ? <StatCard icon={DollarSign} label="Total Revenue" value={formatNairaShort(revenue)} color={colors.primary} style={styles.fullWidth} /> : null}
        <StatCard icon={Receipt} label="Total Sales" value={totalSales} color={colors.brandBlue} subtitle="Transactions" style={canSeeRevenue ? undefined : styles.fullWidth} />
        {canSeeRevenue ? <StatCard icon={TrendingUp} label="Avg Transaction" value={formatNairaShort(Math.round(totalSales > 0 ? revenue / totalSales : 0))} color={colors.brandPurple} subtitle="Per sale" /> : null}
      </View>

      <View style={styles.methods}>
        <Text size="xs" weight="semibold" color={colors.gray600}>
          Payment methods
        </Text>
        <View style={styles.methodRow}>
          {PAYMENT_METHODS.map((meta) => (
            <PaymentMethodTile key={meta.method} meta={meta} value={methodCounts[meta.method]} hint={pct(methodCounts[meta.method], totalSales)} />
          ))}
        </View>
      </View>

      <View style={styles.chips}>
        {QUICK.map((q) => {
          const active = activeQuick === q.type;
          return (
            <Pressable
              key={q.type}
              onPress={() => onQuickDate(q.type)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, { backgroundColor: active ? colors.primary : colors.gray100 }]}
            >
              <Text size="xs" weight="medium" color={active ? colors.white : colors.gray700}>
                {q.label}
              </Text>
            </Pressable>
          );
        })}
        {hasDateFilter ? (
          <Pressable onPress={() => onQuickDate('clear')} accessibilityRole="button" style={[styles.chip, { backgroundColor: colors.red100 }]}>
            <Text size="xs" weight="medium" color={colors.red700}>
              Clear Dates
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.listHeader}>
        <View style={styles.flex}>
          <Text size="lg" weight="semibold" color={colors.gray900}>
            Sales History
          </Text>
          <Text size="xs" color={colors.gray600}>
            Showing {shownCount} of {totalSales} transaction{totalSales !== 1 ? 's' : ''}
          </Text>
        </View>
        <Pressable onPress={onOpenFilters} accessibilityRole="button" accessibilityLabel="Sales filters" style={[styles.filterButton, activeFilterCount > 0 && styles.filterButtonActive]}>
          <Filter size={18} color={activeFilterCount > 0 ? colors.white : colors.brandBlue} />
          <Text size="xs" weight="semibold" color={activeFilterCount > 0 ? colors.white : colors.brandBlue}>
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  container: { gap: 12, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fullWidth: { flexBasis: '100%' },
  methods: { gap: 6 },
  methodRow: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: radius.lg },
  listHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  filterButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray300, backgroundColor: colors.white },
  filterButtonActive: { backgroundColor: colors.brandBlue, borderColor: colors.brandBlue },
});
