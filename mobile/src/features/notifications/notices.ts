import { create } from 'zustand';

import { db, isSynced, limit } from '@/lib/supabase';

/** A notice the venue's team caused: a booking they cancelled, or an answer to a support ticket. */
export type Notice = { id: number; kind: 'booking_cancelled' | 'ticket_reply'; bookingCode: string | null; ticketCode: string | null; at: number };

export const useNotices = create<{ notices: Notice[] }>()(() => ({ notices: [] }));

type Row = { id: number; kind: Notice['kind']; booking_code: string | null; ticket_code: string | null; created_at: string };

/** Reads this player's notices. Quietly keeps the old list when offline or before database script 0006. */
export async function loadNotices(uid: string): Promise<void> {
  if (!isSynced(uid)) return useNotices.setState({ notices: [] });
  try {
    const { data, error } = await db().from('notifications').select('id, kind, booking_code, ticket_code, created_at').order('created_at', { ascending: false }).limit(50).abortSignal(limit());
    if (error || !Array.isArray(data)) return;
    useNotices.setState({
      notices: (data as Row[]).map((r) => ({ id: r.id, kind: r.kind, bookingCode: r.booking_code, ticketCode: r.ticket_code, at: new Date(r.created_at).getTime() })),
    });
  } catch {
    // Offline.
  }
}
