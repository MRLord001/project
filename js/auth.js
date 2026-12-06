import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './config.js?v=6';

const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: 'pkce',
        storage: window.sessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getDisplayName(user) {
  if (!user) return 'Гость';
  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'Пользователь'
  );
}

export function onAuthStateChange(callback) {
  if (!supabase) return;
  supabase.auth.onAuthStateChange((event, session) => {
    callback(
      event,
      session
        ? { user: session.user, accessToken: session.access_token }
        : null
    );
  });
}

export async function signInWithGoogle() {
  if (!supabase) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }
  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function handleOAuthCallback() {
  if (!supabase) return null;

  const params = new URLSearchParams(window.location.search);
  if (params.has('error')) {
    const desc = params.get('error_description') || params.get('error');
    window.history.replaceState(null, '', window.location.pathname);
    throw new Error(`Ошибка входа Google: ${desc}`);
  }

  const { data, error } = await supabase.auth.getSession();

  if (window.location.search.includes('code=')) {
    window.history.replaceState(null, '', window.location.pathname);
  }

  if (error) throw error;
  if (!data?.session) return null;

  return {
    user: data.session.user,
    accessToken: data.session.access_token,
  };
}

export async function signInWithEmail(email, password) {
  if (!supabase) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { user: data.user, accessToken: data.session.access_token };
}

export async function signUpWithEmail(email, password) {
  if (!supabase) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  if (!data.session) {
    throw new Error('Проверьте почту для подтверждения регистрации или войдите через Google');
  }
  return { user: data.user, accessToken: data.session.access_token };
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut().catch(() => {});
}

export { supabase };
