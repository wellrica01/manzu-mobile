import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { AlertTriangle, Flag, Info, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { Badge, ChipGroup, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { useCan } from '@/features/auth/store';
import { colors, radius } from '@/theme';

import { useActivity } from '../hooks';
import type { ActivityCategory, ActivityEvent, ActivitySeverity, ActivityQuery } from '../types';
import { ReportEventSheet } from '../components/ReportEventSheet';

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'money', label: 'Money' },
  { value: 'access', label: 'Access' },
  { value: 'team', label: 'Team' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'orders', label: 'Orders' },
  { value: 'settings', label: 'Settings' },
  { value: 'security', label: 'Security' },
] as const;
type CategoryFilter = (typeof CATEGORY_OPTIONS)[number]['value'];

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'Any' },
  { value: 'info', label: 'Info' },
  { value: 'warning', label: 'Warning' },
  { value: 'critical', label: 'Critical' },
] as const;
type SeverityFilter = (typeof SEVERITY_OPTIONS)[number]['value'];

/**
 * P-03 slice 9b: the activity feed.
 *
 * Same route for every role; the server scopes the query from the JWT
 * (activity.view for managers = all events, self.activity for staff =
 * their own). The mobile never sends `actor`; the server ignores it for
 * self.activity and uses it as a filter for activity.view.
 *
 * The `summary` on each item is built server-side; this screen renders
 * it verbatim and only adds category / severity chrome.
 */
export function ActivityScreen() {
  const router = useRouter();
  const canViewAll = useCan('activity.view');
  const canReport = useCan('self.report');

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [severity, setSeverity] = useState<SeverityFilter>('all');
  const [reporting, setReporting] = useState<ActivityEvent | null>(null);

  const query: ActivityQuery = useMemo(
    () => ({
      category: category === 'all' ? undefined : (category as ActivityCategory),
      severity: severity === 'all' ? undefined : (severity as ActivitySeverity),
      limit: 30,
    }),
    [category, severity],
  );

  const feed = useActivity(query);
  const items = useMemo(() => feed.data?.pages.flatMap((p) => p.items) ?? [], [feed.data]);

  return (
    // scroll={false}: the SectionList below is the only scroller, so it can virtualize and owns pull-to-refresh.
    <Screen scroll={false} edges={[]} contentStyle={styles.screen}>
      <View style={styles.headerRow}>
        <View style={styles.header}>
          {/* No heading: the native header already says "Activity". */}
          <Text color={colors.gray600}>{canViewAll ? 'Everything that happened in your pharmacy' : 'Your activity'}</Text>
        </View>
        {canViewAll ? (
          <Pressable
            onPress={() => router.push('/activity/security' as never)}
            accessibilityRole="button"
            accessibilityLabel="Security overview"
            style={styles.securityButton}
          >
            <ShieldCheck size={18} color={colors.brandBlue} />
            <Text size="xs" weight="semibold" color={colors.brandBlue}>
              Security
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filters}>
        <ChipGroup
          options={CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          value={category}
          onChange={(v) => setCategory(v as CategoryFilter)}
          scrollable
          scrollPadding={16}
        />
        <View style={styles.severity}>
          <ChipGroup
            options={SEVERITY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            value={severity}
            onChange={(v) => setSeverity(v as SeverityFilter)}
            segmented
          />
        </View>
      </View>

      {feed.isPending ? (
        <LoadingState label="Loading activity..." />
      ) : feed.isError ? (
        <ErrorState error={feed.error} title="Could not load activity" onRetry={() => void feed.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No activity yet" description="Events will appear here as they happen." />
      ) : (
        <SectionList
          style={styles.flex}
          sections={[{ title: '', data: items }]}
          keyExtractor={(item) => item.id}
          renderSectionHeader={() => null}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => canReport && setReporting(item)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${item.summary}. ${item.actor.label}, ${new Date(item.occurredAt).toLocaleString()}`}
            >
              <View style={styles.icon}>{severityIcon(item.severity)}</View>
              <View style={styles.flex}>
                <View style={styles.metaRow}>
                  <Badge variant={categoryVariant(item.category)} label={item.category} />
                  <Text size="xs" color={colors.gray500}>
                    {new Date(item.occurredAt).toLocaleString()}
                  </Text>
                </View>
                <Text size="sm" weight="medium" color={colors.gray900} numberOfLines={3}>
                  {item.summary}
                </Text>
                <Text size="xs" color={colors.gray500}>
                  {item.actor.label}
                  {item.actor.role ? ` · ${item.actor.role.toLowerCase()}` : ''}
                </Text>
              </View>
              {canReport ? <Flag size={14} color={colors.gray300} /> : null}
            </Pressable>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          onEndReached={() => {
            if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={feed.isRefetching && !feed.isFetchingNextPage} onRefresh={() => void feed.refetch()} />}
          ListFooterComponent={
            feed.isFetchingNextPage ? (
              <View style={styles.footer}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : undefined
          }
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <ReportEventSheet
        event={reporting}
        onClose={() => setReporting(null)}
        onReported={() => {
          setReporting(null);
          Toast.show({ type: 'success', text1: 'Reported to your manager' });
        }}
      />
    </Screen>
  );
}

function severityIcon(severity: string) {
  if (severity === 'critical' || severity === 'error') return <ShieldAlert size={18} color={colors.red600} />;
  if (severity === 'warning') return <AlertTriangle size={18} color={colors.orange600} />;
  return <Info size={18} color={colors.blue600} />;
}

function categoryVariant(category: string): 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'info' {
  if (category === 'money' || category === 'security') return 'warning';
  if (category === 'team') return 'info';
  if (category === 'access') return 'secondary';
  return 'default';
}

const styles = StyleSheet.create({
  screen: { padding: 0, gap: 0 },
  flex: { flex: 1, minWidth: 0 },
  // flex + minWidth let the title block shrink and wrap, so the Security button stays on screen.
  header: { flex: 1, minWidth: 0, gap: 4 },
  filters: { gap: 12, paddingBottom: 12 },
  severity: { paddingHorizontal: 16 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12 },
  pressed: { backgroundColor: colors.primarySoft },
  icon: { paddingTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  separator: { height: 1, backgroundColor: colors.gray100 },
  footer: { alignItems: 'center', paddingVertical: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  securityButton: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 56, minHeight: 48, paddingHorizontal: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray200, backgroundColor: colors.white },
});