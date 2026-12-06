import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export type ClerkGetToken = () => Promise<string | null>;

/**
 * Creates a Supabase client authenticated via Clerk's native session token (`getToken()`).
 * RLS policies evaluate `auth.jwt()->>'sub'` directly against `clerk_id` without a legacy JWT template.
 */
export function createClerkSupabaseClient(getToken: ClerkGetToken): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_KEY in environment variables.'
    );
  }

  return createClient(supabaseUrl, supabaseKey, {
    accessToken: async () => {
      const token = await getToken();
      return token ?? null;
    },
  });
}
