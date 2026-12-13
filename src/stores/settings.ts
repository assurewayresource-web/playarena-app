import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import i18n, { type Language } from '@/i18n';

type SettingsState = {
  /** null until the user explicitly picks one on the Choose language sheet. */
  language: Language | null;
  setLanguage: (language: Language) => void;
};

/**
 * Device-level preferences (§8.2 #3: language is "saved to profile + device").
 * The profile copy is written once the profile row exists (screen 6+).
 */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      setLanguage: (language) => {
        void i18n.changeLanguage(language);
        set({ language });
      },
    }),
    {
      name: 'playarena.settings',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.language) void i18n.changeLanguage(state.language);
      },
    },
  ),
);
