import * as Clipboard from 'expo-clipboard';
import { Copy, Share2, ShieldCheck } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';

/**
 * P-06b / P-06: "shown once" one-time code sheet.
 *
 * The backend returns the code once and never stores plaintext, so the
 * manager must copy or share it now. Reusable by invite (create and
 * re-issue), reactivate, and pin-reset — all of which return
 * { code, expiresAt } from the same { code: 8 chars, expiresAt: Date }
 * shape. Do not persist: `useInviteStaff` and friends carry meta.persist:false
 * and this component never writes anywhere.
 */
export function StaffCodeSheet({
  visible,
  code,
  expiresAt,
  title,
  onClose,
}: {
  visible: boolean;
  code: string | null;
  expiresAt: string | null;
  title: string;
  onClose: () => void;
}) {
  if (!code) return null;

  const expiry = expiresAt ? new Date(expiresAt).toLocaleString() : null;

  const copy = async () => {
    await Clipboard.setStringAsync(code);
  };

  const share = async () => {
    const message = `${title}\n\nCode: ${code}${expiry ? `\nExpires: ${expiry}` : ''}\n\nShare this with the staff member. It cannot be shown again.`;
    await Share.share({ message });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.notice}>
        <ShieldCheck size={16} color={colors.green600} />
        <Text size="xs" color={colors.gray700} style={styles.flex}>
          This code is shown once. Copy or share it now — it cannot be retrieved later.
        </Text>
      </View>
      <View style={styles.codeBox}>
        <Text style={styles.code} selectable>
          {code}
        </Text>
      </View>
      {expiry ? (
        <Text size="xs" color={colors.gray500} align="center">
          Expires {expiry}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Copy" icon={Copy} variant="default" style={styles.flex} onPress={() => void copy()} />
        <Button title="Share" icon={Share2} variant="secondary" style={styles.flex} onPress={() => void share()} />
      </View>
      <Button title="Done" variant="ghost" fullWidth onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.green50,
    borderWidth: 1,
    borderColor: colors.green200,
  },
  codeBox: {
    padding: 20,
    borderRadius: radius.lg,
    backgroundColor: colors.gray50,
    borderWidth: 2,
    borderColor: colors.gray200,
    alignItems: 'center',
  },
  code: {
    fontFamily: fonts.bold,
    fontSize: 28,
    letterSpacing: 6,
    color: colors.gray900,
  },
  actions: { flexDirection: 'row', gap: 12 },
});