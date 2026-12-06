import { CATALOG_GENRES } from './genres.js?v=12';
import { getCatalog, getSeasonSection, getYearSection, getSchedule } from './api.js?v=12';
import {
  signInWithGoogle,
  handleOAuthCallback,
  onAuthStateChange,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  getDisplayName,
} from './auth.js?v=12';
import {
  fetchSiteRatings,
  fetchUserLibrary,
  upsertUserAnime,
  deleteUserAnime,
  fetchComments,
  addComment,
  deleteComment,
} from './db.js?v=12';
import {
  renderSkeletons,
  renderCards,
  renderLibraryCards,
  fillDetailsModal,
  renderCommentsList,
  showToast,
} from './ui.js?v=12';
import { debounce, getTodayKey } from './utils.js';
import { fetchShikimoriDetails, fallbackTranslateSynopsis, localizeAnimeTitles, cleanSynopsisText, hasCyrillic } from './translate.js?v=12';

const state = {
  tab: 'home',
  provider: 'anilist',
  season: 'all',
  query: '',
  day: getTodayKey(),
  libraryFilter: 'all',
  authMode: 'login',
  user: null,
  accessToken: null,
  library: {},
  siteRatings: {},
  catalogRaw: [],
  catalogIsFallback: false,
  scheduleRaw: [],
  scheduleIsFallback: false,
  activeUid: null,
};

const registry = new Map();

const apiBadge = document.querySelector('#api-badge');
const topSearchInput = document.querySelector('#top-search-input');
const clearTopSearchBtn = document.querySelector('#clear-top-search');
const catalogSearchInput = document.querySelector('#catalog-search');
const filterGenreSelect = document.querySelector('#filter-genre');
const filterApiScoreSelect = document.querySelector('#filter-api-score');
const filterSiteScoreSelect = document.querySelector('#filter-site-score');

const authDialog = document.querySelector('#auth-dialog');
const authError = document.querySelector('#auth-error');
const detailsDialog = document.querySelector('#details-dialog');

function saveToRegistry(items) {
  items.forEach((item) => {
    const prev = registry.get(item.uid);
    registry.set(item.uid, { ...prev, ...item });
  });
}

function updateSourceBadge(isFallback) {
  if (isFallback) {
    apiBadge.textContent = 'Резерв';
    apiBadge.classList.add('fallback');
  } else {
    apiBadge.textContent = state.provider === 'anilist' ? 'AniList' : 'AniLiberty';
    apiBadge.classList.remove('fallback');
  }
}

function updateAuthUI() {
  const openBtn = document.querySelector('#open-auth-btn');
  const userPill = document.querySelector('#user-pill');
  const guestBox = document.querySelector('#guest-placeholder');
  const libWrapper = document.querySelector('#library-wrapper');
  const commentHint = document.querySelector('#comment-author-hint');

  if (state.user) {
    const name = getDisplayName(state.user);
    openBtn.hidden = true;
    userPill.hidden = false;
    document.querySelector('#user-name-label').textContent = name;
    guestBox.hidden = true;
    libWrapper.hidden = false;
    commentHint.textContent = `Вы пишете как ${name}`;
  } else {
    openBtn.hidden = false;
    userPill.hidden = true;
    guestBox.hidden = false;
    libWrapper.hidden = true;
    commentHint.textContent = 'Войдите, чтобы оставить комментарий';
  }
}

async function refreshSiteRatings() {
  state.siteRatings = await fetchSiteRatings();
}

async function loadHomeSeason() {
  const grid = document.querySelector('#home-seasons-grid');
  renderSkeletons(grid, 4);
  try {
    const { items, isFallback } = await getSeasonSection(state.provider, state.season);
    saveToRegistry(items);
    updateSourceBadge(isFallback);
    renderCards(grid, items, {
      library: state.library,
      siteRatings: state.siteRatings,
      isFallback,
    });
  } catch (err) {
    if (err.name !== 'AbortError') showToast('Ошибка загрузки сезонной подборки');
  }
}

