// ══════════════════════════════════════════════════════════════
// INJECT STYLES
// ══════════════════════════════════════════════════════════════
(function injectStyles() {
  if (document.getElementById('dd-styles')) return;
  const s = document.createElement('style');
  s.id = 'dd-styles';
  s.textContent = `
    /* ── Day Detail ── */
    #dayDetailScreen {
      position: fixed; inset: 0; background: var(--bg);
      z-index: 200; display: flex; flex-direction: column; overflow: hidden;
    }
    .dd-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 16px;
      height: calc(52px + env(safe-area-inset-top) + min(env(safe-area-inset-top), 1px) * 18);
      padding-top: calc(env(safe-area-inset-top) + min(env(safe-area-inset-top), 1px) * 26);
      background: var(--surface); border-bottom: 1px solid var(--border);
      flex-shrink: 0; gap: 8px;
    }
    .dd-back {
      background: none; border: none; font-family: 'Outfit', sans-serif;
      font-size: 15px; font-weight: 600; color: var(--blue);
      cursor: pointer; padding: 4px 0; white-space: nowrap;
    }
    .dd-daynav { display: flex; gap: 6px; flex-shrink: 0; }
    .dd-navbtn {
      background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      font-family: 'Outfit', sans-serif; font-size: 12px; font-weight: 600;
      color: var(--text2); cursor: pointer; padding: 5px 10px; white-space: nowrap;
    }
    .dd-body { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 20px 16px 8px; }
    .dd-date-block { margin-bottom: 20px; }
    .dd-date { font-size: 20px; font-weight: 700; color: var(--text); margin-bottom: 8px; line-height: 1.2; }
    .dd-cycle-badge {
      display: inline-flex; align-items: center; padding: 3px 10px;
      border-radius: 20px; font-size: 11px; font-weight: 700;
      letter-spacing: 0.5px; text-transform: uppercase;
    }
    .dd-cycle-badge.early { background: var(--early-lt); color: var(--early); }
    .dd-cycle-badge.late  { background: var(--late-lt);  color: var(--late);  }
    .dd-cycle-badge.off   { background: var(--off-lt);   color: var(--off);   }
    .dd-cycle-sub { font-size: 12px; color: var(--text3); margin-top: 5px; }
    .dd-card {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 14px; padding: 14px 16px; margin-bottom: 12px;
    }
    .dd-report {
      display: flex; align-items: baseline; gap: 10px;
      padding-bottom: 12px; border-bottom: 1px solid var(--border); margin-bottom: 2px;
    }
    .dd-report-label { font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: var(--text3); }
    .dd-report-time { font-size: 28px; font-weight: 800; color: var(--blue); font-family: 'JetBrains Mono', monospace; letter-spacing: -1px; }
    .dd-hours-badge { margin-left: auto; font-size: 13px; font-weight: 700; color: var(--text3); font-family: 'JetBrains Mono', monospace; }
    .dd-plane-label { font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: var(--text3); margin: 12px 0 0; }
    .dd-flight-row { display: flex; justify-content: space-between; align-items: center; padding: 9px 0; border-bottom: 1px solid var(--border); }
    .dd-flight-row:last-child { border-bottom: none; }
    .dd-flight-route { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; color: var(--text); }
    .dd-flight-times { font-size: 13px; color: var(--text2); font-variant-numeric: tabular-nums; }
    .dd-hsby  { border-left: 3px solid var(--yellow); }
    .dd-ad    { border-left: 3px solid var(--red);    }
    .dd-leave { border-left: 3px solid var(--off);    }
    .dd-sick  { border-left: 3px solid #e11d48;       }
    .dd-duty-name { font-size: 16px; font-weight: 700; color: var(--text); }
    .dd-duty-time { font-size: 14px; color: var(--text2); margin-top: 4px; font-family: 'JetBrains Mono', monospace; }
    .dd-section { margin-bottom: 8px; }
    .dd-section-label { font-size: 10px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: var(--text3); margin-bottom: 8px; }
    .dd-collapsible-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; border-radius: 10px;
      background: var(--surface); border: 1px solid var(--border);
      cursor: pointer; margin-bottom: 4px; user-select: none;
    }
    .dd-collapsible-header:active { opacity: 0.75; }
    .dd-collapsible-title { font-size: 12px; font-weight: 700; color: var(--text2); letter-spacing: 0.5px; }
    .dd-collapsible-count { font-size: 11px; color: var(--text3); font-weight: 600; }
    .dd-collapsible-arrow { font-size: 14px; color: var(--text3); transition: transform 0.2s; }
    .dd-collapsible-arrow.open { transform: rotate(90deg); }
    .dd-collapsible-body { display: none; padding: 4px 0 8px; }
    .dd-collapsible-body.open { display: block; }
    .dd-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .dd-pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 5px 10px 5px 8px; border-radius: 8px; font-size: 12px; font-weight: 600;
      text-decoration: none; cursor: default; color: var(--text2);
      background: var(--surface); border: 1px solid var(--border);
    }
    a.dd-pill { cursor: pointer; }
    .dd-pill.swap { background: var(--blue-lt); color: var(--blue); }
    .dd-pill.maybe { opacity: 0.55; }
    .dd-pill-r { font-size: 10px; font-weight: 800; opacity: 0.55; }
    .dd-actions {
      display: flex; gap: 8px; padding: 10px 16px;
      padding-bottom: max(14px, env(safe-area-inset-bottom));
      background: var(--surface); border-top: 1px solid var(--border); flex-shrink: 0;
    }
    .dd-action-btn {
      flex: 1; padding: 10px 12px; border-radius: 10px;
      font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 700;
      cursor: pointer; border: 1.5px solid var(--blue); background: var(--blue); color: white; white-space: nowrap;
    }
    .dd-action-btn.ghost { background: transparent; color: var(--text2); border-color: var(--border); font-size: 12px; font-weight: 600; padding: 9px 12px; }
    .dd-action-btn.outline { background: transparent; color: var(--blue); border-color: var(--blue); }
    .dd-action-btn.danger { flex: 0 0 auto; background: transparent; color: var(--red); border-color: var(--border); font-size: 12px; padding: 9px 12px; }
    .dd-empty { text-align: center; padding: 24px 0 8px; color: var(--text3); font-size: 14px; }

    /* ── Calendar — NO display override on #screen-calendar ── */
    .cal-topbar {
      display: flex; flex-direction: column; flex-shrink: 0;
      background: var(--surface); border-bottom: 1px solid var(--border);
    }
    .cal-topbar-row1 {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 16px;
      height: 52px;
    }
    .cal-topbar-title { font-size: 17px; font-weight: 700; color: var(--text); }
    .cal-import-btn {
      padding: 6px 12px; border-radius: 8px; border: 1.5px solid var(--border);
      background: var(--bg); font-family: 'Outfit', sans-serif; font-size: 12px;
      font-weight: 600; color: var(--text2); cursor: pointer; white-space: nowrap;
    }
    .cal-topbar-row2 {
      display: flex; align-items: center; justify-content: space-between;
      padding: 6px 16px 10px;
    }
    .cal-month-indicator {
      font-size: 14px; font-weight: 700; color: var(--text);
      transition: opacity 0.2s;
    }
    .cal-month-hours-indicator {
      font-size: 12px; font-weight: 600; color: var(--blue);
      font-family: 'JetBrains Mono', monospace;
    }
    .cal-scroll { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; }
    /* screen-calendar must be flex col to allow topbar + scroll layout */
    #screen-calendar.active { display: flex !important; flex-direction: column; overflow: hidden; }
    .cal-month-block { margin-bottom: 20px; }
    .cal-month-sentinel {
      display: flex; align-items: baseline; justify-content: space-between;
      padding: 14px 16px 6px;
    }
    .cal-month-name { font-size: 15px; font-weight: 700; color: var(--text); }
    .cal-month-hours { font-size: 12px; font-weight: 600; color: var(--blue); font-family: 'JetBrains Mono', monospace; }
    .cal-dow-row {
      display: grid; grid-template-columns: repeat(7, 1fr);
      padding: 4px 8px 2px;
    }
    .cal-dow { text-align: center; font-size: 10px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; color: var(--text3); padding: 2px 0; }
    .cal-grid-inner { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; padding: 0 8px 4px; }
    .cal-day {
      aspect-ratio: 1; border-radius: 8px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      cursor: pointer; padding: 2px; min-height: 40px;
    }
    .cal-day.empty { background: transparent; cursor: default; }
    .cal-day.early { background: var(--early-lt); }
    .cal-day.late  { background: var(--late-lt);  }
    .cal-day.off   { background: var(--off-lt);   }
    .cal-day.sick  { background: var(--red-lt);   }
    .cal-day.today-ring { outline: 2px solid var(--blue); outline-offset: -2px; }
    .cal-dn { font-size: 13px; font-weight: 700; color: var(--text); line-height: 1; }
    .cal-sub {
      font-size: 8px; font-weight: 700; letter-spacing: 0.3px; color: var(--text2);
      line-height: 1.1; text-align: center; max-width: 100%;
      overflow: hidden; display: -webkit-box;
      -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    }
    .cal-day.early .cal-sub { color: var(--early); }
    .cal-day.late  .cal-sub { color: var(--late);  }
    .cal-day.off   .cal-sub { color: var(--off);   }
    .cal-day.sick  .cal-sub { color: var(--red);   }

    /* ── Shift-type picker (for HSBY / AD) ── */
    .shift-type-picker {
      display: flex; gap: 8px; margin-top: 10px; margin-bottom: 4px;
    }
    .shift-type-btn {
      flex: 1; padding: 9px 8px; border-radius: 10px; border: 1.5px solid var(--border);
      background: var(--bg); font-family: 'Outfit', sans-serif; font-size: 13px;
      font-weight: 600; color: var(--text2); cursor: pointer; text-align: center;
    }
    .shift-type-btn.active-early { background: var(--early-lt); border-color: var(--early); color: var(--early); }
    .shift-type-btn.active-late  { background: var(--late-lt);  border-color: var(--late);  color: var(--late);  }
  `;
  document.head.appendChild(s);
})();


