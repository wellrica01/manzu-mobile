import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { configureApiClient } from '@/api/client';
import { bindReactQueryNativeListeners, persistOptions, queryClient } from '@/api/queryClient';
import { toastConfig } from '@/components/toast/toastConfig';
import { useSession } from '@/features/auth/store';
import { useCounterStore } from '@/features/counter/counterStore';
import { performStepUpForScope, requestStepUpForScope } from '@/features/auth/deviceAuth';
import { DeviceBlocker } from '@/features/devices/DeviceBlocker';
import { useDeviceBlocker } from '@/features/devices/deviceBlockerStore';
import { configureNotificationHandler } from '@/features/push/notifications';
import { SESSION_REVOKED_MESSAGE } from '@/features/auth/messages';

void SplashScreen.preventAutoHideAsync();
bindReactQueryNativeListeners();
configureNotificationHandler();
let signingOut = false;
configureApiClient({
  getToken: () => useSession.getState().token,
  onUnauthorized: () => useSession.getState().refreshSession().then((t) => !!t),
  onStepUpRequired: (scope) => requestStepUpForScope(scope),
  performStepUp: (scope, pin) => performStepUpForScope(scope, pin),
  onDeviceApprovalRequired: () => useDeviceBlocker.getState().setState('pending'),
  onDeviceDenied: () => useDeviceBlocker.getState().setState('denied'),
  onSessionTerminated: () => {
    if (signingOut || !useSession.getState().token) return;
    signingOut = true;
    void useSession.getState().signOut(SESSION_REVOKED_MESSAGE).finally(() => { signingOut = false; });
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const status = useSession((s) => s.status);
  const counterHydrated = useCounterStore((s) => s.hydrated);
  const ready = (fontsLoaded || !!fontError) && status !== 'loading' && counterHydrated;

  useEffect(() => {
    void useSession.getState().hydrate();
    void useCounterStore.getState().hydrate();
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const signedIn = status === 'signedIn';
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
        <DeviceBlocker />
        <Toast config={toastConfig} topOffset={56} />
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}