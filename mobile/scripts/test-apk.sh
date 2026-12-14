#!/usr/bin/env bash
# Standalone APK for trusted testers: the app's code is built in, so no computer or server is needed to run it.
#   npm run test-apk   → ../../PlayArena-standalone.apk (arm64 phones, signed with the debug key)
# It keeps the test sign-in and simulated payment on (src/lib/testBuild.ts). NEVER upload it to the Play Store.
set -euo pipefail
cd "$(dirname "$0")/.."

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if JDK17="$(/usr/libexec/java_home -v 17 2>/dev/null)"; then export JAVA_HOME="$JDK17"; fi

# Writes the current version and build number into the native project before building.
npx expo prebuild -p android --no-clean

(cd android && EXPO_PUBLIC_TEST_BUILD=1 NODE_ENV=production ./gradlew app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a)
cp android/app/build/outputs/apk/release/app-release.apk ../../PlayArena-standalone.apk
echo "✔ Built $(cd ../.. && pwd)/PlayArena-standalone.apk"