// ══════════════════════════════════════════════════════════════
// CALENDAR — 37-month scroll
// ══════════════════════════════════════════════════════════════
const CAL_PAST   = 12;
const CAL_FUTURE = 24;
let _calObserver = null;
let _calScrollHandler = null;

function renderCalendar() {
  const screen = document.getElementById('screen-calendar');
  if (!screen) return;

  const today    = new Date();
  const todayStr = toDateStr(today);
  const originY  = today.getFullYear();
  const originM  = today.getMonth();

  // Build structure once
  if (!screen.querySelector('.cal-topbar')) {
    screen.innerHTML = `
      <div class="cal-topbar">
        <div class="cal-topbar-row1">
          <span class="cal-topbar-title">Calendar</span>
          <div style="display:flex;gap:6px;align-items:center">
            ${APP.syncLoggedIn ? `<button class="cal-import-btn" onclick="syncPushThenNotify()"
              style="background:var(--blue-lt);color:var(--blue);border-color:var(--blue)">☁️ Sync</button>` : ''}
            <button class="cal-import-btn" onclick="triggerRosterImport()">+ Import</button>
          </div>
        </div>
        <div class="cal-topbar-row2">
          <span class="cal-month-indicator" id="calMonthIndicator"></span>
          <span class="cal-month-hours-indicator" id="calMonthHoursIndicator"></span>
        </div>
      </div>
      <div class="cal-scroll" id="calScroll"></div>
    `;
  }

  const scrollEl = document.getElementById('calScroll');
  scrollEl.innerHTML = '';

  // Disconnect old observer
  if (_calObserver) { _calObserver.disconnect(); _calObserver = null; }

  const frag = document.createDocumentFragment();
  for (let offset = -CAL_PAST; offset <= CAL_FUTURE; offset++) {
    let y = originY, m = originM + offset;
    while (m < 0)  { m += 12; y--; }
    while (m > 11) { m -= 12; y++; }
    const block = _buildMonthBlock(y, m, todayStr);
    if (offset === 0) block.id = 'cal-current-month';
    frag.appendChild(block);
  }
  scrollEl.appendChild(frag);

  // Scroll to current month
  requestAnimationFrame(() => {
    const cur = document.getElementById('cal-current-month');
    if (cur) cur.scrollIntoView({ block: 'start' });
    _setupMonthObserver();
  });
}

function _setupMonthObserver() {
  if (_calObserver) { _calObserver.disconnect(); _calObserver = null; }

  const scrollEl  = document.getElementById('calScroll');
  const topbarEl  = document.querySelector('.cal-topbar');
  if (!scrollEl || !topbarEl) return;

  function updateMonthLabel() {
    const topbarBottom = topbarEl.getBoundingClientRect().bottom;
    const sentinels    = document.querySelectorAll('.cal-month-sentinel');
    let current = null;

    // Walk sentinels: pick the last one whose top is AT or ABOVE the topbar bottom
    sentinels.forEach(s => {
      const rect = s.getBoundingClientRect();
      if (rect.top <= topbarBottom + 2) current = s;
    });

    if (current) {
      const y = parseInt(current.dataset.year);
      const m = parseInt(current.dataset.month);
      const { ft, dp } = _calcMonthHours(y, m);
      document.getElementById('calMonthIndicator').textContent = `${MONTHS[m]} ${y}`;
      document.getElementById('calMonthHoursIndicator').innerHTML =
        ft > 0 ? `<span style="color:var(--blue)">FT ${fmtHours(ft)}</span>&nbsp;&nbsp;<span style="color:var(--text3)">DP ${fmtHours(dp)}</span>` : '';
    }
  }

  // Remove old listener if any
  if (_calScrollHandler) scrollEl.removeEventListener('scroll', _calScrollHandler);
  _calScrollHandler = updateMonthLabel;
  scrollEl.addEventListener('scroll', _calScrollHandler, { passive: true });

  // Set initial label immediately
  updateMonthLabel();
}

function _buildMonthBlock(year, month, todayStr) {
  const block = document.createElement('div');
  block.className = 'cal-month-block';

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow    = new Date(year, month, 1).getDay();
  const offset      = (firstDow + 6) % 7;
  const { ft: monthFt, dp: monthDp } = _calcMonthHours(year, month);
  const hrsLabel = monthFt > 0
    ? `<span style="color:var(--blue)">FT ${fmtHours(monthFt)}</span>&nbsp;&nbsp;<span style="color:var(--text3)">DP ${fmtHours(monthDp)}</span>`
    : '';

  // Visible month header — also acts as sentinel for scroll tracking
  const sentinel = document.createElement('div');
  sentinel.className = 'cal-month-sentinel';
  sentinel.dataset.year  = year;
  sentinel.dataset.month = month;
  sentinel.innerHTML = `
    <span class="cal-month-name">${MONTHS[month]} ${year}</span>
    ${hrsLabel ? `<span class="cal-month-hours">${hrsLabel}</span>` : '<span></span>'}
  `;
  block.appendChild(sentinel);

  // DOW row
  const dowRow = document.createElement('div');
  dowRow.className = 'cal-dow-row';
  ['M','T','W','T','F','S','S'].forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-dow'; el.textContent = d;
    dowRow.appendChild(el);
  });
  block.appendChild(dowRow);

  // Grid
  const grid = document.createElement('div');
  grid.className = 'cal-grid-inner';

  for (let i = 0; i < offset; i++) {
    const e = document.createElement('div');
    e.className = 'cal-day empty'; grid.appendChild(e);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const ds     = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dow    = new Date(ds + 'T12:00:00').getDay();
    const day    = cycleDay(APP.roster, ds);
    const type   = shiftType(day);
    const assign = APP.assignments?.[ds];
    const detail = APP.assignDetails?.[ds];
    const sched  = schedDay(ds);
    const isToday = ds === todayStr;

    const cellClass = _cellClass(assign, type, ds, detail);
    const sub       = _cellSub(ds, assign, type, sched);

    const cell = document.createElement('div');
    cell.dataset.ds = ds;
    cell.className = `cal-day ${cellClass}${isToday ? ' today-ring' : ''}`;
    cell.innerHTML = `<div class="cal-dn">${d}</div>${sub ? `<div class="cal-sub">${sub}</div>` : ''}`;
    cell.addEventListener('click', () => openDay(ds));
    grid.appendChild(cell);
  }

  block.appendChild(grid);
  return block;
}

function _cellClass(assign, type, ds, detail) {
  if (!assign) return type; // early | late | off

  if (assign === 'A1E' || assign === 'A2E') return 'early';
  if (assign === 'A1L' || assign === 'A2L') return 'late';
  if (assign === 'SICK') return 'sick';
  if (assign === 'AD' || assign === 'HSBY') {
    // Use stored shiftType if available
    const st = detail?.shiftType;
    if (st === 'early') return 'early';
    if (st === 'late')  return 'late';
    return 'off'; // unset → neutral
  }
  if (assign === 'CUSTOM') return _customClass(ds);
  if (['AL','VTO','UL','PL','FML','SWAP'].includes(assign)) return 'off';
  return type;
}

