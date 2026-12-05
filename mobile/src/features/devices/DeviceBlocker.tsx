import { ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { apiRequest } from '@/api/client';
import { Button, Text } from '@/components/ui';
import { useSession } from '@/features/auth/store';
import { colors, radius } from '@/theme';

import { useDeviceBlocker } from './deviceBlockerStore';

const POLL_MS = 20_000;

/**
 * P-03 slice 8c-2: full-screen overlay for the two device blockers.
 *
 * Rendered above the router in app/_layout.tsx so it covers both signed-in
 * and signed-out states (a pending user reaches the app shell but every
 * request 403s; the overlay is their whole world until a manager approves).
 *
 * Pending: polls /auth/me every 20s; a 200 clears the blocker (the device is
 * approved and the app resumes). Poll failure keeps the overlay up.
 * Denied: signs out immediately on mount.
 */
export function DeviceBlocker() {
  const state = useDeviceBlocker((s) => s.state);
  const setState = useDeviceBlocker((s) => s.setState);
  const signOut = useSession((s) => s.signOut);
  const [checking, setChecking] = useState(false);

  // Denied: sign out at once. No recovery from this device — the user must
  // use a device that has not been denied, or a manager must re-approve.
  useEffect(() => {
    if (state === 'denied') void signOut('This device was denied. Sign in on an approved device.');
  }, [state, signOut]);

  if (state === 'none') return null;

  const check = async () => {
    setChecking(true);
    try {
      await apiRequest('/api/auth/me', { auth: true });
      // Success means the device is now approved (or was never blocked).
      setState('none');
    } catch {
      // Still blocked. The next poll will try again.
    } finally {
      setChecking(false);
    }
  };

  const denied = state === 'denied';

  return (
    <View style={styles.overlay} accessibilityRole="alert">
      <View style={styles.card}>
        {denied ? <ShieldAlert size={40} color={colors.red600} /> : <ShieldCheck size={40} color={colors.orange600} />}
        <Text size="lg" weight="bold" color={colors.gray900} align="center">
          {denied ? 'This device was denied' : 'Waiting for approval'}
        </Text>
        <Text color={colors.gray600} align="center">
          {denied
            ? 'A manager has denied access from this device. Sign in from an approved device or ask your manager to approve this one.'
            : 'A manager must approve this device before you can use the app. You can check again below.'}
        </Text>
        {denied ? (
          <Button
            title="Sign out"
            variant="destructive"
            fullWidth
            onPress={() => void signOut('This device was denied.')}
          />
        ) : (
          <Button
            title="Check again"
            variant="gradient"
            fullWidth
            loading={checking}
            loadingTitle="Checking..."
            onPress={() => void check()}
          />
        )}
        {!denied ? <PollHint /> : null}
      </View>
    </View>
  );
}

/** Small auto-poll helper: ticks `check` every POLL_MS while mounted. */
function PollHint() {
  const setState = useDeviceBlocker((s) => s.setState);
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        await apiRequest('/api/auth/me', { auth: true });
        if (!cancelled) setState('none');
      } catch {
        // still blocked, next tick
      }
    };
    const id = setInterval(() => { if (!cancelled) void tick(); }, POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
  }, [setState]);
  return (
    <Text size="xs" color={colors.gray400} align="center">
      We&apos;ll check again automatically every 20 seconds.
    </Text>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 1000,
  },
  card: { gap: 16, padding: 24, borderRadius: radius.xl, backgroundColor: colors.white, maxWidth: 420, width: '100%', alignItems: 'center' },
});