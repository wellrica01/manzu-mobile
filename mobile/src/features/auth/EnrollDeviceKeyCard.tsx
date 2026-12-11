import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import Toast from 'react-native-toast-message';

import { Button, Card, CardContent, CardHeader, Text } from '@/components/ui';
import { useMyDevices } from '@/features/devices/hooks';
import { colors } from '@/theme';

import { deviceFailureMessage } from './deviceAuth';
import { hasKey } from './deviceKey';
import { enrollCardCopy } from './enrollCardCopy';
import { useRegisterDeviceKey } from './hooks';
import { useDeviceKeySupport } from './useDeviceKeySupport';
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
  const support = useDeviceKeySupport();
  // The server is the source of truth for this phone's state; the key store only says a key exists.
  const devices = useMyDevices();
  const current = devices.data?.devices.find((d) => d.current);
  const denied = Boolean(current?.revokedAt);
  const keyReady = hasLocalKey && !denied && current?.hasKey !== false;

  const copy = enrollCardCopy({ support, denied, keyReady });

  const onPress = () => {
    enroll.mutate(undefined, {
      onSuccess: () => {
        setHasLocalKey(true);
        Toast.show({ type: 'success', text1: 'This phone is set up' });
      },
      onError: (err) => Toast.show({ type: 'error', text1: deviceFailureMessage(err, 'stepup') }),
    });
  };

  return (
    <Card elevated>
      <CardHeader tinted>
        <Text size="lg" weight="bold" color={colors.brandBlue}>
          {copy.title}
        </Text>
      </CardHeader>
      <CardContent style={styles.content}>
        <Text size="sm" color={colors.gray700}>
          {copy.intro}
        </Text>
        {copy.detail ? (
          <Text size="sm" color={colors.gray500}>
            {copy.detail}
          </Text>
        ) : null}
        {copy.status ? (
          <Text size="sm" weight="bold" color={copy.status.tone === 'good' ? colors.brandBlue : colors.red600}>
            {copy.status.text}
          </Text>
        ) : null}
        {copy.showSettings ? <Button title="Open phone settings" variant="outline" onPress={() => void Linking.openSettings()} /> : null}
        <Button title={copy.buttonTitle} variant="gradient" loading={enroll.isPending} disabled={copy.buttonDisabled || !email || enroll.isPending} onPress={onPress} />
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
});
