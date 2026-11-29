export const SUPABASE_URL = 'https://maeucuceqyvanfkwcapm.supabase.co/auth/v1/callback';
export const SUPABASE_ANON_KEY = 'sb_publishable_m2BAB0hMh1W8nGXvfLxzQA_xIsjcHri';

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL.trim() && SUPABASE_ANON_KEY.trim());
}