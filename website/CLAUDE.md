@AGENTS.md

# PlayArena website

Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind v4 (tokens in `src/app/globals.css`), zustand.

- Pages behind sign-in render in the browser only (`(setup)` and `(main)` layouts wrap them in `BrowserOnly`), so stores read from localStorage never cause hydration mismatches. The landing page (`/`) is prerendered.
- `src/lib/access.ts` `useAccess(stage)` sends visitors to their next step: sign in → profile (2 steps) → location → home.
- Text: `src/i18n/app.*.json` are copies of the mobile app's strings; web-only strings live in `web.*.json` under `web.`. Every key must exist in both `en` and `ta`.
- Demo/mock: OTP `123456` (phone OTP stays a test code even with keys, owner decision; with keys +91 9000000000 signs in through Firebase as the TEMPORARY test admin and other numbers get an anonymous Firebase account, same as the app); phone `9999999999` triggers "too many requests"; phone `9876543210` is a demo account that comes with sample bookings (upcoming, completed, cancelled + refund; demo mode only, not with Supabase keys). Payments: a UPI ID starting with `fail` or the card `4000 0000 0000 0002` is declined; UPI requests approve after 4 s. Data is in `src/lib/venues/catalog.ts`, bookings/notifications/support tickets in `src/stores`. `TODO(backend)` marks where real calls go.
- Money rules (coupons, cancellation tiers, refund days) are in `src/lib/booking/` with tests in `money.test.ts`.
- Signed-in page files export `instant = false` (they render in the browser only); without it `next dev` logs "Could not validate instant".
- Page components live in `src/components/pages`; route files only render them. Comments reference web page numbers from `../resources/PlayArena_Web_Screens.pdf`.
- With `cacheComponents`, the previous route stays mounted but hidden (React Activity) — browser tests must click `:visible` elements.
- Backend: `src/lib/backend` — `supabase.ts` (the app's database, mobile/supabase/migrations 0001–0017 + map-links; 0010–0014 were run in Supabase but are not in the repo; no website-only tables) or `demo.ts` (in-browser copy with the same rules) when `website/.env.local` has no Supabase keys (see `.env.example`). `src/lib/live.ts` loads the catalogue/rules/coupons/blocks/events into the business-logic modules and syncs the player's bookings, tickets and notices.
- Admin (`/admin`, web pages 29–38): `src/components/admin` (shell, kit, pages). Only admins see it, and an admin goes straight there after signing in: live = `is_admin()` (the test phone +91 9000000000 with code 123456, or a Google account in the `admins` table); demo = the same phone or Google sign-in with `admin@playarena.demo`. No admin PIN since script 0016.

Built so far: customer web pages 1–28 plus `/legal/*`, printable ticket/invoice, favourites; admin pages 29–38 plus Bookings, Support inbox, Activity log. Open items: `NOTES.md`.
