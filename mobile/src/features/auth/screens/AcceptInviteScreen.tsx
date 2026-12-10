import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { Button, Card, CardContent, CardHeader, Input, PinInput, Screen, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/network';
import { colors, gradients } from '@/theme';

import { useAcceptInvite } from '../hooks';

const schema = z
  .object({
    email: z.string().trim().email('Enter a valid email'),
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(/^[A-HJ-NP-Z2-9]{8}$/, 'The invite code is 8 letters and numbers')),
    pin: z.string().regex(/^\d{6}$/, 'PIN must be exactly 6 digits'),
    confirmPin: z.string(),
  })
  .refine((v) => v.pin === v.confirmPin, { path: ['confirmPin'], message: 'PINs do not match' });

type FormValues = z.input<typeof schema>;

export function AcceptInviteScreen() {
  const router = useRouter();
  const online = useIsOnline();
  const accept = useAcceptInvite();

  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', code: '', pin: '', confirmPin: '' },
  });

  // On success the session store signs the user in and the router guard moves them into the app.
  const onSubmit = handleSubmit((v) => {
    accept.mutate(
      { email: v.email, code: v.code, pin: v.pin },
      {
        onSuccess: () => Toast.show({ type: 'success', text1: 'Welcome! Your account is ready.' }),
        onError: (err) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not accept the invite' }),
      },
    );
  });

  return (
    <Screen background={gradients.loginBackground} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.container}>
          <Text size="2xl" weight="bold" color={colors.brandBlue} align="center" style={styles.title}>
            Join your pharmacy
          </Text>
          <Card elevated>
            <CardHeader tinted>
              <KeyRound size={18} color={colors.primary} />
              <Text size="lg" weight="bold" color={colors.brandBlue}>
                Accept invite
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
                    placeholder="The email your manager invited"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    error={formState.errors.email?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="code"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Invite code"
                    required
                    value={value}
                    onChangeText={(t) => onChange(t.toUpperCase())}
                    onBlur={onBlur}
                    placeholder="8-character code"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={8}
                    error={formState.errors.code?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="pin"
                render={({ field: { value, onChange } }) => (
                  <PinInput fill label="Choose a 6-digit PIN" value={value} onChange={onChange} error={formState.errors.pin?.message} />
                )}
              />
              <Controller
                control={control}
                name="confirmPin"
                render={({ field: { value, onChange } }) => (
                  <PinInput fill label="Confirm PIN" value={value} onChange={onChange} onSubmit={onSubmit} error={formState.errors.confirmPin?.message} />
                )}
              />
              <Button
                title="Create my account"
                loadingTitle="Creating..."
                variant="gradient"
                size="lg"
                fullWidth
                loading={accept.isPending}
                disabled={!online}
                onPress={onSubmit}
              />
              {!online ? (
                <Text size="xs" color={colors.orange600} align="center">
                  {"You're offline. Connect to the internet to continue."}
                </Text>
              ) : null}
              <Button title="Back to sign in" variant="ghost" fullWidth onPress={() => router.back()} />
            </CardContent>
          </Card>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', width: '100%', maxWidth: 448, alignSelf: 'center', paddingVertical: 32 },
  title: { marginBottom: 24 },
  form: { gap: 20 },
});