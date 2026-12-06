import { clearApiCache } from './api.js';
import { fetchLibertyReleaseById } from './providers/aniliberty.js';
import { findSynopsisByTitle } from './translate.js';

const PREFS_KEY = 'anitrack_ui_prefs_v2';
const PROFILE_STORE_KEY = 'anitrack_user_profiles_v2';
const LIB_SNAP_PREFIX = 'anitrack_v2_lib_snap:';

const STATUS_OPTIONS = [
  { value: '', label: 'Не в списке' },
  { value: 'watching', label: 'Смотрю' },
  { value: 'planned', label: 'В планах' },
  { value: 'completed', label: 'Просмотрено' },
  { value: 'dropped', label: 'Брошено' },
];

const STATUS_BADGE_MAP = {
  'Смотрю': 'watching',
  'В планах': 'planned',
  'Просмотрено': 'completed',
  'Брошено': 'dropped',
};

const COVER_PRESETS = [
  { bg: 'linear-gradient(125deg, #2e1065 0%, #7c2d12 52%, #090a0f 100%)', dot: '#7c2d12' },
  { bg: 'linear-gradient(125deg, #0c4a6e 0%, #1e1b4b 55%, #090a0f 100%)', dot: '#0284c7' },
  { bg: 'linear-gradient(125deg, #064e3b 0%, #111827 60%, #090a0f 100%)', dot: '#10b981' },
  { bg: 'linear-gradient(125deg, #4c0519 0%, #1f2937 60%, #090a0f 100%)', dot: '#e11d48' },
];

function makePresetAvatar(initials, c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="200" height="200" fill="url(#g)"/>
    <text x="100" y="102" dominant-baseline="central" fill="#ffffff" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="66" font-weight="800" text-anchor="middle">${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const PRESET_AVATARS = [
  makePresetAvatar('AT', '#ff6b3d', '#31102f'),
  makePresetAvatar('GS', '#3b82f6', '#1e1b4b'),
  makePresetAvatar('MA', '#a855f7', '#0f172a'),
  makePresetAvatar('SI', '#10b981', '#064e3b'),
];

const DEMO_USERS = {
  Gojo_Satoru: {
    nick: 'Gojo_Satoru',
    id: '2088',
    online: true,
    bio: 'Смотрю все новинки сезона в день выхода. Люблю тёмное фэнтези и сёнены.',
    banner: COVER_PRESETS[1].bg,
    avatar: PRESET_AVATARS[1],
    privacy: { profile: 'all', list: 'all' },
    commentsCount: 34,
    items: [
      { title: 'Провожающая в последний путь Фрирен', status: 'completed', score: 10 },
      { title: 'Магическая битва 2', status: 'completed', score: 10 },
      { title: 'Врата Штейна', status: 'watching', score: 9 },
    ],
  },
  Mikasa_Ackerman: {
    nick: 'Mikasa_Ackerman',
    id: '3104',
    online: false,
    bio: 'Пересматриваю классику 2010-х. Список открыт только для друзей.',
    banner: COVER_PRESETS[3].bg,
    avatar: PRESET_AVATARS[2],
    privacy: { profile: 'all', list: 'friends' },
    commentsCount: 19,
    items: [
      { title: 'Провожающая в последний путь Фрирен', status: 'completed', score: 9 },
      { title: 'Врата Штейна', status: 'completed', score: 10 },
    ],
  },
  Senku_Ishigami: {
    nick: 'Senku_Ishigami',
    id: '4019',
    online: true,
    bio: 'Научная фантастика и триллеры на 10 миллиардов процентов.',
    banner: COVER_PRESETS[2].bg,
    avatar: PRESET_AVATARS[3],
    privacy: { profile: 'all', list: 'private' },
    commentsCount: 51,
    items: [{ title: 'Врата Штейна', status: 'completed', score: 10 }],
  },
};

const APPLE_GEAR_SVG = `
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>
    <circle cx="12" cy="12" r="6.2" stroke-dasharray="1.5 2.2" opacity="0.55"/>
  </svg>
`;

function loadPrefs() {
  try {
    return {
      mergedApi: false,
      compactGrid: false,
      accent: '#ff6b3d',
      accentGlow: 'rgba(255, 107, 61, 0.28)',
      privProfile: 'all',
      privList: 'all',
      privOnline: true,
      privRequests: 'all',
      ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'),
    };
  } catch {
    return {
      mergedApi: false,
      compactGrid: false,
      accent: '#ff6b3d',
      accentGlow: 'rgba(255, 107, 61, 0.28)',
      privProfile: 'all',
      privList: 'all',
      privOnline: true,
      privRequests: 'all',
    };
  }
}

function savePrefs(p) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
}

function loadSavedProfiles() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_STORE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProfileLocal(key, patch) {
  try {
    const all = loadSavedProfiles();
    all[key] = { ...(all[key] || {}), ...patch };
    localStorage.setItem(PROFILE_STORE_KEY, JSON.stringify(all));
  } catch {}
}

function showV2Toast(message) {
  let toast = document.querySelector('#v2-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'v2-toast';
    toast.className = 'v2-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2300);
}

const prefs = loadPrefs();
let profilePageActive = false;

function applyVisualPrefs() {
  document.documentElement.style.setProperty('--accent', prefs.accent);
  document.documentElement.style.setProperty('--accent-glow', prefs.accentGlow);
  document.querySelectorAll('.anime-grid, .cards-grid, .v2-anime-grid').forEach((g) => {
    g.classList.toggle('v2-compact-grid', Boolean(prefs.compactGrid));
  });
}

// =========================================================
// 1. КАСТОМНЫЕ ВЫПАДАЮЩИЕ СПИСКИ В КАТАЛОГЕ
// =========================================================
function enhanceCatalogSelects() {
  const selects = [...document.querySelectorAll('select')].filter(
    (s) => !s.closest('dialog') && !s.dataset.cselectBound
  );

  selects.forEach((select) => {
    select.dataset.cselectBound = '1';
    select.hidden = true;

    const wrap = document.createElement('div');
    wrap.className = 'v2-cselect';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'v2-cselect-trigger';
    trigger.innerHTML = `
      <span class="v2-cselect-label"></span>
      <svg class="v2-cselect-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
    `;

    const menu = document.createElement('div');
    menu.className = 'v2-cselect-menu';

    wrap.append(trigger, menu);
    select.insertAdjacentElement('afterend', wrap);

    function syncMenu() {
      const opts = [...select.options];
      const selected = opts.find((o) => o.value === select.value) || opts[0];
      const nextLabel = selected ? selected.textContent : 'Выбрать';
      const labelEl = trigger.querySelector('.v2-cselect-label');
      if (labelEl.textContent !== nextLabel) labelEl.textContent = nextLabel;

      menu.innerHTML = '';
      opts.forEach((opt) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'v2-cselect-option' + (opt.value === select.value ? ' selected' : '');
        item.innerHTML = `<span>${opt.textContent}</span>${opt.value === select.value ? '<span>✓</span>' : ''}`;
        item.addEventListener('click', () => {
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          wrap.classList.remove('open');
          syncMenu();
        });
        menu.appendChild(item);
      });
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = wrap.classList.contains('open');
      document.querySelectorAll('.v2-cselect.open').forEach((el) => el.classList.remove('open'));
      if (!wasOpen) {
        syncMenu();
        wrap.classList.add('open');
      }
    });

    new MutationObserver(syncMenu).observe(select, { childList: true });
    syncMenu();
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.v2-cselect')) {
    document.querySelectorAll('.v2-cselect.open').forEach((el) => el.classList.remove('open'));
  }
});

// =========================================================
// 2. СИНХРОНИЗАЦИЯ ДАННЫХ ПРОФИЛЯ И СПИСКА ПОЛЬЗОВАТЕЛЯ
// =========================================================
function isUserLoggedIn() {
  const header = document.querySelector('header');
  if (!header) return false;
  const logoutBtn = [...header.querySelectorAll('button, a')].find(
    (b) => /выйти/i.test(b.textContent) && !b.hidden && b.offsetParent !== null
  );
  if (logoutBtn) return true;
  const loginBtn = [...header.querySelectorAll('button, a')].find(
    (b) => /войти/i.test(b.textContent)
  );
  if (!loginBtn) return false;
  return loginBtn.hidden || loginBtn.style.display === 'none' || loginBtn.offsetParent === null;
}

function detectHeaderUserLabel() {
  const header = document.querySelector('header');
  if (!header) return '';
  const skip = /^(AniTrack|AniList|AniLiberty|Оба API|\d+)$/i;
  for (const el of header.querySelectorAll('span, div, p')) {
    if (el.children.length > 0) continue;
    if (el.closest('nav, button, a, label, #v2-header-avatar-pill, [data-provider]')) continue;
    const txt = el.textContent.trim();
    if (txt && !skip.test(txt)) {
      el.hidden = true;
      header.dataset.v2DetectedNick = txt;
      return txt;
    }
  }
  return header.dataset.v2DetectedNick || '';
}

function getProfileKey() {
  const header = document.querySelector('header');
  const emailHint = header?.querySelector('[title*="@"]')?.getAttribute('title');
  const detected = detectHeaderUserLabel();
  return emailHint || detected || 'default_user';
}

function getNumericUserId(key) {
  let hash = 1042;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 8999;
  }
  return String(1000 + hash);
}

