#!/usr/bin/env bash
# Build + run PlayArena on the Android emulator (the only supported dev target).
#   npm run android            → boots $AVD if no emulator is running, builds the dev client, installs, starts Metro
#   AVD=Pixel_5 npm run android
set -euo pipefail

AVD="${AVD:-Pixel_7_Pro_API_34}"   # Android 14, Google APIs (Play services for Google Sign-In)
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"

# Gradle for RN 0.88 / Expo SDK 58 is built and tested on JDK 17.
if JDK17="$(/usr/libexec/java_home -v 17 2>/dev/null)"; then
  export JAVA_HOME="$JDK17"
else
  echo "⚠️  JDK 17 not found; using JAVA_HOME=${JAVA_HOME:-unset}" >&2
fi

running_emulator() { adb devices | awk '$1 ~ /^emulator-/ && $2 == "device" {print $1; exit}'; }

SERIAL="$(running_emulator || true)"
if [[ -z "$SERIAL" ]]; then
  echo "▶ Booting emulator ${AVD}..."
  nohup emulator -avd "$AVD" -netdelay none -netspeed full >/dev/null 2>&1 &
  adb wait-for-device
  until [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; do sleep 2; done
  SERIAL="$(running_emulator)"
fi
echo "▶ Using $SERIAL ($(adb -s "$SERIAL" emu avd name 2>/dev/null | head -1 | tr -d '\r'))"

# --device takes the AVD/device name; Expo picks the running emulator.
DEVICE_NAME="$(adb -s "$SERIAL" emu avd name 2>/dev/null | head -1 | tr -d '\r')"
exec npx expo run:android --device "$DEVICE_NAME" "$@"
