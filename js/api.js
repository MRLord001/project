import * as anilist from './providers/anilist.js?v=12';
import * as aniliberty from './providers/aniliberty.js?v=12';
import { FALLBACK_ANIME } from './data/fallback.js';
import {
  applyCachedTitles,
  localizeAnimeTitles,
  searchShikimori,
  hasCyrillic,
} from './translate.js?v=12';
import { findCatalogGenre, translateGenres } from './genres.js?v=12';

const PROVIDERS = { anilist, aniliberty };
const cache = new Map();
const controllers = new Map();
const API_CACHE_PREFIX = 'anitrack_api_v4:';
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

function interleaveUnique(listA, listB, maxItems = 24) {
  const result = [];
  const seenTitles = new Set();
  const maxLen = Math.max(listA.length, listB.length);

  for (let i = 0; i < maxLen && result.length < maxItems; i++) {
    for (const item of [listB[i], listA[i]]) {
      if (!item) continue;
      const norm = (item.ruTitle || item.title || '').trim().toLowerCase();
      if (norm && seenTitles.has(norm)) continue;
      if (norm) seenTitles.add(norm);
      result.push(item);
      if (result.length >= maxItems) break;
    }
  }
  return result;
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
  const cleanQuery = query.trim();
  const genreObj = findCatalogGenre(genreValue);
  const key = `${providerName}:catalog:${cleanQuery.toLowerCase()}:${genreObj?.ru || 'all'}`;

  return runCached(
    'catalog',
    key,
    async (signal) => {
      if (providerName === 'merged') {
        const [alRes, libRes] = await Promise.allSettled([
          !cleanQuery && !genreObj
            ? anilist.fetchTrending(signal)
            : hasCyrillic(cleanQuery)
            ? searchShikimori(cleanQuery, signal).then((l) =>
                genreObj ? l.filter((a) => a.genres.includes(genreObj.ru)) : l
              )
            : anilist.searchMedia(cleanQuery, signal, genreObj),
          !cleanQuery && !genreObj
            ? aniliberty.fetchTrending(signal)
            : aniliberty.searchMedia(cleanQuery, signal, genreObj),
        ]);
        const alItems = alRes.status === 'fulfilled' ? alRes.value : [];
        const libItems = libRes.status === 'fulfilled' ? libRes.value : [];
        return interleaveUnique(alItems, libItems, 24);
      }

      const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
      if (!cleanQuery && !genreObj) return provider.fetchTrending(signal);
      if (providerName !== 'aniliberty' && hasCyrillic(cleanQuery)) {
        const list = await searchShikimori(cleanQuery, signal);
        return genreObj ? list.filter((a) => a.genres.includes(genreObj.ru)) : list;
      }
      return provider.searchMedia(cleanQuery, signal, genreObj);
    },
    () => getNormalizedFallback(cleanQuery, genreObj)
  );
}

export function getSeasonSection(providerName, seasonKey) {
  const year = new Date().getFullYear() - 1;
  const key = `${providerName}:season:${seasonKey}:${year}`;

  return runCached(
    'home-season',
    key,
    async (signal) => {
      if (providerName === 'merged') {
        const [alRes, libRes] = await Promise.allSettled([
          seasonKey === 'all'
            ? anilist.fetchTrending(signal)
            : anilist.fetchSeasonTop(seasonKey, year, signal),
          seasonKey === 'all'
            ? aniliberty.fetchTrending(signal, 8)
            : aniliberty.fetchSeasonTop(seasonKey, year, signal),
        ]);
        return interleaveUnique(
          alRes.status === 'fulfilled' ? alRes.value : [],
          libRes.status === 'fulfilled' ? libRes.value : [],
          8
        );
      }
      const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
      return seasonKey === 'all'
        ? provider.fetchTrending(signal, 8).then((list) => list.slice(0, 8))
        : provider.fetchSeasonTop(seasonKey, year, signal);
    },
    () => getNormalizedFallback().slice(0, 4)
  );
}

export function getYearSection(providerName, groupKey, startYear, endYear) {
  const key = `${providerName}:years:${groupKey}`;

  return runCached(
    `home-${groupKey}`,
    key,
    async (signal) => {
      if (providerName === 'merged') {
        const [alRes, libRes] = await Promise.allSettled([
          anilist.fetchTopByYears(startYear, endYear, signal),
          aniliberty.fetchTopByYears(startYear, endYear, signal),
        ]);
        return interleaveUnique(
          alRes.status === 'fulfilled' ? alRes.value : [],
          libRes.status === 'fulfilled' ? libRes.value : [],
          8
        );
      }
      const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
      return provider.fetchTopByYears(startYear, endYear, signal);
    },
    () =>
      getNormalizedFallback().filter(
        (a) => (a.year || 2020) >= startYear && (a.year || 2020) <= endYear
      )
  );
}

export function getSchedule(providerName, dayKey) {
  const key = `${providerName}:schedule:${dayKey}`;

  return runCached(
    'schedule',
    key,
    async (signal) => {
      if (providerName === 'merged') {
        const [alRes, libRes] = await Promise.allSettled([
          anilist.fetchScheduleByDay(dayKey, signal),
          aniliberty.fetchScheduleByDay(dayKey, signal),
        ]);
        return interleaveUnique(
          alRes.status === 'fulfilled' ? alRes.value : [],
          libRes.status === 'fulfilled' ? libRes.value : [],
          24
        );
      }
      const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
      return provider.fetchScheduleByDay(dayKey, signal);
    },
    () => getNormalizedFallback()
  );
}