function getEffectiveProfile() {
  const key = getProfileKey();
  const detected = detectHeaderUserLabel();
  const saved = loadSavedProfiles()[key] || {};
  return {
    key,
    id: saved.id || getNumericUserId(key),
    nick: saved.nick || detected || 'Профиль',
    bio: saved.bio || 'Смотрю онгоинги и собираю коллекцию любимых тайтлов.',
    banner: saved.banner || COVER_PRESETS[0].bg,
    avatar: saved.avatar !== undefined ? saved.avatar : '',
    friends: Array.isArray(saved.friends) ? saved.friends : ['Gojo_Satoru', 'Mikasa_Ackerman'],
    requests: Array.isArray(saved.requests) ? saved.requests : ['Senku_Ishigami'],
    activity: Array.isArray(saved.activity)
      ? saved.activity
      : [
          { text: 'Профиль AniTrack синхронизирован с облаком', time: 'Сегодня', color: '#10b981' },
        ],
  };
}

function pushProfileActivity(text, color = '#ff6b3d') {
  const prof = getEffectiveProfile();
  const next = [{ text, time: 'Только что', color }, ...prof.activity].slice(0, 8);
  saveProfileLocal(prof.key, { activity: next });
  if (profilePageActive) renderProfileDashboard();
}

function loadLibrarySnapshot() {
  const key = getProfileKey();
  try {
    return JSON.parse(localStorage.getItem(LIB_SNAP_PREFIX + key) || '{}');
  } catch {
    return {};
  }
}

function saveLibrarySnapshot(map) {
  const key = getProfileKey();
  try {
    localStorage.setItem(LIB_SNAP_PREFIX + key, JSON.stringify(map));
  } catch {}
}

function harvestLibraryFromDOM() {
  const snap = loadLibrarySnapshot();
  let changed = false;

  document.querySelectorAll('[data-uid]').forEach((card) => {
    const uid = card.dataset.uid;
    if (!uid) return;
    const raw = card.textContent || '';
    let status = '';
    for (const [label, stKey] of Object.entries(STATUS_BADGE_MAP)) {
      if (raw.includes(label)) {
        status = stKey;
        break;
      }
    }
    const inLibSection = Boolean(card.closest('[id*="library"], [data-page="library"], [data-view="library"]'));
    if (!status && !inLibSection) return;

    const title = (
      card.querySelector('.v2-card-title, h3, h4, [class*="title"]')?.textContent ||
      card.querySelector('img')?.alt ||
      snap[uid]?.title ||
      'Тайтл'
    ).trim();
    const poster = card.querySelector('img')?.src || snap[uid]?.poster || '';
    const epMatch = raw.match(/(\d+)\s*\/\s*(\d+)/);
    const episodes = epMatch ? Number(epMatch[1]) : snap[uid]?.episodes || 0;
    const userScoreMatch = raw.match(/Моя:\s*(\d+)/i);
    const score = userScoreMatch ? Number(userScoreMatch[1]) : snap[uid]?.score || 0;

    const prev = snap[uid] || {};
    const nextEntry = {
      uid,
      title,
      poster,
      status: status || prev.status || 'watching',
      episodes,
      score,
    };

    if (
      prev.status !== nextEntry.status ||
      prev.title !== nextEntry.title ||
      prev.poster !== nextEntry.poster ||
      prev.score !== nextEntry.score ||
      prev.episodes !== nextEntry.episodes
    ) {
      snap[uid] = nextEntry;
      changed = true;
    }
  });

  if (changed) saveLibrarySnapshot(snap);
  return snap;
}