function _customClass(ds) {
  // Check assignDetails.shiftType first (set by roster import)
  const detail = APP.assignDetails?.[ds];
  if (detail?.shiftType === 'early') return 'early';
  if (detail?.shiftType === 'late')  return 'late';

  const cfl = APP.customFlights?.[ds] || [];
  const wt  = cfl.filter(f => f.dep && f.arr);
  if (!wt.length) return 'early';

  const toM  = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
  const noon = 720;
  let before = 0, after = 0;

  for (const f of wt) {
    let s = toM(f.dep);
    let e = toM(f.arr);
    if (e <= s) e += 1440; // overnight leg

    // Minutes of this leg before noon
    const legBefore = Math.max(0, Math.min(e, noon) - s);
    // Minutes of this leg after noon
    const legAfter  = Math.max(0, e - Math.max(s, noon));

    before += legBefore;
    after  += legAfter;
  }

  return after > before ? 'late' : 'early';
}

function _cellSub(ds, assign, type, sched) {
  if (!assign) return type === 'off' ? 'OFF' : '';

  if (['A1E','A1L','A2E','A2L'].includes(assign)) {
    const useA2 = assign.startsWith('A2'), useLate = assign.endsWith('L');
    const plane = useA2 ? sched?.a2 : sched?.a1;
    const flights = (useLate ? plane?.late : plane?.early) || [];
    const dests = flights.filter(f => f.route.startsWith('PSR-')).map(f => f.route.replace('PSR-',''));
    return dests.join(' ');
  }
  if (assign === 'CUSTOM') {
    const cfl = APP.customFlights?.[ds] || [];
    const dests = [...new Set(cfl.filter(f => f.to && f.to !== 'PSR').map(f => f.to))];
    if (!dests.length && APP.assignDetails?.[ds]?.training) return 'TRG';
    return dests.length ? dests.join(' ') : 'CUSTOM';
  }
  if (assign === 'HSBY' || assign === 'AD') {
    const cfl = APP.customFlights?.[ds] || [];
    const detail = APP.assignDetails?.[ds];
    if (detail?.calledToFly && cfl.length) {
      const dests = [...new Set(cfl.filter(f => f.to && f.to !== 'PSR').map(f => f.to))];
      const base = assign === 'HSBY' ? 'HSBY' : 'AD';
      return (dests.length ? dests.join(' ') : base) + ' •';
    }
    return assign === 'HSBY' ? 'HSBY' : 'AD';
  }
  return { AL:'AL', VTO:'VTO', SICK:'SICK', UL:'UL', PL:'PL', FML:'FML', SWAP:'Swap' }[assign] || assign;
}

// ── Hours ──────────────────────────────────────────────────────
function _calcMonthHours(year, month) {
  let ft = 0, dp = 0;
  const days = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= days; d++) {
    const ds = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const r = calcDayFtDp(ds);
    ft += r.ft;
    dp += r.dp;
  }
  return { ft, dp };
}

function calcDayHours(ds) {
  const assign = APP.assignments?.[ds];
  if (!assign) return 0;
  const dow = new Date(ds + 'T12:00:00').getDay();
  const sched = schedDay(ds);
  let flights = [];
  if (assign === 'CUSTOM') {
    flights = (APP.customFlights?.[ds] || []).filter(f => f.dep && f.arr);
  } else if (['A1E','A1L','A2E','A2L'].includes(assign)) {
    const useA2 = assign.startsWith('A2'), useLate = assign.endsWith('L');
    const plane = useA2 ? sched?.a2 : sched?.a1;
    flights = ((useLate ? plane?.late : plane?.early) || []).filter(f => f.dep && f.arr);
  }
  // Returns FT only (for calendar month totals)
  return flights.reduce((sum, f) => {
    const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
    let diff = toM(f.arr) - toM(f.dep);
    if (diff < 0) diff += 1440;
    return sum + diff / 60;
  }, 0);
}

function calcDayFtDp(ds) {
  const assign = APP.assignments?.[ds];
  if (!assign) return { ft: 0, dp: 0 };

  // AD: no FT, DP = full duration (real or default 8h)
  if (assign === 'AD') {
    const detail = APP.assignDetails?.[ds];
    if (detail?.start && detail?.end) {
      const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
      let dp = toM(detail.end) - toM(detail.start);
      if (dp < 0) dp += 1440;
      return { ft: 0, dp: dp/60 };
    }
    return { ft: 0, dp: 8 }; // default 8h
  }

  // HSBY: no FT, DP = 25% of duration (real or default 9h = 2h15m)
  if (assign === 'HSBY') {
    const detail = APP.assignDetails?.[ds];
    if (detail?.start && detail?.end) {
      const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
      let dur = toM(detail.end) - toM(detail.start);
      if (dur < 0) dur += 1440;
      return { ft: 0, dp: dur / 60 * 0.25 };
    }
    return { ft: 0, dp: 9 * 0.25 }; // default 9h × 25% = 2.25h
  }

  const dow = new Date(ds + 'T12:00:00').getDay();
  const sched = schedDay(ds);
  let flights = [];
  if (assign === 'CUSTOM') {
    flights = (APP.customFlights?.[ds] || []).filter(f => f.dep && f.arr);
  } else if (['A1E','A1L','A2E','A2L'].includes(assign)) {
    const useA2 = assign.startsWith('A2'), useLate = assign.endsWith('L');
    const plane = useA2 ? sched?.a2 : sched?.a1;
    flights = ((useLate ? plane?.late : plane?.early) || []).filter(f => f.dep && f.arr);
  }
  if (!flights.length) return { ft: 0, dp: 0 };
  const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
  let ft = 0;
  for (const f of flights) {
    let diff = toM(f.arr) - toM(f.dep);
    if (diff < 0) diff += 1440;
    ft += diff;
  }
  const firstDep = toM(flights[0].dep);
  const lastArr  = toM(flights[flights.length-1].arr);
  let dp = (lastArr + 30) - (firstDep - 45);
  if (dp < 0 || lastArr < firstDep - 60) dp += 1440;
  return { ft: ft/60, dp: dp/60 };
}

function calNav(d) {} // kept for compatibility

function initModalSwipe() {
  document.querySelectorAll('.modal').forEach(modal => {
    let startY = 0;
    modal.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
    modal.addEventListener('touchend', e => {
      if (e.changedTouches[0].clientY - startY > 60) {
        const bd = modal.closest('.modal-backdrop');
        if (bd) bd.classList.remove('open');
      }
    }, { passive: true });
  });
}


// ══════════════════════════════════════════════════════════════
// DAY DETAIL
// ══════════════════════════════════════════════════════════════

// ── Roster card builder (same style as home same-shift) ──────
function _buildRosterCard(rosterNum, members, accentColor, labelHtml) {
  const peopleHtml = members.length
    ? members.map(m => {
        const name  = m.name || m.code || '';
        const phone = (m.phone || '').replace(/\D/g, '');
        return phone
          ? `<a class="wa-pill" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer" style="font-size:11px;padding:3px 8px">${name}</a>`
          : `<span style="font-size:11px;font-weight:600;color:var(--text);white-space:nowrap">${name}</span>`;
      }).join('')
    : '<span style="font-size:11px;color:var(--text3)">No contacts</span>';

  return `<div style="display:flex;align-items:center;gap:8px;padding:5px 10px;
                       background:var(--surface);border:1px solid var(--border);
                       border-left:3px solid ${accentColor};border-radius:8px;margin-bottom:4px">
    <div style="background:${accentColor};color:white;width:24px;height:24px;border-radius:6px;
                display:flex;align-items:center;justify-content:center;font-size:11px;
                font-weight:800;flex-shrink:0">${rosterNum}</div>
    <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">
      ${labelHtml || ''}${peopleHtml}
    </div>
  </div>`;
}


// ── Collapsible section builder ───────────────────────────────
let _ddCollapseSeq = 0;
function _ddCollapsible(title, countLabel, content, startOpen) {
  const id = 'ddc_' + (++_ddCollapseSeq);
  const open = startOpen ? ' open' : '';
  return `
    <div class="dd-section">
      <div class="dd-collapsible-header" onclick="_ddToggle('${id}')">
        <span class="dd-collapsible-title">${title}</span>
        <span style="display:flex;align-items:center;gap:6px">
          ${countLabel ? `<span class="dd-collapsible-count">${countLabel}</span>` : ''}
          <span class="dd-collapsible-arrow${open}" id="${id}_arrow">›</span>
        </span>
      </div>
      <div class="dd-collapsible-body${open}" id="${id}_body">${content}</div>
    </div>`;
}
function _ddToggle(id) {
  const body  = document.getElementById(id + '_body');
  const arrow = document.getElementById(id + '_arrow');
  if (!body) return;
  body.classList.toggle('open');
  arrow.classList.toggle('open');
}
window._ddToggle = _ddToggle;

let _detailDs = null;
let _detailSwipeBound = false;

