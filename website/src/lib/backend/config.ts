/**
 * Which backend the website talks to. Values come from website/.env.local (see .env.example).
 *
 * - Supabase URL + publishable key set → **live**: the same database as the mobile app (mobile/supabase/migrations).
 * - Not set → **demo**: an in-browser copy of those tables (src/lib/backend/demo.ts), so every page works without a server.
 *
 * Only NEXT_PUBLIC_* values reach the browser; they are public by design (row level security protects the data).
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const FIREBASE = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const LIVE = Boolean(SUPABASE_URL && SUPABASE_KEY);
/** Real Google sign-in. Row level security only trusts tokens from the app's Firebase project (playarena-7efd3). */
export const FIREBASE_READY = Boolean(FIREBASE.apiKey && FIREBASE.projectId && FIREBASE.authDomain);

/**
 * Whose data goes to the backend. In live mode, test phone sign-ins (uid "mock-…") have no Firebase token,
 * so — exactly like the app — their bookings stay in this browser. In demo mode everyone uses the demo tables.
 */
export const isSynced = (uid: string | undefined) => !!uid && (!LIVE || !uid.startsWith('mock'));

/** Demo mode: Google sign-in with this email is an admin (live mode uses the `admins` table instead). */
export const DEMO_ADMIN_EMAIL = 'admin@playarena.demo';