async function loadHomeYearBlocks() {
  const recentGrid = document.querySelector('#home-recent-grid');
  const classicGrid = document.querySelector('#home-classic-grid');
  renderSkeletons(recentGrid, 4);
  renderSkeletons(classicGrid, 4);

  try {
    const [recentRes, classicRes] = await Promise.all([
      getYearSection(state.provider, 'recent', 2023, 2026),
      getYearSection(state.provider, 'classic', 2005, 2018),
    ]);
    saveToRegistry(recentRes.items);
    saveToRegistry(classicRes.items);

    renderCards(recentGrid, recentRes.items, {
      library: state.library,
      siteRatings: state.siteRatings,
      isFallback: recentRes.isFallback,
    });
    renderCards(classicGrid, classicRes.items, {
      library: state.library,
      siteRatings: state.siteRatings,
      isFallback: classicRes.isFallback,
    });
  } catch (err) {
    if (err.name !== 'AbortError') showToast('Ошибка загрузки подборок по годам');
  }
}

function updateGenreSelect(items) {
  const current = filterGenreSelect.value;
  const genres = [...new Set(items.flatMap((i) => i.genres || []))].sort();
  filterGenreSelect.replaceChildren();

  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'Все жанры';
  filterGenreSelect.appendChild(allOpt);

  genres.forEach((g) => {
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = `Жанр: ${g}`;
    filterGenreSelect.appendChild(opt);
  });

  if (genres.includes(current)) filterGenreSelect.value = current;
}

function applyCatalogFilters() {
  const genre = filterGenreSelect.value;
  const minApi = Number(filterApiScoreSelect.value);
  const minSite = Number(filterSiteScoreSelect.value);

  const filtered = state.catalogRaw.filter((anime) => {
    const okGenre = genre === 'all' || (anime.genres || []).includes(genre);
    const okApi = (anime.score || 0) >= minApi;
    const siteScore = state.siteRatings[anime.uid]?.siteScore || 0;
    const okSite = siteScore >= minSite;
    return okGenre && okApi && okSite;
  });

  document.querySelector('#catalog-counter').textContent = `Найдено тайтлов: ${filtered.length}`;
  renderCards(document.querySelector('#catalog-grid'), filtered, {
    library: state.library,
    siteRatings: state.siteRatings,
    isFallback: state.catalogIsFallback,
  });
}

async function loadCatalog() {
  const grid = document.querySelector('#catalog-grid');
  renderSkeletons(grid, 12);

  try {
    const { items, isFallback } = await getCatalog(state.provider, state.query);
    state.catalogRaw = items;
    state.catalogIsFallback = isFallback;
    saveToRegistry(items);
    updateSourceBadge(isFallback);
    updateGenreSelect(items);
    applyCatalogFilters();
  } catch (err) {
    if (err.name !== 'AbortError') showToast('Ошибка загрузки каталога');
  }
}

async function loadSchedule() {
  document.querySelectorAll('#day-filters .chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.day === state.day);
  });

  const grid = document.querySelector('#schedule-grid');
  renderSkeletons(grid, 8);

  try {
    const { items, isFallback } = await getSchedule(state.provider, state.day);
    state.scheduleRaw = items;
    state.scheduleIsFallback = isFallback;
    saveToRegistry(items);
    updateSourceBadge(isFallback);
    renderCards(grid, items, {
      library: state.library,
      siteRatings: state.siteRatings,
      isFallback,
    });
  } catch (err) {
    if (err.name !== 'AbortError') showToast('Ошибка загрузки расписания');
  }
}

function renderLibraryView() {
  const entries = Object.values(state.library);
  const totalEp = entries.reduce((sum, item) => sum + (item.episodesWatched || 0), 0);

  document.querySelector('#library-count').textContent = String(entries.length);
  document.querySelector('#library-stats').textContent =
    `Всего тайтлов: ${entries.length} • Просмотрено серий: ${totalEp}`;

  const filtered =
    state.libraryFilter === 'all'
      ? entries
      : entries.filter((item) => item.status === state.libraryFilter);

  renderLibraryCards(document.querySelector('#library-grid'), filtered);
}