function openDay(ds) {
  _detailDs = ds;
  const screen = document.getElementById('dayDetailScreen');
  screen.style.display = 'flex';
  _renderDayDetail();
  screen.querySelector('.dd-body')?.scrollTo(0, 0);
  _bindDetailSwipe(screen);
}

function closeDayDetail() {
  document.getElementById('dayDetailScreen').style.display = 'none';
  renderHome();
  renderCalendar();
}

function _navDay(dir) {
  if (!_detailDs) return;
  const d = new Date(_detailDs + 'T12:00:00');
  d.setDate(d.getDate() + dir);
  _detailDs = toDateStr(d);
  _renderDayDetail();
  document.getElementById('dayDetailScreen').querySelector('.dd-body')?.scrollTo(0,0);
}

function _bindDetailSwipe(el) {
  if (_detailSwipeBound) return;
  _detailSwipeBound = true;
  let sx=0, sy=0, tracking=false, horiz=false;
  el.addEventListener('touchstart', e => { sx=e.touches[0].clientX; sy=e.touches[0].clientY; tracking=true; horiz=false; }, { passive:true });
  el.addEventListener('touchmove', e => {
    if (!tracking) return;
    const dx=e.touches[0].clientX-sx, dy=e.touches[0].clientY-sy;
    if (!horiz) {
      if (Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)) horiz=true;
      else if (Math.abs(dy)>12) tracking=false;
    }
  }, { passive:true });
  el.addEventListener('touchend', e => {
    if (!horiz||!tracking) { tracking=false; return; }
    if (Math.abs(e.changedTouches[0].clientX-sx)>55) _navDay(e.changedTouches[0].clientX-sx<0?1:-1);
    tracking=false;
  });
  el.addEventListener('touchcancel', () => { tracking=false; });
}

