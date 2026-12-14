# PlayArena app

Source of truth: `../resources/PlayArena-project-overview.md` (build brief) and `../resources/PlayArena_App_Screens.pdf` (51 screens).
Expo rules for this repo: see `AGENTS.md` (Expo SDK 58 — check versioned docs before using any Expo API).

## Run — always on the Android emulator
- `npm run android` — boots `Pixel_7_Pro_API_34` if no emulator is running (override with `AVD=…`), builds the dev client with JDK 17, installs it, starts Metro.
- `npm run test-apk` — standalone APK (`../../PlayArena-standalone.apk`) that runs on a phone without this Mac. Sets `EXPO_PUBLIC_TEST_BUILD=1` (`src/lib/testBuild.ts`), which keeps test phone code, simulated payment and unconfirmed academies on. Debug-signed, trusted testers only, never for Play.
- `npm start` — Metro only, opens the already-installed dev build on the emulator.
- `npm run dev` — same as `npm run android` when the `$AVD` emulator exists (or one is running); otherwise starts Metro in Expo Go mode (tunnel by default; `DEV_NETWORK=lan` for local Wi-Fi) with a QR code for a physical phone, forcing mock auth. `DEV_TARGET=go|emulator` to force a path.
- Do not use the web target or Expo Go to verify UI. Screenshot with `adb exec-out screencap -p > shot.png`.

## Auth modes
- No `google-services.json` in the project root → the build runs **mock auth** (any valid number, OTP `123456`; `9999999999` simulates rate limiting).
- With `google-services.json` + `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` → real Firebase Phone Auth + Google Sign-In. Rebuild after adding it (`npm run android`).
- `EXPO_PUBLIC_PHONE_AUTH=mock` (set in `.env.local` now, owner decision 14 Dec 2026): phone OTP stays on test code `123456` while Google sign-in is real Firebase (project `playarena-7efd3`). "Change phone to real" = remove that line and reload (real SMS needs the Blaze plan).
- Release builds refuse to start if any sign-in is mocked.
- After adding or changing `google-services.json`, run `npx expo prebuild -p android --no-clean` before building (plain prebuild recreates `android/`).

## Checks before calling work done
`npm run typecheck && npm run lint`, then verify on the emulator.

## Built so far
Screens 1–11: Splash, Welcome, Choose language, Sign in, Verify (`src/app/(onboarding)`); Create profile, location, notification permission (`src/app/(profile)`).
- Owner decision (13 Dec 2026): Create profile is **2 steps** — step 1 = name, email, date of birth + gender (optional); step 2 = sports. Skill level and "usually plays" (old screen 7) are gone. The **ward screen (10) is removed**: location is the last place choice, and Home/sport page show area + city instead of a ward. Venues still carry a `wardId` in sample data. Screens 12–14: Home and sport page (`src/app/(customer)`). Screens 15–20: Search (opened from Home's search bar; no tab), `search-results`, `venue/[id]` (17–18 on one scrolling page), `book/[venueId]` (date & time), `book/review`. Screens 21–30: `book/pay`, `book/coupon` (sheet), `book/approve`, `book/success`, `book/failed`, the Bookings tab (26–27), `booking/[id]`, `booking/[id]/cancel` (sheet) and `booking/[id]/cancelled`. Screens 31–37: `booking/[id]/refund`, `booking/[id]/rate` (sheet), `account` (+ `account/edit`, `sports`), `settings` (+ `language`), `payments`, `notifications`, `help` (+ `ticket`). All customer screens are built; admin (38–51) is not started.
- **Payment is simulated, dev builds only** (no Razorpay yet): approval succeeds after 8 s; long-press the countdown ring to see Payment failed. A release build cannot create a booking. Bookings are stored on-device (`src/stores/bookings.ts`); dev builds seed one demo booking (PA-24817) per account.
- Stand-ins until there is a server: notifications are derived from saved bookings (`src/features/notifications/feed.ts`), support tickets stay on the device (release builds don't offer them), account deletion only clears this device. Coupons are sample data (`src/features/booking/coupons.ts`).
- Waiting on the owner: GSTIN (the PDF is a payment receipt, not a tax invoice), support phone, terms and privacy pages — set `EXPO_PUBLIC_SUPPORT_PHONE`, `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`. Unset means the app says so instead of guessing.
- Ticket and receipt PDFs save straight to the phone's Downloads through the local Android module `modules/downloads` (Android 10+). Expo Go, iOS and older Android don't have it and get the share sheet. Changing the module needs a rebuild.
- Not built: Transfer (needs the admin toggle), a real Razorpay checkout, local reminder notifications.
- Tests: `node --test src/lib/format.test.ts src/features/booking/*.test.ts src/features/account.test.ts`
- Availability is sample data, deterministic per venue/court/date/hour (`src/features/venues/availability.ts`), so every screen agrees. The 10-minute hold lives only in `src/stores/booking.ts` until `create-hold` exists. Prices are base price only (no time-based price rules yet); `src/features/booking/pricing.ts` is a client preview, tested against the §6 worked example (`node --test src/features/booking/pricing.test.ts`).
- Equipment rental starts switched off on Review (the mock shows it on).
- Owner changes from the mock: no prices on Home sport tiles, Home venue row is titled "Featured venues" and scrolls sideways (no Map link; one card per sport, its top-rated venue), "Available today" replaced by "Your sports" and "Upcoming" hidden entirely when nothing is booked (it shows the next saved booking), made-up "Tournaments and events" (dev builds only, no on-screen label), no sample banners on screen 11.
- Only Ambattur is selectable (`isOpenLocation`); other areas are listed as "Soon".
- **Profiles sync to Supabase** for real Firebase sign-ins (`src/features/profile/sync.ts`, `supabase/migrations/0002_profiles.sql`; needs Third-party auth → Firebase in the dashboard). The server copy wins at sign-in; notification permission stays per phone. Test (`mock…`) sign-ins stay on the device.
- **Database step 1 (venues) is live** on Supabase (keys in `.env.local`; SQL in `supabase/migrations/0001_catalog.sql` + `supabase/seed.sql`, run by hand in the SQL Editor). `src/features/venues/load.ts` fetches venues once at startup; if that fails the bundled list is used. The real academies are `draft` in the database; dev builds still show their bundled copies. Photos, locations, availability, profiles and bookings are still local.
- Venues and free slots are sample data (`src/features/venues/catalog.ts`). Venues marked `listed` are real Ambattur businesses (14 Dec 2026): names and addresses from public listings, public ratings where found; prices, units, hours, slots, descriptions, amenities and rentals are placeholders, photos are stock. They are listed in dev builds only. Some sample events name them too: replace with real data before sharing, releasing or pushing. Owner also removed distances, the Explore tab, and the dates and slot chips on the sport page.
- Location/ward lists are sample data (`src/features/location/catalog.ts`) until Supabase exists; ward numbers outside Ambattur are made up.
- Profiles are stored on-device (`src/stores/profile.ts`) until the Supabase project exists — see TODO(backend).
- Branding: Government of Tamil Nadu emblem (`Emblem` in `src/components/Logo.tsx`) on Splash/Welcome, per owner decision.

## Versions and releases

- The version lives only in `package.json`. `app.config.ts` reads it; the Android versionCode and iOS build number are derived from it (1.4.2 → 10402). Don't edit them by hand.
- Release from a clean `main`: `npm run release -- patch|minor|major` (or `current` to tag the present version). It runs typecheck, lint and tests, updates `CHANGELOG.md`, commits and tags `mobile-vX.Y.Z`. Then `git push --follow-tags origin main`.
- patch = fixes, minor = new features, major = big changes. The website is versioned separately.
