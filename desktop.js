// ══════════════════════════════════════════════════════════════
// DESKTOP — the parts of the computer layout that CSS can't do
// desktop.js — loaded last, after app.js. Look and layout: desktop.css
// ══════════════════════════════════════════════════════════════
//
// Everything here checks DK.matches first. On phones and tablets each
// wrapper just calls the original function, so nothing changes there.

const DK = window.matchMedia('(min-width:760px) and (hover:hover) and (pointer:fine)');

const DK_STANDALONE = window.matchMedia('(display-mode: standalone)');

const _dkActive = id => !!document.getElementById('screen-' + id)?.classList.contains('active');

// ── Sidebar ──────────────────────────────────────────────────────
// Line icons replace the phone's emoji, and the pages that on the phone
// live under "More" get their own entry.
const DK_ICONS = {
  home:       '<path d="M3 11 12 3.5 21 11"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  calendar:   '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  schedule:   '<path d="M3 20.5h18"/><path d="M3.2 11.2 5 10.7l2.7 1.7 4.3-1.2-4.1-5.6 2-.6 6.1 4.9 3.3-.9a1.7 1.7 0 0 1 .9 3.3L6.5 16.1z"/>',
  swap:       '<path d="M4 8.5h15M15 4.5l4 4-4 4"/><path d="M20 15.5H5M9 11.5l-4 4 4 4"/>',
  statistics: '<path d="M4 20.5h16"/><path d="M6.5 17v-5M12 17V5M17.5 17V9"/>',
  crew:       '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.4-3.700 3-5.500 6.500-5.500s6.100 1.800 6.500 5.500"/><path d="M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 15c2 .8 3.200 2.500 3.500 5"/>',
  sync:       '<path d="M7 18.500a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 10.800a3.900 3.900 0 0 1-.6 7.700z"/>',
  settings:   '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  info:       '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 7.800v.2"/>',
  more:       '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.600"/>',
  update:     '<path d="M20 11.5a8 8 0 1 0-2.300 6.100"/><path d="M20.500 5.500v6h-6"/>',
  install:    '<rect x="3" y="4.500" width="18" height="12" rx="2"/><path d="M8.500 20h7M12 7.500v5.500M9.500 10.800 12 13.200l2.500-2.400"/>',
};
const _dkIcon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DK_ICONS[id]}</svg>`;
const DK_LINKS = [
  ['statistics', 'Statistics'],
  ['crew',       'Crew Directory'],
  ['sync',       'Roster Sync'],
  ['settings',   'Settings'],
  ['info',       'Info & Tutorial'],
];
function _dkSidebar(on) {
  document.querySelectorAll('.dk-link').forEach(b => b.remove());
  // swap the icons of the five phone buttons, and put the emoji back after
  for (const id of ['home', 'calendar', 'schedule', 'swap', 'more']) {
    const ic = document.querySelector(`#nav-${id} .nav-icon`);
    if (!ic.dataset.emoji) ic.dataset.emoji = ic.textContent;
    if (on) ic.innerHTML = _dkIcon(id); else ic.textContent = ic.dataset.emoji;
  }
  if (!on) return;
  const more = document.getElementById('nav-more');
  for (const [id, label] of DK_LINKS) {
    const b = document.createElement('button');
    b.className = 'nav-btn dk-link';
    b.id = 'nav-' + id;
    b.innerHTML = `<span class="nav-icon">${_dkIcon(id)}</span><span class="nav-label"></span>`;
    b.lastChild.textContent = label;
    b.title = label;
    b.onclick = () => nav(id);
    if (_dkActive(id)) { more.classList.remove('active'); b.classList.add('active'); }
    more.before(b);
  }
  if (!DK_STANDALONE.matches) {
    const b = document.createElement('button');
    b.className = 'nav-btn dk-link';
    b.id = 'dkInstall';
    b.innerHTML = `<span class="nav-icon">${_dkIcon('install')}</span><span class="nav-label">Install app</span>`;
    b.onclick = dkInstall;
    more.after(b);
  }
  if (_dkNew) _dkUpdateButton();
}