function switchTab(tabName) {
  state.tab = tabName;
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-view').forEach((sec) => {
    sec.hidden = sec.dataset.view !== tabName;
  });

  if (tabName === 'catalog' && !state.catalogRaw.length) loadCatalog();
  if (tabName === 'schedule' && !state.scheduleRaw.length) loadSchedule();
  if (tabName === 'library') renderLibraryView();
}

let synopsisShowingEn = false;

async function openDetailsModal(uid) {
  const anime = registry.get(uid) || state.library[uid];
  if (!anime) return;

  state.activeUid = uid;
  synopsisShowingEn = false;
  fillDetailsModal(anime, state.library[uid], state.siteRatings[uid]);

  const synopsisEl = document.querySelector('#modal-synopsis');
  const toggleBtn = document.querySelector('#toggle-synopsis-btn');
  toggleBtn.hidden = true;

  const rawEn = cleanSynopsisText(anime.enSynopsis || (!hasCyrillic(anime.synopsis) ? anime.synopsis : ''));
  if (rawEn) anime.enSynopsis = rawEn;

  if (!anime.ruSynopsis) {
    synopsisEl.textContent = 'Загрузка описания на русском...';
  } else {
    synopsisEl.textContent = anime.ruSynopsis;
    if (anime.enSynopsis) {
      toggleBtn.hidden = false;
      toggleBtn.textContent = 'Показать оригинал (EN)';
    }
  }

  document.querySelector('#comments-heading').textContent = 'Комментарии';
  document.querySelector('#comments-list').innerHTML = '<div class="muted-text">Загрузка комментариев...</div>';
  detailsDialog.showModal();

  const [comments, shiki] = await Promise.all([
    fetchComments(uid),
    anime.ruSynopsis ? Promise.resolve(null) : fetchShikimoriDetails(uid),
  ]);

  let finalRu = anime.ruSynopsis || shiki?.description || '';
  if (!finalRu && anime.enSynopsis) {
    finalRu = await fallbackTranslateSynopsis(anime.enSynopsis);
  }

  if (shiki?.ruTitle) {
    anime.title = shiki.ruTitle;
    anime.ruTitle = shiki.ruTitle;
  }
  if (shiki?.genres?.length && !anime.genres?.length) {
    anime.genres = shiki.genres;
  }
  if (finalRu) {
    anime.ruSynopsis = finalRu;
    anime.synopsis = finalRu;
  }
  registry.set(uid, anime);

  if (state.activeUid === uid) {
    document.querySelector('#modal-title').textContent = anime.title;
    synopsisEl.textContent = anime.ruSynopsis || anime.enSynopsis || 'Описание пока не добавлено.';
    if (anime.ruSynopsis && anime.enSynopsis && anime.ruSynopsis !== anime.enSynopsis) {
      toggleBtn.hidden = false;
      toggleBtn.textContent = 'Показать оригинал (EN)';
    }
    renderCommentsList(comments, state.user?.id);
  }
}

document.querySelector('#toggle-synopsis-btn')?.addEventListener('click', () => {
  const anime = registry.get(state.activeUid);
  if (!anime) return;
  const synopsisEl = document.querySelector('#modal-synopsis');
  const toggleBtn = document.querySelector('#toggle-synopsis-btn');
  synopsisShowingEn = !synopsisShowingEn;

  if (synopsisShowingEn && anime.enSynopsis) {
    synopsisEl.textContent = anime.enSynopsis;
    toggleBtn.textContent = 'Показать русский текст';
  } else {
    synopsisEl.textContent = anime.ruSynopsis || anime.enSynopsis || '';
    toggleBtn.textContent = 'Показать оригинал (EN)';
  }
});

