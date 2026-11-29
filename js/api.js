import * as anilist from './providers/anilist.js';
import * as jikan from './providers/jikan.js';
import { FALLBACK_ANIME } from './data/fallback.js';
import { localizeAnimeTitles, searchShikimori, hasCyrillic } from './translate.js';

const PROVIDERS = { anilist, jikan };
const cache = new Map();
const controllers = new Map();

function filterFallback(query) {
  if (!query) return FALLBACK_ANIME;
  const q = query.toLowerCase();
  return FALLBACK_ANIME.filter(
    (item) => item.title.toLowerCase().includes(q) || item.originalTitle.toLowerCase().includes(q)
  );
}

async function runCached(channel, key, loader, fallbackFn) {
  if (cache.has(key)) return cache.get(key);

  if (controllers.has(channel)) {
    controllers.get(channel).abort();
  }
  const ctrl = new AbortController();
  controllers.set(channel, ctrl);

  try {
    const items = await loader(ctrl.signal);
    await localizeAnimeTitles(items);
    const result = { items, isFallback: false };
    cache.set(key, result);
    return result;
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return { items: fallbackFn(), isFallback: true };
  }
}

export function getCatalog(providerName, query = '') {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const cleanQuery = query.trim();
  const key = `${providerName}:catalog:${cleanQuery.toLowerCase()}`;

  return runCached(
    'catalog',
    key,
    (signal) => {
      if (!cleanQuery) return provider.fetchTrending(signal);
      if (hasCyrillic(cleanQuery)) return searchShikimori(cleanQuery, signal);
      return provider.searchMedia(cleanQuery, signal);
    },
    () => filterFallback(cleanQuery)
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
        ? provider.fetchTrending(signal).then((list) => list.slice(0, 8))
        : provider.fetchSeasonTop(seasonKey, year, signal),
    () => FALLBACK_ANIME.slice(0, 4)
  );
}

export function getYearSection(providerName, groupKey, startYear, endYear) {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const key = `${providerName}:years:${groupKey}`;

  return runCached(
    `home-${groupKey}`,
    key,
    (signal) => provider.fetchTopByYears(startYear, endYear, signal),
    () => FALLBACK_ANIME.filter((a) => (a.year || 2020) >= startYear && (a.year || 2020) <= endYear)
  );
}

export function getSchedule(providerName, dayKey) {
  const provider = PROVIDERS[providerName] || PROVIDERS.anilist;
  const key = `${providerName}:schedule:${dayKey}`;

  return runCached(
    'schedule',
    key,
    (signal) => provider.fetchScheduleByDay(dayKey, signal),
    () => FALLBACK_ANIME
  );
}