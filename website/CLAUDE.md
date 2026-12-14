@AGENTS.md

# PlayArena website

Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind v4 (tokens in `src/app/globals.css`), zustand.

- Pages behind sign-in render in the browser only (`(setup)` and `(main)` layouts wrap them in `BrowserOnly`), so stores read from localStorage never cause hydration mismatches. The landing page (`/`) is prerendered.
- `src/lib/access.ts` `useAccess(stage)` sends visitors to their next step: sign in → profile (2 steps) → location → home.
- Text: `src/i18n/app.*.json` are copies of the mobile app's strings; web-only strings live in `web.*.json` under `web.`. Every key must exist in both `en` and `ta`.
- Mock backend: OTP `123456`; phone `9999999999` triggers "too many requests"; phone `9876543210` is a demo account that comes with sample bookings (upcoming, completed, cancelled + refund). Payments: a UPI ID starting with `fail` or the card `4000 0000 0000 0002` is declined; UPI requests approve after 4 s. Data is in `src/lib/venues/catalog.ts`, bookings/notifications/support tickets in `src/stores`. `TODO(backend)` marks where real calls go.
- Money rules (coupons, cancellation tiers, refund days) are in `src/lib/booking/` with tests in `money.test.ts`.
- Signed-in page files export `instant = false` (they render in the browser only); without it `next dev` logs "Could not validate instant".
- Page components live in `src/components/pages`; route files only render them. Comments reference web page numbers from `../resources/PlayArena_Web_Screens.pdf`.
- With `cacheComponents`, the previous route stays mounted but hidden (React Activity) — browser tests must click `:visible` elements.

Built so far: customer web pages 1–28 (landing → booking, payment, my bookings, cancel/refund, rating, account, settings, payments, notifications, help) plus `/legal/terms`, `/legal/privacy` and printable ticket/invoice. Admin pages 29–38 are not built. Open items: `NOTES.md`.
