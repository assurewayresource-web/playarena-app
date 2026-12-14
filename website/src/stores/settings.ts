import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Language } from '@/lib/profile';

export type NotifyPref = 'reminders' | 'refunds' | 'slotAlerts' | 'offers';

type SettingsState = {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Settings page toggles. TODO(backend): store per user; push itself is sent to the mobile app (§9). */
  notify: Record<NotifyPref, boolean>;
  toggleNotify: (pref: NotifyPref) => void;
};

/**
 * Website preferences, kept in this browser. English until the visitor picks தமிழ் in the top bar.
 * On the server the store has no storage, so it renders English; zustand uses the initial state while
 * hydrating, then switches, so a saved Tamil choice never causes a hydration mismatch.
 */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'en',
      setLanguage: (language) => set({ language }),
      notify: { reminders: true, refunds: true, slotAlerts: false, offers: false },
      toggleNotify: (pref) => set((s) => ({ notify: { ...s.notify, [pref]: !s.notify[pref] } })),
    }),
    {
      name: 'playarena.web.settings',
      storage: createJSONStorage(() => localStorage),
      // Older saved settings have no `notify`: keep the defaults for it.
      merge: (saved, current) => ({ ...current, ...(saved as Partial<SettingsState>), notify: { ...current.notify, ...(saved as Partial<SettingsState>)?.notify } }),
    },
  ),
);
