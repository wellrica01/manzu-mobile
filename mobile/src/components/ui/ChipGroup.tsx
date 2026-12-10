import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { colors, radius } from '@/theme';

import { Text } from './Text';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

interface ChipGroupProps<T extends string> {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Equal-width segments in one row (tabs) instead of wrapping chips. */
  segmented?: boolean;
  /** One horizontally scrolling row of full-width chips (no wrapping, no truncation). */
  scrollable?: boolean;
  /** Horizontal padding inside the scroller, so chips can scroll edge to edge of the screen. Only used with `scrollable`. */
  scrollPadding?: number;
}

// Web pill buttons: active bg-[#1ABA7F] text-white, inactive bg-gray-100 text-gray-700.
export function ChipGroup<T extends string>({ options, value, onChange, segmented, scrollable, scrollPadding = 0 }: ChipGroupProps<T>) {
  const chips = options.map((o) => {
    const active = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => {
          if (!active) haptics.selection();
          onChange(o.value);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        style={[styles.chip, segmented && styles.segment, { backgroundColor: active ? colors.primary : segmented ? 'transparent' : colors.gray100 }]}
      >
        <Text size="sm" weight="medium" color={active ? colors.white : colors.gray700} numberOfLines={1}>
          {o.label}
        </Text>
      </Pressable>
    );
  });

  if (scrollable && !segmented) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityRole="tablist"
        style={styles.scroller}
        contentContainerStyle={[styles.scrollRow, { paddingHorizontal: scrollPadding }]}
      >
        {chips}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.row, segmented && styles.segmented]} accessibilityRole="tablist">
      {chips}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scroller: { flexGrow: 0 },
  scrollRow: { flexDirection: 'row', gap: 8 },
  segmented: { flexWrap: 'nowrap', gap: 4, padding: 4, borderRadius: radius.lg, backgroundColor: colors.gray100 },
  chip: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', alignItems: 'center', borderRadius: radius.lg },
  segment: { flex: 1, minHeight: 40, paddingHorizontal: 4 },
});
