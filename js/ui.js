import { CATALOG_GENRES, translateGenres } from './genres.js?v=7';
import { STATUS_LABELS } from './utils.js';

const cardTpl = document.querySelector('#card-tpl');
const libCardTpl = document.querySelector('#library-card-tpl');
const skeletonTpl = document.querySelector('#skeleton-tpl');
const toastsBox = document.querySelector('#toasts');

export function renderSkeletons(container, count = 8) {
  container.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    fragment.appendChild(skeletonTpl.content.cloneNode(true));
  }
  container.appendChild(fragment);
}

export function renderCards(container, items, { library = {}, siteRatings = {}, isFallback = false } = {}) {
  container.replaceChildren();

  if (!items.length) {
    const msg = document.createElement('div');
    msg.className = 'empty-msg';
    msg.textContent = 'Ничего не найдено. Попробуйте изменить фильтры или запрос.';
    container.appendChild(msg);
    return;
  }

  const fragment = document.createDocumentFragment();

  items.forEach((anime) => {
    const clone = cardTpl.content.cloneNode(true);
    const card = clone.querySelector('.card');
    const saved = library[anime.uid];
    const siteInfo = siteRatings[anime.uid];

    card.dataset.uid = anime.uid;

    const img = clone.querySelector('.card-img');
    img.src = anime.image;
    img.alt = anime.title;

    clone.querySelector('.card-rating').textContent = anime.score ? `★ ${Number(anime.score).toFixed(1)}` : '★ —';

    if (siteInfo?.siteScore) {
      const siteBadge = clone.querySelector('.card-site-rating');
      siteBadge.hidden = false;
      siteBadge.textContent = `Сайт: ${siteInfo.siteScore.toFixed(1)}`;
    }

    clone.querySelector('.card-title').textContent = anime.title;
    clone.querySelector('.card-meta').textContent =
      `${anime.season || anime.format} • ${anime.episodes ? `${anime.episodes} эп.` : 'онгоинг'}`;

    const tagsBox = clone.querySelector('.card-tags');
    (anime.genres || []).slice(0, 3).forEach((g) => {
      const tag = document.createElement('span');
      tag.className = 'mini-tag';
      tag.textContent = g;
      tagsBox.appendChild(tag);
    });

    if (anime.airingInfo) {
      const airing = clone.querySelector('.card-airing');
      airing.hidden = false;
      airing.textContent = anime.airingInfo;
    }

    if (saved) {
      const badge = clone.querySelector('.card-status');
      badge.hidden = false;
      badge.dataset.status = saved.status;
      badge.textContent = STATUS_LABELS[saved.status];
      const addBtn = clone.querySelector('[data-action="quick-add"]');
      addBtn.textContent = 'В списке';
      addBtn.classList.replace('btn-primary', 'btn-secondary');
    }

    fragment.appendChild(clone);
  });

  container.appendChild(fragment);
}

export function renderLibraryCards(container, items) {
  container.replaceChildren();

  if (!items.length) {
    const msg = document.createElement('div');
    msg.className = 'empty-msg';
    msg.textContent = 'В этой категории пока нет тайтлов.';
    container.appendChild(msg);
    return;
  }

  const fragment = document.createDocumentFragment();

  items.forEach((anime) => {
    const clone = libCardTpl.content.cloneNode(true);
    clone.querySelector('.card').dataset.uid = anime.uid;

    const img = clone.querySelector('.card-img');
    img.src = anime.image;
    img.alt = anime.title;

    clone.querySelector('.card-rating').textContent = anime.userScore ? `Моя: ★ ${anime.userScore}` : 'Без оценки';

    const badge = clone.querySelector('.card-status');
    badge.dataset.status = anime.status;
    badge.textContent = STATUS_LABELS[anime.status];

    clone.querySelector('.card-title').textContent = anime.title;
    clone.querySelector('.card-progress').textContent =
      `Серии: ${anime.episodesWatched} / ${anime.episodes || '?'}`;

    const pct = anime.episodes
      ? Math.min(100, Math.round((anime.episodesWatched / anime.episodes) * 100))
      : 0;
    clone.querySelector('.progress-fill').style.width = `${pct}%`;

    fragment.appendChild(clone);
  });

  container.appendChild(fragment);
}

export function fillDetailsModal(anime, saved, siteInfo) {
  const poster = document.querySelector('#modal-poster');
  poster.src = anime.image;
  poster.alt = anime.title;

  document.querySelector('#modal-title').textContent = anime.title;
  document.querySelector('#modal-orig-title').textContent = anime.originalTitle || '';
  document.querySelector('#modal-meta').textContent =
    `${anime.season || anime.format} • ${anime.episodes ? `${anime.episodes} эп.` : 'онгоинг'}`;

  document.querySelector('#modal-api-score').textContent =
    `Общая оценка: ★ ${anime.score ? Number(anime.score).toFixed(1) : '—'}`;
  document.querySelector('#modal-site-score').textContent = siteInfo?.siteScore
    ? `Оценка сайта: ♥ ${siteInfo.siteScore.toFixed(1)} (${siteInfo.siteVotes})`
    : 'Оценка сайта: пока нет оценок';

  document.querySelector('#modal-synopsis').textContent = anime.synopsis || 'Описание пока не добавлено.';

  const genresBox = document.querySelector('#modal-genres');
  genresBox.replaceChildren();
  (anime.genres || []).forEach((name) => {
    const tag = document.createElement('span');
    tag.className = 'genre-tag';
    tag.textContent = name;
    genresBox.appendChild(tag);
  });

  document.querySelector('#modal-status').value = saved?.status || '';
  document.querySelector('#modal-score').value = String(saved?.userScore || 0);
  document.querySelector('#ep-current').textContent = String(saved?.episodesWatched || 0);
  document.querySelector('#ep-total').textContent = anime.episodes ? String(anime.episodes) : '?';
  document.querySelector('#modal-remove').hidden = !saved;
}

export function renderCommentsList(comments, currentUserId) {
  document.querySelector('#comments-heading').textContent = `Комментарии (${comments.length})`;
  const list = document.querySelector('#comments-list');
  list.replaceChildren();

  if (!comments.length) {
    const empty = document.createElement('div');
    empty.className = 'muted-text';
    empty.textContent = 'Комментариев пока нет — станьте первым!';
    list.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  comments.forEach((item) => {
    const box = document.createElement('div');
    box.className = 'comment-item';

    const top = document.createElement('div');
    top.className = 'comment-top';

    const authorWrap = document.createElement('div');
    authorWrap.className = 'comment-author-wrap';

    const avatar = document.createElement('span');
    avatar.className = 'comment-avatar';
    avatar.textContent = (item.author_name || 'П').charAt(0).toUpperCase();

    const author = document.createElement('span');
    author.className = 'comment-author';
    author.textContent = item.author_name || 'Пользователь';

    const date = document.createElement('span');
    date.className = 'comment-date';
    date.textContent = new Date(item.created_at).toLocaleString('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

    authorWrap.append(avatar, author, date);
    top.appendChild(authorWrap);

    if (currentUserId && item.user_id === currentUserId) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'comment-del';
      delBtn.dataset.deleteComment = String(item.id);
      delBtn.textContent = 'Удалить';
      top.appendChild(delBtn);
    }

    const body = document.createElement('p');
    body.className = 'comment-body';
    body.textContent = item.body;

    box.append(top, body);
    fragment.appendChild(box);
  });

  list.appendChild(fragment);
}

export function showToast(text) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = text;
  toastsBox.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}