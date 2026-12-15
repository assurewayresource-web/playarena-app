import { db, isSynced, limit } from '@/lib/supabase';
import { useInbox, type Ticket, type TicketTopic } from '@/stores/inbox';

type Row = { code: string; topic: TicketTopic; message: string; status: 'open' | 'answered' | 'closed'; reply: string | null; replied_at: string | null; created_at: string };

/** Sends a ticket to the support team. Returns false when it could only be kept on this phone. */
export async function sendTicket(uid: string, name: string, topic: TicketTopic, message: string): Promise<boolean> {
  if (isSynced(uid)) {
    try {
      const { error } = await db().from('support_tickets').insert({ user_id: uid, customer_name: name, topic, message }).abortSignal(limit());
      if (!error) {
        await syncTickets(uid);
        return true;
      }
    } catch {
      // Fall through to keeping it on the phone.
    }
  }
  useInbox.getState().addTicket(uid, topic, message);
  return false;
}

/** Replaces this player's synced tickets with the server's (with any answers). Tickets kept only on the phone stay. */
export async function syncTickets(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  try {
    const { data, error } = await db().from('support_tickets').select('code, topic, message, status, reply, replied_at, created_at').order('created_at', { ascending: false }).abortSignal(limit());
    if (error || !Array.isArray(data)) return;
    const synced: Ticket[] = (data as Row[]).map((r) => ({
      code: r.code,
      topic: r.topic,
      message: r.message,
      createdAt: new Date(r.created_at).getTime(),
      status: r.status,
      reply: r.reply ?? undefined,
      repliedAt: r.replied_at ? new Date(r.replied_at).getTime() : undefined,
    }));
    useInbox.getState().setSyncedTickets(uid, synced);
  } catch {
    // Offline.
  }
}
