/**
 * True in development, and in an APK made with `npm run test-apk`. Turns on the stand-ins a real release must not
 * have: test phone code, simulated payment, the unconfirmed academies and made-up events.
 * Never set EXPO_PUBLIC_TEST_BUILD for a Play Store build.
 */
export const isTestBuild = __DEV__ || process.env.EXPO_PUBLIC_TEST_BUILD === '1';
