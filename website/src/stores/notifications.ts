import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type NoticeKind = 'booking' | 'refund' | 'offer' | 'reminder';

export type Notice = {
  id: string;
  uid: string;
  kind: NoticeKind;
  /** Text lives in `web.notifications.items.<key>Title` / `<key>Body`, so it follows the language switch. */
  key: string;
  vars: Record<string, string | number>;
  href?: string;
  at: number;
  read: boolean;
  /** Stops the same reminder or offer being added twice. */
  ref?: string;
};

type NewNotice = Omit<Notice, 'id' | 'at' | 'read'> & { read?: boolean };

type NotificationsState = {
  items: Notice[];
  push: (n: NewNotice) => void;
  markRead: (id: string) => void;
  markAllRead: (uid: string) => void;
};

/**
 * In-app notifications (web page 27 and the bell in the top bar), kept in this browser.
 * TODO(backend): a `notifications` table written by the Edge Functions (§9); push goes to the mobile app only.
 */
export const useNotifications = create<NotificationsState>()(
  persist(
    (set, get) => ({
      items: [],
      push: (n) => {
        if (n.ref && get().items.some((x) => x.uid === n.uid && x.ref === n.ref)) return;
        const item: Notice = { ...n, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), read: n.read ?? false };
        set((s) => ({ items: [item, ...s.items].slice(0, 200) }));
      },
      markRead: (id) => set((s) => ({ items: s.items.map((x) => (x.id === id ? { ...x, read: true } : x)) })),
      markAllRead: (uid) => set((s) => ({ items: s.items.map((x) => (x.uid === uid ? { ...x, read: true } : x)) })),
    }),
    { name: 'playarena.web.notifications', storage: createJSONStorage(() => localStorage) },
  ),
);