async function saveAnimeEntry(anime, nextEntry) {
  if (!state.user || !state.accessToken) {
    showToast('Войдите в аккаунт, чтобы сохранять список');
    authDialog.showModal();
    return;
  }

  try {
    await upsertUserAnime(state.user.id, state.accessToken, anime, nextEntry);
    state.library[anime.uid] = { ...anime, ...nextEntry };
    saveToRegistry([state.library[anime.uid]]);
    await refreshSiteRatings();
    renderLibraryView();
    if (state.tab === 'home') {
      loadHomeSeason();
      loadHomeYearBlocks();
    }
    if (state.tab === 'catalog') applyCatalogFilters();
    if (state.activeUid === anime.uid) {
      fillDetailsModal(anime, state.library[anime.uid], state.siteRatings[anime.uid]);
    }
  } catch (err) {
    showToast(err.message);
  }
}

// Навигация
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('[data-go-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.goTab));
});

document.querySelector('#logo-home').addEventListener('click', (e) => {
  e.preventDefault();
  switchTab('home');
});

// Переключение AniList / Jikan
document.querySelectorAll('.source-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.provider;
    if (next === state.provider) return;
    state.provider = next;
    document.querySelectorAll('.source-btn').forEach((b) => b.classList.toggle('active', b === btn));
    state.catalogRaw = [];
    state.scheduleRaw = [];
    loadHomeSeason();
    loadHomeYearBlocks();
    if (state.tab === 'catalog') loadCatalog();
    if (state.tab === 'schedule') loadSchedule();
  });
});

// Сезоны на Главной
document.querySelector('#season-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-season]');
  if (!chip) return;
  state.season = chip.dataset.season;
  document.querySelectorAll('#season-chips .chip').forEach((c) => c.classList.toggle('active', c === chip));
  loadHomeSeason();
});

// Поиск и фильтры Каталога
const debouncedSearch = debounce((value) => {
  state.query = value;
  loadCatalog();
}, 400);

function handleSearchInput(value, autoSwitch = false) {
  topSearchInput.value = value;
  catalogSearchInput.value = value;
  clearTopSearchBtn.hidden = !value.length;
  if (autoSwitch && value.trim() && state.tab !== 'catalog') {
    switchTab('catalog');
  }
  debouncedSearch(value);
}

document.querySelector('#search-form').addEventListener('submit', (e) => e.preventDefault());
topSearchInput.addEventListener('input', () => handleSearchInput(topSearchInput.value, true));
catalogSearchInput.addEventListener('input', () => handleSearchInput(catalogSearchInput.value, false));
clearTopSearchBtn.addEventListener('click', () => handleSearchInput('', false));

filterGenreSelect.addEventListener('change', applyCatalogFilters);
filterApiScoreSelect.addEventListener('change', applyCatalogFilters);
filterSiteScoreSelect.addEventListener('change', applyCatalogFilters);

document.querySelector('#reset-filters-btn').addEventListener('click', () => {
  filterGenreSelect.value = 'all';
  filterApiScoreSelect.value = '0';
  filterSiteScoreSelect.value = '0';
  handleSearchInput('', false);
});

// Расписание и фильтры списка
document.querySelector('#day-filters').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-day]');
  if (!chip) return;
  state.day = chip.dataset.day;
  loadSchedule();
});

document.querySelector('#status-filters').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-filter]');
  if (!chip) return;
  state.libraryFilter = chip.dataset.filter;
  document.querySelectorAll('#status-filters .chip').forEach((c) => c.classList.toggle('active', c === chip));
  renderLibraryView();
});

