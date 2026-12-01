import { translateGenres } from './genres.js?v=7';

const SHIKIMORI_API = 'https://shikimori.one/api';
const STORAGE_KEY = 'anitrack_ru_titles_v1';

const titleCache = new Map();
const detailsCache = new Map();
const mtCache = new Map();

try {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
  Object.entries(saved).forEach(([id, title]) => titleCache.set(Number(id), title));
} catch {}

function persistTitleCache() {
  try {
    const obj = {};
    titleCache.forEach((val, key) => {
      if (val) obj[key] = val;
    });
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

export function hasCyrillic(text) {
  return typeof text === 'string' && /[а-яёА-ЯЁ]/.test(text);
}

function extractMalId(uid) {
  if (!uid || !uid.startsWith('mal_')) return null;
  const num = Number(uid.slice(4));
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function cleanSynopsisText(text) {
  if (!text) return '';
  return text
    .replace(/\[(?:character|anime|manga|person|url)[^\]]*\](.*?)\[\/(?:character|anime|manga|person|url)\]/gi, '$1')
    .replace(/\[\/?(?:i|b|u|s|spoiler|quote|center)\]/gi, '')
    .replace(/\[\[(.*?)\]\]/g, '$1')
    .replace(/\[Written by MAL Rewrite\]/gi, '')
    .replace(/\(Source:\s*[^)]+\)/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function applyCachedTitles(items) {
  if (!Array.isArray(items)) return items;
  items.forEach((anime) => {
    const malId = extractMalId(anime.uid);
    if (malId && titleCache.has(malId)) {
      const cachedRu = titleCache.get(malId);
      if (cachedRu) {
        anime.ruTitle = cachedRu;
        anime.title = cachedRu;
      }
    }
  });
  return items;
}

// Очередь ID для объединения параллельных запросов в один пакет
let pendingIds = new Set();
let pendingResolvers = [];
let batchTimer = null;

function flushShikimoriBatch() {
  const ids = [...pendingIds];
  const resolvers = pendingResolvers;
  pendingIds = new Set();
  pendingResolvers = [];
  batchTimer = null;

  if (!ids.length) {
    resolvers.forEach((r) => r());
    return;
  }

  fetch(`${SHIKIMORI_API}/animes?ids=${ids.slice(0, 50).join(',')}&limit=50`, {
    headers: { Accept: 'application/json' },
  })
    .then((res) => (res.ok ? res.json() : []))
    .then((list) => {
      const found = new Map();
      (Array.isArray(list) ? list : []).forEach((entry) => {
        found.set(Number(entry.id), (entry.russian || '').trim());
      });
      ids.forEach((id) => {
        titleCache.set(id, found.get(id) || '');
      });
      persistTitleCache();
    })
    .catch(() => {})
    .finally(() => {
      resolvers.forEach((r) => r());
    });
}

function queueIdsFetch(ids) {
  return new Promise((resolve) => {
    ids.forEach((id) => pendingIds.add(id));
    pendingResolvers.push(resolve);
    if (!batchTimer) {
      batchTimer = setTimeout(flushShikimoriBatch, 60);
    }
  });
}

export async function localizeAnimeTitles(items) {
  if (!Array.isArray(items) || !items.length) return items;
  applyCachedTitles(items);

  const missingIds = [];
  items.forEach((anime) => {
    const malId = extractMalId(anime.uid);
    if (malId && !titleCache.has(malId) && !missingIds.includes(malId)) {
      missingIds.push(malId);
    }
  });

  if (missingIds.length) {
    await queueIdsFetch(missingIds);
    applyCachedTitles(items);

    // Обновляем уже отрисованные заголовки карточек на странице без перерисовки сетки
    items.forEach((anime) => {
      if (!anime.ruTitle) return;
      document
        .querySelectorAll(`[data-uid="${anime.uid}"] .card-title`)
        .forEach((el) => {
          if (el.textContent !== anime.ruTitle) {
            el.textContent = anime.ruTitle;
          }
        });
    });
  }

  return items;
}

export async function fetchShikimoriDetails(uid) {
  const malId = extractMalId(uid);
  if (!malId) return null;
  if (detailsCache.has(malId)) return detailsCache.get(malId);

  try {
    const res = await fetch(`${SHIKIMORI_API}/animes/${malId}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;

    const data = await res.json();
    const ruTitle = (data.russian || '').trim();
    if (ruTitle) {
      titleCache.set(malId, ruTitle);
      persistTitleCache();
    }

    const result = {
      ruTitle,
      description: cleanSynopsisText(data.description || ''),
      genres: Array.isArray(data.genres)
        ? data.genres.map((g) => g.russian || g.name).filter(Boolean)
        : [],
    };
    detailsCache.set(malId, result);
    return result;
  } catch {
    return null;
  }
}

export async function searchShikimori(query, signal) {
  const res = await fetch(
    `${SHIKIMORI_API}/animes?search=${encodeURIComponent(query)}&limit=24&censored=true`,
    { headers: { Accept: 'application/json' }, signal }
  );
  if (!res.ok) throw new Error(`Shikimori HTTP ${res.status}`);
  const list = await res.json();

  const items = (Array.isArray(list) ? list : []).map((item) => {
    const malId = Number(item.id);
    const ru = (item.russian || '').trim();
    if (ru) titleCache.set(malId, ru);

    const year = item.aired_on ? Number(item.aired_on.slice(0, 4)) : null;
    const rawImg = item.image?.original || item.image?.preview || '';
    const image = rawImg.startsWith('http') ? rawImg : rawImg ? `https://shikimori.one${rawImg}` : '';

    return {
      uid: `mal_${malId}`,
      title: ru || item.name || 'Без названия',
      ruTitle: ru || null,
      originalTitle: item.name || '',
      image,
      score: item.score && Number(item.score) > 0 ? Number(Number(item.score).toFixed(1)) : null,
      episodes: item.episodes || item.episodes_aired || null,
      format: (item.kind || 'TV').toUpperCase(),
      season: year ? `${year}` : 'Онгоинг',
      year,
      genres: translateGenres(
        Array.isArray(item.genres) ? item.genres.map((g) => g.russian || g.name) : []
      ),
      synopsis: '',
      airingInfo: null,
    };
  });

  persistTitleCache();
  return items;
}

export async function fallbackTranslateSynopsis(enText) {
  const clean = cleanSynopsisText(enText);
  if (!clean || hasCyrillic(clean)) return clean;
  if (mtCache.has(clean)) return mtCache.get(clean);

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ru&dt=t&q=${encodeURIComponent(
    clean
  )}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return clean;
    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((chunk) => chunk?.[0] || '').join('').trim()
      : clean;

    const result = translated || clean;
    mtCache.set(clean, result);
    return result;
  } catch {
    return clean;
  }
}
export async function findSynopsisByTitle(originalTitle, ruTitle = '') {
  const queries = [originalTitle, ruTitle]
    .map((q) => (q || '').trim())
    .filter((q, idx, arr) => q.length >= 2 && arr.indexOf(q) === idx);

  for (const q of queries) {
    try {
      const found = await searchShikimori(q);
      if (found?.length) {
        const details = await fetchShikimoriDetails(found[0].uid);
        if (details?.description) return details.description;
      }
    } catch {}
  }
  return '';
}