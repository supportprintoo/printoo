import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const hasSupabaseConfig = Boolean(url && anonKey);

let supabaseClient = null;

if (hasSupabaseConfig) {
  try {
    supabaseClient = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  } catch (error) {
    console.error('Printoo Supabase configuration is invalid.', error);
  }
}

export const supabase = supabaseClient;
export const isSupabaseConfigured = Boolean(supabaseClient);
