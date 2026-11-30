export const GENRE_MAP = {
  Action: 'Экшен',
  Adventure: 'Приключения',
  'Avant Garde': 'Авангард',
  'Award Winning': 'С наградами',
  'Boys Love': 'Сёнэн-ай',
  Comedy: 'Комедия',
  Drama: 'Драма',
  Ecchi: 'Этти',
  Fantasy: 'Фэнтези',
  'Girls Love': 'Сёдзё-ай',
  Gourmet: 'Гурман',
  Horror: 'Ужасы',
  Isekai: 'Исекай',
  Josei: 'Дзёсей',
  'Mahou Shoujo': 'Махо-сёдзё',
  'Martial Arts': 'Боевые искусства',
  Mecha: 'Меха',
  Military: 'Военное',
  Music: 'Музыка',
  Mystery: 'Детектив',
  Parody: 'Пародия',
  Psychological: 'Психологическое',
  Racing: 'Гонки',
  Reincarnation: 'Перерождение',
  Romance: 'Романтика',
  Samurai: 'Самураи',
  School: 'Школа',
  'Sci-Fi': 'Фантастика',
  Seinen: 'Сэйнэн',
  Shoujo: 'Сёдзё',
  Shounen: 'Сёнен',
  'Slice of Life': 'Повседневность',
  Space: 'Космос',
  Sports: 'Спорт',
  'Super Power': 'Суперсила',
  Supernatural: 'Сверхъестественное',
  Suspense: 'Триллер',
  Thriller: 'Триллер',
  Vampire: 'Вампиры',
  Historical: 'Исторический',
  Demons: 'Демоны',
  Game: 'Игры',
  Harem: 'Гарем',
  'Reverse Harem': 'Реверс-гарем',
  'Time Travel': 'Путешествия во времени',
  Survival: 'Выживание',
  Mythology: 'Мифология',
  Detective: 'Детектив',
  Medical: 'Медицина',
  'Work Life': 'Работа',
  'Video Game': 'Видеоигры',
};

// Основные жанры для фильтра каталога с привязкой к AniList и Jikan (MAL ID)
const RAW_CATALOG_GENRES = [
  { ru: 'Боевые искусства', anilist: 'Action', malId: 17 },
  { ru: 'Военное', anilist: 'Action', malId: 38 },
  { ru: 'Детектив', anilist: 'Mystery', malId: 7 },
  { ru: 'Драма', anilist: 'Drama', malId: 8 },
  { ru: 'Игры', anilist: 'Game', malId: 11 },
  { ru: 'Исекай', anilist: 'Fantasy', malId: 62 },
  { ru: 'Исторический', anilist: 'Historical', malId: 13 },
  { ru: 'Комедия', anilist: 'Comedy', malId: 4 },
  { ru: 'Космос', anilist: 'Sci-Fi', malId: 29 },
  { ru: 'Махо-сёдзё', anilist: 'Mahou Shoujo', malId: 66 },
  { ru: 'Меха', anilist: 'Mecha', malId: 18 },
  { ru: 'Мифология', anilist: 'Fantasy', malId: 6 },
  { ru: 'Музыка', anilist: 'Music', malId: 19 },
  { ru: 'Повседневность', anilist: 'Slice of Life', malId: 36 },
  { ru: 'Приключения', anilist: 'Adventure', malId: 2 },
  { ru: 'Психологическое', anilist: 'Psychological', malId: 40 },
  { ru: 'Романтика', anilist: 'Romance', malId: 22 },
  { ru: 'Сверхъестественное', anilist: 'Supernatural', malId: 37 },
  { ru: 'Спорт', anilist: 'Sports', malId: 30 },
  { ru: 'Триллер', anilist: 'Thriller', malId: 41 },
  { ru: 'Ужасы', anilist: 'Horror', malId: 14 },
  { ru: 'Фантастика', anilist: 'Sci-Fi', malId: 24 },
  { ru: 'Фэнтези', anilist: 'Fantasy', malId: 10 },
  { ru: 'Школа', anilist: 'School', malId: 23 },
  { ru: 'Экшен', anilist: 'Action', malId: 1 },
  { ru: 'Этти', anilist: 'Ecchi', malId: 9 },
];

export const CATALOG_GENRES = [...RAW_CATALOG_GENRES].sort((a, b) =>
  a.ru.localeCompare(b.ru, 'ru')
);

export function translateGenre(genre) {
  if (!genre) return '';
  const clean = String(genre).trim();
  return GENRE_MAP[clean] || clean;
}

export function translateGenres(genres) {
  if (!Array.isArray(genres)) return [];
  const seen = new Set();
  return genres
    .map(translateGenre)
    .filter((g) => {
      if (!g || seen.has(g)) return false;
      seen.add(g);
      return true;
    });
}

export function findCatalogGenre(value) {
  if (!value || value === 'all') return null;
  const norm = value.trim().toLowerCase();
  return (
    CATALOG_GENRES.find(
      (g) => g.ru.toLowerCase() === norm || g.anilist.toLowerCase() === norm
    ) || null
  );
}