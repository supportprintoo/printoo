import { createClient } from '@supabase/supabase-js';
import { env, hasSupabaseConfig } from './env.js';

export const supabaseAdmin = hasSupabaseConfig
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  : null;

export const supabaseAuth = hasSupabaseConfig
  ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  : null;
