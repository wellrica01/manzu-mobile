import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.EAS_PROJECT_ID;

  const plugins: ExpoConfig['plugins'] = [...(config.plugins ?? [])];

  // Add expo-build-properties to fix R8 stripping WorkDatabase_Impl in release builds
  plugins.push([
    'expo-build-properties',
    {
      android: {
        extraProguardRules: [
          '-keep class androidx.work.impl.WorkDatabase_Impl { <init>(); }',
          '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
        ].join('\n'),
      },
    },
  ]);

  // P-14: fingerprint / face prompt for the app lock (the Android USE_BIOMETRIC permission comes with the library).
  plugins.push(['expo-local-authentication', { faceIDPermission: 'Manzu uses Face ID to unlock the app.' }]);

  return {
    ...config,
    name: config.name ?? 'Manzu Pharmacy',
    slug: config.slug ?? 'manzu-pharmacy',
    plugins,
    extra: { ...config.extra, ...(projectId ? { eas: { projectId } } : {}) },
    android: {
      ...config.android,
      // P-14: stops `adb backup` from copying app data (SecureStore / AsyncStorage) off the phone.
      allowBackup: false,
      googleServicesFile: './google-services.json',
    },
  };
};