// =========================================================
// 3. МОДАЛКА ИНФО ОБ АНИМЕ (.title-modal-box)
// =========================================================
function initAnimeDetailsModal() {
  const dialog = [...document.querySelectorAll('dialog')].find(
    (d) =>
      d.id !== 'v2-settings-dialog' &&
      d.id !== 'v2-friend-dialog' &&
      (d.textContent.includes('Прогресс серий') || d.querySelector('textarea'))
  );
  if (!dialog || dialog.dataset.v2ModalReady) return;
  dialog.dataset.v2ModalReady = '1';
  dialog.classList.add('v2-glass-dialog', 'tm-dialog-root');

  const closeBtn = [...dialog.querySelectorAll('button')].find(
    (b) => ['✕', '×', 'X'].includes(b.textContent.trim()) || b.className.includes('close')
  );
  const posterImg = dialog.querySelector('img');
  const titleEl = dialog.querySelector('h2, [id*="title"]');
  const origTitleEl =
    dialog.querySelector('[id*="orig"], [class*="orig"]') ||
    (titleEl?.nextElementSibling?.tagName === 'P' ? titleEl.nextElementSibling : null);

  const seasonMetaEl =
    dialog.querySelector('[id*="meta"], [class*="meta"]') ||
    [...dialog.querySelectorAll('p, span, div')].find(
      (el) =>
        el !== titleEl &&
        el !== origTitleEl &&
        !el.children.length &&
        /(эп\.|онгоинг|Зима|Весна|Лето|Осень|WINTER|SPRING|SUMMER|FALL)/i.test(el.textContent)
    );

  const apiScoreEl =
    dialog.querySelector('[id*="api-score"], [id*="global-score"], [class*="api-score"]') ||
    [...dialog.querySelectorAll('span, div, p')].find(
      (el) => !el.children.length && el.textContent.includes('Общая оценка')
    );
  const siteScoreEl =
    dialog.querySelector('[id*="site-score"], [id*="site-rating"], [class*="site-rating"]') ||
    [...dialog.querySelectorAll('span, div, p')].find(
      (el) => !el.children.length && el.textContent.includes('Оценка сайта')
    );

  const genresEl =
    dialog.querySelector('[id*="genre"], [class*="genre"]') ||
    [...dialog.querySelectorAll('div')].find(
      (el) =>
        el !== seasonMetaEl?.parentElement &&
        !el.querySelector('button, select, input, textarea, img, h2, h3') &&
        (el.id?.includes('tag') || el.className?.includes('tag') || el.className?.includes('chips'))
    );

  const synopsisEl =
    dialog.querySelector('[id*="desc"], [id*="synopsis"], [class*="desc"], [class*="synopsis"]') ||
    [...dialog.querySelectorAll('p')].find(
      (p) =>
        p !== origTitleEl &&
        p !== seasonMetaEl &&
        !p.closest('form') &&
        !p.textContent.includes('Комментариев пока нет') &&
        !p.textContent.includes('500 символов') &&
        !p.textContent.includes('Войдите')
    );

  [...dialog.querySelectorAll('p, span, div')].forEach((el) => {
    if (!el.children.length && /Войдите,\s*чтобы оставить комментарий/i.test(el.textContent.trim())) {
      el.hidden = true;
      el.style.display = 'none';
    }
  });

  const selects = [...dialog.querySelectorAll('select')];
  const statusSelect = selects.find((s) =>
    [...s.options].some((o) => o.textContent.includes('Смотрю'))
  );
  const scoreSelect = selects.find((s) =>
    [...s.options].some((o) => o.textContent.includes('Без оценки') || o.value === '10')
  );

  const epPlusBtn = [...dialog.querySelectorAll('button')].find((b) => b.textContent.trim() === '+1');
  const epRowEl = epPlusBtn?.parentElement || null;

  const textarea = dialog.querySelector('textarea');
  const commentForm = textarea?.closest('form') || textarea?.parentElement || null;
  const commentsHeading = [...dialog.querySelectorAll('h3, h4')].find((h) =>
    h.textContent.includes('Комментарии')
  );

  let commentsRoot = commentForm?.parentElement || commentsHeading?.parentElement || null;
  while (commentsRoot && commentsRoot !== dialog && commentsHeading && !commentsRoot.contains(commentsHeading)) {
    commentsRoot = commentsRoot.parentElement;
  }

  const extraCommentNodes = [];
  if (commentsRoot && commentsRoot !== dialog) {
    [...commentsRoot.children].forEach((child) => {
      if (
        child !== commentsHeading &&
        !child.contains(commentsHeading) &&
        child !== commentForm &&
        !child.contains(commentForm) &&
        !/Войдите,\s*чтобы оставить комментарий/i.test(child.textContent.trim())
      ) {
        extraCommentNodes.push(child);
      }
    });
  }

  const box = document.createElement('div');
  box.className = 'title-modal-box';

  const topBar = document.createElement('div');
  topBar.className = 'tm-top-bar';

  const sourceBadge = document.createElement('span');
  sourceBadge.className = 'tm-pill-badge';
  sourceBadge.id = 'tm-source-badge';
  sourceBadge.textContent = 'AniList';
  topBar.appendChild(sourceBadge);

  if (closeBtn) {
    closeBtn.className = 'modal-close-x';
    closeBtn.textContent = '✕';
    topBar.appendChild(closeBtn);
  }
  box.appendChild(topBar);

  const hero = document.createElement('div');
  hero.className = 'tm-hero';

  const posterBox = document.createElement('div');
  posterBox.className = 'tm-poster';
  if (posterImg) posterBox.appendChild(posterImg);
  hero.appendChild(posterBox);

  const infoCol = document.createElement('div');
  infoCol.className = 'tm-info-col';

  const titleGroup = document.createElement('div');
  if (titleEl) {
    titleEl.className = 'tm-main-title';
    titleGroup.appendChild(titleEl);
  }
  if (origTitleEl) {
    origTitleEl.className = 'tm-orig-title';
    titleGroup.appendChild(origTitleEl);
  }
  infoCol.appendChild(titleGroup);

  const metaStrip = document.createElement('div');
  metaStrip.className = 'tm-meta-strip';
  if (seasonMetaEl) {
    seasonMetaEl.className = 'tm-pill';
    metaStrip.appendChild(seasonMetaEl);
  }
  if (apiScoreEl) {
    apiScoreEl.className = 'tm-pill tm-pill-gold';
    metaStrip.appendChild(apiScoreEl);
  }
  if (siteScoreEl) {
    siteScoreEl.className = 'tm-pill tm-pill-accent';
    metaStrip.appendChild(siteScoreEl);
  }
  if (metaStrip.children.length) infoCol.appendChild(metaStrip);

  if (genresEl) {
    genresEl.className = 'tm-genres-row';
    infoCol.appendChild(genresEl);
  }

  if (synopsisEl) {
    synopsisEl.className = 'tm-synopsis-card';
    infoCol.appendChild(synopsisEl);
  }

  const trackerCard = document.createElement('div');
  trackerCard.className = 'tm-tracker-card';

  function recordModalSnapshot(reasonText, reasonColor) {
    const uid = dialog.dataset.uid || '';
    const tName = (titleEl?.textContent || '').trim();
    if (!uid || !tName) return;
    const snap = loadLibrarySnapshot();
    const curEpMatch = epRowEl?.textContent.match(/(\d+)\s*\//);
    snap[uid] = {
      uid,
      title: tName,
      poster: posterImg?.src || snap[uid]?.poster || '',
      status: statusSelect?.value || '',
      score: Number(scoreSelect?.value || 0),
      episodes: curEpMatch ? Number(curEpMatch[1]) : snap[uid]?.episodes || 0,
    };
    saveLibrarySnapshot(snap);
    if (reasonText) pushProfileActivity(reasonText, reasonColor);
  }

  let statusPillsWrap = null;
  if (statusSelect) {
    const stBlock = document.createElement('div');
    const stLbl = document.createElement('div');
    stLbl.className = 'tm-field-lbl';
    stLbl.textContent = 'Статус в списке';
    stBlock.appendChild(stLbl);

    statusSelect.hidden = true;
    stBlock.appendChild(statusSelect);

    statusPillsWrap = document.createElement('div');
    statusPillsWrap.className = 'seg-pills';
    STATUS_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-pill-btn';
      btn.dataset.setStatus = opt.value;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        statusSelect.value = opt.value;
        statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncControls();
        const tName = (titleEl?.textContent || '').trim();
        const colorMap = { watching: '#3b82f6', planned: '#a855f7', completed: '#10b981', dropped: '#ef4444' };
        recordModalSnapshot(
          opt.value ? `Добавил «${tName}» в «${opt.label}»` : `Убрал «${tName}» из списка`,
          colorMap[opt.value] || '#8b93a5'
        );
      });
      statusPillsWrap.appendChild(btn);
    });
    stBlock.appendChild(statusPillsWrap);
    trackerCard.appendChild(stBlock);
  }

  const bottomTrackerRow = document.createElement('div');
  bottomTrackerRow.className = 'tm-tracker-bottom';

  let scorePillsWrap = null;
  if (scoreSelect) {
    const scBlock = document.createElement('div');
    const scLbl = document.createElement('div');
    scLbl.className = 'tm-field-lbl';
    scLbl.textContent = 'Моя оценка';
    scBlock.appendChild(scLbl);

    scoreSelect.hidden = true;
    scBlock.appendChild(scoreSelect);

    scorePillsWrap = document.createElement('div');
    scorePillsWrap.className = 'score-grid';
    for (let i = 1; i <= 10; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'score-num-btn';
      btn.dataset.setScore = String(i);
      btn.textContent = String(i);
      btn.addEventListener('click', () => {
        const nextVal = scoreSelect.value === String(i) ? '' : String(i);
        scoreSelect.value = nextVal;
        scoreSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncControls();
        const tName = (titleEl?.textContent || '').trim();
        recordModalSnapshot(
          nextVal ? `Оценил «${tName}» на ${nextVal}/10` : '',
          '#fbbf24'
        );
      });
      scorePillsWrap.appendChild(btn);
    }
    scBlock.appendChild(scorePillsWrap);
    bottomTrackerRow.appendChild(scBlock);
  }

  let progressFill = null;
  if (epRowEl) {
    const epBlock = document.createElement('div');
    epBlock.className = 'tm-ep-block';
    const epLbl = document.createElement('div');
    epLbl.className = 'tm-field-lbl';
    epLbl.textContent = 'Прогресс серий';
    epBlock.appendChild(epLbl);

    epRowEl.classList.add('tm-ep-controls');
    epBlock.appendChild(epRowEl);

    const progBar = document.createElement('div');
    progBar.className = 'prog-bar';
    progressFill = document.createElement('div');
    progressFill.className = 'prog-fill';
    progBar.appendChild(progressFill);
    epBlock.appendChild(progBar);

    epRowEl.addEventListener('click', () => setTimeout(() => recordModalSnapshot('', ''), 40));
    bottomTrackerRow.appendChild(epBlock);
  }

  trackerCard.appendChild(bottomTrackerRow);
  infoCol.appendChild(trackerCard);
  hero.appendChild(infoCol);
  box.appendChild(hero);

  const commentsSection = document.createElement('div');
  commentsSection.className = 'tm-comments-section';
  if (commentsHeading) commentsSection.appendChild(commentsHeading);

  let guestBanner = null;
  if (commentForm && textarea) {
    guestBanner = document.createElement('div');
    guestBanner.className = 'v2-guest-banner';
    guestBanner.innerHTML = `
      <span>Войдите в аккаунт, чтобы оставлять комментарии и оценивать релизы.</span>
      <button type="button" class="v2-accent-btn">Войти</button>
    `;
    guestBanner.querySelector('button').addEventListener('click', () => {
      dialog.close?.();
      const loginBtn = [...document.querySelectorAll('header button, nav button')].find(
        (b) => /войти/i.test(b.textContent)
      );
      loginBtn?.click();
    });
    commentsSection.appendChild(guestBanner);

    commentForm.classList.add('tm-comment-composer');
    commentsSection.appendChild(commentForm);

    const submitBtn = commentForm.querySelector('button[type="submit"], button');
    const charCounterEl = [...commentForm.querySelectorAll('span, small, p')].find((el) =>
      el.textContent.includes('500')
    );

    const footerRow =
      submitBtn?.parentElement && submitBtn.parentElement !== commentForm
        ? submitBtn.parentElement
        : document.createElement('div');
    footerRow.classList.add('tm-composer-footer');
    if (footerRow.parentElement !== commentForm) {
      if (charCounterEl) footerRow.appendChild(charCounterEl);
      if (submitBtn) footerRow.appendChild(submitBtn);
      commentForm.appendChild(footerRow);
    }

    if (charCounterEl) charCounterEl.textContent = `${textarea.value.length} / 500`;
    textarea.addEventListener('input', () => {
      if (charCounterEl) charCounterEl.textContent = `${textarea.value.length} / 500`;
    });
  }

  extraCommentNodes.forEach((node) => {
    node.hidden = false;
    node.style.display = '';
    node.classList.add('tm-comments-feed');
    commentsSection.appendChild(node);
  });

  box.appendChild(commentsSection);

  [...dialog.children].forEach((ch) => {
    if (ch !== box) ch.hidden = true;
  });
  dialog.appendChild(box);

  function syncProgressBar() {
    if (!epRowEl || !progressFill) return;
    const match = epRowEl.textContent.match(/(\d+)\s*\/\s*(\d+)/);
    if (match) {
      const cur = Number(match[1]);
      const total = Number(match[2]);
      const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;
      progressFill.style.width = `${pct}%`;
    } else {
      progressFill.style.width = '0%';
    }
  }

  function syncControls() {
    const uid =
      dialog.dataset.uid ||
      document.querySelector('[data-uid].active, [data-uid]:hover')?.dataset.uid ||
      '';
    const activeProvBtn = document.querySelector('[data-provider].active');
    if (uid.startsWith('lib_') || activeProvBtn?.dataset.provider === 'aniliberty') {
      sourceBadge.textContent = 'AniLiberty';
    } else {
      sourceBadge.textContent = 'AniList';
    }

    if (statusSelect && statusPillsWrap) {
      statusPillsWrap.querySelectorAll('.seg-pill-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.setStatus === statusSelect.value);
      });
    }
    if (scoreSelect && scorePillsWrap) {
      scorePillsWrap.querySelectorAll('.score-num-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.setScore === scoreSelect.value);
      });
    }
    syncProgressBar();

    if (commentForm && guestBanner) {
      const logged = isUserLoggedIn();
      guestBanner.hidden = logged;
      commentForm.hidden = !logged;
      if (logged && textarea) textarea.disabled = false;
    }
  }

  let lastTitle = '';
  async function ensureSynopsisLoaded() {
    if (!dialog.open || !synopsisEl) return;
    const currentTitle = (titleEl?.textContent || '').trim();
    if (!currentTitle || currentTitle === lastTitle) return;
    lastTitle = currentTitle;

    const curText = synopsisEl.textContent.trim();
    if (curText && !curText.includes('Описание пока не добавлено')) return;

    const origTitle = (origTitleEl?.textContent || '').trim();
    const uid =
      dialog.dataset.uid ||
      document.querySelector('[data-uid].active, [data-uid]:hover')?.dataset.uid ||
      '';

    synopsisEl.textContent = 'Загружаем описание...';
    let desc = '';
    if (uid.startsWith('lib_')) {
      const full = await fetchLibertyReleaseById(uid);
      desc = full?.synopsis || '';
    }
    if (!desc) desc = await findSynopsisByTitle(origTitle, currentTitle);
    if ((titleEl?.textContent || '').trim() === currentTitle) {
      synopsisEl.textContent = desc || 'Описание пока не добавлено.';
    }
  }

  dialog.addEventListener('click', () => setTimeout(syncControls, 30));
  new MutationObserver(() => {
    syncControls();
    ensureSynopsisLoaded();
  }).observe(dialog, { attributes: true, attributeFilter: ['open', 'data-uid'] });

  dialog._syncControls = syncControls;
  syncControls();
}

