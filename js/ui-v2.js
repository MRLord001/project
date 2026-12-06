import { fetchLibertyReleaseById } from './providers/aniliberty.js';
import { findSynopsisByTitle } from './translate.js';

const PREFS_KEY = 'anitrack_ui_prefs_v2';
const AVATAR_STORE_KEY = 'anitrack_user_profiles_v2';

const STATUS_OPTIONS = [
  { value: '', label: 'Не в списке' },
  { value: 'watching', label: 'Смотрю' },
  { value: 'planned', label: 'В планах' },
  { value: 'completed', label: 'Просмотрено' },
  { value: 'dropped', label: 'Брошено' },
];

function makePresetAvatar(initials, c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="200" height="200" fill="url(#g)"/>
    <text x="100" y="114" fill="#ffffff" font-family="-apple-system,sans-serif" font-size="68" font-weight="800" text-anchor="middle">${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const PRESET_AVATARS = [
  makePresetAvatar('AT', '#ff6b3d', '#31102f'),
  makePresetAvatar('GS', '#3b82f6', '#1e1b4b'),
  makePresetAvatar('MA', '#a855f7', '#0f172a'),
  makePresetAvatar('SI', '#10b981', '#064e3b'),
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

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

function loadSavedProfiles() {
  try {
    return JSON.parse(localStorage.getItem(AVATAR_STORE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProfileLocal(key, patch) {
  try {
    const all = loadSavedProfiles();
    all[key] = { ...(all[key] || {}), ...patch };
    localStorage.setItem(AVATAR_STORE_KEY, JSON.stringify(all));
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
  document.querySelectorAll('.anime-grid, .cards-grid').forEach((g) => {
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
      trigger.querySelector('.v2-cselect-label').textContent = selected ? selected.textContent : 'Выбрать';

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

    new MutationObserver(syncMenu).observe(select, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value'],
    });

    syncMenu();
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.v2-cselect')) {
    document.querySelectorAll('.v2-cselect.open').forEach((el) => el.classList.remove('open'));
  }
});

// =========================================================
// 2. ПЕРЕСТРОЙКА МОДАЛКИ ИНФО ОБ АНИМЕ ПОД МАКЕТ (.title-modal-box)
// =========================================================
function colorizeCardStatusBadges() {
  document.querySelectorAll('.anime-card span, .card span, [data-uid] span').forEach((badge) => {
    const txt = badge.textContent.trim();
    if (txt === 'Смотрю') badge.dataset.v2Status = 'watching';
    else if (txt === 'В планах') badge.dataset.v2Status = 'planned';
    else if (txt === 'Просмотрено') badge.dataset.v2Status = 'completed';
    else if (txt === 'Брошено') badge.dataset.v2Status = 'dropped';
  });
}

function isUserLoggedIn() {
  const header = document.querySelector('header');
  if (!header) return false;
  const loginBtn = [...header.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === 'Войти'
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

  // Находим все существующие элементы в модалке, чтобы сохранить их ID и обработчики из ui.js/main.js
  const closeBtn = [...dialog.querySelectorAll('button')].find(
    (b) => ['✕', '×', 'X'].includes(b.textContent.trim()) || b.className.includes('close')
  );
  const posterImg = dialog.querySelector('img');
  const titleEl = dialog.querySelector('h2, h3');
  const origTitleEl = titleEl?.nextElementSibling?.tagName === 'P' ? titleEl.nextElementSibling : null;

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
  const commentsListEl =
    [...dialog.querySelectorAll('div, ul')].find(
      (el) =>
        el !== commentForm &&
        !el.contains(textarea) &&
        (el.id?.includes('comment') || el.textContent.includes('Комментариев пока нет'))
    ) || null;

  const synopsisEl = [...dialog.querySelectorAll('p')].find(
    (p) =>
      p !== origTitleEl &&
      !p.closest('form') &&
      !p.textContent.includes('Комментариев пока нет') &&
      !p.textContent.includes('500 символов')
  );

  // Находим контейнеры метаданных, оценок и жанров
  const metaBlocks = [...dialog.querySelectorAll('div, p')].filter((el) => {
    if (el === titleEl || el === origTitleEl || el === synopsisEl) return false;
    if (el.contains(posterImg) || el.contains(titleEl) || el.contains(statusSelect) || el.contains(textarea)) return false;
    const txt = el.textContent.trim();
    return (
      txt.includes('Общая оценка') ||
      txt.includes('Оценка сайта') ||
      txt.includes('эп.') ||
      (el.children.length >= 2 && el.children.length <= 8 && txt.length < 140 && !el.querySelector('button, select, input'))
    );
  });

  // Создаём чистый каркас из макета (.title-modal-box)
  const box = document.createElement('div');
  box.className = 'title-modal-box';

  // Верхняя полоса: бейдж источника + кнопка закрытия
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

  // Двухколоночный Hero (.tm-hero: 210px 1fr)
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

  const metaWrap = document.createElement('div');
  metaWrap.className = 'tm-meta-wrap';
  metaBlocks.forEach((blk) => {
    if (!metaWrap.contains(blk) && !blk.parentElement?.closest('.tm-meta-wrap')) {
      metaWrap.appendChild(blk);
    }
  });
  if (metaWrap.children.length) infoCol.appendChild(metaWrap);

  if (synopsisEl) {
    synopsisEl.classList.add('tm-synopsis-card');
    infoCol.appendChild(synopsisEl);
  }

  // Карточка управления трекером (.tm-tracker-card)
  const trackerCard = document.createElement('div');
  trackerCard.className = 'tm-tracker-card';

  // Статусы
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

  // Нижний ряд трекера: Оценка 1..10 + Прогресс серий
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

  // Секция комментариев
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
        (b) => b.textContent.trim() === 'Войти'
      );
      loginBtn?.click();
    });
    commentsSection.appendChild(guestBanner);

    commentForm.classList.add('tm-comment-composer');
    commentsSection.appendChild(commentForm);

    const charCounterEl = [...commentForm.querySelectorAll('span, small, p')].find((el) =>
      el.textContent.includes('500 символов')
    );
    textarea.addEventListener('input', () => {
      if (charCounterEl) {
        charCounterEl.textContent = `${textarea.value.length} / 500`;
      }
    });
  }

  if (commentsListEl) {
    commentsSection.appendChild(commentsListEl);
  }
  box.appendChild(commentsSection);

  // Скрываем старые пустые обёртки и вставляем новую структуру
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
    const activeProvBtn = document.querySelector('[data-provider].active');
    if (activeProvBtn) {
      sourceBadge.textContent =
        activeProvBtn.dataset.provider === 'aniliberty'
          ? 'AniLiberty'
          : activeProvBtn.dataset.provider === 'merged'
          ? 'AniList + AniLiberty'
          : 'AniList';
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
    }
  }

  let lastTitle = '';
  async function ensureSynopsisLoaded() {
    if (!dialog.open || !synopsisEl) return;
    const currentTitle = (titleEl?.textContent || '').trim();
    if (!currentTitle || currentTitle === lastTitle) return;
    lastTitle = currentTitle;

    if (!synopsisEl.textContent.includes('Описание пока не добавлено')) return;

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
    if (!desc) {
      desc = await findSynopsisByTitle(origTitle, currentTitle);
    }
    if ((titleEl?.textContent || '').trim() === currentTitle) {
      synopsisEl.textContent = desc || 'Описание пока не добавлено.';
    }
  }

  new MutationObserver(() => {
    syncControls();
    ensureSynopsisLoaded();
  }).observe(dialog, {
    attributes: true,
    attributeFilter: ['open', 'data-uid'],
    childList: true,
    subtree: true,
    characterData: true,
  });

  syncControls();
}

// =========================================================
// 3. МОДАЛКА АВАТАРА И ПРОФИЛЯ (ПОСТАВИТЬ / УБРАТЬ АВУ)
// =========================================================
function getProfileKey() {
  const header = document.querySelector('header');
  const emailHint = header?.querySelector('[title*="@"]')?.getAttribute('title');
  return emailHint || 'default_user';
}

function getEffectiveProfile() {
  const saved = loadSavedProfiles()[getProfileKey()] || {};
  return {
    nick: saved.nick || 'Профиль',
    avatar: saved.avatar !== undefined ? saved.avatar : '',
  };
}

function renderAvatarNode(container, profile) {
  if (!container) return;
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
  dlg.className = 'v2-glass-dialog v2-small-dialog';
  dlg.innerHTML = `
    <div class="v2-dialog-pad">
      <div class="v2-dialog-head">
        <h3>Аватар и профиль</h3>
        <button type="button" class="modal-close-x" data-v2close="v2-avatar-dialog">✕</button>
      </div>

      <div class="v2-ava-preview-area">
        <div class="v2-ava-ring">
          <div class="v2-ava-big" id="v2-ava-preview">А</div>
        </div>
        <div class="v2-ava-actions">
          <label class="v2-accent-btn" style="cursor:pointer;">
            Загрузить фото
            <input type="file" id="v2-ava-file" accept="image/*" hidden />
          </label>
          <button type="button" class="v2-ghost-btn danger" id="v2-ava-remove">Убрать аватар</button>
        </div>
      </div>

      <div>
        <div class="v2-group-label">Быстрый выбор аватара</div>
        <div class="v2-preset-row" id="v2-ava-presets"></div>
      </div>

      <form id="v2-nick-form" class="v2-nick-form">
        <div class="v2-group-label">Никнейм</div>
        <div style="display:flex; gap:8px;">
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
    btn.className = 'v2-preset-btn';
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
        showV2Toast('Аватар загружен');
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
    syncMergedModeInHeader();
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
      syncMergedModeInHeader();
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
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith('anitrack_')) sessionStorage.removeItem(k);
    });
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
// 5. ШАПКА APPLE GLASS + КНОПКА НАСТРОЕК + АВАТАР В ШАПКЕ
// =========================================================
function syncMergedModeInHeader() {
  const providerBtns = [...document.querySelectorAll('[data-provider]')];
  if (!providerBtns.length) return;
  const wrap = providerBtns[0].parentElement;

  let mergedBtn = wrap.querySelector('[data-provider="merged"]');
  if (!mergedBtn) {
    mergedBtn = document.createElement('button');
    mergedBtn.type = 'button';
    mergedBtn.className = providerBtns[0].className;
    mergedBtn.dataset.provider = 'merged';
    mergedBtn.textContent = 'Оба API';
    wrap.appendChild(mergedBtn);
  }

  mergedBtn.hidden = !prefs.mergedApi;
  if (prefs.mergedApi) {
    mergedBtn.click();
  } else if (mergedBtn.classList.contains('active')) {
    providerBtns[0].click();
  }
}

function syncHeaderUserPill() {
  const header = document.querySelector('header');
  if (!header) return;

  const logged = isUserLoggedIn();
  const logoutBtn = [...header.querySelectorAll('button')].find(
    (b) => b.textContent.trim().includes('Выйти')
  );
  const loginBtn = [...header.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === 'Войти'
  );

  let pill = document.querySelector('#v2-header-avatar-pill');
  if (!pill) {
    pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'v2-header-avatar-pill';
    pill.className = 'v2-user-pill';
    pill.title = 'Настроить аватар и никнейм';
    pill.innerHTML = `<span class="v2-mini-ava">А</span><span class="v2-mini-nick">Профиль</span>`;
    pill.addEventListener('click', openAvatarModal);

    if (logoutBtn) {
      logoutBtn.insertAdjacentElement('beforebegin', pill);
    } else if (loginBtn) {
      loginBtn.insertAdjacentElement('afterend', pill);
    } else {
      header.appendChild(pill);
    }
  }

  pill.hidden = !logged;
  if (logged) {
    const prof = getEffectiveProfile();
    renderAvatarNode(pill.querySelector('.v2-mini-ava'), prof);
    pill.querySelector('.v2-mini-nick').textContent = prof.nick;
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
      [...header.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Войти') ||
      header.lastElementChild;
    if (targetRef && targetRef.parentElement) {
      targetRef.parentElement.insertBefore(settingsBtn, targetRef);
    } else {
      header.appendChild(settingsBtn);
    }
  }
  settingsBtn.innerHTML = APPLE_GEAR_SVG;
  settingsBtn.addEventListener('click', openSettingsModal);

  syncMergedModeInHeader();
  syncHeaderUserPill();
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
  colorizeCardStatusBadges();

  new MutationObserver(() => {
    enhanceCatalogSelects();
    initAnimeDetailsModal();
    colorizeCardStatusBadges();
    syncHeaderUserPill();
  }).observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapUI);
} else {
  bootstrapUI();
}