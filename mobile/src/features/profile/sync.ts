import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { auth } from '@/lib/auth';
import { useProfileStore } from '@/stores/profile';

import { fromRow, toRow, type ProfileRow } from './row';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Requests carry the signed-in person's Firebase token, which row level security checks.
let client: SupabaseClient | undefined;
const profiles = () => (client ??= createClient(url!, key!, { accessToken: () => auth.getIdToken() })).from('profiles');

/** Test sign-ins have no Firebase account, so their profiles stay on the phone. */
const isSynced = (uid: string) => !!url && !!key && !uid.startsWith('mock');

const TIMEOUT_MS = 6000;
const limit = () => {
  const abort = new AbortController();
  setTimeout(() => abort.abort(), TIMEOUT_MS);
  return abort.signal;
};

async function push(uid: string) {
  const p = useProfileStore.getState().profiles[uid];
  if (!p) return;
  const { error } = await profiles().upsert(toRow(uid, p)).abortSignal(limit());
  if (error) console.warn('Profile not saved to the server:', error.message);
}

let restoring = false;

/** The saved account wins over this phone's copy. A profile only this phone has is uploaded. */
async function pull(uid: string) {
  try {
    const { data, error } = await profiles().select('*').eq('id', uid).abortSignal(limit()).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return await push(uid);
    restoring = true;
    useProfileStore.setState((s) => ({
      profiles: { ...s.profiles, [uid]: fromRow(data as ProfileRow, s.profiles[uid]?.notifications ?? null) },
    }));
    restoring = false;
  } catch (e) {
    console.warn('Profile not loaded from the server:', e instanceof Error ? e.message : e);
  }
}

const hydrated = new Promise<void>((resolve) => {
  if (useProfileStore.persist.hasHydrated()) resolve();
  else useProfileStore.persist.onFinishHydration(() => resolve());
});

// Every later change (setup steps, Account edits) is sent up. Subscribed after loading, so loading isn't "a change".
void hydrated.then(() =>
  useProfileStore.subscribe((s, prev) => {
    if (restoring) return;
    for (const [uid, p] of Object.entries(s.profiles)) {
      const before = prev.profiles[uid];
      if (p !== before && isSynced(uid) && (!before || JSON.stringify(toRow(uid, p)) !== JSON.stringify(toRow(uid, before)))) void push(uid);
    }
  }),
);

/** Call before routing a signed-in user. Waits for the server only when this phone has no profile for them. */
export async function restoreProfile(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  await hydrated;
  const loading = pull(uid);
  if (!useProfileStore.getState().profiles[uid]) await loading;
}

/** Account deletion. Throws if the server copy could not be removed. */
export async function deleteRemoteProfile(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  const { error } = await profiles().delete().eq('id', uid).abortSignal(limit());
  if (error) throw new Error(error.message);
}