function _renderDayDetail() {
  _ddCollapseSeq = 0;
  const ds     = _detailDs;
  const date   = new Date(ds + 'T12:00:00');
  const dow    = date.getDay();
  const day    = cycleDay(APP.roster, ds);
  const type   = shiftType(day);
  const lbl    = shiftLabel(day);
  const sched  = schedDay(ds);
  const assign = APP.assignments?.[ds];
  const detail = APP.assignDetails?.[ds];
  const isToday = ds === toDateStr(new Date());

  const prevD = new Date(date); prevD.setDate(prevD.getDate()-1);
  const nextD = new Date(date); nextD.setDate(nextD.getDate()+1);
  const dateLine = (isToday?'Today · ':'') + `${DAYS_FULL[dow]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  const badgeClass = type==='early'?'early':type==='late'?'late':'off';
  const { ft: dayFt, dp: dayDp } = calcDayFtDp(ds);
  const hrsText = dayFt > 0
    ? `<div style="display:flex;flex-direction:column;gap:1px;margin-left:auto;text-align:right">
        <div style="font-size:12px;font-weight:700;color:var(--blue);font-family:'JetBrains Mono',monospace">Flight Time ${fmtHours(dayFt)}</div>
        <div style="font-size:12px;font-weight:600;color:var(--text3);font-family:'JetBrains Mono',monospace">Duty Period ${fmtHours(dayDp)}</div>
       </div>`
    : '';

  // ── Duty block ──
  let dutyHtml = '';
  if (['A1E','A1L','A2E','A2L'].includes(assign)) {
    const useA2=assign.startsWith('A2'), useLate=assign.endsWith('L');
    const plane=useA2?sched?.a2:sched?.a1;
    const report=useLate?plane?.reportLate:plane?.reportEarly;
    const flights=useLate?plane?.late:plane?.early;
    const label=(useA2?'Aereo 2':'Aereo 1')+' · '+(useLate?'Late':'Early');
    const rows=(flights||[]).map(f=>`
      <div class="dd-flight-row">
        <span class="dd-flight-route">${f.route}</span>
        <span class="dd-flight-times">${f.dep} → ${f.arr}</span>
      </div>`).join('');
    dutyHtml=`<div class="dd-card">
      <div class="dd-report">
        <span class="dd-report-label">Report</span>
        <span class="dd-report-time">${report||'--:--'}</span>
        ${hrsText?`<span class="dd-hours-badge">${hrsText}</span>`:''}
      </div>
      <div class="dd-plane-label">${label}</div>${rows}</div>`;

  } else if (assign==='CUSTOM') {
    const cfl=APP.customFlights?.[ds]||[];
    const report=cfl.length?calcReport(cfl):null;
    const rows=cfl.filter(f=>f.from&&f.to).map(f=>`
      <div class="dd-flight-row">
        <span class="dd-flight-route">${f.from}-${f.to}</span>
        <span class="dd-flight-times">${f.dep||'--:--'} → ${f.arr||'--:--'}</span>
      </div>`).join('');
    dutyHtml=`<div class="dd-card">
      ${report&&report!=='—'?`<div class="dd-report"><span class="dd-report-label">Report</span><span class="dd-report-time">${report}</span>${hrsText?`<span class="dd-hours-badge">${hrsText}</span>`:''}</div>`:''}
      <div class="dd-plane-label">Custom flights</div>
      ${rows||'<div style="color:var(--text3);font-size:13px;padding:8px 0">No flights added yet</div>'}
      <button onclick="openCustomFlights('${ds}')" style="margin-top:10px;padding:7px 14px;border-radius:8px;border:1.5px solid var(--blue);background:var(--blue-lt);font-family:'Outfit',sans-serif;font-size:12px;font-weight:700;color:var(--blue);cursor:pointer">${cfl.length?'✏ Edit flights':'+ Add flights'}</button>
    </div>`;

  } else if (assign==='HSBY') {
    const st=detail?.shiftType;
    const ts=detail?.start&&detail?.end?`${detail.start} – ${detail.end}`:detail?.start?`from ${detail.start}`:'';
    const stLabel=st?` · ${st.charAt(0).toUpperCase()+st.slice(1)}`:'';
    const cflHsby=(APP.customFlights?.[ds]||[]).filter(f=>f.from&&f.to);
    const flightRowsHsby=cflHsby.map(f=>`<div class="dd-flight-row"><span class="dd-flight-route">${f.from}-${f.to}</span><span class="dd-flight-times">${f.dep||'--:--'} → ${f.arr||'--:--'}</span></div>`).join('');
    dutyHtml=`<div class="dd-card dd-hsby">
      <div class="dd-duty-name">Home Standby${stLabel}${detail?.calledToFly?' <span style="color:var(--red);font-size:12px">• called</span>':''}</div>
      ${ts?`<div class="dd-duty-time">${ts}</div>`:''}
      ${flightRowsHsby ? `<div class="dd-plane-label" style="margin-top:10px">Flights</div>${flightRowsHsby}` : ''}
    </div>`;

  } else if (assign==='AD') {
    const st=detail?.shiftType;
    const ts=detail?.start&&detail?.end?`${detail.start} – ${detail.end}`:detail?.start?`from ${detail.start}`:'';
    const stLabel=st?` · ${st.charAt(0).toUpperCase()+st.slice(1)}`:'';
    const cflAd=(APP.customFlights?.[ds]||[]).filter(f=>f.from&&f.to);
    const flightRowsAd=cflAd.map(f=>`<div class="dd-flight-row"><span class="dd-flight-route">${f.from}-${f.to}</span><span class="dd-flight-times">${f.dep||'--:--'} → ${f.arr||'--:--'}</span></div>`).join('');
    dutyHtml=`<div class="dd-card dd-ad">
      <div class="dd-duty-name">Airport Duty${stLabel}${detail?.calledToFly?' <span style="color:var(--red);font-size:12px">• called</span>':''}</div>
      ${ts?`<div class="dd-duty-time">${ts}</div>`:''}
      ${flightRowsAd ? `<div class="dd-plane-label" style="margin-top:10px">Flights</div>${flightRowsAd}` : ''}
    </div>`;

  } else if (assign==='AL') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">Annual Leave</div></div>`;
  } else if (assign==='VTO') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">Voluntary Time Off</div></div>`;
  } else if (assign==='SICK') {
    dutyHtml=`<div class="dd-card dd-sick"><div class="dd-duty-name">Sick Leave</div></div>`;
  } else if (assign==='UL') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">Unpaid Leave</div></div>`;
  } else if (assign==='PL') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">Parental Leave</div></div>`;
  } else if (assign==='FML') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">Family Leave (FML)</div></div>`;
  } else if (assign==='SWAP') {
    dutyHtml=`<div class="dd-card dd-leave"><div class="dd-duty-name">🔄 OFF (Swap)</div>
      <div style="font-size:12px;color:var(--text3);margin-top:4px">Shift given to a colleague</div></div>`;
  } else if (type==='off') {
    dutyHtml=`<div class="dd-empty">Day off 🌿</div>`;
  }

  // Ground training (from roster import), on top of whatever the day is
  if (detail?.training) {
    dutyHtml = `<div class="dd-card" style="border-left:3px solid #7e22ce">
      <div class="dd-duty-name">🎓 Training${detail.training.code ? ' ' + detail.training.code : ''}</div>
      <div class="dd-duty-time">${[detail.training.place, detail.training.start && detail.training.end ? detail.training.start + ' – ' + detail.training.end : ''].filter(Boolean).join(' · ')}</div>
    </div>` + (assign === 'CUSTOM' && !(APP.customFlights?.[ds] || []).length ? '' : dutyHtml);
  }

  // ── Crew ──
  let crewHtml='';
  if (type!=='off') {
    const candidates=swapCandidates(APP.roster,day);
    const sameList=getSameShiftCrew(ds);
    const ownCrew=(APP.crew?.[APP.roster]||[]).filter(m=>m&&m.code&&m.code.trim());

    if (candidates.length) {
      const cards = candidates.map(c => {
        const members = (APP.crew?.[c.roster]||[]).filter(m=>m&&(m.name||(m.code&&m.code.trim())));
        const accent  = c.certain===false ? 'var(--yellow)' : 'var(--blue)';
        return _buildRosterCard(c.roster, members, accent, '');
      }).join('');
      crewHtml += _ddCollapsible('Swap available', candidates.length + ' roster' + (candidates.length!==1?'s':''), cards, false);
    }

    if (ownCrew.length||sameList.length) {
      let cards = '';
      if (ownCrew.length) {
        cards += _buildRosterCard(APP.roster, ownCrew, 'var(--green)',
          '<span style="font-size:10px;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:0.5px;margin-right:4px">You</span>');
      }
      sameList.forEach(r => {
        const members = (APP.crew?.[r]||[]).filter(m=>m&&(m.name||(m.code&&m.code.trim())));
        cards += _buildRosterCard(r, members, 'var(--blue)', '');
      });
      const total = (ownCrew.length ? 1 : 0) + sameList.length;
      crewHtml += _ddCollapsible('Same shift', total + ' roster' + (total!==1?'s':''), cards, false);
    }

  } else if (assign === 'SWAP') {
    // Day off because shift was given away. Show all colleagues who are Off in
    // their cycle on this date — any of them could have taken the swap.
    const candidates = [];
    for (let r = 1; r <= 16; r++) {
      if (r === APP.roster) continue;
      const theirDay = cycleDay(r, ds);
      if (!theirDay) continue;
      // Their off days in cabin cycle are 6,7,8,14,15,16
      if ([6,7,8,14,15,16].includes(theirDay)) {
        candidates.push({ roster: r, certain: true });
      }
    }
    if (candidates.length) {
      const cards = candidates.map(c => {
        const members = (APP.crew?.[c.roster]||[]).filter(m=>m&&(m.name||(m.code&&m.code.trim())));
        return _buildRosterCard(c.roster, members, 'var(--green)', '');
      }).join('');
      crewHtml = _ddCollapsible('Colleagues off — could have taken your shift', candidates.length + ' roster' + (candidates.length!==1?'s':''), cards, false);
    }

  } else {
    // ── Reverse swap (off days) ──
    const revCandidates = reverseSwapCandidates(day, ds);
    if (revCandidates.length) {
      const legend = '<div style="font-size:11px;color:var(--text3);margin-bottom:8px;line-height:1.4">' +
        '<span style="display:inline-flex;align-items:center;gap:4px"><span style="width:7px;height:7px;border-radius:50%;background:var(--green);display:inline-block"></span> sicuro</span>' +
        ' &nbsp; <span style="display:inline-flex;align-items:center;gap:4px"><span style="width:7px;height:7px;border-radius:50%;background:var(--yellow);display:inline-block"></span> verifica riposo</span>' +
        '</div>';
      const cards = revCandidates.map(c => {
        const members = (APP.crew?.[c.roster]||[]).filter(m=>m&&(m.name||(m.code&&m.code.trim())));
        const accent  = c.certain !== false ? 'var(--green)' : 'var(--yellow)';
        return _buildRosterCard(c.roster, members, accent, '');
      }).join('');
      crewHtml = _ddCollapsible('You could work instead of', revCandidates.length + ' roster' + (revCandidates.length!==1?'s':''), legend + cards, false);
    } else if (day!==7 && day!==15) {
      crewHtml = `<div class="dd-section"><div class="dd-section-label">You could work instead of</div><div style="font-size:13px;color:var(--text3);padding:8px 0">Nessuno in turno compatibile</div></div>`;
    }
  }

  // ── Actions ──
  // ── Registered colleagues flying same day (async, appended after render) ──
  const syncColleaguesPlaceholder = APP.syncLoggedIn
    ? `<div id="syncColleaguesSection"></div>`
    : '';

  const actionsHtml = !assign
    ? `<div class="dd-actions"><button class="dd-action-btn ghost" onclick="_openDutyPicker('${ds}')">+ Add duty</button><button class="dd-action-btn ghost" onclick="_openLeavePicker('${ds}')">+ Add leave</button></div>`
    : `<div class="dd-actions"><button class="dd-action-btn outline" style="max-width:200px;margin:0 auto" onclick="_openDutyPicker('${ds}')">Edit duty</button></div>`;

  document.getElementById('dayDetailScreen').innerHTML=`
    <div class="dd-header">
      <button class="dd-back" onclick="closeDayDetail()">‹ Back</button>
      <div class="dd-daynav">
        <button class="dd-navbtn" onclick="_navDay(-1)">‹ ${DOW[prevD.getDay()]} ${prevD.getDate()}</button>
        <button class="dd-navbtn" onclick="_navDay(1)">${DOW[nextD.getDay()]} ${nextD.getDate()} ›</button>
      </div>
    </div>
    <div class="dd-body">
      <div class="dd-date-block">
        <div class="dd-date">${dateLine}</div>
        <div class="dd-cycle-badge ${badgeClass}">${lbl.main||'Day off'}</div>
        ${lbl.sub?`<div class="dd-cycle-sub">${lbl.sub}</div>`:''}
      </div>
      ${dutyHtml}${annSectionHtml(ds)}${crewHtml}${syncColleaguesPlaceholder}
    </div>
    ${actionsHtml}`;

  // Load registered colleagues asynchronously
  if (APP.syncLoggedIn) {
    syncGetColleaguesOnDate(ds).then(colleagues => {
      const el = document.getElementById('syncColleaguesSection');
      if (!el) return;
      if (!colleagues.length) { el.remove(); return; }

      const cards = colleagues.map(col => {
        const crewEntry = (APP.crew?.[col.roster_num]||[]).find(m=>m.code===col.crew_code);
        const members = [{ name: col.display_name, code: col.crew_code, phone: crewEntry?.phone || '' }];
        const accent = col.assignment?.endsWith('L') ? 'var(--late)' : 'var(--blue)';
        return _buildRosterCard(col.roster_num, members, accent, '');
      }).join('');

      el.innerHTML = _ddCollapsible('Same flight', colleagues.length + ' colleague' + (colleagues.length!==1?'s':''), cards, true);
    }).catch(() => {
      const el = document.getElementById('syncColleaguesSection');
      if (el) el.remove();
    });
  }
}


