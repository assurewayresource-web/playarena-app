import { create } from 'zustand';

import { db, isSynced, limit } from '@/lib/supabase';

/** Whether the signed-in person is an admin; null while unknown. The database enforces it; this only shows the screens. */
export const useAdmin = create<{ isAdmin: boolean | null }>()(() => ({ isAdmin: null }));

export async function refreshAdmin(uid: string | undefined): Promise<void> {
  if (!uid || !isSynced(uid)) return useAdmin.setState({ isAdmin: false });
  const { data, error } = await db().rpc('is_admin').abortSignal(limit());
  useAdmin.setState({ isAdmin: !error && data === true });
}
