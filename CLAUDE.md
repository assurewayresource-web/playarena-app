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
Screens 1–11: Splash, Welcome, Choose language, Sign in, Verify (`src/app/(onboarding)`); Create profile steps 1–3, location, ward, notification permission (`src/app/(profile)`). Screens 12–14: Home and sport page (`src/app/(customer)`); Bookings, Explore and Account are placeholders.
- Owner changes from the mock: no prices on Home sport tiles, Home venue row is titled "Featured venues" and scrolls sideways (no Map link; one card per sport, its top-rated venue), "Available today" replaced by "Your sports" and "Upcoming" hidden entirely when nothing is booked (demo badminton booking in dev builds), made-up "Tournaments and events" (dev builds only, no on-screen label), no sample banners on screen 11.
- Only Ambattur and Ward 89 are selectable (`isOpenLocation` / `isOpenWard`); others are listed as "Soon".
- Venues and free slots are sample data (`src/features/venues/catalog.ts`).
- Location/ward lists are sample data (`src/features/location/catalog.ts`) until Supabase exists; ward numbers outside Ambattur are made up.
- Profiles are stored on-device (`src/stores/profile.ts`) until the Supabase project exists — see TODO(backend).
- Branding: Government of Tamil Nadu emblem (`Emblem` in `src/components/Logo.tsx`) on Splash/Welcome, per owner decision.
