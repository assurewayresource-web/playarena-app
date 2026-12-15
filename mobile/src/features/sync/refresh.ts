import { AppState } from 'react-native';

import { loadBookedSlots, syncServerBookings } from '@/features/booking/remote';
import { loadEvents } from '@/features/events/load';
import { loadLocations } from '@/features/location/load';
import { loadNotices } from '@/features/notifications/notices';
import { loadRules } from '@/features/rules/load';
import { syncTickets } from '@/features/support/remote';
import { loadCatalog } from '@/features/venues/load';
import { useSession } from '@/stores/session';

let last = 0;
let running: Promise<void> | undefined;

/**
 * Fetches everything an admin can change (venues, prices, rules, blocks, coupons, events) and this player's
 * bookings, tickets and notices. Called at start, when the app returns to the foreground and on pull-to-refresh.
 * `force` skips the 30-second pause between automatic refreshes.
 */
export function refreshLive(force = false): Promise<void> {
  if (running) return running;
  if (!force && Date.now() - last < 30_000) return Promise.resolve();
  last = Date.now();
  const uid = useSession.getState().user?.uid;
  running = Promise.all([
    loadCatalog().then(loadLocations),
    loadBookedSlots(),
    loadRules(),
    loadEvents(),
    uid ? syncServerBookings(uid) : undefined,
    uid ? syncTickets(uid) : undefined,
    uid ? loadNotices(uid) : undefined,
  ])
    .then(() => undefined)
    .finally(() => {
      running = undefined;
    });
  return running;
}

/** Refreshes whenever the app comes back to the foreground. Returns the cleanup. */
export function startForegroundRefresh(): () => void {
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') void refreshLive();
  });
  return () => sub.remove();
}
