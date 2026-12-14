import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isOpenLocation } from '@/features/location/catalog';
import type { NotificationChoice, Profile, ProfileCore, ProfileDraft } from '@/features/profile/types';

type ProfileState = {
  /** In-progress Create profile answers (steps 1–2); survives an app restart mid-onboarding. */
  draft: ProfileDraft | null;
  /**
   * Profiles by Firebase UID.
   * TODO(backend): replace with a Supabase `profiles` upsert/select once the project exists (§5.1, §7).
   */
  profiles: Record<string, Profile>;
  updateDraft: (uid: string, patch: Partial<Profile>) => void;
  /** Saves the Create profile steps, keeping any location/notification answers already stored. */
  completeProfile: (uid: string, core: ProfileCore) => void;
  /** Back from Location: reload the saved answers into the draft so the profile steps can be edited again. */
  reopenProfile: (uid: string) => void;
  setLocation: (uid: string, locationId: string) => void;
  setNotifications: (uid: string, choice: NotificationChoice) => void;
  /** Edits from Account. */
  updateProfile: (uid: string, patch: Partial<ProfileCore>) => void;
  /** Account deletion. */
  removeProfile: (uid: string) => void;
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
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, locationId } } } : s;
        }),
      updateProfile: (uid, patch) =>
        set((s) => {
          const p = s.profiles[uid];
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, ...patch } } } : s;
        }),
      removeProfile: (uid) =>
        set((s) => {
          const { [uid]: _gone, ...profiles } = s.profiles;
          return { profiles, draft: s.draft?.uid === uid ? null : s.draft };
        }),
      setNotifications: (uid, notifications) =>
        set((s) => {
          const p = s.profiles[uid];
          return p ? { profiles: { ...s.profiles, [uid]: { ...p, notifications } } } : s;
        }),
    }),
    {
      name: 'playarena.profile',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      // v1 profiles gain location/notifications as "not answered yet"; v3 drops the removed fields
      // (ward, skill level, play times) from profiles and any in-progress draft.
      migrate: (persisted) => {
        type Stored = Profile & { wardId?: unknown; skillLevel?: unknown; playTimes?: unknown };
        const strip = <T extends Partial<Stored>>({ wardId: _w, skillLevel: _s, playTimes: _p, ...rest }: T) => rest;
        const state = persisted as { draft: (ProfileDraft & Partial<Stored>) | null; profiles: Record<string, Stored> };
        for (const [uid, p] of Object.entries(state.profiles ?? {})) {
          state.profiles[uid] = { ...strip(p), locationId: p.locationId ?? null, notifications: p.notifications ?? null };
        }
        if (state.draft) state.draft = { ...strip(state.draft), uid: state.draft.uid };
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
  // An area saved before it was closed for selection has to be chosen again.
  if (!isOpenLocation(p.locationId)) return '/location';
  if (!p.notifications) return '/notifications';
  return '/home';
}
