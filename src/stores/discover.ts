import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const MAX_RECENT = 5;

type DiscoverState = {
  /** Newest first (screen 15 "Recent searches"). */
  recent: string[];
  /** Venue ids (heart on screens 17–18). */
  favourites: string[];
  addRecent: (query: string) => void;
  removeRecent: (query: string) => void;
  toggleFavourite: (venueId: string) => void;
};

/**
 * On-device only. Recent searches stay local by design.
 * TODO(backend): favourites could move to a Supabase table if they should follow the user across devices.
 */
export const useDiscover = create<DiscoverState>()(
  persist(
    (set) => ({
      recent: [],
      favourites: [],
      addRecent: (query) => {
        const q = query.trim().replace(/\s+/g, ' ');
        if (!q) return;
        set((s) => ({
          recent: [q, ...s.recent.filter((r) => r.toLocaleLowerCase() !== q.toLocaleLowerCase())].slice(0, MAX_RECENT),
        }));
      },
      removeRecent: (query) => set((s) => ({ recent: s.recent.filter((r) => r !== query) })),
      toggleFavourite: (venueId) =>
        set((s) => ({
          favourites: s.favourites.includes(venueId)
            ? s.favourites.filter((id) => id !== venueId)
            : [...s.favourites, venueId],
        })),
    }),
    { name: 'playarena.discover', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
