import type { Backend } from './api';
import { LIVE } from './config';
import { demoBackend } from './demo';
import { supabaseBackend } from './supabase';

/** The shared Supabase database when website/.env.local has its keys, otherwise the in-browser demo copy. */
export const backend: Backend = LIVE ? supabaseBackend : demoBackend;
export { LIVE };
