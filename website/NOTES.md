# Website notes: missing pages and scenarios

Reviewed after building customer pages 11–28 (14 Dec 2026), and again after the admin pages and the shared database (15 Dec 2026).

## Added (not drawn in the PDF, but needed)

| What | Where |
|---|---|
| 3 hours a day per player, counted across all bookings and venues | Book a slot: hours you already booked are counted, with an "You already have…" note |
| Your own booked slots show as booked | Book a slot |
| Guardian name + mobile for boxing when the player is under 18 | Book a slot |
| Coupon eligibility (expired, not started, wrong sport/location, used up, first booking only) | Payment → Offers |
| Payment declined → slot stays held, "no money deducted", retry | `/book/pay/failed` |
| Hold expires during payment → back to slot selection | Payment |
| Transfer a booking to another player (only venues that allow it) | Booking details |
| Add to calendar (.ics) | Booking confirmed |
| Printable e-ticket and GST invoice (CGST 9% + SGST 9%) | `/booking/[id]/ticket`, `/booking/[id]/invoice` |
| Notification bell with unread count; 24 h match reminders | Header, `/account/notifications` |
| Edit profile / change location from Account | Account → returns to Account |
| Delete account | Account |
| Raise a support ticket; FAQ search | `/account/help` |
| Terms and Privacy pages (sign-in and footer linked to nothing before) | `/legal/terms`, `/legal/privacy` |
| Demo account with sample bookings | phone 9876543210 |

## Added 15 Dec 2026: what the app had and the website lacked

| What | Where |
|---|---|
| Shared Supabase database (same tables/functions as the app); demo copy in the browser when no keys | `src/lib/backend/` |
| Venues, prices, price rules, booking rules, coupons, blocks, court status, open areas and tournaments come from the database | `src/lib/live.ts` |
| Bookings, cancellations, venue cancellations (100% refund + notice), support tickets with replies, profile sync, account deletion | `src/lib/live.ts` |
| Google sign-in (Firebase, same project as the app); admins by the `admins` table | `src/stores/session.ts` |
| Home: Upcoming card, offer card, tournaments; Favourites; "Switch to admin" | Home, Account, header |
| Coupons with the app's rules (PLAY10 first 3 bookings, EARLY15 9–11 AM weekdays, DUO40, WEEKEND20) | Payment |

## Admin (web pages 29–38) — built 15 Dec 2026

`/admin` … Overview, Find booking, Bookings (by day), Support inbox, Locations & venues (+ photos, map link, open/soon areas),
Sports & courts, Pricing (+ preview), Booking rules (+ admin PIN), Holidays & blocks (block & refund with PIN),
Coupons (+ the extra conditions the database supports), Reports (CSV, GST print/PDF), Tournaments, Activity log.

Added beyond the PDF: Bookings list by day, Support inbox, Activity log (audit_log), admin PIN management on Booking rules,
venue cancels one booking with a chosen refund % (Find booking), weekly repeating blocks, "needs attention" also lists
coupons near their limit and open tickets.

Matched to the app's commits up to `50e70dd` (15 Dec 2026): the Google Maps link is required for a venue (no "use my location";
existing coordinates are kept), admins can add their own amenities (up to 12, 30 characters, shown as typed to players),
Overview flags active venues without a map link, Booking rules has no transfer/guardian switches (their stored values are kept),
a tournament card opens the editor and Delete is inside it (the event's photo is removed from storage too).

Responsive pass (15 Dec 2026): every customer and admin page, plus the drawers, dialogs and pop-ups, checked at
320/360/390/480/600/768/820/1024/1280/1440/1920 px in English and Tamil, with no sideways scrolling. Desktop-only touches: cards lift on hover,
photos zoom slightly, the booking details sidebar stays in view. Unrated venues show "New" instead of 0.0 (0).

Matched to the app's commits up to `aba369b` (15 Dec 2026): test admin phone +91 9000000000 (code 123456, real Firebase
test number) and anonymous Firebase accounts for other test numbers (their bookings reach admin; the booking sends the typed
number); admin goes straight to the admin panel after sign-in; no admin PIN (script 0016); no weekly repeat on blocks;
Bookings, Venues, Tournaments as photo cards with search; Slots & bookings per venue (`/admin/slots`); events can name a
typed venue (script 0015); Coupons without the Scheduled tab; Pricing picker with venue photos and search; Search adds
Next week and the tournaments on the chosen days. Create profile step 1 has Back (signs out, number kept). One Sign in
button (no Get started).
Matched to `5ccfa49`: Delete venue on Sports & courts (script 0017; refused when the venue has bookings — hide it instead; its photos
are removed from storage). The player's own bookings already load from the database on sign-in (`myBookings` asks for
`user_id`, so an admin's My bookings shows only their own). Admin side menu has Sign out.
Kept on the website although the app dropped it: the open/soon switch for areas (Locations & venues), since nothing else opens an area.
Not copied: the app's banner layout for My bookings (the website already shows each booking with its venue photo).
Before launch: remove the test admin number (session.ts ADMIN_TEST_PHONE, demo.ts) together with the app's.

Differences from the app (worth telling the app side):
- With the live database the website does not add the sample "38% booked" pattern to slots; only real bookings and blocks show as booked. The app still adds it everywhere.
- Area venue counts on the location picker are real counts, not the sample numbers.
- Sign-in fix: the demo Google dialog was inside the phone form and reloaded the page.

## Still open, needs the owner

- Support phone and WhatsApp numbers (placeholders on Help).
- Seller GSTIN and registered address for the invoice (placeholder).
- Final legal text for Terms and Privacy (pages show a draft summary).
- Tournaments in the PDF have entry fee and max players; the database has no columns for them, so they are left out.
- Cancellation tiers are fixed at three (24 h+, 6–24 h, under 6 h not allowed); "Add tier" in the PDF needs a database change.

## Still open, later work

- Search: price slider and "Indoor" / "Open now" filters are not wired.
- Notification toggles in Settings only matter for app push; the website has no push.
- Free-slot counts on Home/Search tiles don't subtract the user's own bookings.
- Payments are still simulated (no Razorpay), as in the app; phone OTP stays on the test code 123456 (owner decision, same as the app).
- Ratings, transfers, guardian details and favourites stay in the browser (no database columns for them yet).
- Supabase keys: see `.env.example`. Without them the site runs in demo mode.
