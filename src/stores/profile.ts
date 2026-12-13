import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Profile, ProfileDraft } from '@/features/profile/types';

type ProfileState = {
  /** In-progress answers for screens 6–8; survives an app restart mid-onboarding. */
  draft: ProfileDraft | null;
  /**
   * Completed profiles by Firebase UID.
   * TODO(backend): replace with a Supabase `profiles` upsert/select once the project exists (§5.1, §7).
   */
  profiles: Record<string, Profile>;
  updateDraft: (uid: string, patch: Partial<Profile>) => void;
  completeProfile: (uid: string, profile: Profile) => void;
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
      completeProfile: (uid, profile) =>
        set((s) => ({ profiles: { ...s.profiles, [uid]: profile }, draft: null })),
    }),
    {
      name: 'playarena.profile',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/** Where a signed-in user goes next: profile setup if unfinished, otherwise the next onboarding step. */
export function routeForUser(uid: string): '/profile-1' | '/location' {
  return useProfileStore.getState().profiles[uid] ? '/location' : '/profile-1';
}