// =========================================================
// 4. ПОЛНОЦЕННЫЙ ЛИЧНЫЙ КАБИНЕТ И ПРОФИЛЬ ДРУГА (ИЗ МАКЕТА)
// =========================================================
function renderAvatarNode(container, profile) {
  if (!container) return;
  const sig = `${profile.avatar || ''}|${profile.nick || ''}`;
  if (container.dataset.avaSig === sig) return;
  container.dataset.avaSig = sig;

  if (profile.avatar) {
    container.innerHTML = `<img src="${profile.avatar}" alt="Аватар" />`;
  } else {
    const letter = (profile.nick || 'A').trim()[0]?.toUpperCase() || 'A';
    container.textContent = letter;
  }
}

function ensureProfileView() {
  let view = document.querySelector('#v2-profile-view');
  if (view) return view;

  const mainEl = document.querySelector('main') || document.body;
  view = document.createElement('section');
  view.id = 'v2-profile-view';
  view.className = 'v2-profile-shell';
  view.hidden = true;

  view.innerHTML = `
    <div class="v2-profile-cover-card">
      <div class="v2-cover-banner" id="v2-prof-banner">
        <div class="v2-cover-picker" title="Сменить обложку профиля">
          ${COVER_PRESETS.map(
            (c, idx) => `<button type="button" class="v2-cover-dot" data-v2cover="${idx}" style="background:${c.dot};"></button>`
          ).join('')}
        </div>
      </div>

      <div class="v2-profile-identity-bar">
        <div class="v2-profile-left-id">
          <div class="v2-ava-ring">
            <div class="v2-ava-inner" id="v2-prof-avatar-big">Т</div>
            <label class="v2-ava-upload-btn" title="Загрузить свою аватарку">
              ✎
              <input type="file" id="v2-prof-ava-file" accept="image/*" hidden />
            </label>
          </div>

          <div style="padding-bottom:4px;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
              <h2 id="v2-prof-nick" style="font-size:24px; font-weight:800; margin:0;">Профиль</h2>
              <span class="v2-online-badge" id="v2-prof-online-badge">● В сети</span>
              <span class="v2-id-pill" id="v2-prof-id-tag">ID #1042</span>
            </div>
            <p id="v2-prof-bio" style="font-size:13.5px; color:#cbd2e1; margin:5px 0 0;">
              Смотрю онгоинги и собираю коллекцию любимых тайтлов.
            </p>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" class="v2-ghost-btn" id="v2-toggle-edit-profile">Редактировать профиль</button>
          <button type="button" class="v2-ghost-btn" id="v2-prof-open-privacy">Конфиденциальность</button>
          <button type="button" class="v2-ghost-btn danger" id="v2-prof-logout">Выйти</button>
        </div>
      </div>

      <div id="v2-profile-edit-drawer" class="v2-edit-drawer" hidden>
        <div style="flex:1; min-width:190px;">
          <label class="v2-edit-lbl">Никнейм</label>
          <input type="text" class="v2-input" id="v2-nick-edit-input" maxlength="24" style="width:100%;" />
        </div>
        <div style="flex:2; min-width:240px;">
          <label class="v2-edit-lbl">Статус / О себе</label>
          <input type="text" class="v2-input" id="v2-bio-edit-input" maxlength="90" style="width:100%;" />
        </div>
        <div style="display:flex; align-items:center; gap:6px;" id="v2-prof-preset-avatars"></div>
        <button type="button" class="v2-ghost-btn danger" id="v2-prof-remove-ava" style="height:38px;">Убрать аву</button>
        <button type="button" class="v2-accent-btn" id="v2-save-profile-edit" style="height:38px;">Сохранить</button>
      </div>
    </div>

    <div class="v2-profile-columns">
      <div style="display:flex; flex-direction:column; gap:20px;">
        <div class="v2-panel-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <h3 style="font-size:17px; margin:0;">Списки просмотра</h3>
            <span style="font-size:12.5px; color:#8b93a5;" id="v2-prof-privacy-hint">Профиль: Всем • Список: Всем</span>
          </div>

          <div class="v2-dist-bar" id="v2-stat-stacked-bar"></div>

          <div class="v2-dist-legend">
            <span class="v2-legend-item"><span class="v2-legend-dot" style="background:#3b82f6;"></span>Смотрю: <strong id="v2-stat-watching">0</strong></span>
            <span class="v2-legend-item"><span class="v2-legend-dot" style="background:#10b981;"></span>Просмотрено: <strong id="v2-stat-completed">0</strong></span>
            <span class="v2-legend-item"><span class="v2-legend-dot" style="background:#a855f7;"></span>В планах: <strong id="v2-stat-planned">0</strong></span>
            <span class="v2-legend-item"><span class="v2-legend-dot" style="background:#ef4444;"></span>Брошено: <strong id="v2-stat-dropped">0</strong></span>
          </div>

          <div class="v2-inline-metrics">
            <span><strong id="v2-stat-total">0</strong> тайтлов в списке</span>
            <span><strong id="v2-stat-episodes">0</strong> серий просмотрено</span>
            <span><strong id="v2-stat-avg-score">—</strong> средняя оценка</span>
          </div>
        </div>

        <div class="v2-panel-box">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="font-size:17px; margin:0;">Избранные тайтлы</h3>
            <span style="font-size:12px; color:#8b93a5;">Топ по вашим оценкам</span>
          </div>
          <div class="v2-showcase-grid" id="v2-prof-showcase-grid"></div>
        </div>

        <div class="v2-panel-box">
          <h3 style="font-size:17px; margin:0 0 12px;">Недавняя активность</h3>
          <div id="v2-prof-activity-feed" style="display:flex; flex-direction:column; gap:8px; font-size:13px;"></div>
        </div>
      </div>

      <div class="v2-panel-box">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px;">
          <h3 style="font-size:17px; margin:0;">Друзья (<span id="v2-friends-count">0</span>)</h3>
          <span style="font-size:11.5px; color:#8b93a5;">Нажмите на профиль</span>
        </div>

        <form id="v2-add-friend-form" style="display:flex; gap:6px; margin-bottom:14px;">
          <input type="text" class="v2-input" id="v2-friend-search-input" placeholder="Никнейм друга..." required style="flex:1; min-width:0;" />
          <button type="submit" class="v2-accent-btn">Добавить</button>
        </form>

        <div id="v2-friend-requests-wrap" style="margin-bottom:14px;">
          <div style="font-size:11.5px; color:var(--accent); font-weight:700; margin-bottom:8px;">ВХОДЯЩИЕ ЗАЯВКИ</div>
          <div id="v2-friend-requests-list" style="display:flex; flex-direction:column; gap:8px;"></div>
        </div>

        <div id="v2-friends-list" style="display:flex; flex-direction:column; gap:8px;"></div>
      </div>
    </div>
  `;

  mainEl.appendChild(view);

  // Обложки профиля
  view.querySelectorAll('[data-v2cover]').forEach((dot) => {
    dot.addEventListener('click', () => {
      const prof = getEffectiveProfile();
      const banner = COVER_PRESETS[Number(dot.dataset.v2cover)]?.bg || COVER_PRESETS[0].bg;
      saveProfileLocal(prof.key, { banner });
      renderProfileDashboard();
      showV2Toast('Обложка профиля обновлена');
    });
  });

  // Загрузка своей аватарки
  view.querySelector('#v2-prof-ava-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 256, 256);
        const compressed = canvas.toDataURL('image/webp', 0.85);
        const prof = getEffectiveProfile();
        saveProfileLocal(prof.key, { avatar: compressed });
        syncHeaderUserPill();
        renderProfileDashboard();
        showV2Toast('Аватар обновлён');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // Убрать аватар
  view.querySelector('#v2-prof-remove-ava').addEventListener('click', () => {
    const prof = getEffectiveProfile();
    saveProfileLocal(prof.key, { avatar: '' });
    syncHeaderUserPill();
    renderProfileDashboard();
    showV2Toast('Аватар убран');
  });

  // Выдвижная панель редактирования
  view.querySelector('#v2-toggle-edit-profile').addEventListener('click', () => {
    const dr = view.querySelector('#v2-profile-edit-drawer');
    dr.hidden = !dr.hidden;
  });

  view.querySelector('#v2-save-profile-edit').addEventListener('click', () => {
    const prof = getEffectiveProfile();
    const newNick = view.querySelector('#v2-nick-edit-input').value.trim();
    const newBio = view.querySelector('#v2-bio-edit-input').value.trim();
    saveProfileLocal(prof.key, {
      nick: newNick || prof.nick,
      bio: newBio || prof.bio,
    });
    view.querySelector('#v2-profile-edit-drawer').hidden = true;
    syncHeaderUserPill();
    renderProfileDashboard();
    showV2Toast('Профиль сохранён');
  });

  // Кнопка Конфиденциальность
  view.querySelector('#v2-prof-open-privacy').addEventListener('click', () => {
    openSettingsModal('privacy');
  });

  // Выход из аккаунта
  view.querySelector('#v2-prof-logout').addEventListener('click', () => {
    closeProfilePage();
    const logoutBtn = [...document.querySelectorAll('header button, header a')].find(
      (b) => /выйти/i.test(b.textContent)
    );
    logoutBtn?.click();
  });

  // Добавление друга
  view.querySelector('#v2-add-friend-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = view.querySelector('#v2-friend-search-input');
    const nick = inp.value.trim();
    if (!nick) return;
    if (!DEMO_USERS[nick]) {
      DEMO_USERS[nick] = {
        nick,
        id: String(Math.floor(1000 + Math.random() * 8999)),
        online: true,
        bio: 'Участник сообщества AniTrack.',
        banner: COVER_PRESETS[1].bg,
        avatar: PRESET_AVATARS[1],
        privacy: { profile: 'all', list: 'all' },
        commentsCount: 4,
        items: [{ title: 'Провожающая в последний путь Фрирен', status: 'watching', score: 9 }],
      };
    }
    const prof = getEffectiveProfile();
    if (!prof.friends.includes(nick)) {
      saveProfileLocal(prof.key, { friends: [nick, ...prof.friends] });
    }
    inp.value = '';
    renderProfileDashboard();
    showV2Toast(`${nick} добавлен в друзья`);
  });

  return view;
}