// Клики по карточкам
document.addEventListener('click', async (e) => {
  const card = e.target.closest('.card');
  if (!card) return;
  const uid = card.dataset.uid;
  const anime = registry.get(uid) || state.library[uid];
  if (!anime) return;

  const action = e.target.closest('[data-action]')?.dataset.action;

  if (action === 'quick-add') {
    if (!state.user) {
      showToast('Войдите в аккаунт, чтобы добавлять аниме в список');
      authDialog.showModal();
      return;
    }
    if (!state.library[uid]) {
      await saveAnimeEntry(anime, { status: 'planned', userScore: 0, episodesWatched: 0 });
      showToast('Добавлено в «В планах»');
    } else {
      openDetailsModal(uid);
    }
  } else if (action === 'inc-ep') {
    const saved = state.library[uid];
    if (!saved) return;
    const maxEp = anime.episodes || 9999;
    if (saved.episodesWatched < maxEp) {
      const nextEp = saved.episodesWatched + 1;
      const nextStatus = anime.episodes && nextEp >= anime.episodes ? 'completed' : saved.status;
      await saveAnimeEntry(anime, { ...saved, episodesWatched: nextEp, status: nextStatus });
    }
  } else {
    openDetailsModal(uid);
  }
});

// Авторизация (Google OAuth + Email)
document.querySelector('#open-auth-btn').addEventListener('click', () => authDialog.showModal());
document.querySelector('#guest-auth-btn').addEventListener('click', () => authDialog.showModal());
document.querySelector('#close-auth-btn').addEventListener('click', () => authDialog.close());
authDialog.addEventListener('click', (e) => {
  if (e.target === authDialog) authDialog.close();
});

document.querySelectorAll('.auth-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.authMode = tab.dataset.mode;
    document.querySelectorAll('.auth-tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelector('#auth-submit').textContent =
      state.authMode === 'login' ? 'Войти' : 'Создать аккаунт';
    authError.hidden = true;
  });
});

document.querySelector('#google-auth-btn').addEventListener('click', () => {
  try {
    signInWithGoogle();
  } catch (err) {
    authError.textContent = err.message;
    authError.hidden = false;
  }
});

document.querySelector('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.hidden = true;
  const fd = new FormData(e.target);
  const email = fd.get('email').toString().trim();
  const password = fd.get('password').toString();

  try {
    const session =
      state.authMode === 'login'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password);

    state.user = session.user;
    state.accessToken = session.accessToken;
    state.library = await fetchUserLibrary(state.accessToken);
    saveToRegistry(Object.values(state.library));
    updateAuthUI();
    renderLibraryView();
    authDialog.close();
    showToast(`Добро пожаловать, ${getDisplayName(state.user)}!`);
  } catch (err) {
    authError.textContent = err.message;
    authError.hidden = false;
  }
});

document.querySelector('#logout-btn').addEventListener('click', async () => {
  await signOut(state.accessToken);
  state.user = null;
  state.accessToken = null;
  state.library = {};
  updateAuthUI();
  renderLibraryView();
  showToast('Вы вышли из аккаунта');
});

// Управление трекером и комментариями в модальном окне
document.querySelector('#close-details-btn').addEventListener('click', () => detailsDialog.close());
detailsDialog.addEventListener('click', (e) => {
  if (e.target === detailsDialog) detailsDialog.close();
});

document.querySelector('#modal-status').addEventListener('change', async (e) => {
  const anime = registry.get(state.activeUid);
  if (!anime) return;

  if (!e.target.value) {
    if (!state.user || !state.accessToken) return;
    await deleteUserAnime(state.user.id, state.accessToken, anime.uid);
    delete state.library[anime.uid];
    await refreshSiteRatings();
    renderLibraryView();
    fillDetailsModal(anime, null, state.siteRatings[anime.uid]);
    showToast('Удалено из списка');
    return;
  }

  const current = state.library[anime.uid] || { userScore: 0, episodesWatched: 0 };
  await saveAnimeEntry(anime, { ...current, status: e.target.value });
});

document.querySelector('#modal-score').addEventListener('change', async (e) => {
  const anime = registry.get(state.activeUid);
  if (!anime) return;
  const current = state.library[anime.uid] || { status: 'watching', episodesWatched: 0 };
  await saveAnimeEntry(anime, { ...current, userScore: Number(e.target.value) });
});

async function stepModalEpisodes(delta) {
  const anime = registry.get(state.activeUid);
  if (!anime) return;
  const current = state.library[anime.uid] || { status: 'watching', userScore: 0, episodesWatched: 0 };
  const maxEp = anime.episodes || 9999;
  const nextEp = Math.max(0, Math.min(maxEp, current.episodesWatched + delta));
  await saveAnimeEntry(anime, { ...current, episodesWatched: nextEp });
}

