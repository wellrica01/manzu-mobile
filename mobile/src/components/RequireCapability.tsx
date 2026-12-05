import { StyleSheet, Text, View } from 'react-native';
import { ShieldAlert } from 'lucide-react-native';

import { useCan } from '@/features/auth/store';
import { colors, fonts } from '@/theme';

interface Props {
  /** Capability key from Doc 2 §3.2 (e.g. "inventory.view"). */
  cap: string;
  children: React.ReactNode;
}

/**
 * Route-level guard for a single capability (Doc 2 §8.1, P-03 slice 3).
 *
 * Hiding a tab is courtesy; this is the real client gate. Push taps and deep
 * links can open a screen directly, bypassing the tab bar entirely, so every
 * screen under `(app)` that needs a capability wraps its content in this.
 *
 * The server is still the source of truth: a user can craft a request, but the
 * UI shows a calm "not available" state instead of leaking data or bouncing
 * silently through a Redirect. Part 3.1 item 4 of What's Left.
 */
export function RequireCapability({ cap, children }: Props) {
  const allowed = useCan(cap);
  if (allowed) return <>{children}</>;
  return (
    <View style={styles.container}>
      <ShieldAlert color={colors.gray500} size={40} />
      <Text style={styles.title}>Not available for your role</Text>
      <Text style={styles.body}>
        If you think this is a mistake, ask your manager to check your permissions.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: colors.background,
    gap: 12,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.gray900,
    textAlign: 'center',
  },
  body: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.gray500,
    textAlign: 'center',
    lineHeight: 20,
  },
});