function renderProfileDashboard() {
  const view = ensureProfileView();
  const prof = getEffectiveProfile();
  const snap = harvestLibraryFromDOM();

  view.querySelector('#v2-prof-banner').style.background = prof.banner;
  renderAvatarNode(view.querySelector('#v2-prof-avatar-big'), prof);
  view.querySelector('#v2-prof-nick').textContent = prof.nick;
  view.querySelector('#v2-prof-id-tag').textContent = `ID #${prof.id}`;
  view.querySelector('#v2-prof-bio').textContent = prof.bio;
  view.querySelector('#v2-nick-edit-input').value = prof.nick;
  view.querySelector('#v2-bio-edit-input').value = prof.bio;

  const onlineBadge = view.querySelector('#v2-prof-online-badge');
  onlineBadge.textContent = prefs.privOnline ? '● В сети' : '○ Статус скрыт';
  onlineBadge.classList.toggle('hidden-status', !prefs.privOnline);

  const privMap = { all: 'Всем', friends: 'Только друзьям', private: 'Только мне' };
  view.querySelector('#v2-prof-privacy-hint').textContent =
    `Профиль: ${privMap[prefs.privProfile] || 'Всем'} • Список: ${privMap[prefs.privList] || 'Всем'}`;

  // Пресеты аватарок в панели редактирования
  const presetsWrap = view.querySelector('#v2-prof-preset-avatars');
  presetsWrap.innerHTML = PRESET_AVATARS.map(
    (src, idx) =>
      `<button type="button" data-prof-preava="${idx}" class="v2-mini-preset-btn" title="Выбрать аватар"><img src="${src}" alt="" /></button>`
  ).join('');
  presetsWrap.querySelectorAll('[data-prof-preava]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = PRESET_AVATARS[Number(btn.dataset.profPreava)];
      saveProfileLocal(prof.key, { avatar: src });
      syncHeaderUserPill();
      renderProfileDashboard();
      showV2Toast('Аватар установлен');
    });
  });

  // Подсчёт статистики из реального списка пользователя
  let watching = 0,
    completed = 0,
    planned = 0,
    dropped = 0,
    totalEp = 0,
    scoreSum = 0,
    scoreCnt = 0;

  const entries = Object.values(snap).filter((x) => x.status);
  entries.forEach((item) => {
    totalEp += item.episodes || 0;
    if (item.score > 0) {
      scoreSum += item.score;
      scoreCnt++;
    }
    if (item.status === 'watching') watching++;
    else if (item.status === 'completed') completed++;
    else if (item.status === 'planned') planned++;
    else if (item.status === 'dropped') dropped++;
  });

  const navBadgeCount = Number(document.querySelector('header nav span')?.textContent || 0);
  const totalTracked = Math.max(watching + completed + planned + dropped, navBadgeCount);

  view.querySelector('#v2-stat-watching').textContent = watching;
  view.querySelector('#v2-stat-completed').textContent = completed;
  view.querySelector('#v2-stat-planned').textContent = planned;
  view.querySelector('#v2-stat-dropped').textContent = dropped;
  view.querySelector('#v2-stat-total').textContent = totalTracked;
  view.querySelector('#v2-stat-episodes').textContent = totalEp;
  view.querySelector('#v2-stat-avg-score').textContent = scoreCnt ? (scoreSum / scoreCnt).toFixed(1) : '—';

  const sum = Math.max(1, watching + completed + planned + dropped);
  view.querySelector('#v2-stat-stacked-bar').innerHTML = `
    <div class="v2-dist-seg" style="width:${(watching / sum) * 100}%; background:#3b82f6;" title="Смотрю"></div>
    <div class="v2-dist-seg" style="width:${(completed / sum) * 100}%; background:#10b981;" title="Просмотрено"></div>
    <div class="v2-dist-seg" style="width:${(planned / sum) * 100}%; background:#a855f7;" title="В планах"></div>
    <div class="v2-dist-seg" style="width:${(dropped / sum) * 100}%; background:#ef4444;" title="Брошено"></div>
  `;

  // Витрина избранных тайтлов
  const favEntries = [...entries]
    .filter((x) => x.poster)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, 4);

  const showcaseEl = view.querySelector('#v2-prof-showcase-grid');
  showcaseEl.innerHTML = favEntries.length
    ? favEntries
        .map(
          (item) => `
          <div class="v2-showcase-item" data-prof-open-uid="${item.uid}" title="${item.title}">
            <img src="${item.poster}" alt="${item.title}" />
            ${item.score ? `<span class="v2-showcase-score">★ ${item.score}</span>` : ''}
          </div>
        `
        )
        .join('')
    : `<p style="font-size:13px; color:#8b93a5; grid-column:span 4; margin:6px 0;">Добавляйте и оценивайте тайтлы в каталоге, чтобы они появились на витрине.</p>`;

  showcaseEl.querySelectorAll('[data-prof-open-uid]').forEach((card) => {
    card.addEventListener('click', () => {
      const target = document.querySelector(`[data-uid="${card.dataset.profOpenUid}"]`);
      if (target) target.click();
    });
  });

  // Лента активности
  view.querySelector('#v2-prof-activity-feed').innerHTML = prof.activity
    .slice(0, 5)
    .map(
      (act) => `
      <div class="v2-activity-row">
        <span style="display:flex; align-items:center; gap:8px;">
          <span style="width:7px; height:7px; border-radius:50%; background:${act.color}; flex-shrink:0;"></span>
          <span>${act.text}</span>
        </span>
        <span style="font-size:11.5px; color:#8b93a5; white-space:nowrap;">${act.time}</span>
      </div>
    `
    )
    .join('');

  // Заявки в друзья
  const reqWrap = view.querySelector('#v2-friend-requests-wrap');
  reqWrap.hidden = prof.requests.length === 0;
  view.querySelector('#v2-friend-requests-list').innerHTML = prof.requests
    .map((nick) => {
      const u = DEMO_USERS[nick] || { nick, avatar: PRESET_AVATARS[3] };
      return `
        <div class="v2-friend-card">
          <div class="v2-friend-clickable" data-v2-view-friend="${u.nick}">
            <span class="v2-mini-ava"><img src="${u.avatar}" alt="" /></span>
            <div>
              <div style="font-size:13.5px; font-weight:600;">${u.nick}</div>
              <div style="font-size:11.5px; color:#8b93a5;">Входящая заявка</div>
            </div>
          </div>
          <div style="display:flex; gap:5px;">
            <button type="button" class="v2-accent-btn" style="padding:5px 9px; font-size:12px;" data-v2-acc-req="${u.nick}">✓</button>
            <button type="button" class="v2-ghost-btn" style="padding:5px 9px; font-size:12px;" data-v2-dec-req="${u.nick}">✕</button>
          </div>
        </div>
      `;
    })
    .join('');

  // Список друзей
  view.querySelector('#v2-friends-count').textContent = prof.friends.length;
  view.querySelector('#v2-friends-list').innerHTML = prof.friends.length
    ? prof.friends
        .map((nick) => {
          const u = DEMO_USERS[nick] || { nick, online: true, avatar: PRESET_AVATARS[1], items: [] };
          const watchedCnt = (u.items || []).filter((x) => x.status === 'completed').length;
          return `
            <div class="v2-friend-card">
              <div class="v2-friend-clickable" data-v2-view-friend="${u.nick}">
                <span class="v2-mini-ava"><img src="${u.avatar}" alt="" /></span>
                <div>
                  <div style="font-size:13.5px; font-weight:600; display:flex; align-items:center; gap:6px;">
                    <span>${u.nick}</span>
                    ${u.online ? '<span style="width:7px; height:7px; border-radius:50%; background:#10b981;"></span>' : ''}
                  </div>
                  <div style="font-size:11.5px; color:#8b93a5;">Просмотрено: ${watchedCnt} • Открыть профиль →</div>
                </div>
              </div>
            </div>
          `;
        })
        .join('')
    : `<p style="font-size:13px; color:#8b93a5;">Список друзей пуст.</p>`;

  view.querySelectorAll('[data-v2-acc-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nick = btn.dataset.v2AccReq;
      const cur = getEffectiveProfile();
      saveProfileLocal(cur.key, {
        requests: cur.requests.filter((n) => n !== nick),
        friends: cur.friends.includes(nick) ? cur.friends : [nick, ...cur.friends],
      });
      renderProfileDashboard();
      showV2Toast(`${nick} добавлен в друзья`);
    });
  });

  view.querySelectorAll('[data-v2-dec-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nick = btn.dataset.v2DecReq;
      const cur = getEffectiveProfile();
      saveProfileLocal(cur.key, { requests: cur.requests.filter((n) => n !== nick) });
      renderProfileDashboard();
    });
  });

  view.querySelectorAll('[data-v2-view-friend]').forEach((el) => {
    el.addEventListener('click', () => openFriendModal(el.dataset.v2ViewFriend));
  });
}

