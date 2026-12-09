import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { StepUpSheet } from '@/features/auth/StepUpSheet';

import { useSessionValidation } from '@/features/auth/hooks';
import { LockScreen } from '@/features/lock/LockScreen';
import { useLockStore } from '@/features/lock/lockStore';
import { useAppLock } from '@/features/lock/useAppLock';
import { useNotificationObserver, usePushRegistration } from '@/features/push/hooks';
import { colors, fonts } from '@/theme';

export default function AppLayout() {
  useSessionValidation();
  const { onTouch } = useAppLock();
  const router = useRouter();
  const locked = useLockStore((s) => s.locked);
  const pendingHref = useLockStore((s) => s.pendingHref);
  // A notification tapped while locked is opened once the person unlocks.
  useEffect(() => {
    if (locked || !pendingHref) return;
    useLockStore.getState().setPendingHref(null);
    router.push(pendingHref);
  }, [locked, pendingHref, router]);
  usePushRegistration();
  useNotificationObserver();
  return (
    <View style={{ flex: 1 }} onTouchStart={onTouch}>
    <Stack
      screenOptions={{
        headerTintColor: colors.brandBlue,
        headerTitleStyle: { fontFamily: fonts.semibold, color: colors.gray900 },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="orders/[id]" options={{ title: 'Order Details' }} />
      <Stack.Screen name="inventory/[medicationId]" options={{ title: 'Update Inventory' }} />
      <Stack.Screen name="sales-history" options={{ title: 'Sales History' }} />
      <Stack.Screen name="analytics" options={{ title: 'Analytics' }} />
      <Stack.Screen name="payment" options={{ title: 'Payment' }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="staff" options={{ title: 'Staff' }} />
      <Stack.Screen name="devices" options={{ title: 'Your devices' }} />
      <Stack.Screen name="activity" options={{ title: 'Activity' }} />
      <Stack.Screen name="activity/security" options={{ title: 'Security' }} />
      <Stack.Screen name="team-devices" options={{ title: 'Team devices' }} />
    </Stack>
    {/* Must be a sibling of the Stack: a Stack renders only Stack.Screen children, so a sheet
        placed inside it never mounts and every PIN prompt hangs forever. */}
    <StepUpSheet />
    {/* Last, so it is drawn above everything, including sheets that were open when the app locked. */}
    <LockScreen />
    </View>
  );
}
