/// <reference types="node" />
import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

/**
 * Firebase native config files are secrets-adjacent and are not committed.
 * Locally: drop google-services.json (Android) / GoogleService-Info.plist (iOS) in the project root.
 * EAS: provide them as file env vars (GOOGLE_SERVICES_JSON / GOOGLE_SERVICE_INFO_PLIST).
 *
 * When the Android file is missing, the Firebase + Google Sign-In plugins are skipped so
 * `expo start` / Expo Go still work with EXPO_PUBLIC_AUTH_MODE=mock (see src/lib/auth).
 */
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);
const googleServiceInfoPlist =
  process.env.GOOGLE_SERVICE_INFO_PLIST ??
  (existsSync('./GoogleService-Info.plist') ? './GoogleService-Info.plist' : undefined);

// package.json holds the one version number; change it with `npm run release`.
/* eslint-disable @typescript-eslint/no-require-imports -- Expo loads this config as CommonJS */
const { version } = require('./package.json') as { version: string };
const versionCode = (require('./scripts/version-code') as (v: string) => number)(version);
/* eslint-enable @typescript-eslint/no-require-imports */

const firebaseEnabled = Boolean(googleServicesFile);

const config: ExpoConfig = {
  name: 'PlayArena',
  slug: 'playarena',
  scheme: 'playarena',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    // [DECISION] bundle id / package — confirm with owner before first Play upload (it can't change later).
    bundleIdentifier: 'in.playarena.app',
    buildNumber: String(versionCode),
    supportsTablet: false,
    ...(googleServiceInfoPlist ? { googleServicesFile: googleServiceInfoPlist } : {}),
  },
  android: {
    package: 'in.playarena.app',
    versionCode,
    adaptiveIcon: {
      // Launcher icon = Government of Tamil Nadu emblem on white (owner decision, 10 Dec 2026).
      backgroundColor: '#FFFFFF',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    ...(googleServicesFile ? { googleServicesFile } : {}),
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-image',
    'expo-font',
    'expo-localization',
    [
      'expo-location',
      {
        // Android/iOS show this when asking for location (screen 9, "Use my current location").
        locationWhenInUsePermission:
          'PlayArena uses your location only while the app is open, to find the nearest venues.',
      },
    ],
    [
      'expo-notifications',
      {
        // Status-bar icon on Android must be white-on-transparent: reuse the monochrome emblem.
        icon: './assets/android-icon-monochrome.png',
        color: '#1D4ED8',
      },
    ],
    [
      'expo-splash-screen',
      {
        // Matches the JS splash (screen 1) so there's no visual jump when it takes over.
        image: './assets/images/tn-emblem.png',
        imageWidth: 128,
        backgroundColor: '#FFFFFF',
        resizeMode: 'contain',
      },
    ],
    ...(firebaseEnabled
      ? ([
          '@react-native-firebase/app',
          '@react-native-firebase/auth',
          '@react-native-google-signin/google-signin',
        ] as const)
      : []),
    [
      'expo-build-properties',
      {
        // RN Firebase v27 is SPM-only on iOS and requires dynamic frameworks.
        ios: { useFrameworks: 'dynamic' },
        // RN Firebase v27 pulls firebase-auth 25.x, compiled with Kotlin 2.4; SDK 58's default
        // Kotlin 2.2.10 can't read that metadata. 2.3.x can (N+1), and KSP ≥2.3 is version-independent.
        android: { kotlinVersion: '2.3.21' },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    /** Read by src/lib/auth: dev builds without Firebase config fall back to mock auth. */
    firebaseEnabled,
  },
};

export default config;
