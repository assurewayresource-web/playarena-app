import { useParams } from 'next/navigation';

import { useBookings, type Booking } from '@/stores/bookings';
import { useSession } from '@/stores/session';

/** The booking in the URL (/booking/[id]/…), only if it belongs to the signed-in player. */
export function useMyBooking(): Booking | undefined {
  const { id } = useParams<{ id: string }>();
  const uid = useSession((s) => s.user?.uid);
  return useBookings((s) => s.bookings.find((b) => b.id === decodeURIComponent(id) && b.uid === uid));
}
