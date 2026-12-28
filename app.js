const SPEECH_LANG_MAP = {
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
};

const els = {
  updatedAt: document.getElementById('updatedAt'),
  streakBadge: document.getElementById('streakBadge'),
  archiveCount: document.getElementById('archiveCount'),
  todayGrid: document.getElementById('todayGrid'),
  archiveList: document.getElementById('archiveList'),
  panelToday: document.getElementById('panelToday'),
  panelArchive: document.getElementById('panelArchive'),
  langFilter: document.getElementById('langFilter'),
};

let allPublished = [];
let activeLang = 'all';
let flippedToday = new Set();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function speakWord(text, langCode) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = SPEECH_LANG_MAP[langCode] || 'en-US';
  utter.rate = langCode === 'en' ? 0.92 : 0.85;
  window.speechSynthesis.speak(utter);
}

function loadStreak() {
  try {
    return JSON.parse(localStorage.getItem('dvc_streak') || '{"count":0,"lastDate":""}');
  } catch {
    return { count: 0, lastDate: '' };
  }
}

function updateStreakBadge() {
  const s = loadStreak();
  els.streakBadge.textContent = `🔥 ${s.count} hari streak`;
}

function recordStudyCompletion(todayDate, totalCards) {
  if (flippedToday.size < totalCards) return;
  const s = loadStreak();
  if (s.lastDate === todayDate) return;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextCount = s.lastDate === yesterday ? s.count + 1 : 1;
  localStorage.setItem('dvc_streak', JSON.stringify({ count: nextCount, lastDate: todayDate }));
  updateStreakBadge();
}

function renderToday(todayData) {
  const items = todayData.items || [];
  els.updatedAt.textContent = `Update ${todayData.updated_at || todayData.date}`;

  els.todayGrid.innerHTML = items
    .map(
      (item) => `
      <article class="flip-card" data-id="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="Balik kartu ${escapeHtml(item.word)}">
        <div class="flip-card__inner">
          <div class="flip-card__face flip-card__front">
            <div class="card-top">
              <span class="lang-badge" data-lang="${escapeHtml(item.lang)}">${escapeHtml(item.langLabel)}</span>
              <button type="button" class="btn-audio" data-speak="${escapeHtml(item.word)}" data-lang="${escapeHtml(item.lang)}" title="Dengarkan pelafalan">🔊</button>
            </div>
            <div class="card-front-center">
              <h2 class="card-word">${escapeHtml(item.word)}</h2>
            </div>
            <span class="card-tap-hint">Ketuk untuk melihat arti</span>
          </div>

          <div class="flip-card__face flip-card__back">
            <div class="card-top">
              <span class="lang-badge" data-lang="${escapeHtml(item.lang)}">${escapeHtml(item.langLabel)}</span>
              <button type="button" class="btn-audio" data-speak="${escapeHtml(item.word)}" data-lang="${escapeHtml(item.lang)}" title="Dengarkan pelafalan">🔊</button>
            </div>
            <p class="card-reading">${escapeHtml(item.reading)}</p>
            <p class="card-meaning">${escapeHtml(item.meaning)}</p>
            <div class="card-example-box">
              <p class="card-example">${escapeHtml(item.example)}</p>
              <p class="card-example-id">${escapeHtml(item.exampleTranslation)}</p>
            </div>
          </div>
        </div>
      </article>`
    )
    .join('');

  els.todayGrid.querySelectorAll('.flip-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      const speakBtn = e.target.closest('button[data-speak]');
      if (speakBtn) {
        e.stopPropagation();
        speakWord(speakBtn.dataset.speak, speakBtn.dataset.lang);
        return;
      }
      card.classList.toggle('is-flipped');
      flippedToday.add(card.dataset.id);
      recordStudyCompletion(todayData.date, items.length);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });
}

function renderArchive() {
  const filtered =
    activeLang === 'all' ? allPublished : allPublished.filter((item) => item.lang === activeLang);

  els.archiveCount.textContent = allPublished.length;
  els.archiveList.innerHTML = filtered
    .map(
      (item) => `
      <article class="archive-card">
        <div class="archive-card__head">
          <span class="lang-badge" data-lang="${escapeHtml(item.lang)}">${escapeHtml(item.langLabel)}</span>
          <span class="archive-card__date">${escapeHtml(item.date || '')}</span>
        </div>
        <div class="archive-card__head">
          <h3 class="archive-card__word">${escapeHtml(item.word)}</h3>
          <button type="button" class="btn-audio" data-speak="${escapeHtml(item.word)}" data-lang="${escapeHtml(item.lang)}" title="Dengarkan">🔊</button>
        </div>
        <p class="archive-card__reading">${escapeHtml(item.reading)}</p>
        <p class="archive-card__meaning">${escapeHtml(item.meaning)}</p>
      </article>`
    )
    .join('');

  els.archiveList.querySelectorAll('button[data-speak]').forEach((btn) => {
    btn.addEventListener('click', () => speakWord(btn.dataset.speak, btn.dataset.lang));
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    els.panelToday.hidden = target !== 'today';
    els.panelArchive.hidden = target !== 'archive';
  });
});

els.langFilter?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-lang]');
  if (!btn) return;
  activeLang = btn.dataset.lang;
  els.langFilter.querySelectorAll('.filter-pill').forEach((p) => {
    p.classList.toggle('is-active', p === btn);
  });
  renderArchive();
});

async function init() {
  updateStreakBadge();
  try {
    const [todayRes, pubRes] = await Promise.all([
      fetch(`./data/today.json?v=${Date.now()}`, { cache: 'no-store' }),
      fetch(`./data/published.json?v=${Date.now()}`, { cache: 'no-store' }),
    ]);
    const todayData = await todayRes.json();
    allPublished = await pubRes.json();
    renderToday(todayData);
    renderArchive();
  } catch (err) {
    console.error('Gagal memuat data:', err);
    els.updatedAt.textContent = 'Gagal memuat data';
  }
}

init();
