// ══════════════════════════════════════════════════════════════
// DESKTOP — the parts of the computer layout that CSS can't do
// desktop.js — loaded last, after app.js. Look and layout: desktop.css
// ══════════════════════════════════════════════════════════════
//
// Everything here checks DK.matches first. On phones and tablets each
// wrapper just calls the original function, so nothing changes there.

const DK = window.matchMedia('(min-width:1000px) and (hover:hover) and (pointer:fine)');

const DK_STANDALONE = window.matchMedia('(display-mode: standalone)');

const _dkActive = id => !!document.getElementById('screen-' + id)?.classList.contains('active');

// ── Sidebar: the pages that on the phone live under "More" ───────
const DK_LINKS = [
  ['statistics', '📊', 'Statistics'],
  ['crew',       '👥', 'Crew Directory'],
  ['sync',       '☁️', 'Roster Sync'],
  ['settings',   '⚙️', 'Settings'],
  ['info',       'ℹ️', 'Info & Tutorial'],
];
function _dkSidebar(on) {
  document.querySelectorAll('.dk-link').forEach(b => b.remove());
  if (!on) return;
  const more = document.getElementById('nav-more');
  for (const [id, icon, label] of DK_LINKS) {
    const b = document.createElement('button');
    b.className = 'nav-btn dk-link';
    b.id = 'nav-' + id;
    b.innerHTML = `<span class="nav-icon">${icon}</span><span class="nav-label"></span>`;
    b.lastChild.textContent = label;
    b.onclick = () => nav(id);
    if (_dkActive(id)) { more.classList.remove('active'); b.classList.add('active'); }
    more.before(b);
  }
  if (!DK_STANDALONE.matches) {
    const b = document.createElement('button');
    b.className = 'nav-btn dk-link';
    b.id = 'dkInstall';
    b.innerHTML = `<span class="nav-icon">💻</span><span class="nav-label">Install app</span>`;
    b.onclick = dkInstall;
    more.after(b);
  }
}

// ── Install on the computer ──────────────────────────────────────
// Chrome and Edge hand us their install dialog through an event; the other
// browsers (or an app that is already installed) get written instructions.
let _dkPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  if (!DK.matches) return; // Android keeps the browser's own banner
  e.preventDefault();
  _dkPrompt = e;
});
window.addEventListener('appinstalled', () => {
  _dkPrompt = null;
  document.getElementById('dkInstall')?.remove();
});
function dkInstall() {
  if (_dkPrompt) {
    const p = _dkPrompt;
    _dkPrompt = null; // the browser allows one use per event
    p.prompt();
    return;
  }
  document.getElementById('settingModalTitle').textContent = 'Install CrewPSR on this computer';
  document.getElementById('settingModalBody').innerHTML = `
    <div style="font-size:14px;line-height:1.7;color:var(--text2);margin:10px 0 18px">
      <div style="margin-bottom:8px"><strong>Chrome</strong> — menu ⋮ → Cast, save and share → Install page as app</div>
      <div style="margin-bottom:8px"><strong>Edge</strong> — menu ⋯ → More tools → Apps → Install this site as an app</div>
      <div style="margin-bottom:8px"><strong>Safari on Mac</strong> — File → Add to Dock</div>
      <div>Already installed? Open CrewPSR from the Start menu, the desktop or the Dock.</div>
    </div>
    <button class="btn" onclick="closeModal('settingModal')">OK</button>`;
  document.getElementById('settingModal').classList.add('open');
}

// ── Calendar: day detail stays open as a side panel ──────────────
function _dkMarkDay(scroll) {
  document.querySelectorAll('.cal-day.dk-sel').forEach(c => c.classList.remove('dk-sel'));
  if (!DK.matches || !_detailDs) return;
  const cell = document.querySelector(`.cal-day[data-ds="${_detailDs}"]`);
  if (!cell) return;
  cell.classList.add('dk-sel');
  if (scroll) cell.scrollIntoView({ block: 'nearest' });
}
function _dkClosePanels() {
  document.getElementById('dayDetailScreen').style.display = 'none';
  document.getElementById('customFlightsScreen').style.display = 'none';
}

