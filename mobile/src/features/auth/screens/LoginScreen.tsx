import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Image, KeyboardAvoidingView, Platform, StyleSheet, Switch, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { toApiError } from '@/api/errors';
import { Button, Card, CardContent, CardHeader, Input, PinInput, Screen, Text } from '@/components/ui';
import { CounterLogin } from '@/features/counter/CounterLogin';
import { showsCounterLogin } from '@/features/counter/counterPolicy';
import { useCounterStore } from '@/features/counter/counterStore';
import { useIsOnline } from '@/lib/network';
import { colors, gradients } from '@/theme';

import { deviceFailureMessage } from '../deviceAuth';
import { hasKey } from '../deviceKey';
import { useLogin } from '../hooks';
import { loginSchema, type LoginFormValues } from '../schemas';
import { useSession } from '../store';

// Mirrors manzu-f app/pharmacy/(auth)/login/page.jsx.
export function LoginScreen() {
  const router = useRouter();
  const online = useIsOnline();
  const loginMutation = useLogin();
  const consumeAuthMessage = useSession((s) => s.consumeAuthMessage);
  const counterEnabled = useCounterStore((s) => s.enabled);
  const counterRoster = useCounterStore((s) => s.roster);
  // P-15: the email form is one tap away, so a manager can always get in to turn counter mode off.
  const [forceEmail, setForceEmail] = useState(false);
  const counterLogin = showsCounterLogin({ enabled: counterEnabled, roster: counterRoster }) && !forceEmail;

  const { control, handleSubmit, formState } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', pin: '' },
  });

  // P-16: offer device sign-in only when this phone holds a key for the typed email.
  const emailValue = useWatch({ control, name: 'email' });
  const deviceKeyAvailable = useMemo(() => hasKey(emailValue ?? ''), [emailValue]);
  const [useDevice, setUseDevice] = useState(true);

  useEffect(() => {
    const message = consumeAuthMessage();
    if (message) Toast.show({ type: 'error', text1: message });
  }, [consumeAuthMessage]);

  const onSubmit = handleSubmit((values) => {
    loginMutation.mutate({ ...values, useDevice: deviceKeyAvailable && useDevice }, {
      onSuccess: () => Toast.show({ type: 'success', text1: 'Login successful!' }),
      onError: (err) => {
        // The server wants the device signature from this phone: put the switch back on.
        if (toApiError(err).code === 'SIGNATURE_REQUIRED') setUseDevice(true);
        Toast.show({ type: 'error', text1: deviceFailureMessage(err, 'login') });
      },
    });
  });

  return (
    <Screen background={gradients.loginBackground} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.container}>
          <View style={styles.logoRow}>
            <Image source={require('../../../../assets/logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Manzu Logo" />
          </View>
          <Text size="2xl" weight="bold" color={colors.brandBlue} align="center" style={styles.title}>
            Pharmacy Login
          </Text>

          {counterLogin ? (
            <CounterLogin roster={counterRoster} onUseEmail={() => setForceEmail(true)} />
          ) : (
          <Card elevated>
            <CardHeader tinted>
              <LogIn size={18} color={colors.primary} />
              <Text size="lg" weight="bold" color={colors.brandBlue}>
                Sign In
              </Text>
            </CardHeader>
            <CardContent style={styles.form}>
              <Controller
                control={control}
                name="email"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Email"
                    required
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Enter your email address here"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    error={formState.errors.email?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="pin"
                render={({ field: { value, onChange } }) => (
                  <PinInput fill label="6-Digit PIN" value={value} onChange={onChange} onSubmit={onSubmit} error={formState.errors.pin?.message} />
                )}
              />
              {deviceKeyAvailable ? (
                <View style={styles.deviceRow}>
                  <View style={styles.deviceText}>
                    <Text size="sm" weight="bold" color={colors.brandBlue}>
                      Sign in with this device
                    </Text>
                    <Text size="xs" color={colors.gray500}>
                      Asks for your fingerprint, face or phone screen lock, along with your PIN.
                    </Text>
                  </View>
                  <Switch value={useDevice} onValueChange={setUseDevice} accessibilityLabel="Sign in with this device" />
                </View>
              ) : null}
              <Button
                title="Sign In"
                loadingTitle="Signing in..."
                variant="gradient"
                size="lg"
                fullWidth
                loading={loginMutation.isPending}
                disabled={!online}
                onPress={onSubmit}
              />
              {!online ? (
                <Text size="xs" color={colors.orange600} align="center">
                  {"You're offline. Connect to the internet to sign in."}
                </Text>
              ) : null}
              <View style={styles.divider} />
              <Text size="xs" color={colors.gray500} align="center" style={styles.newHere}>
                New to Manzu?
              </Text>
              <View style={styles.links}>
                <Button title="Register" variant="outline" style={styles.link} onPress={() => router.push('/register')} />
                <Button title="Join with invite" variant="outline" style={styles.link} onPress={() => router.push('/accept-invite')} />
              </View>
            </CardContent>
          </Card>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', width: '100%', maxWidth: 448, alignSelf: 'center', paddingVertical: 32 },
  logoRow: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 32, height: 36 },
  title: { marginBottom: 24 },
  form: { gap: 20 },
  divider: { height: 1, backgroundColor: colors.gray200 },
  newHere: { marginTop: -8 },
  links: { flexDirection: 'row', gap: 8, marginTop: -8 },
  link: { flex: 1 },
  deviceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  deviceText: { flex: 1, gap: 2 },
});
