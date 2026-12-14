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
  status: 'open' | 'resolved';
  at: number;
};

type SupportState = {
  tickets: Ticket[];
  seq: number;
  raise: (t: Omit<Ticket, 'id' | 'status' | 'at'>) => Ticket;
};

/** Help centre tickets (web page 28). TODO(backend): a support inbox; the team replies within 24 hours. */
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
    }),
    { name: 'playarena.web.support', storage: createJSONStorage(() => localStorage) },
  ),
);
