import { stripHtml, DAYS_ORDER, SEASON_LABELS } from '../utils.js';
import { translateGenres } from '../genres.js?v=7';

const ENDPOINT = 'https://graphql.anilist.co';

const MEDIA_FIELDS = `
  id
  idMal
  title { romaji english }
  coverImage { large extraLarge }
  averageScore
  episodes
  format
  season
  seasonYear
  genres
  description(asHtml: false)
  nextAiringEpisode { airingAt episode }
`;

function normalizeMedia(media, airingOverride = null) {
  const uid = media.idMal ? `mal_${media.idMal}` : `al_${media.id}`;
  let airingInfo = airingOverride;

  if (!airingInfo && media.nextAiringEpisode) {
    const date = new Date(media.nextAiringEpisode.airingAt * 1000);
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    airingInfo = `Эп. ${media.nextAiringEpisode.episode} • ${time}`;
  }

  const seasonWord = SEASON_LABELS[media.season] || '';
  const seasonLabel = [seasonWord, media.seasonYear].filter(Boolean).join(' ') || 'Онгоинг';

  return {
    uid,
    title: media.title?.english || media.title?.romaji || 'Без названия',
    originalTitle: media.title?.romaji || media.title?.english || '',
    image: media.coverImage?.extraLarge || media.coverImage?.large || '',
    score: media.averageScore ? Number((media.averageScore / 10).toFixed(1)) : null,
    episodes: media.episodes || null,
    format: media.format || 'TV',
    season: seasonLabel,
    year: media.seasonYear || null,
    genres: translateGenres(media.genres || []),
    synopsis: stripHtml(media.description),
    airingInfo,
  };
}

async function requestGraphQL(query, variables, signal) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal,
  });

  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data;
}

export async function fetchTrending(signal) {
  const query = `
    query ($perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await requestGraphQL(query, { perPage: 24 }, signal);
  return data.Page.media.map((item) => normalizeMedia(item));
}

export async function fetchSeasonTop(season, year, signal) {
  const query = `
    query ($season: MediaSeason, $year: Int) {
      Page(page: 1, perPage: 8) {
        media(type: ANIME, season: $season, seasonYear: $year, sort: POPULARITY_DESC, isAdult: false) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await requestGraphQL(query, { season, year }, signal);
  return data.Page.media.map((item) => normalizeMedia(item));
}

export async function fetchTopByYears(startYear, endYear, signal) {
  const query = `
    query ($start: FuzzyDateInt, $end: FuzzyDateInt) {
      Page(page: 1, perPage: 8) {
        media(type: ANIME, startDate_greater: $start, startDate_lesser: $end, sort: SCORE_DESC, isAdult: false) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await requestGraphQL(
    query,
    { start: startYear * 10000, end: (endYear + 1) * 10000 },
    signal
  );
  return data.Page.media.map((item) => normalizeMedia(item));
}

export async function searchMedia(search, signal, genreObj = null) {
  const hasSearch = Boolean(search && search.trim());
  const hasGenre = Boolean(genreObj?.anilist);

  const query = `
    query ($search: String, $genre: String, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(
          type: ANIME,
          ${hasSearch ? 'search: $search,' : ''}
          ${hasGenre ? 'genre_in: [$genre],' : ''}
          sort: ${hasSearch ? 'POPULARITY_DESC' : 'SCORE_DESC'},
          isAdult: false
        ) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;
  const data = await requestGraphQL(
    query,
    {
      search: hasSearch ? search.trim() : undefined,
      genre: hasGenre ? genreObj.anilist : undefined,
      perPage: 24,
    },
    signal
  );
  return data.Page.media.map((item) => normalizeMedia(item));
}

export async function fetchScheduleByDay(dayKey, signal) {
  const targetIndex = DAYS_ORDER.indexOf(dayKey);
  const now = new Date();
  const jsDay = now.getDay();
  const currentIndex = jsDay === 0 ? 6 : jsDay - 1;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(now.getDate() + (targetIndex - currentIndex));

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  const query = `
    query ($start: Int, $end: Int) {
      Page(page: 1, perPage: 30) {
        airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
          episode
          airingAt
          media {
            isAdult
            ${MEDIA_FIELDS}
          }
        }
      }
    }
  `;

  const data = await requestGraphQL(
    query,
    { start: Math.floor(start.getTime() / 1000), end: Math.floor(end.getTime() / 1000) },
    signal
  );

  return data.Page.airingSchedules
    .filter((entry) => entry.media && !entry.media.isAdult)
    .map((entry) => {
      const time = new Date(entry.airingAt * 1000).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return normalizeMedia(entry.media, `Эп. ${entry.episode} • ${time}`);
    });
}