document.querySelector('#ep-minus').addEventListener('click', () => stepModalEpisodes(-1));
document.querySelector('#ep-plus').addEventListener('click', () => stepModalEpisodes(1));

document.querySelector('#modal-remove').addEventListener('click', async () => {
  const anime = registry.get(state.activeUid);
  if (!anime || !state.user || !state.accessToken) return;
  await deleteUserAnime(state.user.id, state.accessToken, anime.uid);
  delete state.library[anime.uid];
  await refreshSiteRatings();
  renderLibraryView();
  fillDetailsModal(anime, null, state.siteRatings[anime.uid]);
  showToast('Удалено из списка');
});

document.querySelector('#comment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.activeUid) return;

  if (!state.user || !state.accessToken) {
    showToast('Войдите в аккаунт, чтобы оставлять комментарии');
    authDialog.showModal();
    return;
  }

  const input = document.querySelector('#comment-input');
  const text = input.value.trim();
  if (!text) return;

  try {
    await addComment(
      state.user.id,
      getDisplayName(state.user),
      state.accessToken,
      state.activeUid,
      text
    );
    input.value = '';
    const comments = await fetchComments(state.activeUid);
    renderCommentsList(comments, state.user.id);
    showToast('Комментарий опубликован');
  } catch (err) {
    showToast(err.message);
  }
});

document.querySelector('#comments-list').addEventListener('click', async (e) => {
  const delBtn = e.target.closest('[data-delete-comment]');
  if (!delBtn || !state.activeUid || !state.accessToken) return;

  try {
    await deleteComment(state.accessToken, delBtn.dataset.deleteComment);
    const comments = await fetchComments(state.activeUid);
    renderCommentsList(comments, state.user?.id);
    showToast('Комментарий удалён');
  } catch (err) {
    showToast(err.message);
  }
});

onAuthStateChange(async (event, session) => {
  if (!session) return;
  const isNewUser = state.user?.id !== session.user.id;
  state.user = session.user;
  state.accessToken = session.accessToken;
  updateAuthUI();

  if (isNewUser) {
    try {
      state.library = await fetchUserLibrary(state.accessToken);
      await localizeAnimeTitles(Object.values(state.library));
      saveToRegistry(Object.values(state.library));
      renderLibraryView();
      if (event === 'SIGNED_IN') {
        showToast(`Вход выполнен: ${getDisplayName(state.user)}`);
      }
    } catch (err) {
      showToast(err.message);
    }
  }
});

(function initRussianGenresSelect() {
  const genreSelect = document.querySelector('#genre-filter, #catalog-genre');
  if (!genreSelect) return;
  genreSelect.innerHTML = '<option value="">Все жанры</option>';
  CATALOG_GENRES.forEach((g) => {
    const opt = document.createElement('option');
    opt.value = g.ru;
    opt.textContent = g.ru;
    genreSelect.appendChild(opt);
  });
  genreSelect.addEventListener('change', () => {
    if (typeof loadCatalog === 'function') loadCatalog();
  });
})();

// Инициализация приложения
async function init() {
  let oauthSession = null;
  try {
    oauthSession = await handleOAuthCallback();
  } catch (err) {
    showToast(err.message);
  }
  if (oauthSession) {
    state.user = oauthSession.user;
    state.accessToken = oauthSession.accessToken;
    showToast(`Вход выполнен: ${getDisplayName(state.user)}`);
  }

  await refreshSiteRatings();

  if (state.user && state.accessToken) {
    try {
      state.library = await fetchUserLibrary(state.accessToken);
      saveToRegistry(Object.values(state.library));
    } catch (err) {
      showToast(err.message);
    }
  }

  updateAuthUI();
  renderLibraryView();
  loadHomeSeason();
  loadHomeYearBlocks();
}

init();