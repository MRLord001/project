export const SUPABASE_URL = 'https://maeucuceqyvanfkwcapm.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_m2BAB0hMh1W8nGXvfLxzQA_xIsjcHri';

export function isSupabaseConfigured() {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;
}