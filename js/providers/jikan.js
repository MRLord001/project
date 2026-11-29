import { stripHtml, SEASON_LABELS } from '../utils.js';

const BASE_URL = 'https://api.jikan.moe/v4';

function normalizeItem(item) {
  const year = item.year || item.aired?.prop?.from?.year || null;
  const seasonWord = item.season ? SEASON_LABELS[item.season.toUpperCase()] || '' : '';
  const seasonLabel = [seasonWord, year].filter(Boolean).join(' ') || 'Онгоинг';

  return {
    uid: `mal_${item.mal_id}`,
    title: item.title_english || item.title || 'Без названия',
    originalTitle: item.title || item.title_english || '',
    image: item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || '',
    score: item.score ? Number(Number(item.score).toFixed(1)) : null,
    episodes: item.episodes || null,
    format: item.type || 'TV',
    season: seasonLabel,
    year,
    genres: Array.isArray(item.genres) ? item.genres.map((g) => g.name) : [],
    synopsis: stripHtml(item.synopsis),
    airingInfo: item.broadcast?.time ? `${item.broadcast.time} (JST)` : null,
  };
}

async function requestRest(path, signal) {
  const res = await fetch(`${BASE_URL}${path}`, { signal });
  if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
  const json = await res.json();

  const seen = new Set();
  return (json.data || []).map(normalizeItem).filter((item) => {
    if (seen.has(item.uid)) return false;
    seen.add(item.uid);
    return true;
  });
}

export function fetchTrending(signal) {
  return requestRest('/seasons/now?limit=24&sfw=true', signal);
}

export function fetchSeasonTop(season, year, signal) {
  return requestRest(`/seasons/${year}/${season.toLowerCase()}?limit=8&sfw=true`, signal);
}

export function fetchTopByYears(startYear, endYear, signal) {
  return requestRest(
    `/anime?start_date=${startYear}-01-01&end_date=${endYear}-12-31&order_by=score&sort=desc&limit=8&sfw=true`,
    signal
  );
}

export function searchMedia(search, signal) {
  return requestRest(`/anime?q=${encodeURIComponent(search)}&limit=24&sfw=true`, signal);
}

export function fetchScheduleByDay(dayKey, signal) {
  return requestRest(`/schedules?filter=${encodeURIComponent(dayKey)}&limit=24&sfw=true`, signal);
}