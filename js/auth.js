import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './config.js';

function authHeaders(token = null) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function getDisplayName(user) {
  if (!user) return 'Гость';
  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'Пользователь'
  );
}

export function signInWithGoogle() {
  if (!isSupabaseConfigured()) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }
  const redirectTo = encodeURIComponent(window.location.origin + window.location.pathname);
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`;
}

export async function handleOAuthCallback() {
  if (!isSupabaseConfigured()) return null;
  if (!window.location.hash.includes('access_token=')) return null;

  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get('access_token');
  if (!accessToken) return null;

  window.history.replaceState(null, '', window.location.pathname + window.location.search);

  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: authHeaders(accessToken),
  });

  if (!res.ok) return null;
  const user = await res.json();
  return { user, accessToken };
}

export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Ошибка входа');
  return { user: data.user, accessToken: data.access_token };
}

export async function signUpWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js');
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Ошибка регистрации');
  if (!data.access_token) {
    throw new Error('Проверьте почту для подтверждения регистрации или войдите через Google');
  }
  return { user: data.user, accessToken: data.access_token };
}

export async function signOut(accessToken) {
  if (!isSupabaseConfigured() || !accessToken) return;
  await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  }).catch(() => {});
}