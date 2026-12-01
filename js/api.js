import * as anilist from './providers/anilist.js?v=9';
import * as jikan from './providers/jikan.js?v=9';
import { FALLBACK_ANIME } from './data/fallback.js';
import {
  applyCachedTitles,
  localizeAnimeTitles,
  searchShikimori,
  hasCyrillic,
} from './translate.js?v=9';
import { findCatalogGenre, translateGenres } from './genres.js?v=9';

const PROVIDERS = { anilist, jikan };
const cache = new Map();
const controllers = new Map();
const API_CACHE_PREFIX = 'anitrack_api_v2:';
const API_TTL_MS = 15 * 60 * 1000;

function readSessionCache(key) {
  try {
    const raw = sessionStorage.getItem(API_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > API_TTL_MS) {
      sessionStorage.removeItem(API_CACHE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(key, data) {
  try {
    sessionStorage.setItem(
      API_CACHE_PREFIX + key,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {}
}

function getNormalizedFallback(query = '', genreObj = null) {
  return FALLBACK_ANIME.map((item) => ({
    ...item,
    genres: translateGenres(item.genres),
  })).filter((item) => {
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.originalTitle.toLowerCase().includes(query.toLowerCase());
    const matchesGenre = !genreObj || item.genres.includes(genreObj.ru);
    return matchesQuery && matchesGenre;
  });
}

async function runCached(channel, key, loader, fallbackFn) {
  if (cache.has(key)) {
    const cached = cache.get(key);
    applyCachedTitles(cached.items);
    return cached;
  }

  const stored = readSessionCache(key);
  if (stored) {
    applyCachedTitles(stored.items);
    cache.set(key, stored);
    localizeAnimeTitles(stored.items);
    return stored;
  }

  if (controllers.has(channel)) {
    controllers.get(channel).abort();
  }
  const ctrl = new AbortController();
  controllers.set(channel, ctrl);

  try {
    const items = await loader(ctrl.signal);
    applyCachedTitles(items);

    const result = { items, isFallback: false };
    cache.set(key, result);
    writeSessionCache(key, result);

    // Запускаем перевод названий в фоне, не задерживая отрисовку карточек
    localizeAnimeTitles(items).then(() => {
      writeSessionCache(key, result);
    });

    return result;
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return { items: fallbackFn(), isFallback: true };
  }
}

export function getCatalog(providerName, query = '', genreValue = '') {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const cleanQuery = query.trim();
  const genreObj = findCatalogGenre(genreValue);
  const key = `${providerName}:catalog:${cleanQuery.toLowerCase()}:${genreObj?.ru || 'all'}`;

  return runCached(
    'catalog',
    key,
    async (signal) => {
      if (!cleanQuery && !genreObj) return provider.fetchTrending(signal);
      if (hasCyrillic(cleanQuery)) {
        const list = await searchShikimori(cleanQuery, signal);
        return genreObj ? list.filter((a) => a.genres.includes(genreObj.ru)) : list;
      }
      return provider.searchMedia(cleanQuery, signal, genreObj);
    },
    () => getNormalizedFallback(cleanQuery, genreObj)
  );
}

export function getSeasonSection(providerName, seasonKey) {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const year = new Date().getFullYear() - 1;
  const key = `${providerName}:season:${seasonKey}:${year}`;

  return runCached(
    'home-season',
    key,
    (signal) =>
      seasonKey === 'all'
        ? provider.fetchTrending(signal, 8).then((list) => list.slice(0, 8))
        : provider.fetchSeasonTop(seasonKey, year, signal),
    () => getNormalizedFallback().slice(0, 4)
  );
}

export function getYearSection(providerName, groupKey, startYear, endYear) {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const key = `${providerName}:years:${groupKey}`;

  return runCached(
    `home-${groupKey}`,
    key,
    (signal) => provider.fetchTopByYears(startYear, endYear, signal),
    () =>
      getNormalizedFallback().filter(
        (a) => (a.year || 2020) >= startYear && (a.year || 2020) <= endYear
      )
  );
}

export function getSchedule(providerName, dayKey) {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const key = `${providerName}:schedule:${dayKey}`;

  return runCached(
    'schedule',
    key,
    (signal) => provider.fetchScheduleByDay(dayKey, signal),
    () => getNormalizedFallback()
  );
}