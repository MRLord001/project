import { fetchLibertyReleaseById } from './providers/aniliberty.js?v=11';
import { findSynopsisByTitle } from './translate.js?v=11';

const STATUS_OPTIONS = [
  { value: '', label: 'Не в списке' },
  { value: 'watching', label: 'Смотрю' },
  { value: 'planned', label: 'В планах' },
  { value: 'completed', label: 'Просмотрено' },
  { value: 'dropped', label: 'Брошено' },
];

function findAnimeModal() {
  return [...document.querySelectorAll('dialog')].find(
    (d) => d.textContent.includes('Прогресс серий') || d.querySelector('textarea')
  );
}

function initModalV1() {
  const dialog = findAnimeModal();
  if (!dialog || dialog.dataset.v1Ready) return;
  dialog.dataset.v1Ready = '1';
  dialog.classList.add('v1-ambient-dialog');

  // Фоновое свечение от постера
  const glow = document.createElement('div');
  glow.className = 'v1-backdrop-glow';
  dialog.prepend(glow);

  // Поиск ключевых элементов внутри модалки
  const posterImg = dialog.querySelector('img');
  const titleEl = dialog.querySelector('h2, h3');
  const selects = [...dialog.querySelectorAll('select')];
  const statusSelect = selects.find((s) =>
    [...s.options].some((o) => o.textContent.includes('Смотрю'))
  );
  const scoreSelect = selects.find((s) =>
    [...s.options].some((o) => o.textContent.includes('Без оценки') || o.value === '10')
  );
  const textarea = dialog.querySelector('textarea');
  const commentForm = textarea?.closest('form') || textarea?.parentElement;

  // 1. Синхронизация свечения с постером
  function syncPosterGlow() {
    if (posterImg?.src) {
      dialog.style.setProperty('--v1-poster-url', `url("${posterImg.src}")`);
    }
  }
  if (posterImg) {
    posterImg.addEventListener('load', syncPosterGlow);
    new MutationObserver(syncPosterGlow).observe(posterImg, {
      attributes: true,
      attributeFilter: ['src'],
    });
    syncPosterGlow();
  }

  // 2. Замена <select> статуса на кнопки-пилюли
  let statusPillsWrap = null;
  if (statusSelect) {
    statusSelect.hidden = true;
    statusPillsWrap = document.createElement('div');
    statusPillsWrap.className = 'v1-status-pills';
    STATUS_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v1-pill-btn';
      btn.dataset.val = opt.value;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        statusSelect.value = opt.value;
        statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncControls();
      });
      statusPillsWrap.appendChild(btn);
    });
    statusSelect.insertAdjacentElement('afterend', statusPillsWrap);
  }

  // 3. Замена <select> оценки на шкалу кнопок 1..10
  let scorePillsWrap = null;
  if (scoreSelect) {
    scoreSelect.hidden = true;
    scorePillsWrap = document.createElement('div');
    scorePillsWrap.className = 'v1-score-pills';
    for (let i = 1; i <= 10; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v1-score-btn';
      btn.dataset.val = String(i);
      btn.textContent = String(i);
      btn.addEventListener('click', () => {
        const nextVal = scoreSelect.value === String(i) ? '' : String(i);
        scoreSelect.value = nextVal;
        scoreSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncControls();
      });
      scorePillsWrap.appendChild(btn);
    }
    scoreSelect.insertAdjacentElement('afterend', scorePillsWrap);
  }

  // 4. Прогресс-бар под счётчиком серий
  const epButtons = [...dialog.querySelectorAll('button')].filter((b) =>
    b.textContent.trim() === '+1'
  );
  let progressFill = null;
  let epContainer = null;
  if (epButtons.length) {
    epContainer = epButtons[0].parentElement;
    const track = document.createElement('div');
    track.className = 'v1-progress-track';
    progressFill = document.createElement('div');
    progressFill.className = 'v1-progress-fill';
    track.appendChild(progressFill);
    epContainer.insertAdjacentElement('afterend', track);
  }

  function syncProgressBar() {
    if (!epContainer || !progressFill) return;
    const match = epContainer.textContent.match(/(\d+)\s*\/\s*(\d+)/);
    if (match) {
      const cur = Number(match[1]);
      const total = Number(match[2]);
      const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;
      progressFill.style.width = `${pct}%`;
    } else {
      progressFill.style.width = '0%';
    }
  }

  // 5. Плашка входа для гостей вместо пустой формы комментария + живой счётчик 0/500
  let guestBanner = null;
  let charCounterEl = null;

  if (commentForm && textarea) {
    guestBanner = document.createElement('div');
    guestBanner.className = 'v1-guest-banner';
    guestBanner.innerHTML = `
      <span>Авторизуйтесь через Google или Email, чтобы делиться впечатлениями о тайтле.</span>
      <button type="button" class="v1-guest-login-btn">Войти</button>
    `;
    guestBanner.querySelector('button').addEventListener('click', () => {
      dialog.close?.();
      const headerLoginBtn = [...document.querySelectorAll('header button, nav button')].find(
        (b) => b.textContent.trim() === 'Войти'
      );
      headerLoginBtn?.click();
    });
    commentForm.insertAdjacentElement('beforebegin', guestBanner);

    charCounterEl = [...dialog.querySelectorAll('span, small, p')].find((el) =>
      el.textContent.includes('500 символов')
    );
    textarea.addEventListener('input', () => {
      if (charCounterEl) {
        charCounterEl.textContent = `${textarea.value.length} / 500`;
      }
    });
  }

  function syncAuthState() {
    if (!commentForm || !guestBanner) return;
    const headerLoginBtn = [...document.querySelectorAll('header button, nav button')].find(
      (b) => b.textContent.trim() === 'Войти' && !b.hidden && b.offsetParent !== null
    );
    const isGuest = Boolean(headerLoginBtn) || Boolean(textarea?.disabled);
    guestBanner.hidden = !isGuest;
    commentForm.hidden = isGuest;
  }

  function syncControls() {
    if (statusSelect && statusPillsWrap) {
      statusPillsWrap.querySelectorAll('.v1-pill-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.val === statusSelect.value);
      });
    }
    if (scoreSelect && scorePillsWrap) {
      scorePillsWrap.querySelectorAll('.v1-score-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.val === scoreSelect.value);
      });
    }
    syncProgressBar();
    syncAuthState();
  }

  // 6. Дозагрузка пустого описания для релизов AniLiberty
  let lastCheckedTitle = '';
  async function ensureSynopsisLoaded() {
    if (!dialog.open) return;
    const currentTitle = (titleEl?.textContent || '').trim();
    if (!currentTitle || currentTitle === lastCheckedTitle) return;
    lastCheckedTitle = currentTitle;

    const synopsisEl = [...dialog.querySelectorAll('p')].find((p) =>
      p.textContent.includes('Описание пока не добавлено')
    );
    if (!synopsisEl) return;

    const origTitleEl = titleEl?.nextElementSibling;
    const origTitle = (origTitleEl?.textContent || '').trim();
    const uid =
      dialog.dataset.uid ||
      document.querySelector('[data-uid].active, [data-uid]:hover')?.dataset.uid ||
      '';

    synopsisEl.textContent = 'Загружаем описание...';

    let desc = '';
    if (uid.startsWith('lib_')) {
      const fullRelease = await fetchLibertyReleaseById(uid);
      desc = fullRelease?.synopsis || '';
    }
    if (!desc) {
      desc = await findSynopsisByTitle(origTitle, currentTitle);
    }

    if ((titleEl?.textContent || '').trim() === currentTitle) {
      synopsisEl.textContent = desc || 'Описание пока не добавлено.';
    }
  }

  // Наблюдатель за открытием и обновлением содержимого модалки
  const modalObserver = new MutationObserver(() => {
    syncControls();
    ensureSynopsisLoaded();
  });

  modalObserver.observe(dialog, {
    attributes: true,
    attributeFilter: ['open', 'data-uid'],
    childList: true,
    subtree: true,
    characterData: true,
  });

  syncControls();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initModalV1);
} else {
  initModalV1();
}