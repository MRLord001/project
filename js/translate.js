const SHIKIMORI_API = 'https://shikimori.one/api';
const titleCache = new Map();
const detailsCache = new Map();
const mtCache = new Map();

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

export async function localizeAnimeTitles(items) {
  if (!Array.isArray(items) || !items.length) return items;

  const missingIds = [];
  items.forEach((anime) => {
    const malId = extractMalId(anime.uid);
    if (!malId) return;
    if (titleCache.has(malId)) {
      const cachedRu = titleCache.get(malId);
      if (cachedRu) {
        anime.ruTitle = cachedRu;
        anime.title = cachedRu;
      }
    } else if (!missingIds.includes(malId)) {
      missingIds.push(malId);
    }
  });

  if (missingIds.length) {
    try {
      const res = await fetch(
        `${SHIKIMORI_API}/animes?ids=${missingIds.join(',')}&limit=${Math.min(50, missingIds.length)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const list = await res.json();
        const foundMap = new Map();
        (Array.isArray(list) ? list : []).forEach((entry) => {
          const ru = (entry.russian || '').trim();
          foundMap.set(Number(entry.id), ru);
        });

        missingIds.forEach((id) => {
          titleCache.set(id, foundMap.get(id) || '');
        });

        items.forEach((anime) => {
          const malId = extractMalId(anime.uid);
          const ru = malId ? titleCache.get(malId) : '';
          if (ru) {
            anime.ruTitle = ru;
            anime.title = ru;
          }
        });
      }
    } catch {
      // Если Shikimori временно недоступен — оставляем чистые оригинальные названия без машинного перевода
    }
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
    if (ruTitle) titleCache.set(malId, ruTitle);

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

  return (Array.isArray(list) ? list : []).map((item) => {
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
      genres: [],
      synopsis: '',
      airingInfo: null,
    };
  });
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