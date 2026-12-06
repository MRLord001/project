import { clearApiCache } from './api.js';
import { fetchLibertyReleaseById } from './providers/aniliberty.js';
import { findSynopsisByTitle } from './translate.js';

const PREFS_KEY = 'anitrack_ui_prefs_v2';
const PROFILE_STORE_KEY = 'anitrack_user_profiles_v2';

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

function svgToDataUri(svg) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg.trim());
}

// Минималистичные стандартные аватарки без букв
const PRESET_AVATARS = [
  // 1. Кицунэ
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2a1226"/><stop offset="100%" stop-color="#0f1119"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g1)"/>
      <circle cx="60" cy="60" r="44" fill="#ff6b3d" opacity="0.12"/>
      <path d="M34 30 L44 50 L28 56 Z" fill="#f8fafc"/>
      <path d="M86 30 L76 50 L92 56 Z" fill="#f8fafc"/>
      <path d="M36 35 L42 48 L32 52 Z" fill="#ff6b3d"/>
      <path d="M84 35 L78 48 L88 52 Z" fill="#ff6b3d"/>
      <path d="M30 54 C30 42, 90 42, 90 54 C90 74, 74 90, 60 94 C46 90, 30 74, 30 54 Z" fill="#f8fafc"/>
      <path d="M41 62 Q48 57 54 62 Q48 65 41 62 Z" fill="#ff6b3d"/>
      <path d="M79 62 Q72 57 66 62 Q72 65 79 62 Z" fill="#ff6b3d"/>
      <path d="M56 76 L60 80 L64 76" stroke="#1e293b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </svg>
  `),
  // 2. Ночная луна и тории
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#172554"/><stop offset="100%" stop-color="#090d16"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g2)"/>
      <circle cx="60" cy="54" r="28" fill="#93c5fd" opacity="0.22"/>
      <circle cx="60" cy="54" r="21" fill="#e0f2fe" opacity="0.9"/>
      <path d="M32 52 Q60 58 88 52 L91 47 Q60 53 29 47 Z" fill="#0f172a"/>
      <rect x="38" y="61" width="44" height="4" rx="1.5" fill="#0f172a"/>
      <rect x="43" y="52" width="5" height="38" rx="1.5" fill="#0f172a"/>
      <rect x="72" y="52" width="5" height="38" rx="1.5" fill="#0f172a"/>
    </svg>
  `),
  // 3. Сакура
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2e1042"/><stop offset="100%" stop-color="#0f1018"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g3)"/>
      <g transform="translate(60,60)">
        <path d="M0,-8 C-10,-24 -12,-38 0,-42 C12,-38 10,-24 0,-8 Z" fill="#f472b6" transform="rotate(0)"/>
        <path d="M0,-8 C-10,-24 -12,-38 0,-42 C12,-38 10,-24 0,-8 Z" fill="#f9a8d4" transform="rotate(72)"/>
        <path d="M0,-8 C-10,-24 -12,-38 0,-42 C12,-38 10,-24 0,-8 Z" fill="#f472b6" transform="rotate(144)"/>
        <path d="M0,-8 C-10,-24 -12,-38 0,-42 C12,-38 10,-24 0,-8 Z" fill="#f9a8d4" transform="rotate(216)"/>
        <path d="M0,-8 C-10,-24 -12,-38 0,-42 C12,-38 10,-24 0,-8 Z" fill="#f472b6" transform="rotate(288)"/>
        <circle r="7" fill="#fdf2f8"/>
      </g>
    </svg>
  `),
  // 4. Звёздный осколок
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f293a"/><stop offset="100%" stop-color="#090c12"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g4)"/>
      <circle cx="60" cy="60" r="34" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 5" fill="none" opacity="0.5"/>
      <path d="M60 22 L68 52 L98 60 L68 68 L60 98 L52 68 L22 60 L52 52 Z" fill="#38bdf8"/>
      <path d="M60 36 L64 56 L84 60 L64 64 L60 84 L56 64 L36 60 L56 56 Z" fill="#e0f2fe"/>
    </svg>
  `),
  // 5. Изумрудный кристалл
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g5" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#063729"/><stop offset="100%" stop-color="#090d12"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g5)"/>
      <polygon points="60,22 86,60 60,98 34,60" fill="#10b981" opacity="0.85"/>
      <polygon points="60,22 73,60 60,98 47,60" fill="#6ee7b7" opacity="0.75"/>
      <line x1="34" y1="60" x2="86" y2="60" stroke="#ecfdf5" stroke-width="1.5" opacity="0.65"/>
    </svg>
  `),
  // 6. Огонёк духа
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="g6" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#35190c"/><stop offset="100%" stop-color="#0b0c12"/></linearGradient></defs>
      <rect width="120" height="120" fill="url(#g6)"/>
      <path d="M62 24 C74 42, 86 52, 82 72 C79 86, 69 94, 58 94 C45 94, 36 83, 38 69 C40 57, 49 51, 51 41 C54 48, 59 47, 62 24 Z" fill="#ff6b3d"/>
      <path d="M60 48 C67 58, 72 64, 69 75 C67 83, 62 87, 57 87 C51 87, 47 81, 48 73 C49 66, 55 62, 60 48 Z" fill="#fde68a"/>
    </svg>
  `),
];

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
      ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'),
    };
  } catch {
    return {
      mergedApi: false,
      compactGrid: false,
      accent: '#ff6b3d',
      accentGlow: 'rgba(255, 107, 61, 0.28)',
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
// 2. МОДАЛКА ИНФО ОБ АНИМЕ (.title-modal-box)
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

function initAnimeDetailsModal() {
  const dialog = [...document.querySelectorAll('dialog')].find(
    (d) =>
      d.id !== 'v2-settings-dialog' &&
      d.id !== 'v2-avatar-dialog' &&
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
        scoreSelect.value = scoreSelect.value === String(i) ? '' : String(i);
        scoreSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncControls();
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
// 3. ОКНО «ПРОФИЛЬ И АВАТАР» (СБАЛАНСИРОВАННОЕ APPLE GLASS)
// =========================================================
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

function getEffectiveProfile() {
  const detected = detectHeaderUserLabel();
  const saved = loadSavedProfiles()[getProfileKey()] || {};
  return {
    nick: saved.nick || detected || 'Профиль',
    avatar: saved.avatar !== undefined ? saved.avatar : '',
  };
}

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

function createAvatarModal() {
  if (document.querySelector('#v2-avatar-dialog')) return;

  const dlg = document.createElement('dialog');
  dlg.id = 'v2-avatar-dialog';
  dlg.className = 'v2-glass-dialog v2-profile-modal';
  dlg.innerHTML = `
    <div class="v2-pm-wrap">
      <div class="v2-pm-head">
        <div>
          <h3>Профиль и аватар</h3>
          <p class="v2-pm-sub">Настройте отображаемое имя и фото аккаунта</p>
        </div>
        <button type="button" class="modal-close-x" data-v2close="v2-avatar-dialog">✕</button>
      </div>

      <div class="v2-pm-hero-card">
        <div class="v2-pm-ava-ring">
          <div class="v2-pm-ava-box" id="v2-ava-preview">A</div>
        </div>
        <div class="v2-pm-ava-buttons">
          <label class="v2-accent-btn v2-pm-btn-full" style="cursor:pointer;">
            Загрузить фото
            <input type="file" id="v2-ava-file" accept="image/*" hidden />
          </label>
          <button type="button" class="v2-ghost-btn danger v2-pm-btn-full" id="v2-ava-remove">Убрать фото</button>
        </div>
      </div>

      <div class="v2-pm-section">
        <div class="v2-group-label">Стандартные аватарки</div>
        <div class="v2-pm-presets-grid" id="v2-ava-presets"></div>
      </div>

      <form id="v2-nick-form" class="v2-pm-section">
        <div class="v2-group-label">Никнейм</div>
        <div class="v2-pm-nick-row">
          <input type="text" id="v2-nick-input" class="v2-input" maxlength="24" placeholder="Введите никнейм" required />
          <button type="submit" class="v2-accent-btn">Сохранить</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(dlg);

  const presetsRow = dlg.querySelector('#v2-ava-presets');
  PRESET_AVATARS.forEach((src) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'v2-pm-preset-btn';
    btn.innerHTML = `<img src="${src}" alt="" />`;
    btn.addEventListener('click', () => {
      saveProfileLocal(getProfileKey(), { avatar: src });
      syncHeaderUserPill();
      refreshAvatarModal();
      showV2Toast('Аватар установлен');
    });
    presetsRow.appendChild(btn);
  });

  dlg.querySelector('#v2-ava-file').addEventListener('change', (e) => {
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
        saveProfileLocal(getProfileKey(), { avatar: compressed });
        syncHeaderUserPill();
        refreshAvatarModal();
        showV2Toast('Фото загружено');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  dlg.querySelector('#v2-ava-remove').addEventListener('click', () => {
    saveProfileLocal(getProfileKey(), { avatar: '' });
    syncHeaderUserPill();
    refreshAvatarModal();
    showV2Toast('Аватар убран');
  });

  dlg.querySelector('#v2-nick-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = dlg.querySelector('#v2-nick-input').value.trim();
    if (!val) return;
    saveProfileLocal(getProfileKey(), { nick: val });
    syncHeaderUserPill();
    refreshAvatarModal();
    showV2Toast(`Никнейм обновлён: ${val}`);
  });
}

function refreshAvatarModal() {
  const dlg = document.querySelector('#v2-avatar-dialog');
  if (!dlg) return;
  const prof = getEffectiveProfile();
  renderAvatarNode(dlg.querySelector('#v2-ava-preview'), prof);
  dlg.querySelector('#v2-nick-input').value = prof.nick;
  dlg.querySelector('#v2-ava-remove').disabled = !prof.avatar;

  dlg.querySelectorAll('.v2-pm-preset-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', prof.avatar === PRESET_AVATARS[idx]);
  });
}

function openAvatarModal() {
  createAvatarModal();
  refreshAvatarModal();
  const dlg = document.querySelector('#v2-avatar-dialog');
  if (!dlg.open) dlg.showModal();
}

// =========================================================
// 4. МОДАЛКА НАСТРОЕК (APPLE GROUPED GLASS)
// =========================================================
function createSettingsModal() {
  if (document.querySelector('#v2-settings-dialog')) return;

  const dlg = document.createElement('dialog');
  dlg.id = 'v2-settings-dialog';
  dlg.className = 'v2-glass-dialog v2-settings-dialog';
  dlg.innerHTML = `
    <div class="v2-dialog-pad">
      <div class="v2-dialog-head">
        <h3>Настройки</h3>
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

      <div class="v2-group-label">Профиль и аватар</div>
      <div class="v2-apple-group">
        <div class="v2-apple-row">
          <div>
            <div class="v2-row-title">Аватар и никнейм</div>
            <div class="v2-row-sub">Загрузить своё фото, убрать аву или сменить ник</div>
          </div>
          <button type="button" class="v2-ghost-btn" id="v2-open-ava-from-settings">Изменить</button>
        </div>
      </div>

      <div class="v2-group-label">Оформление и кэш</div>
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

  function syncSettingsUI() {
    swMerged.classList.toggle('on', Boolean(prefs.mergedApi));
    swCompact.classList.toggle('on', Boolean(prefs.compactGrid));

    const activeProv = document.querySelector('[data-provider].active')?.dataset.provider || 'anilist';
    dlg.querySelectorAll('[data-v2prov]').forEach((b) => {
      b.classList.toggle('active', !prefs.mergedApi && b.dataset.v2prov === activeProv);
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

  dlg.querySelector('#v2-open-ava-from-settings').addEventListener('click', () => {
    dlg.close();
    openAvatarModal();
  });

  dlg.querySelector('#v2-clear-cache').addEventListener('click', () => {
    clearApiCache();
    showV2Toast('Кэш очищен');
  });

  dlg._sync = syncSettingsUI;
  syncSettingsUI();
}

function openSettingsModal() {
  createSettingsModal();
  const dlg = document.querySelector('#v2-settings-dialog');
  dlg._sync?.();
  if (!dlg.open) dlg.showModal();
}

// =========================================================
// 5. ШАПКА APPLE GLASS + ОБЪЕДИНЁННЫЙ API + ЧИП ПРОФИЛЯ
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
    pill.title = 'Профиль и аватар';
    pill.innerHTML = `<span class="v2-mini-ava">П</span><span class="v2-mini-nick">Профиль</span>`;
    pill.addEventListener('click', openAvatarModal);

    if (logoutBtn) {
      logoutBtn.insertAdjacentElement('beforebegin', pill);
    } else if (loginBtn) {
      loginBtn.insertAdjacentElement('afterend', pill);
    } else {
      header.appendChild(pill);
    }
  }

  if (pill.hidden !== !logged) pill.hidden = !logged;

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
  settingsBtn.addEventListener('click', openSettingsModal);

  syncMergedModeInHeader(true);
  syncHeaderUserPill();
}

// =========================================================
// 6. ПЯТИКОЛОНОЧНАЯ СЕТКА КАРТОЧЕК (БЕЗ ВРЕМЕННО ДЕМО)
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

  setInterval(() => {
    syncHeaderUserPill();
    enhanceCatalogSelects();
    upgradeAllCards();
    document.querySelector('.tm-dialog-root')?._syncControls?.();
  }, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapUI);
} else {
  bootstrapUI();
}
// === V2 AUTH MODAL UPGRADE ===
function initAuthModalV2() {
  const dialog = [...document.querySelectorAll('dialog')].find(
    (d) =>
      d.id !== 'v2-settings-dialog' &&
      d.id !== 'v2-avatar-dialog' &&
      !d.classList.contains('tm-dialog-root') &&
      (d.querySelector('input[type="password"]') || /Продолжить через Google/i.test(d.textContent))
  );
  if (!dialog || dialog.dataset.v2AuthReady === '1') return;
  dialog.dataset.v2AuthReady = '1';
  dialog.classList.add('v2-glass-dialog', 'v2-auth-dialog');

  const closeBtn = [...dialog.querySelectorAll('button')].find(
    (b) => ['✕', '×', 'X'].includes(b.textContent.trim()) || b.className.includes('close')
  );
  const googleBtn = [...dialog.querySelectorAll('button')].find((b) =>
    /Google/i.test(b.textContent)
  );
  const tabBtns = [...dialog.querySelectorAll('button')].filter(
    (b) =>
      b !== closeBtn &&
      b !== googleBtn &&
      b.type !== 'submit' &&
      /^(Вход|Регистрация)$/i.test(b.textContent.trim())
  );

  const form = dialog.querySelector('form');
  const emailInput = dialog.querySelector('input[type="email"], input[name*="email" i], input[id*="email" i]');
  const passInput = dialog.querySelector('input[type="password"]');
  const textInputs = [...dialog.querySelectorAll('input[type="text"]')];
  const nickInput = textInputs.find((i) => i !== emailInput && i !== passInput) || null;

  const submitBtn =
    form?.querySelector('button[type="submit"]') ||
    [...dialog.querySelectorAll('button')].find(
      (b) =>
        b !== closeBtn &&
        b !== googleBtn &&
        !tabBtns.includes(b) &&
        /(Войти|Создать|Зарегистрироваться)/i.test(b.textContent)
    );

  const errorBox = [...dialog.querySelectorAll('p, div, span')].find(
    (el) =>
      !el.children.length &&
      /error|ошибк|alert|status|msg/i.test(`${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`)
  );

  const shell = document.createElement('div');
  shell.className = 'v2-auth-inset';

  const aside = document.createElement('aside');
  aside.className = 'v2-auth-art';
  aside.innerHTML = `
    <div class="v2-auth-logo">Ani<span>Track</span></div>
    <div class="v2-auth-center">
      <h2>Ваш личный трекер онгоингов</h2>
      <p>Ведите списки просмотра, отмечайте серии и оценивайте релизы в одном окне.</p>
    </div>
    <ul class="v2-auth-perks">
      <li><span class="v2-auth-check">✓</span>Синхронизация через Supabase</li>
      <li><span class="v2-auth-check">✓</span>Каталог AniList + AniLiberty</li>
      <li><span class="v2-auth-check">✓</span>Расписание выхода новых серий</li>
    </ul>
  `;
  shell.appendChild(aside);

  const right = document.createElement('div');
  right.className = 'v2-auth-body';

  const head = document.createElement('div');
  head.className = 'v2-auth-head';

  const tabsWrap = document.createElement('div');
  tabsWrap.className = 'v2-auth-tabs';
  tabBtns.forEach((btn) => {
    btn.classList.add('v2-auth-tab');
    tabsWrap.appendChild(btn);
  });
  head.appendChild(tabsWrap);

  if (closeBtn) {
    closeBtn.className = 'modal-close-x';
    closeBtn.textContent = '✕';
    head.appendChild(closeBtn);
  }
  right.appendChild(head);

  if (googleBtn) {
    googleBtn.className = 'v2-auth-google';
    right.appendChild(googleBtn);
  }

  const sep = document.createElement('div');
  sep.className = 'v2-auth-sep';
  sep.textContent = 'или по почте';
  right.appendChild(sep);

  const targetForm = form || document.createElement('div');
  targetForm.className = 'v2-auth-form';

  function buildIconRow(input, svgPath, placeholderText) {
    if (!input) return null;
    // Запоминаем оригинального родителя до переноса, чтобы следить за его видимостью (если это не сама форма)
    const origParent = input.parentElement;

    const row = document.createElement('div');
    row.className = 'v2-auth-field';

    const box = document.createElement('div');
    box.className = 'v2-auth-input-wrap';
    box.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg>`;

    input.hidden = false;
    input.style.display = '';
    if (!input.placeholder) input.placeholder = placeholderText;
    box.appendChild(input);
    row.appendChild(box);

    if (origParent && origParent !== targetForm && origParent !== dialog && origParent.tagName !== 'LABEL') {
      row.hidden = origParent.hidden || origParent.style.display === 'none';
      new MutationObserver(() => {
        row.hidden = origParent.hidden || origParent.style.display === 'none';
      }).observe(origParent, { attributes: true, attributeFilter: ['hidden', 'style'] });
    }
    return row;
  }

  const nickRow = buildIconRow(
    nickInput,
    '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.8-3.6 5-5 8-5s6.2 1.4 8 5"/>',
    'Никнейм'
  );
  const emailRow = buildIconRow(
    emailInput,
    '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-10 6L2 7"/>',
    'Email'
  );
  const passRow = buildIconRow(
    passInput,
    '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'Пароль'
  );

  // Очищаем старые пустые обёртки внутри формы, оставляя только нужные элементы
  [...targetForm.children].forEach((ch) => {
    if (ch !== submitBtn && ch !== errorBox) {
      ch.hidden = true;
      ch.style.display = 'none';
    }
  });

  if (nickRow) targetForm.appendChild(nickRow);
  if (emailRow) targetForm.appendChild(emailRow);
  if (passRow) targetForm.appendChild(passRow);
  if (errorBox) {
    errorBox.classList.add('v2-auth-error');
    targetForm.appendChild(errorBox);
  }
  if (submitBtn) {
    submitBtn.className = 'v2-auth-submit';
    targetForm.appendChild(submitBtn);
  }

  right.appendChild(targetForm);
  shell.appendChild(right);

  [...dialog.children].forEach((ch) => {
    if (ch !== shell) {
      ch.hidden = true;
      ch.style.display = 'none';
    }
  });
  dialog.appendChild(shell);

  function syncAuthTabs() {
    const regTab = tabBtns.find((b) => /Регистрация/i.test(b.textContent));
    const isReg = Boolean(regTab && regTab.classList.contains('active'));
    if (nickRow) nickRow.hidden = !isReg;
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => setTimeout(syncAuthTabs, 15)));
  new MutationObserver(syncAuthTabs).observe(dialog, {
    attributes: true,
    subtree: true,
    attributeFilter: ['open', 'class', 'hidden'],
  });
  syncAuthTabs();
}

initAuthModalV2();
// === V2 COMMENTS AVATAR SYNC ===
function syncCommentAvatars() {
  const modal = document.querySelector('.tm-dialog-root');
  if (!modal) return;

  const prof = getEffectiveProfile();
  const rawDetected = (document.querySelector('header')?.dataset.v2DetectedNick || '').trim();
  const detectedBase = rawDetected.includes('@') ? rawDetected.split('@')[0] : rawDetected;
  const savedNick = (prof.nick || '').trim();

  const myAliases = new Set(
    [rawDetected, detectedBase, savedNick]
      .map((s) => s.toLowerCase())
      .filter((s) => s && s !== 'профиль')
  );

  // 1. Обновляем подпись «Вы пишете как ...» в форме отправки комментария
  if (savedNick && savedNick !== 'Профиль') {
    modal.querySelectorAll('.tm-comment-composer span, .tm-comment-composer p, .tm-comment-composer small, .tm-comment-composer div').forEach((el) => {
      if (el.children.length > 0) return;
      const txt = el.textContent.trim();
      if (/^Вы пишете как\s+/i.test(txt)) {
        const nextTxt = `Вы пишете как ${savedNick}`;
        if (txt !== nextTxt) el.textContent = nextTxt;
      }
    });
  }

  // 2. Обновляем аватарки и никнеймы в списке комментариев
  const feed = modal.querySelector('.tm-comments-feed');
  if (!feed) return;

  const items = [...feed.children].filter((el) => el.nodeType === 1);
  items.forEach((item) => {
    const avaEl = [...item.querySelectorAll('span, div')].find((el) => {
      if (el.children.length > 0 && !el.querySelector('img')) return false;
      const txt = el.textContent.trim();
      if (!/^[A-Za-zА-Яа-яЁё0-9]$/.test(txt) && !el.classList.contains('v2-comment-ava-bound')) return false;
      const rect = el.getBoundingClientRect();
      return rect.width >= 20 && rect.width <= 48 && Math.abs(rect.width - rect.height) <= 4;
    });

    // Ищем все текстовые узлы внутри карточки комментария, совпадающие со старым/текущим ником автора
    const nameNodes = [...item.querySelectorAll('strong, b, span, div, p')].filter((el) => {
      if (el === avaEl || el.contains(avaEl) || el.children.length > 0) return false;
      const orig = (el.dataset.v2OrigAuthor || el.textContent).trim();
      const origBase = orig.includes('@') ? orig.split('@')[0] : orig;
      return myAliases.has(orig.toLowerCase()) || myAliases.has(origBase.toLowerCase());
    });

    if (!nameNodes.length) return;

    nameNodes.forEach((node) => {
      if (!node.dataset.v2OrigAuthor) {
        node.dataset.v2OrigAuthor = node.textContent.trim();
      }
      if (savedNick && savedNick !== 'Профиль' && node.textContent.trim() !== savedNick) {
        node.textContent = savedNick;
      }
    });

    if (avaEl) {
      avaEl.classList.add('v2-comment-ava-bound');
      if (prof.avatar) {
        if (avaEl.dataset.v2AvaSrc !== prof.avatar) {
          avaEl.dataset.v2AvaSrc = prof.avatar;
          avaEl.innerHTML = `<img src="${prof.avatar}" alt="" />`;
        }
      } else {
        delete avaEl.dataset.v2AvaSrc;
        const firstChar = (savedNick || detectedBase || 'A')[0].toUpperCase();
        if (avaEl.textContent.trim() !== firstChar) {
          avaEl.textContent = firstChar;
        }
      }
    }
  });
}

setInterval(syncCommentAvatars, 200);