// ── Updates ──────────────────────────────────────────────────────
// index.html reloads into a new version once the page is hidden. A window on
// a computer can stay visible for days, so: look for a new version whenever
// the window gets the focus, and offer a button instead of waiting.
let _dkNew = '';
let _dkLooked = Date.now();
function _dkUpdateButton() {
  if (document.getElementById('dkUpdate')) return;
  const b = document.createElement('button');
  b.className = 'nav-btn dk-link';
  b.id = 'dkUpdate';
  b.title = 'Update CrewPSR';
  b.innerHTML = `<span class="nav-icon">${_dkIcon('update')}</span><span class="nav-label">Update now</span>`;
  b.onclick = () => location.reload();
  document.getElementById('nav-home').before(b);
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type !== 'NEW_VERSION' || e.data.version === APP_VERSION) return;
    _dkNew = e.data.version;
    if (DK.matches) _dkUpdateButton();
  });
  window.addEventListener('focus', () => {
    if (!DK.matches || Date.now() - _dkLooked < 60000) return;
    _dkLooked = Date.now();
    navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {});
  });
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
function _dkMarkDay() {
  document.querySelectorAll('.cal-day.dk-sel').forEach(c => c.classList.remove('dk-sel'));
  if (!DK.matches || !_detailDs) return;
  const cell = document.querySelector(`.cal-day[data-ds="${_detailDs}"]`);
  if (!cell) return;
  cell.classList.add('dk-sel');
}
function _dkClosePanels() {
  annStop();
  document.getElementById('dayDetailScreen').style.display = 'none';
  document.getElementById('customFlightsScreen').style.display = 'none';
}