function openProfilePage(openEditDrawer = false) {
  const mainEl = document.querySelector('main');
  if (!mainEl) return;
  const view = ensureProfileView();
  profilePageActive = true;

  [...mainEl.children].forEach((child) => {
    if (child !== view) {
      if (!child.hidden) child.dataset.v2PrevVisible = '1';
      child.hidden = true;
    }
  });
  view.hidden = false;

  document.querySelectorAll('header nav button').forEach((b) => b.classList.remove('active'));
  document.querySelector('#v2-header-avatar-pill')?.classList.add('active');

  renderProfileDashboard();
  if (openEditDrawer) {
    view.querySelector('#v2-profile-edit-drawer').hidden = false;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeProfilePage() {
  if (!profilePageActive) return;
  profilePageActive = false;
  const mainEl = document.querySelector('main');
  const view = document.querySelector('#v2-profile-view');
  if (view) view.hidden = true;
  document.querySelector('#v2-header-avatar-pill')?.classList.remove('active');

  if (mainEl) {
    [...mainEl.children].forEach((child) => {
      if (child !== view && child.dataset.v2PrevVisible === '1') {
        child.hidden = false;
        delete child.dataset.v2PrevVisible;
      }
    });
  }
}

// =========================================================
// 5. МОДАЛКА ПРОФИЛЯ ДРУГА
// =========================================================
function openFriendModal(nick) {
  let dlg = document.querySelector('#v2-friend-dialog');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'v2-friend-dialog';
    dlg.className = 'v2-glass-dialog v2-friend-dialog';
    dlg.innerHTML = `
      <div>
        <div id="v2-fd-banner" style="height:125px; position:relative;">
          <button type="button" class="modal-close-x" data-v2close="v2-friend-dialog" style="position:absolute; top:14px; right:14px; background:rgba(0,0,0,0.6);">✕</button>
        </div>
        <div style="padding:0 24px 24px;">
          <div style="display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:14px; margin-top:-42px; position:relative;">
            <div style="display:flex; align-items:flex-end; gap:14px;">
              <div class="v2-ava-ring" style="width:84px; height:84px; border-radius:22px;">
                <div class="v2-ava-inner" id="v2-fd-avatar" style="border-radius:19px;">G</div>
              </div>
              <div style="padding-bottom:2px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <h2 id="v2-fd-nick" style="font-size:20px; margin:0;">User</h2>
                  <span class="v2-online-badge" id="v2-fd-online">● В сети</span>
                </div>
                <p id="v2-fd-bio" style="font-size:13px; color:#8b93a5; margin:3px 0 0;"></p>
              </div>
            </div>
            <button type="button" class="v2-accent-btn" id="v2-fd-action-btn">В друзьях</button>
          </div>
          <div id="v2-fd-body" style="margin-top:18px; display:flex; flex-direction:column; gap:14px;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);
  }

  const u = DEMO_USERS[nick] || {
    nick,
    online: true,
    bio: 'Участник сообщества AniTrack.',
    banner: COVER_PRESETS[1].bg,
    avatar: PRESET_AVATARS[1],
    privacy: { profile: 'all', list: 'all' },
    commentsCount: 5,
    items: [],
  };

  const prof = getEffectiveProfile();
  const isFriend = prof.friends.includes(u.nick);

  dlg.querySelector('#v2-fd-banner').style.background = u.banner;
  dlg.querySelector('#v2-fd-avatar').innerHTML = `<img src="${u.avatar}" alt="" />`;
  dlg.querySelector('#v2-fd-nick').textContent = u.nick;
  dlg.querySelector('#v2-fd-bio').textContent = u.bio;

  const onEl = dlg.querySelector('#v2-fd-online');
  onEl.textContent = u.online ? '● В сети' : '○ Не в сети';
  onEl.classList.toggle('hidden-status', !u.online);

  const actBtn = dlg.querySelector('#v2-fd-action-btn');
  actBtn.textContent = isFriend ? 'Удалить из друзей' : '+ Добавить в друзья';
  actBtn.className = isFriend ? 'v2-ghost-btn' : 'v2-accent-btn';
  actBtn.onclick = () => {
    const cur = getEffectiveProfile();
    const nextFriends = isFriend
      ? cur.friends.filter((f) => f !== u.nick)
      : [u.nick, ...cur.friends];
    saveProfileLocal(cur.key, { friends: nextFriends });
    renderProfileDashboard();
    openFriendModal(u.nick);
    showV2Toast(isFriend ? `${u.nick} удалён из друзей` : `${u.nick} добавлен в друзья`);
  };

  const body = dlg.querySelector('#v2-fd-body');
  const canSeeList = u.privacy.list === 'all' || (u.privacy.list === 'friends' && isFriend);
  if (!canSeeList) {
    body.innerHTML = `
      <div style="padding:18px; border-radius:16px; background:rgba(255,255,255,0.03); border:1px dashed rgba(255,255,255,0.18); text-align:center; color:#8b93a5; font-size:13.5px;">
        🔒 Пользователь ограничил доступ к своему списку просмотра в настройках конфиденциальности.
      </div>
    `;
  } else {
    const stNames = { watching: 'Смотрю', completed: 'Просмотрено', planned: 'В планах', dropped: 'Брошено' };
    body.innerHTML = `
      <div style="font-size:13px; font-weight:700;">Список тайтлов (${u.items.length})</div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${u.items
          .map(
            (it) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.09); font-size:13px;">
            <span>${it.title}</span>
            <span style="display:flex; align-items:center; gap:8px;">
              <span class="v2-id-pill">${stNames[it.status] || ''}</span>
              ${it.score ? `<strong style="color:#fbbf24;">★ ${it.score}</strong>` : ''}
            </span>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  if (!dlg.open) dlg.showModal();
}

// =========================================================
// 6. МОДАЛКА НАСТРОЕК И КОНФИДЕНЦИАЛЬНОСТИ
// =========================================================
function createSettingsModal() {
  if (document.querySelector('#v2-settings-dialog')) return;

  const dlg = document.createElement('dialog');
  dlg.id = 'v2-settings-dialog';
  dlg.className = 'v2-glass-dialog v2-settings-dialog';
  dlg.innerHTML = `
    <div class="v2-dialog-pad">
      <div class="v2-dialog-head">
        <h3>Настройки и конфиденциальность</h3>
        <button type="button" class="modal-close-x" data-v2close="v2-settings-dialog">✕</button>
      </div>

      <div class="v2-group-label">Источники и каталог</div>
      <div class="v2-apple-group">
        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Объединённый каталог (AniList + AniLiberty)</div>
            <div class="v2-row-sub">Показывать релизы из обоих API в одной ленте</div>
          </div>
          <button type="button" class="v2-ios-switch" id="v2-sw-merged"></button>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Активный источник</div>
            <div class="v2-row-sub">Когда объединённый режим выключен</div>
          </div>
          <div class="v2-seg-pill">
            <button type="button" class="v2-seg-opt" data-v2prov="anilist">AniList</button>
            <button type="button" class="v2-seg-opt" data-v2prov="aniliberty">AniLiberty</button>
          </div>
        </div>
      </div>

      <div class="v2-group-label" id="v2-settings-privacy-anchor">Конфиденциальность профиля</div>
      <div class="v2-apple-group">
        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Кто видит мой профиль и статистику</div>
          </div>
          <div class="v2-seg-pill">
            <button type="button" class="v2-seg-opt" data-v2privprof="all">Все</button>
            <button type="button" class="v2-seg-opt" data-v2privprof="friends">Друзья</button>
            <button type="button" class="v2-seg-opt" data-v2privprof="private">Только я</button>
          </div>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Доступ к моему списку аниме</div>
          </div>
          <div class="v2-seg-pill">
            <button type="button" class="v2-seg-opt" data-v2privlist="all">Все</button>
            <button type="button" class="v2-seg-opt" data-v2privlist="friends">Друзья</button>
            <button type="button" class="v2-seg-opt" data-v2privlist="private">Скрыт</button>
          </div>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Показывать статус «В сети»</div>
          </div>
          <button type="button" class="v2-ios-switch" id="v2-sw-priv-online"></button>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Заявки в друзья</div>
          </div>
          <div class="v2-seg-pill">
            <button type="button" class="v2-seg-opt" data-v2privreq="all">От всех</button>
            <button type="button" class="v2-seg-opt" data-v2privreq="none">Запретить</button>
          </div>
        </div>
      </div>

      <div class="v2-group-label">Оформление и профиль</div>
      <div class="v2-apple-group">
        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Компактная сетка карточек</div>
          </div>
          <button type="button" class="v2-ios-switch" id="v2-sw-compact"></button>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Акцентный цвет</div>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="v2-swatch" data-color="#ff6b3d" data-glow="rgba(255,107,61,0.28)" style="background:#ff6b3d;"></button>
            <button type="button" class="v2-swatch" data-color="#38bdf8" data-glow="rgba(56,189,248,0.28)" style="background:#38bdf8;"></button>
            <button type="button" class="v2-swatch" data-color="#a855f7" data-glow="rgba(168,85,247,0.28)" style="background:#a855f7;"></button>
            <button type="button" class="v2-swatch" data-color="#10b981" data-glow="rgba(16,185,129,0.28)" style="background:#10b981;"></button>
          </div>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Личный кабинет и аватар</div>
            <div class="v2-row-sub">Открыть профиль, обложку, витрину и друзей</div>
          </div>
          <button type="button" class="v2-ghost-btn" id="v2-open-prof-from-settings">Открыть профиль</button>
        </div>

        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Кэш запросов API</div>
            <div class="v2-row-sub">Сбросить временный кэш sessionStorage</div>
          </div>
          <button type="button" class="v2-ghost-btn" id="v2-clear-cache">Очистить кэш</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);

  const swMerged = dlg.querySelector('#v2-sw-merged');
  const swCompact = dlg.querySelector('#v2-sw-compact');
  const swOnline = dlg.querySelector('#v2-sw-priv-online');

  function syncSettingsUI() {
    swMerged.classList.toggle('on', Boolean(prefs.mergedApi));
    swCompact.classList.toggle('on', Boolean(prefs.compactGrid));
    swOnline.classList.toggle('on', Boolean(prefs.privOnline));

    const activeProv = document.querySelector('[data-provider].active')?.dataset.provider || 'anilist';
    dlg.querySelectorAll('[data-v2prov]').forEach((b) => {
      b.classList.toggle('active', !prefs.mergedApi && b.dataset.v2prov === activeProv);
    });
    dlg.querySelectorAll('[data-v2privprof]').forEach((b) => {
      b.classList.toggle('active', b.dataset.v2privprof === prefs.privProfile);
    });
    dlg.querySelectorAll('[data-v2privlist]').forEach((b) => {
      b.classList.toggle('active', b.dataset.v2privlist === prefs.privList);
    });
    dlg.querySelectorAll('[data-v2privreq]').forEach((b) => {
      b.classList.toggle('active', b.dataset.v2privreq === prefs.privRequests);
    });
    dlg.querySelectorAll('.v2-swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color === prefs.accent);
    });
  }

  swMerged.addEventListener('click', () => {
    prefs.mergedApi = !prefs.mergedApi;
    savePrefs(prefs);
    syncMergedModeInHeader(true);
    syncSettingsUI();
    showV2Toast(prefs.mergedApi ? 'Объединённый каталог включён' : 'Объединённый каталог выключен');
  });

  swCompact.addEventListener('click', () => {
    prefs.compactGrid = !prefs.compactGrid;
    savePrefs(prefs);
    applyVisualPrefs();
    syncSettingsUI();
  });

  swOnline.addEventListener('click', () => {
    prefs.privOnline = !prefs.privOnline;
    savePrefs(prefs);
    syncSettingsUI();
    if (profilePageActive) renderProfileDashboard();
  });

  dlg.querySelectorAll('[data-v2privprof]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.privProfile = btn.dataset.v2privprof;
      savePrefs(prefs);
      syncSettingsUI();
      if (profilePageActive) renderProfileDashboard();
    });
  });

  dlg.querySelectorAll('[data-v2privlist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.privList = btn.dataset.v2privlist;
      savePrefs(prefs);
      syncSettingsUI();
      if (profilePageActive) renderProfileDashboard();
    });
  });

  dlg.querySelectorAll('[data-v2privreq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.privRequests = btn.dataset.v2privreq;
      savePrefs(prefs);
      syncSettingsUI();
    });
  });

  dlg.querySelectorAll('[data-v2prov]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.mergedApi = false;
      savePrefs(prefs);
      syncMergedModeInHeader(true);
      document.querySelector(`[data-provider="${btn.dataset.v2prov}"]`)?.click();
      syncSettingsUI();
    });
  });

  dlg.querySelectorAll('.v2-swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      prefs.accent = sw.dataset.color;
      prefs.accentGlow = sw.dataset.glow;
      savePrefs(prefs);
      applyVisualPrefs();
      syncSettingsUI();
    });
  });

  dlg.querySelector('#v2-open-prof-from-settings').addEventListener('click', () => {
    dlg.close();
    if (isUserLoggedIn()) {
      openProfilePage(true);
    } else {
      showV2Toast('Сначала войдите в аккаунт');
    }
  });

  dlg.querySelector('#v2-clear-cache').addEventListener('click', () => {
    clearApiCache();
    showV2Toast('Кэш очищен');
  });

  dlg._sync = syncSettingsUI;
  syncSettingsUI();
}

function openSettingsModal(section = '') {
  createSettingsModal();
  const dlg = document.querySelector('#v2-settings-dialog');
  dlg._sync?.();
  if (!dlg.open) dlg.showModal();
  if (section === 'privacy') {
    dlg.querySelector('#v2-settings-privacy-anchor')?.scrollIntoView({ behavior: 'smooth' });
  }
}

// =========================================================
// 7. ШАПКА APPLE GLASS + ОБЪЕДИНЁННЫЙ API + ЧИП ПРОФИЛЯ
// =========================================================
function triggerCatalogReload() {
  clearApiCache();
  const baseBtns = [...document.querySelectorAll('[data-provider="anilist"], [data-provider="aniliberty"]')];
  if (!baseBtns.length) return;

  const activeBase = baseBtns.find((b) => b.classList.contains('active')) || baseBtns[0];
  const otherBase = baseBtns.find((b) => b !== activeBase) || activeBase;

  if (otherBase !== activeBase) otherBase.click();
  activeBase.click();

  if (prefs.mergedApi) {
    baseBtns.forEach((b) => b.classList.remove('active'));
    document.querySelector('[data-provider="merged"]')?.classList.add('active');
  }
}

function syncMergedModeInHeader(shouldReload = false) {
  const baseBtns = [...document.querySelectorAll('[data-provider="anilist"], [data-provider="aniliberty"]')];
  if (!baseBtns.length) return;
  const wrap = baseBtns[0].parentElement;

  let mergedBtn = wrap.querySelector('[data-provider="merged"]');
  if (!mergedBtn) {
    mergedBtn = document.createElement('button');
    mergedBtn.type = 'button';
    mergedBtn.className = baseBtns[0].className.replace(/\bactive\b/g, '').trim();
    mergedBtn.dataset.provider = 'merged';
    mergedBtn.textContent = 'Оба API';
    mergedBtn.addEventListener('click', () => {
      prefs.mergedApi = true;
      savePrefs(prefs);
      syncMergedModeInHeader(true);
      showV2Toast('Включён объединённый каталог (AniList + AniLiberty)');
    });
    wrap.appendChild(mergedBtn);
  }

  baseBtns.forEach((btn) => {
    if (!btn.dataset.v2MergedHooked) {
      btn.dataset.v2MergedHooked = '1';
      btn.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        if (prefs.mergedApi) {
          prefs.mergedApi = false;
          savePrefs(prefs);
          mergedBtn.hidden = true;
          mergedBtn.classList.remove('active');
          clearApiCache();
        }
      });
    }
  });

  mergedBtn.hidden = !prefs.mergedApi;
  if (prefs.mergedApi) {
    baseBtns.forEach((b) => b.classList.remove('active'));
    mergedBtn.classList.add('active');
  } else {
    mergedBtn.classList.remove('active');
    if (!baseBtns.some((b) => b.classList.contains('active'))) {
      baseBtns[0].classList.add('active');
    }
  }

  const logoBadge = document.querySelector('header .badge, header [class*="badge"], header [class*="source"]');
  if (logoBadge && !logoBadge.closest('[data-provider]') && logoBadge.textContent.match(/AniList|AniLiberty|Оба API/)) {
    logoBadge.textContent = prefs.mergedApi
      ? 'AniList + AniLiberty'
      : baseBtns[1]?.classList.contains('active')
      ? 'AniLiberty'
      : 'AniList';
  }

  if (shouldReload) triggerCatalogReload();
}

function syncHeaderUserPill() {
  const header = document.querySelector('header');
  if (!header) return;

  const logged = isUserLoggedIn();
  const logoutBtn = [...header.querySelectorAll('button')].find(
    (b) => /выйти/i.test(b.textContent)
  );
  const loginBtn = [...header.querySelectorAll('button')].find(
    (b) => /войти/i.test(b.textContent)
  );

  let pill = document.querySelector('#v2-header-avatar-pill');
  if (!pill) {
    pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'v2-header-avatar-pill';
    pill.className = 'v2-user-pill';
    pill.title = 'Открыть личный кабинет';
    pill.innerHTML = `<span class="v2-mini-ava">П</span><span class="v2-mini-nick">Профиль</span>`;
    pill.addEventListener('click', () => openProfilePage(false));

    if (logoutBtn) {
      logoutBtn.insertAdjacentElement('beforebegin', pill);
    } else if (loginBtn) {
      loginBtn.insertAdjacentElement('afterend', pill);
    } else {
      header.appendChild(pill);
    }
  }

  if (pill.hidden !== !logged) pill.hidden = !logged;
  if (!logged && profilePageActive) closeProfilePage();

  if (logged) {
    const prof = getEffectiveProfile();
    renderAvatarNode(pill.querySelector('.v2-mini-ava'), prof);
    const nickEl = pill.querySelector('.v2-mini-nick');
    if (nickEl && nickEl.textContent !== prof.nick) {
      nickEl.textContent = prof.nick;
    }
  }
}

function enhanceHeader() {
  const header = document.querySelector('header');
  if (!header || header.dataset.v2HeaderReady) return;
  header.dataset.v2HeaderReady = '1';
  header.classList.add('v2-apple-header');

  let settingsBtn = [...header.querySelectorAll('button')].find(
    (b) => b.id?.includes('settings') || b.title?.toLowerCase().includes('настрой')
  );
  if (!settingsBtn) {
    settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'v2-gear-btn';
    settingsBtn.title = 'Настройки';
    settingsBtn.setAttribute('aria-label', 'Настройки');
    const targetRef =
      [...header.querySelectorAll('button')].find((b) => /войти/i.test(b.textContent)) ||
      header.lastElementChild;
    if (targetRef && targetRef.parentElement) {
      targetRef.parentElement.insertBefore(settingsBtn, targetRef);
    } else {
      header.appendChild(settingsBtn);
    }
  }
  settingsBtn.innerHTML = APPLE_GEAR_SVG;
  settingsBtn.addEventListener('click', () => openSettingsModal());

  // При клике на любую вкладку навигации или логотип закрываем страницу профиля
  header.addEventListener('click', (e) => {
    if (e.target.closest('#v2-header-avatar-pill, .v2-gear-btn')) return;
    if (e.target.closest('nav button, a, [data-page], [data-view], [data-tab]')) {
      closeProfilePage();
    }
  });

  syncMergedModeInHeader(true);
  syncHeaderUserPill();
}

// =========================================================
// 8. ПЯТИКОЛОНОЧНАЯ СЕТКА КАРТОЧЕК (БЕЗ ВРЕМЕННО ДЕМО)
// =========================================================
function upgradeCardToV2(card) {
  if (!card || card.dataset.v2CardBuilt === '1') return;
  const img = card.querySelector('img');
  if (!img) return;

  card.dataset.v2CardBuilt = '1';
  card.classList.add('v2-grid-card');

  const uid = card.dataset.uid || '';
  const rawText = card.textContent || '';

  const isLiberty = uid.startsWith('lib_') || /\bAniLiberty\b/i.test(rawText);
  const sourceLabel = isLiberty ? 'AniLiberty' : 'AniList';

  const titleNode = card.querySelector('h3, h4, .card-title, [class*="title"]');
  const title = (titleNode?.textContent || img.alt || 'Без названия').trim();

  let statusLabel = '';
  let statusKey = '';
  for (const el of card.querySelectorAll('span, div, p')) {
    const t = el.textContent.trim();
    if (STATUS_BADGE_MAP[t]) {
      statusLabel = t;
      statusKey = STATUS_BADGE_MAP[t];
      break;
    }
  }

  let apiScore = '';
  let siteScore = '';
  for (const el of card.querySelectorAll('span, div, p')) {
    if (el.children.length > 0) continue;
    const t = el.textContent.trim();
    const siteMatch = t.match(/Сайт:\s*★?\s*(\d+(?:\.\d+)?)/i);
    if (siteMatch) {
      siteScore = `Сайт: ★ ${siteMatch[1]}`;
      continue;
    }
    const scoreMatch = t.match(/^★\s*(\d+(?:\.\d+)?)$/);
    if (scoreMatch && !apiScore) apiScore = `★ ${scoreMatch[1]}`;
  }
  if (!apiScore) {
    const fallbackMatch = rawText.match(/★\s*(\d+(?:\.\d+)?)/);
    apiScore = fallbackMatch ? `★ ${fallbackMatch[1]}` : '★ —';
  }

  const yearMatch = rawText.match(/\b(19\d{2}|20\d{2})\b/);
  const yearStr = yearMatch ? yearMatch[1] : '';
  const epMatch = rawText.match(/(\d+|\?)\s*эп\./);
  const epStr = epMatch ? `${epMatch[1]} эп.` : '';
  const metaLeft = [yearStr, epStr].filter(Boolean).join(' • ') || 'Аниме';

  let airingStr = '';
  for (const el of card.querySelectorAll('span, div, p')) {
    if (el.children.length > 0) continue;
    const t = el.textContent.trim();
    if (/^(Вышло эп\.\s*\d+|Ожидается.*|(Пн|Вт|Ср|Чт|Пт|Сб|Вс)\s*•.*)$/i.test(t)) {
      airingStr = t;
      break;
    }
  }
  if (!airingStr) airingStr = epStr || '? эп.';

  const skipTokens = new Set([
    title,
    sourceLabel,
    statusLabel,
    apiScore,
    siteScore,
    metaLeft,
    airingStr,
    yearStr,
    epStr,
    'Подробнее',
  ]);
  const genres = [];
  for (const el of card.querySelectorAll('span, li')) {
    if (el.children.length > 0) continue;
    const t = el.textContent.trim();
    if (
      t.length >= 2 &&
      t.length <= 24 &&
      !skipTokens.has(t) &&
      !/^★/.test(t) &&
      !/демо/i.test(t) &&
      !/^Сайт:/i.test(t) &&
      !/эп\./i.test(t) &&
      !/^\d{4}$/.test(t) &&
      !genres.includes(t)
    ) {
      genres.push(t);
    }
    if (genres.length >= 3) break;
  }

  const posterWrap = document.createElement('div');
  posterWrap.className = 'v2-card-poster';

  img.removeAttribute('style');
  img.loading = 'lazy';
  posterWrap.appendChild(img);

  const scoreBadge = document.createElement('span');
  scoreBadge.className = 'v2-card-score';
  scoreBadge.textContent = apiScore;
  posterWrap.appendChild(scoreBadge);

  if (statusKey) {
    const stBadge = document.createElement('span');
    stBadge.className = 'v2-card-status';
    stBadge.dataset.st = statusKey;
    stBadge.textContent = statusLabel;
    posterWrap.appendChild(stBadge);
  }

  const srcBadge = document.createElement('span');
  srcBadge.className = `v2-card-source ${isLiberty ? 'liberty' : 'anilist'}`;
  srcBadge.textContent = sourceLabel;
  posterWrap.appendChild(srcBadge);

  const airBadge = document.createElement('span');
  airBadge.className = 'v2-card-airing';
  airBadge.textContent = airingStr;
  posterWrap.appendChild(airBadge);

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'v2-card-body';

  const titleEl = document.createElement('div');
  titleEl.className = 'v2-card-title';
  titleEl.textContent = title;
  bodyWrap.appendChild(titleEl);

  const metaRow = document.createElement('div');
  metaRow.className = 'v2-card-meta';
  const metaLeftSpan = document.createElement('span');
  metaLeftSpan.textContent = metaLeft;
  metaRow.appendChild(metaLeftSpan);

  if (siteScore) {
    const siteSpan = document.createElement('span');
    siteSpan.className = 'v2-card-site-rating';
    siteSpan.textContent = siteScore;
    metaRow.appendChild(siteSpan);
  }
  bodyWrap.appendChild(metaRow);

  if (genres.length) {
    const genresRow = document.createElement('div');
    genresRow.className = 'v2-card-genres';
    genres.forEach((g) => {
      const pill = document.createElement('span');
      pill.className = 'v2-genre-pill';
      pill.textContent = g;
      genresRow.appendChild(pill);
    });
    bodyWrap.appendChild(genresRow);
  }

  card.innerHTML = '';
  card.append(posterWrap, bodyWrap);
}

function upgradeAllCards() {
  document.querySelectorAll('.anime-grid, .cards-grid, [id$="-grid"]').forEach((grid) => {
    if (grid.id === 'v2-prof-showcase-grid') return;
    grid.classList.add('v2-anime-grid');
    if (prefs.compactGrid) grid.classList.add('v2-compact-grid');
  });

  document
    .querySelectorAll('.anime-card, .card[data-uid], [data-uid].anime-card, [id$="-grid"] > article, [id$="-grid"] > div[data-uid]')
    .forEach(upgradeCardToV2);
}

document.addEventListener('click', (e) => {
  const closeTarget = e.target.closest('[data-v2close]');
  if (closeTarget) {
    document.getElementById(closeTarget.dataset.v2close)?.close();
  }
});

function bootstrapUI() {
  applyVisualPrefs();
  enhanceHeader();
  enhanceCatalogSelects();
  initAnimeDetailsModal();
  upgradeAllCards();
  harvestLibraryFromDOM();

  setInterval(() => {
    syncHeaderUserPill();
    enhanceCatalogSelects();
    upgradeAllCards();
    harvestLibraryFromDOM();
    document.querySelector('.tm-dialog-root')?._syncControls?.();
    if (profilePageActive) renderProfileDashboard();
  }, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapUI);
} else {
  bootstrapUI();
}