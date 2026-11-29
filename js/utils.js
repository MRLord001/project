export const STATUS_LABELS = {
  watching: 'Смотрю',
  planned: 'В планах',
  completed: 'Просмотрено',
  dropped: 'Брошено',
};

export const SEASON_LABELS = {
  WINTER: 'Зима',
  SPRING: 'Весна',
  SUMMER: 'Лето',
  FALL: 'Осень',
};

export const DAYS_ORDER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export function getTodayKey() {
  const day = new Date().getDay();
  return day === 0 ? 'sunday' : DAYS_ORDER[day - 1];
}

export function debounce(fn, delay = 400) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function stripHtml(text) {
  if (!text) return 'Описание пока не добавлено.';
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}