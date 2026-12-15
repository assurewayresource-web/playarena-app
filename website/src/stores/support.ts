import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type TicketTopic = 'refund' | 'booking' | 'payment' | 'venue' | 'other';

export type Ticket = {
  /** TCK- + 4 digits. */
  id: string;
  uid: string;
  topic: TicketTopic;
  bookingId: string | null;
  message: string;
  /** 'answered' / 'closed' come from the support team (admin Support inbox). */
  status: 'open' | 'answered' | 'closed' | 'resolved';
  reply?: string;
  repliedAt?: number;
  at: number;
};

type SupportState = {
  tickets: Ticket[];
  seq: number;
  raise: (t: Omit<Ticket, 'id' | 'status' | 'at'>) => Ticket;
  add: (t: Ticket) => void;
  /** Replaces this player's server tickets (with any answers); tickets kept only in this browser stay. */
  setSynced: (uid: string, tickets: Ticket[]) => void;
};

/** Help centre tickets (web page 28). Synced players' tickets live in `support_tickets` and get answered from the admin Support inbox. */
export const useSupport = create<SupportState>()(
  persist(
    (set, get) => ({
      tickets: [],
      seq: 1041,
      raise: (input) => {
        const seq = get().seq + 1;
        const ticket: Ticket = { ...input, id: `TCK-${seq}`, status: 'open', at: Date.now() };
        set((s) => ({ seq, tickets: [ticket, ...s.tickets] }));
        return ticket;
      },
      add: (ticket) => set((s) => ({ tickets: [ticket, ...s.tickets.filter((x) => x.id !== ticket.id)] })),
      setSynced: (uid, synced) =>
        set((s) => {
          const ids = new Set(synced.map((x) => x.id));
          const keep = s.tickets.filter((x) => !(x.uid === uid && ids.has(x.id)));
          const merged = synced.map((x) => ({ ...x, bookingId: s.tickets.find((y) => y.id === x.id)?.bookingId ?? null }));
          return { tickets: [...merged, ...keep].sort((a, b) => b.at - a.at) };
        }),
    }),
    { name: 'playarena.web.support', storage: createJSONStorage(() => localStorage) },
  ),
);
