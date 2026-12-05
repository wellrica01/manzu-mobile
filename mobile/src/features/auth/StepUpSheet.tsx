import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { PinInput } from '@/components/ui/PinInput';
import { Text } from '@/components/ui/Text';

import { colors } from '@/theme';

import { useStepUpRequest } from './stepUpStore';

/**
 * P-03 slice 4b: reconfirm sheet for step-up (FND-08).
 *
 * Mounted once in app/(app)/_layout.tsx so it only renders while signed in.
 * Subscribes to the pending step-up request; the client's `onStepUpRequired`
 * hook opens it by calling requestStepUp(scope). Submitting resolves the
 * request with the PIN; cancel resolves with null.
 *
 * Errors (wrong PIN, rate limit) are surfaced by the *original* action, not
 * here: the sheet resolves the PIN and closes, the caller's step-up exchange
 * fails, and the standard error path in apiRequest reopens the sheet once.
 */
export function StepUpSheet() {
  const { pending, resolve } = useStepUpRequest();
  const [pin, setPin] = useState('');

  if (!pending) return null;

  const close = () => {
    setPin('');
    resolve(null);
  };

  const submit = () => {
    if (pin.length < 6) return;
    const value = pin;
    setPin('');
    resolve(value);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Card elevated style={styles.card}>
          <CardHeader tinted>
            <Text size="lg" weight="bold" color={colors.brandBlue}>
              Confirm your PIN
            </Text>
          </CardHeader>
          <CardContent style={styles.content}>
            <Text size="sm" color={colors.gray500} align="center">
              Enter your 6-digit PIN to continue. This confirmation expires in 5 minutes.
            </Text>
            <PinInput label="6-Digit PIN" value={pin} onChange={setPin} onSubmit={submit} />
            <View style={styles.actions}>
              <Button title="Cancel" variant="ghost" onPress={close} />
              <Button title="Confirm" variant="gradient" disabled={pin.length < 6} onPress={submit} />
            </View>
          </CardContent>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
  },
  content: {
    gap: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
});