// ══════════════════════════════════════════════════════════════
// PICKERS
// ══════════════════════════════════════════════════════════════
function _openDutyPicker(ds) {
  const sched  = schedDay(ds);
  const assign = APP.assignments?.[ds];
  const isHsbyAd = assign === 'HSBY' || assign === 'AD';

  document.getElementById('settingModalTitle').textContent = 'Set duty';
  document.getElementById('settingModalBody').innerHTML = `
    <div style="max-height:60vh;overflow-y:auto">${buildDutyOptions(ds, sched)}</div>
    ${isHsbyAd ? `
    <button onclick="_openDutyChange('${ds}')"
      style="width:100%;margin-top:12px;padding:11px;border-radius:10px;
             border:1.5px solid var(--blue);background:var(--blue-lt);
             font-family:'Outfit',sans-serif;font-size:13px;font-weight:700;
             color:var(--blue);cursor:pointer">✈ Duty change</button>` : ''}
    ${assign ? `
    <button onclick="if(confirm('Sei sicuro di voler cancellare il duty?')){_clearDuty('${ds}');closeModal('settingModal')}"
      style="width:100%;margin-top:8px;padding:11px;border-radius:10px;border:1.5px solid var(--red);
             background:transparent;font-family:'Outfit',sans-serif;font-size:13px;font-weight:600;
             color:var(--red);cursor:pointer">🗑 Clear duty</button>` : ''}
    <button class="btn" style="margin-top:8px" onclick="_finishDutyEdit('${ds}')">✓ Done</button>
  `;
  document.getElementById('settingModal').classList.add('open');
}

function _openDutyChange(ds) {
  const assign  = APP.assignments?.[ds];
  const sched   = schedDay(ds);
  const fromLabel = assign === 'HSBY' ? 'Called from HSBY' : 'Called from AD';
  const otherDuty = assign === 'HSBY' ? 'AD' : 'HSBY';
  const otherLabel = assign === 'HSBY' ? '🏢 Change to Airport Duty' : '☎ Change to Home Standby';

  document.getElementById('settingModalTitle').textContent = 'Duty change';

  let rotationBtns = '';
  if (sched) {
    const opts = [
      {id:'A1E', label:'Aereo 1 · Early', color:'var(--early)', report:sched.a1.reportEarly},
      {id:'A1L', label:'Aereo 1 · Late',  color:'var(--late)',  report:sched.a1.reportLate},
      {id:'A2E', label:'Aereo 2 · Early', color:'var(--early)', report:sched.a2.reportEarly},
      {id:'A2L', label:'Aereo 2 · Late',  color:'var(--late)',  report:sched.a2.reportLate},
    ];
    rotationBtns = opts.map(o =>
      `<button onclick="_dutyChangeToAssign('${ds}','${o.id}')"
        style="padding:12px 14px;border-radius:10px;border:1.5px solid var(--border);
               background:var(--surface);font-family:'Outfit',sans-serif;
               font-size:13px;font-weight:600;color:${o.color};cursor:pointer;text-align:left">
        ✈ Duty change → ${o.label}
        <div style="font-size:11px;color:var(--text3);font-weight:400;margin-top:2px">Report ${o.report}</div>
      </button>`
    ).join('');
  }

  document.getElementById('settingModalBody').innerHTML =
    `<div style="font-size:13px;color:var(--text2);margin-bottom:14px">Cosa è successo con questo ${assign}?</div>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px">
      ${rotationBtns}
      <button onclick="_dutyChangeToCustom('${ds}')"
        style="padding:12px 14px;border-radius:10px;border:1.5px solid var(--border);
               background:var(--surface);font-family:'Outfit',sans-serif;
               font-size:13px;font-weight:600;color:var(--blue);cursor:pointer;text-align:left">
        ✏ Duty change → Custom flights
      </button>
      <button onclick="_dutyChangeToAssign('${ds}','${otherDuty}')"
        style="padding:12px 14px;border-radius:10px;border:1.5px solid var(--border);
               background:var(--surface);font-family:'Outfit',sans-serif;
               font-size:13px;font-weight:600;color:var(--text2);cursor:pointer;text-align:left">
        ${otherLabel}
      </button>
      <button onclick="_calledFromDuty('${ds}')"
        style="padding:12px 14px;border-radius:10px;border:1.5px solid var(--yellow);
               background:var(--yellow-lt);font-family:'Outfit',sans-serif;
               font-size:13px;font-weight:700;color:#92400e;cursor:pointer;text-align:left">
        ✈ ${fromLabel} — aggiungi voli
      </button>
    </div>
    <button class="btn secondary" onclick="_openDutyPicker('${ds}')">← Back</button>`;
}

function _dutyChangeToAssign(ds, newAssign) {
  setAssign(ds, newAssign);
}

function _dutyChangeToCustom(ds) {
  setAssign(ds, 'CUSTOM');
}

function _convertToEditableRotation(ds) {
  const assign = APP.assignments?.[ds];
  if (!['A1E','A1L','A2E','A2L'].includes(assign)) return;
  const dow   = new Date(ds+'T12:00:00').getDay();
  const sched = schedDay(ds);
  const useA2 = assign.startsWith('A2'), useLate = assign.endsWith('L');
  const plane = useA2 ? sched?.a2 : sched?.a1;
  const flights = (useLate ? plane?.late : plane?.early) || [];
  if (!APP.customFlights) APP.customFlights = {};
  APP.customFlights[ds] = flights.map(f => {
    const [from, to] = f.route.split('-');
    return { from, to, dep: f.dep, arr: f.arr };
  });
  APP.assignments[ds] = 'CUSTOM';
  save();
  closeModal('settingModal');
  openCustomFlights(ds);
}

function _calledFromDuty(ds) {
  if (!APP.assignDetails) APP.assignDetails = {};
  if (!APP.assignDetails[ds]) APP.assignDetails[ds] = {};
  APP.assignDetails[ds].calledToFly = true;
  if (!APP.customFlights) APP.customFlights = {};
  if (!APP.customFlights[ds]) APP.customFlights[ds] = [_newCustomLegDefault(0)];
  save();
  closeModal('settingModal');
  openCustomFlights(ds);
}

function _openLeavePicker(ds) {
  document.getElementById('settingModalTitle').textContent='Set leave';
  document.getElementById('settingModalBody').innerHTML=`
    <div style="max-height:50vh;overflow-y:auto">${buildLeaveOptions(ds)}</div>
    <button class="btn" style="margin-top:10px" onclick="_finishDutyEdit('${ds}')">✓ Done</button>`;
  document.getElementById('settingModal').classList.add('open');
}

function _clearDuty(ds) {
  delete APP.assignments[ds];
  if (APP.customFlights) delete APP.customFlights[ds];
  if (APP.assignDetails) delete APP.assignDetails[ds];
  save(); renderCalendar(); renderHome(); _renderDayDetail();
}


// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
// ── Reverse swap candidates ───────────────────────────────────
function reverseSwapCandidates(myDay, ds) {
  if (myDay === 7 || myDay === 15) return [];
  const rules = {
    6:  { certain: [1,2,3,4,5],    uncertain: [9,10,11,12,13] },
    8:  { certain: [9,10,11,12,13], uncertain: [1,2,3,4,5]    },
    14: { certain: [9,10,11,12,13], uncertain: []              },
    16: { certain: [],              uncertain: [1,2,3,4,5]     },
  };
  const rule = rules[myDay];
  if (!rule) return [];
  const result = [];
  for (let r = 1; r <= 16; r++) {
    if (r === APP.roster) continue;
    const theirDay = cycleDay(r, ds);
    if (!theirDay) continue;
    if (rule.certain.includes(theirDay)) result.push({ roster: r, certain: true });
    else if (rule.uncertain.includes(theirDay)) result.push({ roster: r, certain: false });
  }
  result.sort((a, b) => (b.certain ? 1 : 0) - (a.certain ? 1 : 0));
  return result;
}

function getSameShiftCrew(ds) {
  const day=cycleDay(APP.roster,ds);
  const isEarly=day>=1&&day<=5, isLate=day>=9&&day<=13;
  if (!isEarly&&!isLate) return [];
  const res=[];
  for (let r=1;r<=16;r++) {
    if (r===APP.roster) continue;
    const td=cycleDay(r,ds);
    if (isEarly&&td>=1&&td<=5) res.push(r);
    if (isLate&&td>=9&&td<=13) res.push(r);
  }
  return res;
}

function getAssignDisplay(assign) {
  return {A1E:'Aereo 1 Early',A1L:'Aereo 1 Late',A2E:'Aereo 2 Early',A2L:'Aereo 2 Late',
    CUSTOM:'Custom Flights',HSBY:'Home Standby',AD:'Airport Duty',AL:'Annual Leave',
    VTO:'VTO',SICK:'Sick Leave',UL:'Unpaid Leave',PL:'Parental Leave',FML:'Family Leave (FML)'}[assign]||assign||'—';
}

function buildDutyTimeInputs(ds) {
  const h=APP.assignDetails?.[ds];
  return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px;margin-bottom:4px;padding:0 2px">
    <div><div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">Start</div>
    <input type="text" inputmode="numeric" maxlength="5" placeholder="06:00" value="${h?.start||''}" oninput="handleTimeInput(this,'${ds}',null,'start')" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;text-align:center;letter-spacing:2px"></div>
    <div><div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">End</div>
    <input type="text" inputmode="numeric" maxlength="5" placeholder="14:00" value="${h?.end||''}" oninput="handleTimeInput(this,'${ds}',null,'end')" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;text-align:center;letter-spacing:2px"></div>
  </div>`;
}

// Shift-type picker for HSBY / AD (inline in duty picker)
function buildShiftTypePicker(ds, dutyType) {
  const current = APP.assignDetails?.[ds]?.shiftType;
  return `
    <div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-top:10px;margin-bottom:6px">Turno</div>
    <div class="shift-type-picker">
      <button class="shift-type-btn ${current==='early'?'active-early':''}"
        onclick="_setShiftType('${ds}','${dutyType}','early',this)">☀ Early</button>
      <button class="shift-type-btn ${current==='late'?'active-late':''}"
        onclick="_setShiftType('${ds}','${dutyType}','late',this)">🌙 Late</button>
    </div>`;
}

