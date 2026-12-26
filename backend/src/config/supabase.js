import { createClient } from '@supabase/supabase-js';
import { env, hasSupabaseConfig } from './env.js';
import { createDatabaseClient } from './database.js';

export const supabaseStorage = hasSupabaseConfig
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  : null;

export const supabaseAdmin = createDatabaseClient(supabaseStorage);

export const supabaseAuth = hasSupabaseConfig
  ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  : null;
