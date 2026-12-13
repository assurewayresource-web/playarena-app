#!/usr/bin/env bash
# One command for both setups:
#   npm run dev
#     • emulator $AVD (default Pixel_7_Pro_API_34) exists, or an emulator is already running
#         → same flow as `npm run android` (dev build on the emulator)
#     • otherwise → Metro in Expo Go mode with a QR code for Expo Go on a phone. Mock auth is forced
#       (OTP 123456): Firebase isn't available in Expo Go.
#       Uses a tunnel by default, so the phone connects on any network (office Wi-Fi often blocks
#       phone ↔ laptop traffic) and the QR/URL stays the same between runs on this machine.
#       Logged in to Expo (`npx expo login`) → Expo's signed tunnel; otherwise an ngrok tunnel
#       (first run asks to install @expo/ngrok: answer Y).
#   DEV_NETWORK=lan npm run dev      Expo Go over local Wi-Fi instead (faster, same network only)
#   DEV_TARGET=go npm run dev        force the QR flow
#   DEV_TARGET=emulator npm run dev  force the emulator flow
set -euo pipefail
cd "$(dirname "$0")/.."

AVD="${AVD:-Pixel_7_Pro_API_34}"
ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
EMULATOR="$ANDROID_HOME/emulator/emulator"

has_emulator() {
  # An emulator that's already booted counts, whatever its name.
  if [[ -x "$ADB" ]] && "$ADB" devices 2>/dev/null | awk '$1 ~ /^emulator-/ && $2 == "device" {f=1} END {exit !f}'; then
    return 0
  fi
  [[ -x "$EMULATOR" ]] && "$EMULATOR" -list-avds 2>/dev/null | grep -qx "$AVD"
}

TARGET="${DEV_TARGET:-}"
if [[ -z "$TARGET" ]]; then
  if has_emulator; then TARGET=emulator; else TARGET=go; fi
fi

case "$TARGET" in
  emulator)
    echo "▶ Emulator found → building the dev client (npm run android)"
    exec ./scripts/android.sh "$@"
    ;;
  go)
    if [[ "${DEV_NETWORK:-tunnel}" == "lan" ]]; then
      NETWORK=(--lan)
    elif npx expo whoami >/dev/null 2>&1; then
      # Expo's signed tunnel: needs `npx expo login` (free account); URL stays the same between runs.
      NETWORK=(--tunnel)
    else
      echo "ℹ Not logged in to Expo → using an ngrok tunnel (answer Y if asked to install @expo/ngrok)."
      echo "  For Expo's own tunnel instead, run 'npx expo login' once."
      NETWORK=(--tunnel ngrok)
    fi
    echo "▶ No '$AVD' emulator → Expo Go mode (${NETWORK[*]}). Scan the QR code with Expo Go."
    echo "  Keep this terminal open: saved changes reload on the phone automatically."
    echo "  Sign in with any 10-digit number, OTP 123456."
    EXPO_PUBLIC_AUTH_MODE=mock exec npx expo start --go "${NETWORK[@]}" "$@"
    ;;
  *)
    echo "DEV_TARGET must be 'emulator' or 'go' (got '$TARGET')" >&2
    exit 1
    ;;
esac