(function wrapForDesktop() {
  const _nav = nav;
  nav = function (id) {
    if (DK.matches) _dkClosePanels();
    _nav.apply(this, arguments);
    if (DK.matches && id === 'calendar') openDay(toDateStr(new Date()));
  };

  const _render = _renderDayDetail;
  _renderDayDetail = function () {
    _render.apply(this, arguments);
    _dkMarkDay(false);
  };

  const _navD = _navDay;
  _navDay = function () {
    _navD.apply(this, arguments);
    if (DK.matches) _dkMarkDay(true);
  };

  // An edit redraws the calendar while it is on screen: stay on the same
  // month (the original jumps to the current one) and refresh the panel.
  let refresh = null;
  let shown = false;
  const _cal = renderCalendar;
  renderCalendar = function () {
    const sc = document.getElementById('calScroll');
    const keep = DK.matches && shown && _dkActive('calendar') && sc ? sc.scrollTop : null;
    _cal.apply(this, arguments);
    shown = _dkActive('calendar');
    if (!DK.matches || !shown) return;
    _dkMarkDay(false);
    if (keep === null) return;
    // registered after the original's own frame callback, so it runs last
    requestAnimationFrame(() => { document.getElementById('calScroll').scrollTop = keep; });
    clearTimeout(refresh);
    refresh = setTimeout(() => {
      if (document.getElementById('dayDetailScreen').style.display === 'flex') _renderDayDetail();
    }, 0);
  };

  const _sched = renderSchedContent;
  renderSchedContent = function () {
    if (DK.matches) _dkWeek(); else _sched.apply(this, arguments);
  };
})();

// ── Schedule: the whole week at once ─────────────────────────────
function _dkWeek() {
  const names = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 0: 'Sunday' };
  const today = new Date().getDay();
  const cell = (report, flights) => {
    if (!flights || !flights.length) return `<td><div class="seg-note" style="color:var(--text3)">Not known yet</div></td>`;
    return `<td><div class="seg-report"><span>Report</span><strong>${report || '—'}</strong></div>` +
      flights.map(f => `<div class="seg-flight"><div class="seg-route">${f.route}</div>
        <div class="seg-times">${f.dep} → ${f.arr}</div>${f.note ? `<div class="seg-note">⚠️ ${f.note}</div>` : ''}</div>`).join('') + `</td>`;
  };
  const rows = [1, 2, 3, 4, 5, 6, 0].filter(d => SCHEDULE.days[d]).map(d => {
    const { a1, a2 } = SCHEDULE.days[d];
    return `<tr class="${d === today ? 'today' : ''}"><td><div class="dk-day">${names[d]}</div></td>
      ${cell(a1.reportEarly, a1.early)}${cell(a2.reportEarly, a2.early)}
      ${cell(a1.reportLate, a1.late)}${cell(a2.reportLate, a2.late)}</tr>`;
  }).join('');
  document.getElementById('schedContent').innerHTML = `
    <table class="dk-week"><thead><tr><th></th>
      <th class="early">☀️ Early · Aereo 1</th><th class="early">☀️ Early · Aereo 2</th>
      <th class="late">🌙 Late · Aereo 1</th><th class="late">🌙 Late · Aereo 2</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
}

// ── Home: click a day to open it in the calendar ─────────────────
document.getElementById('homeSlides').addEventListener('click', e => {
  if (!DK.matches || !e.target.closest('.today-hero')) return;
  const i = [...document.getElementById('homeSlides').children].indexOf(e.target.closest('.home-slide'));
  if (i < 0) return;
  const d = new Date();
  d.setDate(d.getDate() + i);
  nav('calendar');
  openDay(toDateStr(d));
  // after the calendar has scrolled itself to the current month
  requestAnimationFrame(() => requestAnimationFrame(() => _dkMarkDay(true)));
});

// ── Keyboard: Esc closes dialogs, ← → change day in the calendar ─
document.addEventListener('keydown', e => {
  if (!DK.matches || e.ctrlKey || e.metaKey || e.altKey) return;
  const open = document.querySelector('.modal-backdrop.open');
  if (e.key === 'Escape' && open) { closeModal(open.id); return; }
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (open || !_dkActive('calendar') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (document.getElementById('customFlightsScreen').style.display === 'block') return;
  if (document.querySelector('#importPreviewScreen, #sharedRosterScreen')) return;
  _navDay(e.key === 'ArrowLeft' ? -1 : 1);
});

// ── Window made narrow or wide again ─────────────────────────────
function _dkApply() {
  _dkSidebar(DK.matches);
  if (document.getElementById('mainApp').style.display === 'none') return;
  _dkClosePanels();
  if (DK.matches && _dkActive('calendar')) openDay(_detailDs || toDateStr(new Date()));
  if (_dkActive('schedule')) renderSchedContent();
}
DK.addEventListener('change', _dkApply);
_dkApply();
