# Website notes: missing pages and scenarios

Reviewed after building customer pages 11–28 (14 Dec 2026).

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

## Still open, needs the owner

- Support phone and WhatsApp numbers (placeholders on Help).
- Seller GSTIN and registered address for the invoice (placeholder).
- Final legal text for Terms and Privacy (pages show a draft summary).
- Admin pages 29–38, admin role and "Switch to admin" are not built.

## Still open, later work

- Search: price slider and "Indoor" / "Open now" filters are not wired.
- Venue-cancelled booking → 100% refund is an admin action (comes with admin pages).
- Notification toggles in Settings only matter for app push; the website has no push.
- Free-slot counts on Home/Search tiles don't subtract the user's own bookings.
- No backend: everything is stored in the browser (`TODO(backend)` in code).
