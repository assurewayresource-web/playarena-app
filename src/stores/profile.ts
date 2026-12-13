import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isOpenWard } from '@/features/location/catalog';
import type { NotificationChoice, Profile, ProfileCore, ProfileDraft } from '@/features/profile/types';

type ProfileState = {
  /** In-progress answers for screens 6–8; survives an app restart mid-onboarding. */
  draft: ProfileDraft | null;
  /**
   * Profiles by Firebase UID.
   * TODO(backend): replace with a Supabase `profiles` upsert/select once the project exists (§5.1, §7).
   */
  profiles: Record<string, Profile>;
  updateDraft: (uid: string, patch: Partial<Profile>) => void;
  /** Saves screens 6–8, keeping any location/ward/notification answers already stored. */
  completeProfile: (uid: string, core: ProfileCore) => void;
  /** Back from screen 9: reload the saved answers into the draft so steps 6–8 can be edited again. */
  reopenProfile: (uid: string) => void;
  setLocation: (uid: string, locationId: string) => void;
  setWard: (uid: string, wardId: string) => void;
  setNotifications: (uid: string, choice: NotificationChoice) => void;
};

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      draft: null,
      profiles: {},
      updateDraft: (uid, patch) => {
        const current = get().draft;
        // A different account signed in: start a fresh draft rather than leak the previous one.
        const base: ProfileDraft = current?.uid === uid ? current : { uid };
        set({ draft: { ...base, ...patch } });
      },
      completeProfile: (uid, core) =>
        set((s) => {
          const prev = s.profiles[uid];
          const profile: Profile = {
            ...core,
            locationId: prev?.locationId ?? null,
            wardId: prev?.wardId ?? null,
            notifications: prev?.notifications ?? null,
          };
          return { profiles: { ...s.profiles, [uid]: profile }, draft: null };
        }),
      reopenProfile: (uid) => {
        const p = get().profiles[uid];
        if (p) set({ draft: { ...p, uid } });
      },
      setLocation: (uid, locationId) =>
        set((s) => {
          const p = s.profiles[uid];
          if (!p) return s;
          // A different area invalidates the old ward.
          const wardId = p.locationId === locationId ? p.wardId : null;
          return { profiles: { ...s.profiles, [uid]: { ...p, locationId, wardId } } };
        }),
      setWard: (uid, wardId) =>
        set((s) => {
          const p = s.profiles[uid];
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, wardId } } } : s;
        }),
      setNotifications: (uid, notifications) =>
        set((s) => {
          const p = s.profiles[uid];
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, notifications } } } : s;
        }),
    }),
    {
      name: 'playarena.profile',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // v1 profiles (screens 6–8 only) gain the new fields as "not answered yet".
      migrate: (persisted) => {
        const state = persisted as { draft: ProfileDraft | null; profiles: Record<string, Profile> };
        for (const [uid, p] of Object.entries(state.profiles ?? {})) {
          state.profiles[uid] = { ...p, locationId: p.locationId ?? null, wardId: p.wardId ?? null, notifications: p.notifications ?? null };
        }
        return state as ProfileState;
      },
    },
  ),
);

export type NextRoute = '/profile-1' | '/location' | '/notifications' | '/home';

/** Where a signed-in user goes next: the first onboarding step they haven't finished, else Home. */
export function routeForUser(uid: string): NextRoute {
  const p = useProfileStore.getState().profiles[uid];
  if (!p) return '/profile-1';
  // A ward saved before it was closed for selection has to be chosen again.
  if (!p.locationId || !isOpenWard(p.wardId)) return '/location';
  if (!p.notifications) return '/notifications';
  return '/home';
}
