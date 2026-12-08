import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Toast from 'react-native-toast-message';

import { Button, Card, CardContent, CardHeader, Text } from '@/components/ui';
import { useMyDevices } from '@/features/devices/hooks';
import { colors } from '@/theme';

import { deviceFailureMessage } from './deviceAuth';
import { hasKey, isDeviceKeySupported } from './deviceKey';
import { useRegisterDeviceKey } from './hooks';
import { useSession } from './store';

/**
 * P-16 mobile: "Set up this device" (Doc 2 section 5.6).
 *
 * Mount this once in the screen where the person manages their devices or security
 * (signed-in only). The button is safe to press again: enrolment is idempotent and
 * re-registers the same key. "Set up" status comes from this phone's own key store;
 * the server does not report whether a key is registered.
 */
export function EnrollDeviceKeyCard() {
  const email = useSession((s) => s.user?.email ?? '');
  const enroll = useRegisterDeviceKey();
  const [hasLocalKey, setHasLocalKey] = useState(() => (email ? hasKey(email) : false));
  const supported = isDeviceKeySupported();
  // The server is the source of truth for this phone's state; the key store only says a key exists.
  const devices = useMyDevices();
  const current = devices.data?.devices.find((d) => d.current);
  const denied = Boolean(current?.revokedAt);
  const keyReady = hasLocalKey && !denied && current?.hasKey !== false;

  const onPress = () => {
    enroll.mutate(undefined, {
      onSuccess: () => {
        setHasLocalKey(true);
        Toast.show({ type: 'success', text1: 'This device is set up' });
      },
      onError: (err) => Toast.show({ type: 'error', text1: deviceFailureMessage(err, 'stepup') }),
    });
  };

  return (
    <Card elevated>
      <CardHeader tinted>
        <Text size="lg" weight="bold" color={colors.brandBlue}>
          Device sign-in
        </Text>
      </CardHeader>
      <CardContent style={styles.content}>
        <Text size="sm" color={colors.gray500}>
          {supported
            ? 'Link this phone to your account. Sign-in then needs your PIN and this phone, and sensitive actions like bank changes and manager transfers need it too.'
            : 'Set a screen lock or fingerprint on this phone to use device sign-in.'}
        </Text>
        {denied ? (
          <Text size="sm" weight="bold" color={colors.red600}>
            A manager denied this phone. Ask them to approve it, then set it up again.
          </Text>
        ) : keyReady ? (
          <Text size="sm" weight="bold" color={colors.brandBlue}>
            This phone has a device key.
          </Text>
        ) : null}
        <Button
          title={keyReady ? 'Set up again' : 'Set up this device'}
          variant="gradient"
          loading={enroll.isPending}
          disabled={!supported || !email || enroll.isPending || denied}
          onPress={onPress}
        />
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
});
