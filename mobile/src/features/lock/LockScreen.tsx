import { Fingerprint, Lock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { errorMessage } from '@/api/errors';
import { BrandLogo, Button, Text } from '@/components/ui';
import { PinInput } from '@/components/ui/PinInput';
import { useCounterStore } from '@/features/counter/counterStore';
import { stepUp } from '@/features/auth/api';
import { confirmSignOut } from '@/features/auth/confirmSignOut';
import { useSession } from '@/features/auth/store';
import { colors } from '@/theme';

import { biometricAvailable, promptBiometric } from './biometric';
import { isHardLocked } from './lockPolicy';
import { useLockStore } from './lockStore';

/** Scope used only to have the server check the PIN. The token it returns is discarded and grants nothing. */
const UNLOCK_SCOPE = 'app.unlock';

/**
 * P-14: full-screen lock. A Modal, so it also sits above any sheet that was open when the app locked.
 * Biometric first (when available and not hard-locked); the PIN is always available and is checked by the server.
 */
export function LockScreen() {
  const locked = useLockStore((s) => s.locked);
  const lockedAt = useLockStore((s) => s.lockedAt);
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  const counterMode = useCounterStore((s) => s.enabled);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);
  const [now, setNow] = useState(0);
  const autoPrompted = useRef(false);

  // `now` only moves forward from a timer callback, so a stale value never reads as "hard locked".
  const hard = locked && lockedAt != null && now >= lockedAt && isHardLocked(lockedAt, now);

  useEffect(() => {
    if (!locked) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [locked]);

  // Each time the screen appears: check biometrics, then offer them once.
  useEffect(() => {
    if (!locked) {
      autoPrompted.current = false;
      return;
    }
    let cancelled = false;
    void biometricAvailable().then((ok) => {
      if (cancelled) return;
      setBio(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [locked]);

  const finishUnlock = () => {
    useLockStore.getState().beginSession();
    setPin('');
    setError(undefined);
  };

  const tryBiometric = async () => {
    if (hard) return;
    if (await promptBiometric()) finishUnlock();
  };

  useEffect(() => {
    if (locked && bio && !hard && !autoPrompted.current) {
      autoPrompted.current = true;
      void tryBiometric();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, bio, hard]);

  const submitPin = async () => {
    if (pin.length < 6 || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await stepUp({ pin, scope: UNLOCK_SCOPE });
      finishUnlock();
    } catch (e) {
      setPin('');
      setError(errorMessage(e) || 'Could not check your PIN. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={locked} animationType="none" statusBarTranslucent onRequestClose={() => undefined}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <View style={styles.brand}>
            <BrandLogo />
          </View>
          <View style={styles.body}>
            <View style={styles.badge}>
              <Lock size={22} color={colors.brandBlue} />
            </View>
            <Text size="xl" weight="bold" color={colors.gray900} align="center">
              App locked
            </Text>
            <Text color={colors.gray500} align="center">
              {hard
                ? 'It has been a while. Enter your PIN to continue.'
                : user?.name
                  ? `Unlock to continue, ${user.name}.`
                  : 'Unlock to continue.'}
            </Text>

            {bio && !hard ? <Button title="Unlock with biometrics" icon={Fingerprint} variant="outline" fullWidth onPress={() => void tryBiometric()} /> : null}

            <PinInput value={pin} onChange={setPin} error={error} onSubmit={() => void submitPin()} label="Enter your PIN" />
            <Button title="Unlock with PIN" fullWidth loading={busy} loadingTitle="Checking…" disabled={pin.length < 6} onPress={() => void submitPin()} />
            <Button title={counterMode ? 'Switch user' : 'Sign out'} variant="ghost" onPress={() => confirmSignOut({ counterMode, onConfirm: () => void signOut() })} />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  brand: { alignItems: 'center', paddingTop: 24 },
  body: { flex: 1, justifyContent: 'center', gap: 16, paddingHorizontal: 24 },
  badge: { alignSelf: 'center', width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gray100 },
});