function _setShiftType(ds, dutyType, st, btn) {
  if (!APP.assignDetails) APP.assignDetails={};
  if (!APP.assignDetails[ds]) APP.assignDetails[ds]={};
  APP.assignDetails[ds].shiftType = st;
  save();
  // Update button styles
  const picker = btn.closest('.shift-type-picker');
  picker.querySelectorAll('.shift-type-btn').forEach(b => {
    b.classList.remove('active-early','active-late');
  });
  btn.classList.add(st==='early'?'active-early':'active-late');
  // Re-render calendar cell
  renderCalendar();
}

function buildDutyOptions(ds, sched) {
  const assign=APP.assignments[ds], cfl=APP.customFlights?.[ds]||[];
  let body='';
  if (sched) {
    [{id:'A1E',label:'Aereo 1 · Early',color:'var(--early)',report:sched.a1.reportEarly,flights:sched.a1.early,sel:'selected-a1'},
     {id:'A1L',label:'Aereo 1 · Late', color:'var(--late)', report:sched.a1.reportLate, flights:sched.a1.late, sel:'selected-a2'},
     {id:'A2E',label:'Aereo 2 · Early',color:'var(--early)',report:sched.a2.reportEarly,flights:sched.a2.early,sel:'selected-a1'},
     {id:'A2L',label:'Aereo 2 · Late', color:'var(--late)', report:sched.a2.reportLate, flights:sched.a2.late, sel:'selected-a2'}
    ].forEach(opt=>{
      const sel=assign===opt.id;
      body+=`<div class="assign-option ${sel?opt.sel:''}" onclick="setAssign('${ds}','${opt.id}')">
        <div><div class="assign-label" style="color:${opt.color}">✈ ${opt.label}</div>
        <div class="assign-flights">Report ${opt.report} · ${opt.flights.map(f=>f.route).join(' · ')}</div></div>
        <div class="assign-check">${sel?'✓':''}</div></div>`;
    });
  }

  const hsel=assign==='HSBY';
  body+=`<div class="assign-option ${hsel?'selected-hsby':''}" onclick="setAssign('${ds}','HSBY')">
    <div class="assign-label" style="color:var(--yellow)">☎ Home Standby</div>
    <div class="assign-check">${hsel?'✓':''}</div></div>`;
  if (hsel) {
    body += buildShiftTypePicker(ds, 'HSBY');
    body += buildDutyTimeInputs(ds);
  }

  const asel=assign==='AD';
  body+=`<div class="assign-option ${asel?'selected-ad':''}" onclick="setAssign('${ds}','AD')">
    <div class="assign-label" style="color:var(--red)">🏢 Airport Duty</div>
    <div class="assign-check">${asel?'✓':''}</div></div>`;
  if (asel) {
    body += buildShiftTypePicker(ds, 'AD');
    body += buildDutyTimeInputs(ds);
  }

  const csel=assign==='CUSTOM';
  body+=`<div class="assign-option ${csel?'selected-a1':''}" onclick="setAssign('${ds}','CUSTOM')">
    <div><div class="assign-label" style="color:var(--blue)">✏ Custom Flights</div>
    ${csel&&cfl.length?`<div class="assign-flights">${cfl.filter(f=>f.from&&f.to).map(f=>f.from+'-'+f.to).join(' · ')}</div>`:''}</div>
    <div class="assign-check">${csel?'✓':''}</div></div>`;
  // If a standard rotation is selected, offer to edit it
  if (['A1E','A1L','A2E','A2L'].includes(assign)) {
    body += `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
      <button onclick="_convertToEditableRotation('${ds}')"
        style="width:100%;padding:10px 14px;border-radius:10px;border:1.5px solid var(--border);
               background:var(--bg);font-family:'Outfit',sans-serif;font-size:13px;font-weight:600;
               color:var(--text2);cursor:pointer;text-align:left">
        ✏ Edit this rotation (changes become custom)
      </button>
    </div>`;
  }
  return body;
}

function buildLeaveOptions(ds) {
  const assign=APP.assignments[ds];
  return [{id:'AL',label:'Annual Leave (AL)',icon:'🏖',color:'var(--off)',cls:'selected-al'},
    {id:'VTO',label:'VTO · Voluntary Time Off',icon:'🌿',color:'var(--off)',cls:'selected-vto'},
    {id:'SICK',label:'Sick Leave (SICK)',icon:'🏥',color:'#e11d48',cls:'selected-sick'},
    {id:'UL',label:'Unpaid Leave (UL)',icon:'💸',color:'var(--off)',cls:'selected-ul'},
    {id:'PL',label:'Parental Leave (PL)',icon:'👨‍👩‍👧‍👦',color:'var(--off)',cls:'selected-pl'},
    {id:'FML',label:'Family Leave (FML)',icon:'🏠',color:'var(--off)',cls:'selected-pl'},
    {id:'SWAP',label:'OFF (Swap)',icon:'🔄',color:'var(--off)',cls:'selected-swap'}
  ].map(opt=>{
    const sel=assign===opt.id;
    return `<div class="assign-option ${sel?opt.cls:''}" onclick="setAssign('${ds}','${opt.id}')">
      <div><div class="assign-label" style="color:${opt.color}">${opt.icon} ${opt.label}</div></div>
      <div class="assign-check">${sel?'✓':''}</div></div>`;
  }).join('');
}


