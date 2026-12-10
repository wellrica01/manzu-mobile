import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows } from '@/theme';

import { Text } from './Text';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  color: string;
  /** Contextual line under the number ("All time", "Needs attention"). */
  subtitle?: string;
  /** Selected filter state: coloured border and dot. */
  active?: boolean;
  /** Makes the card a tappable filter. Without it the card is display-only. */
  onPress?: () => void;
  /** e.g. `{ flexBasis: '100%' }` for a full-width card. */
  style?: StyleProp<ViewStyle>;
}

// Orders screen stat card: tinted icon, label, big number, contextual subtitle.
// Cards are 48% wide and wrap two per row; pass `style` to change that.
export function StatCard({ icon: Icon, label, value, color, subtitle, active = false, onPress, style }: StatCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected: active } : undefined}
      style={[styles.stat, shadows.sm, active && { borderColor: color, borderWidth: 2 }, style]}
    >
      <View style={[styles.icon, { backgroundColor: active ? `${color}30` : `${color}20` }]}>
        <Icon size={16} color={color} />
      </View>
      <View style={styles.body}>
        <Text size="xs" weight="medium" color={colors.gray600} numberOfLines={1}>
          {label}
        </Text>
        <Text size="lg" weight="bold" color={colors.gray900} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {subtitle ? (
          <Text size="xs" color={colors.gray500} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {active ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stat: { flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray200 },
  icon: { padding: 8, borderRadius: radius.lg },
  body: { flex: 1, minWidth: 0 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
