# PlayArena app

Source of truth: `../PlayArena_Project_Overview.md` (build brief) and `../PlayArena_App_Screens.pdf` (51 screens).
Expo rules for this repo: see `AGENTS.md` (Expo SDK 58 — check versioned docs before using any Expo API).

## Run — always on the Android emulator
- `npm run android` — boots `Pixel_7_Pro_API_34` if no emulator is running (override with `AVD=…`), builds the dev client with JDK 17, installs it, starts Metro.
- `npm start` — Metro only, opens the already-installed dev build on the emulator.
- Do not use the web target or Expo Go to verify UI. Screenshot with `adb exec-out screencap -p > shot.png`.

## Auth modes
- No `google-services.json` in the project root → the build runs **mock auth** (any valid number, OTP `123456`; `9999999999` simulates rate limiting).
- With `google-services.json` + `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` → real Firebase Phone Auth + Google Sign-In. Rebuild after adding it (`npm run android`).
- Release builds refuse to start in mock mode.

## Checks before calling work done
`npm run typecheck && npm run lint`, then verify on the emulator.

## Built so far
Screens 1–8: Splash, Welcome, Choose language, Sign in, Verify (`src/app/(onboarding)`), and Create profile steps 1–3 (`src/app/(profile)`: profile-1, profile-2, sports). `(profile)/location.tsx` is a placeholder for screen 9.
- Profiles are stored on-device (`src/stores/profile.ts`) until the Supabase project exists — see TODO(backend).
- Branding: Government of Tamil Nadu emblem (`Emblem` in `src/components/Logo.tsx`) on Splash/Welcome, per owner decision.