(function wrapForDesktop() {
  const _nav = nav;
  nav = function (id) {
    if (DK.matches) { _dkClosePanels(); if (id === 'home') _dkDay = null; }
    _nav.apply(this, arguments);
    if (DK.matches && id === 'calendar') _dkGoTo(toDateStr(new Date()));
  };

  const _render = _renderDayDetail;
  _renderDayDetail = function () {
    _render.apply(this, arguments);
    _dkMarkDay();
  };

  const _navD = _navDay;
  _navDay = function () {
    _navD.apply(this, arguments);
    if (DK.matches) _dkGoTo(_detailDs, true);
  };

  const _cal = renderCalendar;
  renderCalendar = function () {
    if (DK.matches) _dkCalendar(); else _cal.apply(this, arguments);
  };

  const _homeR = renderHome;
  renderHome = function () {
    _homeR.apply(this, arguments);
    if (DK.matches) _dkHome();
  };

  const _theme = applyTheme;
  applyTheme = function () {
    _theme.apply(this, arguments);
    _dkTitleBar();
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

// ── Calendar: the months scroll, as on the phone ─────────────────
// Each month carries its own title and hours, which stay in sight (sticky)
// while that month is on screen.
let _dkMonth = null; // { y, m }: the month at the top of the view
let _dkRefresh = null;

const _dkBlock = (y, m) => document.querySelector(`#calScroll .cal-month-block[data-ym="${y}-${m}"]`);

function _dkCalendar() {
  const screen = document.getElementById('screen-calendar');
  const now = new Date();
  if (!_dkMonth) _dkMonth = { y: now.getFullYear(), m: now.getMonth() };
  if (_calObserver) { _calObserver.disconnect(); _calObserver = null; }
  // an edit rebuilds the months: come back to the same point
  const { y, m } = _dkMonth;
  const old = _dkBlock(y, m);
  const into = old ? document.getElementById('calScroll').scrollTop - old.offsetTop : 0;
  screen.innerHTML = `
    <div class="cal-topbar dk-head">
      <h1>Calendar</h1>
      <div class="dk-seg">
        <button onclick="_dkShiftMonth(-1)" aria-label="Previous month">‹</button>
        <button onclick="_dkGoTo(toDateStr(new Date()))">Today</button>
        <button onclick="_dkShiftMonth(1)" aria-label="Next month">›</button>
      </div>
      <div class="dk-spacer"></div>
      ${APP.syncLoggedIn ? `<button class="dk-tool" onclick="syncPushThenNotify()">Sync</button>` : ''}
      <button class="dk-tool" onclick="triggerRosterImport()">Import</button>
    </div>
    <div class="cal-scroll" id="calScroll"></div>`;
  const scroll = document.getElementById('calScroll');
  for (let o = -CAL_PAST; o <= CAL_FUTURE; o++) {
    const d = new Date(now.getFullYear(), now.getMonth() + o, 1);
    scroll.appendChild(_dkMonthBlock(d.getFullYear(), d.getMonth(), toDateStr(now)));
  }
  const block = _dkBlock(y, m);
  if (block) scroll.scrollTop = block.offsetTop + into;
  scroll.addEventListener('scroll', _dkTrackMonth, { passive: true });
  _dkMarkDay();
  // an edit redraws the calendar: refresh the open day too
  clearTimeout(_dkRefresh);
  _dkRefresh = setTimeout(() => {
    if (_dkActive('calendar') && document.getElementById('dayDetailScreen').style.display === 'flex') _renderDayDetail();
  }, 0);
}
function _dkMonthBlock(y, m, todayStr) {
  const block = _buildMonthBlock(y, m, todayStr);
  block.dataset.ym = `${y}-${m}`;
  const { ft, dp } = _calcMonthHours(y, m);
  block.querySelector('.cal-month-sentinel').innerHTML = `<h2>${MONTHS[m]} <span>${y}</span></h2>
    ${ft > 0 || dp > 0 ? `<div class="dk-hours"><b>${fmtHours(ft)}</b> flight<i></i><b>${fmtHours(dp)}</b> duty</div>` : ''}`;
  block.querySelectorAll('.cal-dow').forEach((el, i) => { el.textContent = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]; });
  block.querySelectorAll('.cal-day[data-ds]').forEach(c => {
    const t = _dkStart(c.dataset.ds);
    if (t) { const el = document.createElement('div'); el.className = 'dk-t'; el.textContent = t; c.appendChild(el); }
  });
  return block;
}
function _dkTrackMonth() {
  const scroll = document.getElementById('calScroll');
  if (!scroll?.clientHeight) return; // hidden: everything measures 0
  let cur = null;
  for (const b of scroll.children) { if (b.offsetTop > scroll.scrollTop + 2) break; cur = b; }
  if (!cur) return;
  const [y, m] = cur.dataset.ym.split('-').map(Number);
  _dkMonth = { y, m };
}
function _dkShowMonth(y, m) {
  const block = _dkBlock(y, m);
  if (!block) return; // before the first or after the last month
  _dkMonth = { y, m };
  document.getElementById('calScroll').scrollTop = block.offsetTop;
}
function _dkShiftMonth(dir) {
  const d = new Date(_dkMonth.y, _dkMonth.m + dir, 1);
  _dkShowMonth(d.getFullYear(), d.getMonth());
}
// Opens a day. near: move only as much as needed to see it (arrow keys).
function _dkGoTo(ds, near) {
  const [y, m] = ds.split('-').map(Number);
  if (!_dkBlock(y, m - 1)) _dkCalendar();
  if (!near) _dkShowMonth(y, m - 1);
  document.querySelector(`#calScroll .cal-day[data-ds="${ds}"]`)?.scrollIntoView({ block: 'nearest' });
  openDay(ds);
}
window.addEventListener('resize', () => {
  if (DK.matches && _dkActive('calendar') && _dkMonth) _dkShowMonth(_dkMonth.y, _dkMonth.m);
});

// ── One day, in words and times ──────────────────────────────────
const DK_LEAVE = { AL: 'Annual Leave', VTO: 'Voluntary Time Off', SICK: 'Sick Leave', UL: 'Unpaid Leave', PL: 'Parental Leave', FML: 'Family Leave', SWAP: 'Off (swap)' };

function _dkReport(ds) {
  const assign = APP.assignments?.[ds];
  if (['A1E', 'A1L', 'A2E', 'A2L'].includes(assign)) {
    const p = schedDay(ds)?.[assign.startsWith('A2') ? 'a2' : 'a1'];
    return (assign.endsWith('L') ? p?.reportLate : p?.reportEarly) || null;
  }
  const fl = _getFlights(ds, assign);
  return fl.length ? calcReport(fl) : null;
}
// First time that matters on the day: report, standby or training start.
function _dkStart(ds) {
  const d = APP.assignDetails?.[ds];
  return _dkReport(ds) || (['HSBY', 'AD'].includes(APP.assignments?.[ds]) ? d?.start : null) || d?.training?.start || '';
}
function _dkInfo(ds) {
  const assign = APP.assignments?.[ds];
  const detail = APP.assignDetails?.[ds];
  const day = cycleDay(APP.roster, ds);
  const lbl = shiftLabel(day);
  const type = DK_LEAVE[assign] ? 'off' : shiftType(day);
  const flights = _getFlights(ds, assign);
  let title = DK_LEAVE[assign] || lbl.main, sub = DK_LEAVE[assign] ? '' : lbl.sub;
  const range = d => d?.start && d?.end ? `${d.start} – ${d.end}` : d?.start ? `from ${d.start}` : '';
  if (assign === 'HSBY' || assign === 'AD') {
    sub = [lbl.main, range(detail)].filter(Boolean).join(' · ');
    title = assign === 'HSBY' ? 'Home Standby' : 'Airport Duty';
  }
  if (detail?.training) {
    const t = ['Training ' + (detail.training.code || ''), detail.training.place, range(detail.training)].filter(Boolean).join(' · ');
    if (flights.length) sub = t; else { title = 'Training ' + (detail.training.code || ''); sub = [detail.training.place, range(detail.training)].filter(Boolean).join(' · '); }
  }
  return { ds, assign, day, type, flights, title, sub, cls: _cellClass(assign, shiftType(day), ds, detail), tag: _cellSub(ds, assign, shiftType(day), schedDay(ds)) };
}

// ── Home: the week on top, the chosen day below ──────────────────
let _dkDay = null;

function _dkPick(ds) { _dkDay = ds; _dkHome(); }

function _dkHome() {
  const screen = document.getElementById('screen-home');
  let el = document.getElementById('dkHome');
  if (!el) { el = document.createElement('div'); el.id = 'dkHome'; screen.prepend(el); }
  // never redraw under the cursor while an ACT time is being typed
  if (el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;

  const now = new Date();
  const today = toDateStr(now);
  const week = Array.from({ length: 7 }, (_, i) => toDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)));
  if (!week.includes(_dkDay)) _dkDay = today;
  const d = _dkInfo(_dkDay);
  const date = new Date(_dkDay + 'T12:00:00');
  const ms = calcMonthStats(date.getFullYear(), date.getMonth());

  const tiles = week.map((ds, i) => {
    const w = _dkInfo(ds), dt = new Date(ds + 'T12:00:00');
    return `<button class="dk-tile ${w.cls}${ds === _dkDay ? ' on' : ''}" onclick="_dkPick('${ds}')">
      <span class="dk-tile-d">${i === 0 ? 'Today' : DOW[dt.getDay()]}<b>${dt.getDate()}</b></span>
      <span class="dk-tile-t">${w.tag || w.title}</span>
      <span class="dk-tile-r">${_dkStart(ds) || (w.tag && w.type !== 'off' ? w.title : '&nbsp;')}</span></button>`;
  }).join('');

  const { ft, dp } = calcDayFtDp(_dkDay);
  const report = _dkReport(_dkDay), out = calcCheckout(_dkDay, d.assign);
  const fig = (label, v) => v ? `<div><span>${label}</span><b>${v}</b></div>` : '';
  const figs = fig('Report', report) + fig('Checkout', out) + fig('Flight time', ft > 0 && fmtHours(ft)) + fig('Duty period', dp > 0 && fmtHours(dp));

  let live = '';
  const cur = _dkDay === today ? _findCurrentFlight() : null;
  if (cur) {
    const t = Date.now();
    live = cur.state === 'air' ? `<b>${_fmtDur(cur.f.arrAt - t)}</b> to landing in ${cur.f.to}`
      : cur.state === 'next' ? `<b>${_fmtDur(cur.f.depAt - t)}</b> to departure for ${cur.f.to}` : `<b>Landed</b> in ${cur.f.to} at ${cur.f.arr}`;
  }

  el.innerHTML = `
    <div class="dk-head"><h1>${DAYS_FULL[date.getDay()]} <span>${date.getDate()} ${MONTHS[date.getMonth()]}</span></h1>
      <div class="dk-spacer"></div>
      <button class="dk-tool" onclick="_dkOpenInCalendar()">${d.assign ? 'Edit duty' : 'Add duty'}</button></div>
    <div class="dk-week-strip">${tiles}</div>
    <div class="dk-cols"><div class="dk-main">
      <section class="dk-pane dk-duty">
        <div class="dk-duty-top ${d.cls}">
          <div class="dk-duty-name"><h2>${d.title || 'Day off'}</h2><p>${d.sub || '&nbsp;'}</p></div>
          ${live ? `<div class="dk-live">${live}</div>` : ''}
        </div>
        ${figs ? `<div class="dk-figs">${figs}</div>` : ''}
        ${d.flights.length ? _dkTimeline(_dkDay) + _dkFlights(_dkDay)
          : `<div class="dk-none">${d.type === 'off' ? 'Enjoy your day off' : d.assign ? 'No flights on this day' : 'No duty entered for this day yet'}</div>`}
      </section>
      <section class="dk-pane dk-month"><h3>${ms.label}</h3><div class="dk-figs">
        ${fig('Flight time', fmtHours(ms.ft)) + fig('Duty period', fmtHours(ms.dp)) + fig('Flying days', String(ms.flyingDays)) + fig('Sectors', String(ms.sectors))}</div></section>
      </div>
      <aside class="dk-side-col">${_dkPeople(d)}</aside>
    </div>`;
}
function _dkOpenInCalendar() { const ds = _dkDay; nav('calendar'); _dkGoTo(ds); }

// Report → flights → checkout, drawn to scale.
function _dkTimeline(ds) {
  const tl = getDutyTimeline(ds);
  if (!tl?.flights?.length) return '';
  const a = tl.reportAt.getTime(), z = tl.flights[tl.flights.length - 1].arrAt.getTime() + 30 * 60000;
  const pc = t => Math.min(100, Math.max(0, (t - a) / (z - a) * 100)).toFixed(2);
  const now = Date.now();
  return `<div class="dk-line" aria-hidden="true"><div class="dk-rail"></div>
    ${tl.flights.map(f => `<div class="dk-leg${now >= f.arrAt ? ' done' : ''}" style="left:${pc(f.depAt.getTime())}%;width:${(pc(f.arrAt.getTime()) - pc(f.depAt.getTime())).toFixed(2)}%"><span>${f.to}</span></div>`).join('')}
    ${now > a && now < z ? `<div class="dk-now" style="left:${pc(now)}%"></div>` : ''}</div>`;
}

// Flights table. On the day itself DEP and ARR can be typed (ACT times).
function _dkFlights(ds) {
  const tl = getDutyTimeline(ds);
  if (!tl?.flights?.length) return '';
  const today = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
  const live = ds === toDateStr(today) || ds === toDateStr(y);
  const cell = (f, k) => {
    const act = f[k + 'IsActual'], est = f[k + 'Est'], v = f[k];
    if (!live) return `<td><b>${v}</b></td>`;
    return `<td><input class="dk-time${act ? ' act' : ''}" value="${v}" maxlength="5" inputmode="numeric" spellcheck="false"
      aria-label="${f.route} ${k === 'dep' ? 'departure' : 'landing'}" onfocus="this.select()"
      onkeydown="if(event.key==='Enter')this.blur();if(event.key==='Escape'){this.value='${v}';this.blur()}"
      onblur="_dkSetTime(this,'${ds}',${f.idx},'${k}','${v}','${est}')"><small>${act ? 'ACT' + (v !== est ? ' · EST ' + est : '') : 'EST'}</small></td>`;
  };
  return `<table class="dk-fl"><thead><tr><th>Flight</th><th>Departure</th><th>Landing</th><th>Time</th></tr></thead><tbody>
    ${tl.flights.map(f => `<tr><td class="dk-r">${f.from}<i></i>${f.to}</td>${cell(f, 'dep')}${cell(f, 'arr')}<td>${_fmtFt(f.ft)}</td></tr>`).join('')}
    </tbody></table>${live ? '<p class="dk-hint">Click a time to enter the actual one. Clear it to go back to the estimate.</p>' : ''}`;
}
function _dkSetTime(input, ds, idx, field, shown, est) {
  let v = input.value.trim().replace('.', ':');
  if (/^\d{3,4}$/.test(v)) v = v.slice(0, -2) + ':' + v.slice(-2);
  if (v === shown) { input.value = shown; return; }
  if (v && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) { input.value = shown; return; }
  v = v ? v.padStart(5, '0') : null;
  const typed = (getActualFlt(ds, idx)?.order || []).length;
  if (v === est && !typed) v = null;
  setActualField(ds, idx, field, v);
  setTimeout(() => { renderFlightCountdown(); _dkHome(); }, 0);
}

function _dkPeople(d) {
  const crew = r => (APP.crew?.[r] || []).filter(m => m && (m.name || (m.code && m.code.trim())));
  // Rosters without names in the directory share one line instead of a row each.
  const list = (title, items, colour) => {
    if (!items.length) return '';
    const known = items.filter(c => crew(c.roster).length), rest = items.filter(c => !crew(c.roster).length);
    return `<section class="dk-pane"><h3>${title}</h3>${known.map(c => _buildRosterCard(c.roster, crew(c.roster), colour(c), '')).join('')}
      ${rest.length ? `<p>Roster ${rest.map(c => c.roster + (c.certain === false ? ' (check rest)' : '')).join(', ')}</p>` : ''}</section>`;
  };
  const swapCol = c => c.certain === false ? 'var(--yellow)' : 'var(--green)';
  if (d.type === 'off') return DK_LEAVE[d.assign] ? '' : list('You could work instead of', reverseSwapCandidates(d.day, d.ds), swapCol);
  return list('Available for swap', swapCandidates(APP.roster, d.day), swapCol)
    + list('Same shift', getSameShiftCrew(d.ds).map(roster => ({ roster })), () => 'var(--blue)');
}
setInterval(() => { if (DK.matches && _dkActive('home') && !document.hidden) _dkHome(); }, 30000);

// ── The window's title bar takes the colour of the sidebar ───────
const _dkThemeMeta = document.querySelector('meta[name="theme-color"]');
const _dkThemeOrig = _dkThemeMeta?.content;
function _dkTitleBar() {
  if (!_dkThemeMeta) return;
  _dkThemeMeta.content = DK.matches ? getComputedStyle(document.body).backgroundColor : _dkThemeOrig;
}

// Installed app: no browser menu on the background, as in any other program.
document.addEventListener('contextmenu', e => {
  if (DK.matches && DK_STANDALONE.matches && !e.target.closest('input, textarea, select, a') && !String(getSelection())) e.preventDefault();
});

// ── Keyboard: Esc closes dialogs, ← → change day in the calendar ─
document.addEventListener('keydown', e => {
  if (!DK.matches || e.ctrlKey || e.metaKey || e.altKey) return;
  const open = document.querySelector('.modal-backdrop.open');
  if (e.key === 'Escape' && open) { closeModal(open.id); return; }
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (open || !(_dkActive('calendar') || _dkActive('home')) || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (document.getElementById('customFlightsScreen').style.display === 'block') return;
  if (document.querySelector('#importPreviewScreen, #sharedRosterScreen')) return;
  const dir = e.key === 'ArrowLeft' ? -1 : 1;
  if (_dkActive('calendar')) { _navDay(dir); return; }
  const d = new Date((_dkDay || toDateStr(new Date())) + 'T12:00:00');
  d.setDate(d.getDate() + dir);
  const last = new Date(); last.setDate(last.getDate() + 6);
  if (toDateStr(d) >= toDateStr(new Date()) && toDateStr(d) <= toDateStr(last)) _dkPick(toDateStr(d));
});

// ── Window made narrow or wide again ─────────────────────────────
function _dkApply() {
  _dkSidebar(DK.matches);
  _dkTitleBar();
  document.getElementById('dkHome')?.remove();
  if (document.getElementById('mainApp').style.display === 'none') return;
  _dkClosePanels();
  document.getElementById('screen-calendar').innerHTML = ''; // the two layouts build it differently
  if (_dkActive('home')) renderHome();
  if (_dkActive('calendar')) { renderCalendar(); if (DK.matches) openDay(_detailDs || toDateStr(new Date())); }
  if (_dkActive('schedule')) renderSchedContent();
}
DK.addEventListener('change', _dkApply);
_dkApply();
