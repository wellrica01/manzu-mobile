import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, radius, shadows } from '@/theme';

import type { PaymentMethodMeta } from '../paymentMethods';

interface Props {
  meta: PaymentMethodMeta;
  /** Selectable mode (POS): pass `onPress`. Without it the tile is display-only (Sales summary). */
  onPress?: () => void;
  selected?: boolean;
  disabled?: boolean;
  /** Display-only extras, e.g. a count and its share of total. */
  value?: string | number;
  hint?: string;
}

// The POS payment tile, shared so the Sales summary reads as the same three methods.
export function PaymentMethodTile({ meta, onPress, selected = false, disabled, value, hint }: Props) {
  const Icon = meta.icon;
  const selectable = !!onPress;
  const iconColor = selectable ? (selected ? colors.primary : colors.gray600) : meta.color;
  return (
    <Pressable
      onPress={onPress}
      disabled={!selectable || disabled}
      accessibilityRole={selectable ? 'radio' : undefined}
      accessibilityState={selectable ? { selected, disabled } : undefined}
      accessibilityLabel={selectable ? meta.label : `${meta.label}: ${value ?? 0}${hint ? `, ${hint}` : ''}`}
      style={[styles.tile, selected && [styles.selected, shadows.md], disabled && styles.disabled]}
    >
      <Icon size={24} color={iconColor} />
      <Text size="sm" weight="medium" color={selected ? colors.primary : colors.gray700} numberOfLines={1}>
        {meta.label}
      </Text>
      {value !== undefined ? (
        <View style={styles.stat}>
          <Text size="lg" weight="bold" color={colors.gray900} numberOfLines={1}>
            {value}
          </Text>
          {hint ? (
            <Text size="xs" color={colors.gray500} numberOfLines={1}>
              {hint}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 4, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.gray200, backgroundColor: colors.white },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  disabled: { opacity: 0.5 },
  stat: { alignItems: 'center', minWidth: 0, maxWidth: '100%' },
});
