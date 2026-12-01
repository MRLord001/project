import { stripHtml, SEASON_LABELS } from '../utils.js';
import { translateGenres } from '../genres.js?v=9';

const BASE_URL = 'https://api.jikan.moe/v4';
const MIN_INTERVAL_MS = 380;
const REQUEST_TIMEOUT_MS = 9000;

let queueTail = Promise.resolve();
let lastRequestTime = 0;

function abortError() {
  return new DOMException('Aborted', 'AbortError');
}

function waitWithSignal(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) return Promise.reject(abortError());

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function enqueueRequest(signal, taskFn) {
  if (signal?.aborted) return Promise.reject(abortError());

  const run = async () => {
    if (signal?.aborted) throw abortError();
    const delay = Math.max(0, lastRequestTime + MIN_INTERVAL_MS - Date.now());
    await waitWithSignal(delay, signal);
    lastRequestTime = Date.now();
    return taskFn();
  };

  const next = queueTail.then(run, run);
  queueTail = next.catch(() => {});
  return next;
}

function normalizeItem(item) {
  const year = item.year || item.aired?.prop?.from?.year || null;
  const seasonWord = item.season ? SEASON_LABELS[item.season.toUpperCase()] || '' : '';
  const seasonLabel = [seasonWord, year].filter(Boolean).join(' ') || 'Онгоинг';

  const rawGenres = [
    ...(Array.isArray(item.genres) ? item.genres.map((g) => g.name) : []),
    ...(Array.isArray(item.themes) ? item.themes.map((g) => g.name) : []),
  ];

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
    genres: translateGenres(rawGenres),
    synopsis: stripHtml(item.synopsis),
    airingInfo: item.broadcast?.time ? `${item.broadcast.time} (JST)` : null,
  };
}

async function requestRest(path, signal, attempt = 0) {
  return enqueueRequest(signal, async () => {
    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), REQUEST_TIMEOUT_MS);

    const onExternalAbort = () => timeoutCtrl.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(`${BASE_URL}${path}`, { signal: timeoutCtrl.signal });

      if (res.status === 429 && attempt < 2) {
        await waitWithSignal(1100 * (attempt + 1), signal);
        return requestRest(path, signal, attempt + 1);
      }

      if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
      const json = await res.json();

      const seen = new Set();
      return (json.data || []).map(normalizeItem).filter((item) => {
        if (seen.has(item.uid)) return false;
        seen.add(item.uid);
        return true;
      });
    } catch (err) {
      if (signal?.aborted) throw abortError();
      throw err;
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  });
}

export function fetchTrending(signal, limit = 24) {
  return requestRest(`/seasons/now?limit=${limit}&sfw=true`, signal);
}

export function fetchSeasonTop(season, year, signal) {
  return requestRest(`/seasons/${year}/${season.toLowerCase()}?limit=8&sfw=true`, signal);
}

export function fetchTopByYears(startYear, endYear, signal) {
  return requestRest(
    `/anime?start_date=${startYear}-01-01&end_date=${endYear}-12-31&min_score=7&order_by=score&sort=desc&limit=8&sfw=true`,
    signal
  );
}

export function searchMedia(search, signal, genreObj = null) {
  const params = new URLSearchParams({ limit: '24', sfw: 'true' });
  if (search && search.trim()) {
    params.set('q', search.trim());
  } else {
    params.set('order_by', 'score');
    params.set('sort', 'desc');
    params.set('min_score', '6');
  }
  if (genreObj?.malId) {
    params.set('genres', String(genreObj.malId));
  }
  return requestRest(`/anime?${params.toString()}`, signal);
}

export function fetchScheduleByDay(dayKey, signal) {
  return requestRest(
    `/schedules?filter=${encodeURIComponent(dayKey)}&kids=false&limit=20&sfw=true`,
    signal
  );
}