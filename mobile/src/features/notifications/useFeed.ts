import { useBookings, type Booking } from '@/stores/bookings';
import { useInbox } from '@/stores/inbox';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { buildFeed } from './feed';
import { useNotices } from './notices';

const NONE: Booking[] = [];
const NO_IDS: string[] = [];

/** The notification list and which entries are still unread. */
export function useFeed(now: Date) {
  const uid = useSession((s) => s.user?.uid);
  const bookings = useBookings((s) => (uid ? s.byUid[uid] : undefined)) ?? NONE;
  const read = useInbox((s) => (uid ? s.read[uid] : undefined)) ?? NO_IDS;
  const alerts = useSettings((s) => s.alerts);
  const notices = useNotices((s) => s.notices);
  const items = buildFeed(bookings, now, alerts, notices);
  return { uid, bookings, items, unread: new Set(items.filter((i) => !read.includes(i.id)).map((i) => i.id)) };
}
