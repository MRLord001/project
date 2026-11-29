import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './config.js?v=5';

function restHeaders(token = null, extra = {}) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchSiteRatings() {
  if (!isSupabaseConfigured()) return {};

  const res = await fetch(`${SUPABASE_URL}/rest/v1/anime_ratings_view?select=*`, {
    headers: restHeaders(),
  });
  if (!res.ok) return {};

  const rows = await res.json();
  const map = {};
  rows.forEach((row) => {
    map[row.anime_uid] = {
      siteScore: Number(row.site_score),
      siteVotes: Number(row.site_votes),
    };
  });
  return map;
}

export async function fetchUserLibrary(accessToken) {
  if (!isSupabaseConfigured() || !accessToken) return {};

  const res = await fetch(`${SUPABASE_URL}/rest/v1/user_anime?select=*&order=updated_at.desc`, {
    headers: restHeaders(accessToken),
  });
  if (!res.ok) throw new Error('Не удалось загрузить личный список');

  const rows = await res.json();
  const map = {};
  rows.forEach((row) => {
    map[row.anime_uid] = {
      uid: row.anime_uid,
      title: row.title,
      originalTitle: row.original_title || '',
      image: row.image || '',
      format: row.format || 'TV',
      episodes: row.episodes || null,
      score: row.api_score ? Number(row.api_score) : null,
      season: row.season || '',
      year: row.year || null,
      genres: Array.isArray(row.genres) ? row.genres : [],
      status: row.status,
      userScore: Number(row.user_score || 0),
      episodesWatched: Number(row.episodes_watched || 0),
    };
  });
  return map;
}

export async function upsertUserAnime(userId, accessToken, anime, entry) {
  if (!isSupabaseConfigured() || !accessToken) return null;

  const payload = {
    user_id: userId,
    anime_uid: anime.uid,
    title: anime.title,
    original_title: anime.originalTitle || '',
    image: anime.image || '',
    format: anime.format || 'TV',
    episodes: anime.episodes || null,
    api_score: anime.score ? Number(anime.score) : null,
    season: anime.season || '',
    year: anime.year || null,
    genres: Array.isArray(anime.genres) ? anime.genres : [],
    status: entry.status,
    user_score: Number(entry.userScore || 0),
    episodes_watched: Number(entry.episodesWatched || 0),
    updated_at: new Date().toISOString(),
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/user_anime?on_conflict=user_id,anime_uid`, {
    method: 'POST',
    headers: restHeaders(accessToken, {
      Prefer: 'resolution=merge-duplicates,return=representation',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error('Не удалось сохранить изменения в облаке');
  return res.json();
}

export async function deleteUserAnime(userId, accessToken, animeUid) {
  if (!isSupabaseConfigured() || !accessToken) return;

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/user_anime?user_id=eq.${encodeURIComponent(userId)}&anime_uid=eq.${encodeURIComponent(animeUid)}`,
    {
      method: 'DELETE',
      headers: restHeaders(accessToken),
    }
  );
  if (!res.ok) throw new Error('Не удалось удалить тайтл из списка');
}

export async function fetchComments(animeUid) {
  if (!isSupabaseConfigured()) return [];

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/anime_comments?anime_uid=eq.${encodeURIComponent(animeUid)}&order=created_at.desc`,
    { headers: restHeaders() }
  );
  if (!res.ok) return [];
  return res.json();
}

export async function addComment(userId, authorName, accessToken, animeUid, body) {
  if (!isSupabaseConfigured() || !accessToken) {
    throw new Error('Войдите в аккаунт, чтобы оставлять комментарии');
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/anime_comments`, {
    method: 'POST',
    headers: restHeaders(accessToken, { Prefer: 'return=representation' }),
    body: JSON.stringify({
      user_id: userId,
      author_name: authorName,
      anime_uid: animeUid,
      body,
    }),
  });

  if (!res.ok) throw new Error('Не удалось отправить комментарий');
  const rows = await res.json();
  return rows[0];
}

export async function deleteComment(accessToken, commentId) {
  if (!isSupabaseConfigured() || !accessToken) return;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/anime_comments?id=eq.${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
    headers: restHeaders(accessToken),
  });
  if (!res.ok) throw new Error('Не удалось удалить комментарий');
}