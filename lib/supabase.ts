import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const appSecret = process.env.APP_DB_SECRET;

  if (!url) {
    throw new Error('Missing SUPABASE_URL environment variable.');
  }

  if (serviceKey) {
    cachedClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return cachedClient;
  }

  if (!anonKey || !appSecret) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY or (SUPABASE_ANON_KEY + APP_DB_SECRET).');
  }

  cachedClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        'x-stocksync-key': appSecret,
      },
    },
  });
  return cachedClient;
}
