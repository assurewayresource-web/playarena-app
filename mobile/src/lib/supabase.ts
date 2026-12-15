import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { auth } from '@/lib/auth';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | undefined;
/** Requests carry the signed-in person's Firebase token, which row level security checks. */
export const db = () => (client ??= createClient(url!, key!, { accessToken: () => auth.getIdToken() }));

/** Test sign-ins have no Firebase account, so nothing of theirs goes to the server. */
export const isSynced = (uid: string) => !!url && !!key && !uid.startsWith('mock');

export function limit(ms = 6000) {
  const abort = new AbortController();
  setTimeout(() => abort.abort(), ms);
  return abort.signal;
}