// ══════════════════════════════════════════════════════════════
// SET ASSIGNMENT
// ══════════════════════════════════════════════════════════════
function setAssign(ds, val) {
  if (!APP.assignments) APP.assignments={};
  if (val) APP.assignments[ds]=val;
  else { delete APP.assignments[ds]; if(APP.customFlights)delete APP.customFlights[ds]; if(APP.assignDetails)delete APP.assignDetails[ds]; }
  save();
  renderCalendar(); renderHome();

  // Special case: CUSTOM opens the flights page directly — there's nothing more
  // to choose in the picker, the next step is to add legs.
  if (val === 'CUSTOM') {
    // Make sure there's at least one leg to edit (with smart default).
    if (!APP.customFlights) APP.customFlights = {};
    if (!APP.customFlights[ds] || APP.customFlights[ds].length === 0) {
      APP.customFlights[ds] = [_newCustomLegDefault(0)];
      save();
    }
    closeModal('settingModal');
    openCustomFlights(ds);
    return;
  }

  // Keep modal open — user can tap multiple options, then tap Done to apply
  const isLeaveType = ['AL','VTO','SICK','UL','PL','FML','SWAP'].includes(val);

  if (isLeaveType) {
    document.getElementById('settingModalTitle').textContent = 'Set leave';
    document.getElementById('settingModalBody').innerHTML = `
      <div style="max-height:50vh;overflow-y:auto">${buildLeaveOptions(ds)}</div>
      <button class="btn" style="margin-top:10px" onclick="_finishDutyEdit('${ds}')">✓ Done</button>`;
    return;
  }

  // Duty types (A1E/A1L/A2E/A2L/HSBY/AD) — re-render full duty picker
  const sched = schedDay(ds);
  const assign = APP.assignments[ds];
  const isHsbyAd = assign === 'HSBY' || assign === 'AD';

  document.getElementById('settingModalTitle').textContent = 'Set duty';
  document.getElementById('settingModalBody').innerHTML = `
    <div style="max-height:60vh;overflow-y:auto">${buildDutyOptions(ds, sched)}</div>
    ${isHsbyAd ? `
    <button onclick="_openDutyChange('${ds}')"
      style="width:100%;margin-top:12px;padding:11px;border-radius:10px;
             border:1.5px solid var(--blue);background:var(--blue-lt);
             font-family:'Outfit',sans-serif;font-size:13px;font-weight:700;
             color:var(--blue);cursor:pointer">✈ Duty change</button>` : ''}
    ${assign ? `
    <button onclick="if(confirm('Sei sicuro di voler cancellare il duty?')){_clearDuty('${ds}');closeModal('settingModal')}"
      style="width:100%;margin-top:8px;padding:11px;border-radius:10px;border:1.5px solid var(--red);
             background:transparent;font-family:'Outfit',sans-serif;font-size:13px;font-weight:600;
             color:var(--red);cursor:pointer">🗑 Clear duty</button>` : ''}
    <button class="btn" style="margin-top:8px" onclick="_finishDutyEdit('${ds}')">✓ Done</button>
  `;
}

// Called when user taps Done in the duty/leave picker.
// Closes the modal and applies side-effects (custom flights, day detail refresh, notifications).
function _finishDutyEdit(ds) {
  const assign = APP.assignments?.[ds];
  closeModal('settingModal');
  renderCalendar(); renderHome();
  if (assign === 'CUSTOM') {
    openCustomFlights(ds);
  } else {
    _detailDs = ds;
    _renderDayDetail();
  }
}
window._finishDutyEdit = _finishDutyEdit;


// ══════════════════════════════════════════════════════════════
// CUSTOM FLIGHTS
// ══════════════════════════════════════════════════════════════
function openCustomFlights(ds) {
  const date=new Date(ds+'T12:00:00');
  document.getElementById('customFlightsTitle').textContent=`${DAYS_FULL[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  renderCustomFlightsBody(ds);
  document.getElementById('customFlightsScreen').style.display='block';
  document.getElementById('customFlightsScreen').scrollTop=0;
}

function closeCustomFlights() {
  const screen=document.getElementById('customFlightsScreen');
  const ds=screen.getAttribute('data-ds');
  screen.style.display='none';
  if (ds) { _detailDs=ds; document.getElementById('dayDetailScreen').style.display='flex'; _renderDayDetail(); }
}

function renderCustomFlightsBody(ds) {
  const screen=document.getElementById('customFlightsScreen');
  screen.setAttribute('data-ds',ds);
  const cfl=APP.customFlights?.[ds]||[], report=cfl.length?calcReport(cfl):null;
  let html='';
  // Always emit the report container so we can update it in place without re-rendering
  // (avoids destroying input focus while user is typing in dep/arr fields).
  const showReport = report && report !== '—';
  html+=`<div id="cfReportPill" style="display:${showReport?'flex':'none'};align-items:center;gap:8px;background:var(--blue-lt);border-radius:12px;padding:12px 16px;margin-bottom:16px;font-size:15px;font-weight:700;color:var(--blue)">🕐 Report <span id="cfReportTime">${showReport?report:''}</span></div>`;
  cfl.forEach((f,idx)=>{ html+=buildCustomFlightRow(ds,idx,f); });
  html+=`<button class="btn secondary" style="margin-top:4px" onclick="addCustomFlight('${ds}')">+ Add leg</button>`;
  if (cfl.length) html+=`<button class="btn" style="margin-top:8px" onclick="closeCustomFlights()">✓ Done</button>`;
  document.getElementById('customFlightsBody').innerHTML=html;
}

// Update only the report pill text without re-rendering the whole body — preserves input focus.
function updateCustomFlightsReportOnly(ds) {
  const cfl = APP.customFlights?.[ds] || [];
  const report = cfl.length ? calcReport(cfl) : null;
  const pill = document.getElementById('cfReportPill');
  const txt = document.getElementById('cfReportTime');
  if (!pill || !txt) return;
  const showReport = report && report !== '—';
  pill.style.display = showReport ? 'flex' : 'none';
  if (showReport) txt.textContent = report;
}

function buildCustomFlightRow(ds,idx,f) {
  return `<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:10px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;font-weight:700;letter-spacing:1px;color:var(--text3);text-transform:uppercase">Leg ${idx+1}</div>
      <button onclick="removeCustomFlight('${ds}',${idx})" style="background:var(--red-lt);border:none;border-radius:8px;color:var(--red);font-size:12px;font-weight:700;padding:4px 10px;cursor:pointer">Remove</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">
      <div><div style="font-size:10px;font-weight:700;letter-spacing:1px;color:var(--text3);margin-bottom:4px;text-transform:uppercase">From</div>
      <input type="text" maxlength="4" placeholder="PSR" value="${f.from||''}" oninput="updateCustomFlight('${ds}',${idx},'from',this.value.toUpperCase())" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-weight:700;font-size:16px;letter-spacing:3px;text-align:center;text-transform:uppercase"></div>
      <div><div style="font-size:10px;font-weight:700;letter-spacing:1px;color:var(--text3);margin-bottom:4px;text-transform:uppercase">To</div>
      <input type="text" maxlength="4" placeholder="" value="${f.to||''}" oninput="updateCustomFlight('${ds}',${idx},'to',this.value.toUpperCase())" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-weight:700;font-size:16px;letter-spacing:3px;text-align:center;text-transform:uppercase"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><div style="font-size:10px;font-weight:700;letter-spacing:1px;color:var(--text3);margin-bottom:4px;text-transform:uppercase">Dep</div>
      <input type="text" inputmode="numeric" maxlength="5" placeholder="06:00" value="${f.dep||''}" oninput="handleTimeInput(this,'${ds}',${idx},'dep')" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;text-align:center;letter-spacing:2px"></div>
      <div><div style="font-size:10px;font-weight:700;letter-spacing:1px;color:var(--text3);margin-bottom:4px;text-transform:uppercase">Arr</div>
      <input type="text" inputmode="numeric" maxlength="5" placeholder="07:30" value="${f.arr||''}" oninput="handleTimeInput(this,'${ds}',${idx},'arr')" style="margin-bottom:0;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;text-align:center;letter-spacing:2px"></div>
    </div>
  </div>`;
}

function handleTimeInput(el,ds,idx,field) {
  let v=el.value.replace(/\D/g,'');
  if (v.length>=3) v=v.slice(0,2)+':'+v.slice(2,4);
  el.value=v;
  if (v.length===5) { if(idx!==null)updateCustomFlight(ds,idx,field,v); else saveDetail(ds,field,v); }
}

function calcReport(flights) {
  const first=flights.find(f=>f.dep); if(!first) return '—';
  const [h,m]=first.dep.split(':').map(Number); let t=h*60+m-45; if(t<0)t+=1440;
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}

// Check-out = last arrival + 30 min, the same end of duty used for the Duty
// Period (_calcFtDp in statistics.js). Roster times, like the report.
function calcCheckout(ds, assign) {
  const flights = _getFlights(ds, assign);
  if (!flights.length) return null;
  const t = (_toMins(flights[flights.length - 1].arr) + 30) % 1440;
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}

// Smart defaults for a new custom flight leg.
// PSR crew typically does PSR-X-PSR-Y-PSR pattern: odd-numbered legs depart from PSR,
// even-numbered legs return to PSR. So:
//   leg 0, 2, 4 (1st, 3rd, 5th) → from='PSR', to=''
//   leg 1, 3, 5 (2nd, 4th, 6th) → from='', to='PSR'
// Both remain editable — user can override for atypical routings.
function _newCustomLegDefault(legIndex) {
  if (legIndex % 2 === 0) return { from: 'PSR', to: '',    dep: '', arr: '' };
  else                    return { from: '',    to: 'PSR', dep: '', arr: '' };
}

function addCustomFlight(ds) {
  if(!APP.customFlights)APP.customFlights={};
  if(!APP.customFlights[ds])APP.customFlights[ds]=[];
  const idx = APP.customFlights[ds].length;
  APP.customFlights[ds].push(_newCustomLegDefault(idx));
  save(); renderCustomFlightsBody(ds);
}

function removeCustomFlight(ds,idx) {
  if(!APP.customFlights?.[ds])return;
  APP.customFlights[ds].splice(idx,1);
  if(!APP.customFlights[ds].length)delete APP.customFlights[ds];
  save(); renderCustomFlightsBody(ds);
}

function updateCustomFlight(ds, idx, field, val) {
  if (!APP.customFlights) APP.customFlights = {};
  if (!APP.customFlights[ds]) APP.customFlights[ds] = [];
  if (!APP.customFlights[ds][idx]) APP.customFlights[ds][idx] = {};
  APP.customFlights[ds][idx][field] = val;
  save();
  // For time fields, just update the report pill in place — DO NOT re-render the body,
  // because that destroys the focus on the input the user is typing into.
  // For text fields (from/to) we don't re-render either; focus stays put.
  if (field === 'dep' || field === 'arr') {
    updateCustomFlightsReportOnly(ds);
  }
}

function saveDetail(ds,field,val) {
  if(!APP.assignDetails)APP.assignDetails={};
  if(!APP.assignDetails[ds])APP.assignDetails[ds]={};
  APP.assignDetails[ds][field]=val; save(); renderHome();
}

window._navDay          = _navDay;
window._openDutyPicker  = _openDutyPicker;
window._openLeavePicker = _openLeavePicker;
window._clearDuty       = _clearDuty;
window._setShiftType    = _setShiftType;

async function syncPushThenNotify() {
  if (!APP.syncLoggedIn) return;
  const btn = document.querySelector('[onclick="syncPushThenNotify()"]');
  if (btn) { btn.textContent = '⏳'; btn.disabled = true; }
  try {
    const res = await syncPushAssignments();
    if (btn) { btn.textContent = res.ok ? '✓ Synced' : '✗ Error'; btn.disabled = false; }
    setTimeout(() => renderCalendar(), 2500);
  } catch(e) {
    if (btn) { btn.textContent = '✗ Error'; btn.disabled = false; }
    setTimeout(() => renderCalendar(), 2500);
  }
}
window.syncPushThenNotify = syncPushThenNotify;
