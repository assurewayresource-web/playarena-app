import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isOpenLocation } from '@/lib/location/catalog';
import type { Profile, ProfileDraft } from '@/lib/profile';

type ProfileState = {
  /** In-progress Create profile answers (steps 1–2). */
  draft: ProfileDraft | null;
  /** Profiles by user id. TODO(backend): Supabase `profiles` (shared with the app). */
  profiles: Record<string, Profile>;
  updateDraft: (uid: string, patch: Partial<Profile>) => void;
  completeProfile: (uid: string, profile: Omit<Profile, 'locationId'>) => void;
  setLocation: (uid: string, locationId: string) => void;
  /** Delete account: removes the personal profile. TODO(backend): anonymise payment records server-side (§16). */
  removeProfile: (uid: string) => void;
};

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      draft: null,
      profiles: {},
      updateDraft: (uid, patch) => {
        const current = get().draft;
        const base: ProfileDraft = current?.uid === uid ? current : { uid };
        set({ draft: { ...base, ...patch } });
      },
      completeProfile: (uid, core) =>
        set((s) => ({
          profiles: { ...s.profiles, [uid]: { ...core, locationId: s.profiles[uid]?.locationId ?? null } },
          draft: null,
        })),
      setLocation: (uid, locationId) =>
        set((s) => {
          const p = s.profiles[uid];
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, locationId } } } : s;
        }),
      removeProfile: (uid) =>
        set((s) => {
          const profiles = { ...s.profiles };
          delete profiles[uid];
          return { profiles, draft: s.draft?.uid === uid ? null : s.draft };
        }),
    }),
    { name: 'playarena.web.profile', storage: createJSONStorage(() => localStorage) },
  ),
);

export type NextRoute = '/profile' | '/location' | '/home';

/**
 * Where a signed-in user goes next: the first setup step they haven't finished, else Home.
 * The web has no notification-permission step (see resources/PlayArena_Web_Screens.pdf, page 1).
 */
export function routeForUser(uid: string): NextRoute {
  const p = useProfileStore.getState().profiles[uid];
  if (!p) return '/profile';
  if (!isOpenLocation(p.locationId)) return '/location';
  return '/home';
}
