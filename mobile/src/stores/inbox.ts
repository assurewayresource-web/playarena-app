import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type TicketTopic = 'booking' | 'payment' | 'refund' | 'venue' | 'other';
export const TICKET_TOPICS: TicketTopic[] = ['booking', 'payment', 'refund', 'venue', 'other'];
export type Ticket = { code: string; topic: TicketTopic; message: string; createdAt: number };

type InboxState = {
  /** Notification ids the player has opened, by UID. */
  read: Record<string, string[]>;
  /** Support tickets written on this device, newest first. TODO(backend): insert into `support_tickets` (§7). */
  tickets: Record<string, Ticket[]>;
  markRead: (uid: string, ids: string[]) => void;
  addTicket: (uid: string, topic: TicketTopic, message: string) => void;
  removeUser: (uid: string) => void;
};

export const useInbox = create<InboxState>()(
  persist(
    (set) => ({
      read: {},
      tickets: {},
      markRead: (uid, ids) =>
        set((s) => ({ read: { ...s.read, [uid]: [...new Set([...(s.read[uid] ?? []), ...ids])] } })),
      addTicket: (uid, topic, message) =>
        set((s) => {
          const mine = s.tickets[uid] ?? [];
          const ticket = { code: `TCK-${1042 + mine.length}`, topic, message, createdAt: Date.now() };
          return { tickets: { ...s.tickets, [uid]: [ticket, ...mine] } };
        }),
      removeUser: (uid) =>
        set((s) => {
          const { [uid]: _read, ...read } = s.read;
          const { [uid]: _tickets, ...tickets } = s.tickets;
          return { read, tickets };
        }),
    }),
    { name: 'playarena.inbox', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
