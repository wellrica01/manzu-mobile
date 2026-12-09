import { ChevronLeft, User } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { Button, Card, CardContent, PinInput, Text } from '@/components/ui';
import { deviceFailureMessage } from '@/features/auth/deviceAuth';
import { hasKey } from '@/features/auth/deviceKey';
import { useLogin } from '@/features/auth/hooks';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import type { CounterMember } from './counterPolicy';

interface Props {
  roster: CounterMember[];
  onUseEmail: () => void;
}

/** P-15: pick your name, enter your PIN. The session is that person's, so every sale carries the right cashier. */
export function CounterLogin({ roster, onUseEmail }: Props) {
  const online = useIsOnline();
  const login = useLogin();
  const [picked, setPicked] = useState<CounterMember | null>(null);
  const [pin, setPin] = useState('');

  const submit = () => {
    if (!picked || pin.length < 6 || login.isPending) return;
    login.mutate(
      // PIN only, unless this phone already holds this person's device key.
      { email: picked.email, pin, useDevice: hasKey(picked.email) },
      {
        onError: (err) => {
          setPin('');
          Toast.show({ type: 'error', text1: deviceFailureMessage(err, 'login') });
        },
      },
    );
  };

  if (!picked) {
    return (
      <Card elevated>
        <CardContent style={styles.body}>
          <Text size="lg" weight="bold" color={colors.brandBlue}>
            Who is at the counter?
          </Text>
          <View style={styles.list}>
            {roster.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={`Sign in as ${m.name}`}
                onPress={() => {
                  setPicked(m);
                  setPin('');
                }}
                style={({ pressed }) => [styles.person, pressed && styles.pressed]}
              >
                <View style={styles.avatar}>
                  <User size={20} color={colors.white} />
                </View>
                <View style={styles.flex}>
                  <Text size="base" weight="semibold" color={colors.gray900} numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text size="xs" color={colors.gray500}>
                    {m.role}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
          <Button title="Sign in with email instead" variant="ghost" fullWidth onPress={onUseEmail} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card elevated>
      <CardContent style={styles.body}>
        <Button title="Choose someone else" variant="ghost" icon={ChevronLeft} onPress={() => setPicked(null)} />
        <Text size="lg" weight="bold" color={colors.brandBlue} align="center">
          {picked.name}
        </Text>
        <PinInput label="6-Digit PIN" value={pin} onChange={setPin} onSubmit={submit} />
        <Button title="Sign In" loadingTitle="Signing in..." variant="gradient" size="lg" fullWidth loading={login.isPending} disabled={!online || pin.length < 6} onPress={submit} />
        {!online ? (
          <Text size="xs" color={colors.orange600} align="center">
            {"You're offline. Connect to the internet to sign in."}
          </Text>
        ) : null}
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 16 },
  list: { gap: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 56, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray200, backgroundColor: colors.white },
  pressed: { opacity: 0.7 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandBlue },
});
