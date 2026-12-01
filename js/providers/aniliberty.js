import { stripHtml } from '../utils.js';
import { translateGenres } from '../genres.js?v=10';

const API_MIRRORS = [
  'https://aniliberty.top/api/v1',
  'https://api.aniliberty.top/api/v1',
];
const MEDIA_HOST = 'https://aniliberty.top';
const TIMEOUT_MS = 8000;

const SEASON_TO_LIBERTY = {
  WINTER: 'winter',
  SPRING: 'spring',
  SUMMER: 'summer',
  FALL: 'autumn',
  AUTUMN: 'autumn',
};

const DAY_VALUE_TO_KEY = {
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
  7: 'sunday',
};

const DAY_RU_TO_KEY = {
  понедельник: 'monday',
  вторник: 'tuesday',
  среда: 'wednesday',
  четверг: 'thursday',
  пятница: 'friday',
  суббота: 'saturday',
  воскресенье: 'sunday',
};

let genresMapCache = null;
let weekScheduleCache = null;
let weekScheduleTs = 0;

function resolvePoster(poster) {
  const raw =
    poster?.optimized?.src ||
    poster?.src ||
    poster?.optimized?.thumbnail ||
    poster?.thumbnail ||
    '';
  if (!raw) return '';
  return raw.startsWith('http') ? raw : `${MEDIA_HOST}${raw}`;
}

function normalizeRelease(item, airingOverride = null) {
  const ruTitle = (item.name?.main || '').trim();
  const enTitle = (item.name?.english || item.name?.alternative || '').trim();
  const title = ruTitle || enTitle || 'Без названия';

  const seasonDesc = item.season?.description || '';
  const seasonLabel = [seasonDesc, item.year].filter(Boolean).join(' ') || 'Онгоинг';

  const rawGenres = Array.isArray(item.genres)
    ? item.genres.map((g) => g.name).filter(Boolean)
    : [];

  let airingInfo = airingOverride;
  if (!airingInfo && item.latest_episode?.ordinal) {
    airingInfo = `Вышло эп. ${item.latest_episode.ordinal}`;
  }

  const rawScore = Number(item.average_rating || item.rating || 0);
  const score = rawScore > 0 ? Number(rawScore.toFixed(1)) : null;

  return {
    uid: `lib_${item.id}`,
    title,
    ruTitle: ruTitle || null,
    originalTitle: enTitle || ruTitle || '',
    image: resolvePoster(item.poster),
    score,
    episodes: item.episodes_total || item.latest_episode?.ordinal || null,
    format: item.type?.value || 'TV',
    season: seasonLabel,
    year: item.year || null,
    genres: translateGenres(rawGenres),
    synopsis: stripHtml(item.description || ''),
    airingInfo,
  };
}

async function requestLiberty(path, signal) {
  let lastErr = null;

  for (const base of API_MIRRORS) {
    const timeoutCtrl = new AbortController();
    const timer = setTimeout(() => timeoutCtrl.abort(), TIMEOUT_MS);
    const onAbort = () => timeoutCtrl.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await fetch(`${base}${path}`, {
        headers: { Accept: 'application/json' },
        signal: timeoutCtrl.signal,
      });
      if (!res.ok) throw new Error(`AniLiberty HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (signal?.aborted) throw err;
      lastErr = err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  throw lastErr || new Error('AniLiberty недоступен');
}

function extractList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

async function getGenreIdByRuName(ruName, signal) {
  if (!ruName) return null;

  if (!genresMapCache) {
    try {
      const list = await requestLiberty('/anime/catalog/references/genres', signal);
      const map = new Map();
      extractList(list).forEach((g) => {
        if (g?.id && g?.name) {
          map.set(g.name.trim().toLowerCase(), g.id);
        }
      });
      genresMapCache = map;
    } catch {
      return null;
    }
  }

  const norm = ruName.trim().toLowerCase();
  if (genresMapCache.has(norm)) return genresMapCache.get(norm);

  for (const [name, id] of genresMapCache.entries()) {
    if (name.includes(norm) || norm.includes(name)) return id;
  }
  return null;
}

export async function fetchTrending(signal, limit = 24) {
  const payload = await requestLiberty(`/anime/releases/latest?limit=${limit}`, signal);
  return extractList(payload).map((item) => normalizeRelease(item));
}

export async function fetchSeasonTop(season, year, signal) {
  const libertySeason = SEASON_TO_LIBERTY[String(season).toUpperCase()] || 'winter';
  const params = new URLSearchParams({
    limit: '8',
    'f[seasons]': libertySeason,
    'f[years][from_year]': String(year),
    'f[years][to_year]': String(year),
    'f[sorting]': 'RATING_DESC',
  });
  const payload = await requestLiberty(`/anime/catalog/releases?${params.toString()}`, signal);
  return extractList(payload).map((item) => normalizeRelease(item));
}

export async function fetchTopByYears(startYear, endYear, signal) {
  const params = new URLSearchParams({
    limit: '8',
    'f[years][from_year]': String(startYear),
    'f[years][to_year]': String(endYear),
    'f[sorting]': 'RATING_DESC',
  });
  const payload = await requestLiberty(`/anime/catalog/releases?${params.toString()}`, signal);
  return extractList(payload).map((item) => normalizeRelease(item));
}

export async function searchMedia(search, signal, genreObj = null) {
  const params = new URLSearchParams({ limit: '24' });

  if (search && search.trim()) {
    params.set('f[search]', search.trim());
  } else {
    params.set('f[sorting]', 'RATING_DESC');
  }

  let matchedGenreId = null;
  if (genreObj?.ru) {
    matchedGenreId = await getGenreIdByRuName(genreObj.ru, signal);
    if (matchedGenreId) {
      params.set('f[genres]', String(matchedGenreId));
    }
  }

  const payload = await requestLiberty(`/anime/catalog/releases?${params.toString()}`, signal);
  const items = extractList(payload).map((item) => normalizeRelease(item));

  if (genreObj?.ru && !matchedGenreId) {
    return items.filter((a) => a.genres.includes(genreObj.ru));
  }
  return items;
}

export async function fetchScheduleByDay(dayKey, signal) {
  if (!weekScheduleCache || Date.now() - weekScheduleTs > 10 * 60 * 1000) {
    const payload = await requestLiberty('/anime/schedule/week', signal);
    weekScheduleCache = extractList(payload);
    weekScheduleTs = Date.now();
  }

  return weekScheduleCache
    .filter((entry) => {
      const rel = entry?.release || entry;
      const dayVal = rel?.publish_day?.value;
      const dayDesc = (rel?.publish_day?.description || '').trim().toLowerCase();
      const mapped = DAY_VALUE_TO_KEY[dayVal] || DAY_RU_TO_KEY[dayDesc];
      return mapped === dayKey;
    })
    .map((entry) => {
      const rel = entry?.release || entry;
      const nextEp =
        entry?.new_release_episode_ordinal ||
        (rel?.latest_episode?.ordinal ? rel.latest_episode.ordinal + 1 : null);
      const airingInfo = nextEp ? `Ожидается эп. ${nextEp}` : rel?.publish_day?.description || null;
      return normalizeRelease(rel, airingInfo);
    });
}
export async function fetchLibertyReleaseById(uid) {
  if (!uid || !uid.startsWith('lib_')) return null;
  const id = uid.slice(4);
  if (!id) return null;
  try {
    const data = await requestLiberty(`/anime/releases/${encodeURIComponent(id)}`);
    if (!data) return null;
    return normalizeRelease(data);
  } catch {
    return null;
  }
}