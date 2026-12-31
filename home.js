let homeCurrentDay = 0;
const HOMEDAYS = 7;
let homeSwipeBound = false;
let homeLiveView = false;

function renderHome() {
  const today = new Date();
  const todayDow = today.getDay();

  document.getElementById('topDay').textContent =
    `${DOW[todayDow]} ${today.getDate()} ${MONTHS[today.getMonth()]}`;
  document.getElementById('topRoster').textContent = `Roster ${APP.roster}`;

  buildHomeSlides();
  homeMove(false);

  if (!homeSwipeBound) {
    addSwipeListener(document.getElementById('homeSlider'), homeSwipe);
    homeSwipeBound = true;
  }
}

function buildHomeSlides() {
  const slides = document.getElementById('homeSlides');
  const dots = document.getElementById('homeDots');
  const today = new Date();

  slides.innerHTML = '';
  dots.innerHTML = '';

  for (let i = 0; i < HOMEDAYS; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);

    const ds = toDateStr(d);
    const dow = d.getDay();
    const day = cycleDay(APP.roster, ds);
    const assign = APP.assignments?.[ds];
    const detail = APP.assignDetails?.[ds];

    // Leave / swap assignments override the theoretical cycle shift entirely.
    // Without this, a PL/AL/etc day would fall through the flight branches
    // below and wrongly show the cycle's flights (e.g. "3rd Late" with flights).
    const LEAVE_LABELS = {
      AL:   { main: 'Annual Leave',   sub: '' },
      VTO:  { main: 'VTO',            sub: 'Voluntary Time Off' },
      SICK: { main: 'Sick Leave',     sub: '' },
      UL:   { main: 'Unpaid Leave',   sub: '' },
      PL:   { main: 'Parental Leave', sub: '' },
      FML:  { main: 'Family Leave',   sub: 'FML' },
      SWAP: { main: 'OFF (Swap)',     sub: 'Shift given to a colleague' },
    };
    const isLeave = assign && LEAVE_LABELS[assign];

    // For leave days, force the shift to read as "off" and use the leave label.
    const type = isLeave ? 'off' : shiftType(day);
    const lbl  = isLeave ? LEAVE_LABELS[assign] : shiftLabel(day);
    const sched = schedDay(ds);

    let reportHtml = '';

    if (!isLeave && assign && assign !== 'HSBY' && assign !== 'AD' && assign !== 'CUSTOM') {
      const useA2 = assign.startsWith('A2');
      const useLate = assign.endsWith('L');
      const plane = useA2 ? sched?.a2 : sched?.a1;
      const t = useLate ? plane?.reportLate : plane?.reportEarly;

      if (t) {
        reportHtml = `<div class="report-time">Report ${t}</div>`;
      }
      reportHtml += checkoutHtml(ds, assign);
    } else if (assign === 'CUSTOM') {
      const cfl = APP.customFlights?.[ds] || [];
      const report = cfl.length ? calcReport(cfl) : null;

      if (report && report !== '--:--') {
        reportHtml = `<div class="report-time">Report ${report}</div>`;
      }
      reportHtml += checkoutHtml(ds, assign);
      if (detail?.training && typeof trainingLabel === 'function') {
        reportHtml = `<div class="report-time">🎓 ${trainingLabel(detail.training)}</div>` + reportHtml;
      }
    } else if (assign === 'HSBY') {
      const ts = detail?.start && detail?.end
        ? `${detail.start}–${detail.end}`
        : detail?.start
          ? `from ${detail.start}`
          : '';
      reportHtml = `<div class="report-time">Home Standby${ts ? ` ${ts}` : ''}</div>`;
    } else if (assign === 'AD') {
      const ts = detail?.start && detail?.end
        ? `${detail.start}–${detail.end}`
        : detail?.start
          ? `from ${detail.start}`
          : '';
      reportHtml = `<div class="report-time">Airport Duty${ts ? ` ${ts}` : ''}</div>`;
    }

    const dateStr2 =
      `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`;

    const dayLabel =
      i === 0
        ? `TODAY • ${dateStr2}`
        : i === 1
          ? `TOMORROW • ${dateStr2}`
          : `${DOW[dow].toUpperCase()} • ${dateStr2}`;

    let flightsHtml = '';
    let flightsTitle = '';

    if (!isLeave && assign && assign !== 'HSBY' && assign !== 'AD' && assign !== 'CUSTOM' && sched) {
      flightsTitle = i === 0 ? `Today's Flights` : `${DOW[dow]}'s Flights`;

      const useA2 = assign.startsWith('A2');
      const useLate = assign.endsWith('L');
      const plane = useA2 ? sched.a2 : sched.a1;
      const flights = useLate ? plane.late : plane.early;

      flightsHtml = buildFlightBlock(
        flights,
        useA2 ? 'Aereo 2' : 'Aereo 1',
        useA2 ? 'a2' : 'a1'
      );
    } else if (assign === 'CUSTOM') {
      const cfl = APP.customFlights?.[ds] || [];

      if (cfl.length) {
        flightsTitle = i === 0 ? `Today's Flights` : `${DOW[dow]}'s Flights`;

        const rows = cfl
          .filter(f => f.from && f.to)
          .map(f => `
            <div class="flight-row">
              <div class="flight-route">${f.from}-${f.to}</div>
              <div class="flight-times">${f.dep || '--:--'} → ${f.arr || '--:--'}</div>
            </div>
          `)
          .join('');

        flightsHtml = `
          <div class="flight-block">
            <div class="flight-block-header">
              <span class="plane-badge a1">Custom</span>
            </div>
            ${rows}
          </div>
        `;
      }
    }

    let swapHtml = '';
    let swapTitle = '';
    let sameShiftHtml = '';
    let sameShiftTitle = '';

    if (type !== 'off') {
      swapTitle = i === 0 ? 'Available for swap today' : 'Available for swap';

      const candidates = swapCandidates(APP.roster, day);
      swapHtml = candidates.length
        ? candidates.map(c => buildSwapCard(c)).join('')
        : `<div class="card" style="color:var(--text3);text-align:center;font-size:13px;">No colleagues available</div>`;

      const isEarly = day >= 1 && day <= 5;
      const isLate = day >= 9 && day <= 13;
      const sameShiftList = [];

      for (let r = 1; r <= 16; r++) {
        const theirDay = cycleDay(r, ds);

        if (isEarly && theirDay >= 1 && theirDay <= 5) sameShiftList.push(r);
        if (isLate && theirDay >= 9 && theirDay <= 13) sameShiftList.push(r);
      }

      if (sameShiftList.length) {
        sameShiftTitle = 'Same shift';
        sameShiftHtml = buildSameShiftCards(sameShiftList);
      }
    }

   const slide = document.createElement('div');
slide.className = 'home-slide';
slide.style.cssText = 'min-width:100%; width:100%; flex-shrink:0; overflow-y:auto; overflow-x:hidden; -webkit-overflow-scrolling:touch; min-height:100%;';
    slide.innerHTML = `
      <div class="today-hero" style="margin-bottom:0">
        <div class="shift-type">${dayLabel}</div>
        <div class="shift-name">${lbl.main}</div>
        ${lbl.sub ? `<div class="cycle-info">${lbl.sub}</div>` : ''}
        ${reportHtml ? `<div class="report-row">${reportHtml}</div>` : ''}
        ${(() => {
          if (typeof calcDayFtDp !== 'function') return '';
          const { ft, dp } = calcDayFtDp(ds);
          if (!ft && !dp) return '';
          const fmt = h => typeof fmtHours === 'function' ? fmtHours(h) : h.toFixed(1) + 'h';
          return `<div style="display:flex;gap:20px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.18)">
            ${ft > 0 ? `<div>
              <div style="font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:rgba(255,255,255,0.55);margin-bottom:1px">Flight Time</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:800;color:rgba(255,255,255,0.95)">${fmt(ft)}</div>
            </div>` : ''}
            ${dp > 0 ? `<div>
              <div style="font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:rgba(255,255,255,0.4);margin-bottom:1px">Duty Period</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:800;color:rgba(255,255,255,0.65)">${fmt(dp)}</div>
            </div>` : ''}
          </div>`;
        })()}
      </div>

      ${flightsTitle ? `<div class="section-title">${flightsTitle}</div>${flightsHtml}` : ''}
      ${swapTitle ? _homeCollapsibleSection('home-swap-' + i, swapTitle, swapHtml) : ''}
      ${type === 'off' ? `<div class="card" style="margin:0 16px;text-align:center;color:var(--off);font-weight:600;">Enjoy your day off!</div>` : ''}
      ${sameShiftTitle ? _homeCollapsibleSection('home-same-' + i, sameShiftTitle, sameShiftHtml) : ''}
    `;

    slides.appendChild(slide);

    const dot = document.createElement('div');
    dot.className = `home-dot ${i === homeCurrentDay ? 'active' : ''}`;
    dot.onclick = () => goToHomeDay(i);
    dots.appendChild(dot);
  }
}

function checkoutHtml(ds, assign) {
  const t = calcCheckout(ds, assign);
  return t ? `<div class="report-time">Checkout ${t}</div>` : '';
}

function goToHomeDay(idx, animate = true) {
  homeCurrentDay = Math.max(0, Math.min(HOMEDAYS - 1, idx));
  homeLiveView = false;
  homeMove(animate);
}

// Live flight page (live.js): only there during a flight, in Marius mode.
function goToHomeLive() {
  homeCurrentDay = 0;
  homeLiveView = true;
  homeMove(true);
}

// One page forward (1) or back (-1). The live page sits between today and tomorrow.
function homeSwipe(dir) {
  const live = !!document.getElementById('liveFlight');
  if (homeLiveView) return goToHomeDay(dir > 0 ? 1 : 0);
  if (live && (homeCurrentDay === 0 && dir > 0 || homeCurrentDay === 1 && dir < 0)) return goToHomeLive();
  const next = homeCurrentDay + dir;
  if (next >= 0 && next < HOMEDAYS) goToHomeDay(next);
}

function homeMove(animate) {
  const slides = document.getElementById('homeSlides');
  if (!slides) return;

  const live = !!document.getElementById('liveFlight');
  const pos = !live ? homeCurrentDay : homeLiveView ? 1 : homeCurrentDay + (homeCurrentDay > 0 ? 1 : 0);

  if (!animate) slides.style.transition = 'none';
  slides.style.transform = `translateX(-${pos * 100}%)`;

  if (!animate) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        slides.style.transition = 'transform 0.3s ease';
      });
    });
  }

  document.querySelectorAll('.home-dot').forEach((d, i) => {
    d.classList.toggle('active', i === pos);
  });
  // The page repeats everything on the flight card, so the card steps aside
  document.getElementById('flightCountdown')?.classList.toggle('live-away', live && homeLiveView);
}

function addSwipeListener(el, callback) {
  if (!el || el.dataset.swipeBound === '1') return;
  el.dataset.swipeBound = '1';

  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let deltaY = 0;
  let isTracking = false;
  let isHorizontal = false;
  let hasTriggered = false;

  el.addEventListener('touchstart', e => {
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    deltaX = 0;
    deltaY = 0;
    isTracking = true;
    isHorizontal = false;
    hasTriggered = false;
  }, { passive: true });

  el.addEventListener('touchmove', e => {
    if (!isTracking) return;

    const t = e.touches[0];
    deltaX = t.clientX - startX;
    deltaY = t.clientY - startY;

    if (!isHorizontal) {
      if (Math.abs(deltaX) > 12 && Math.abs(deltaX) > Math.abs(deltaY)) {
        isHorizontal = true;
      } else if (Math.abs(deltaY) > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
        isTracking = false;
      }
    }
  }, { passive: true });

  el.addEventListener('touchend', () => {
    if (!isHorizontal || hasTriggered) {
      isTracking = false;
      return;
    }

    if (Math.abs(deltaX) >= 60) {
      hasTriggered = true;
      callback(deltaX < 0 ? 1 : -1);
    }

    isTracking = false;
  });

  el.addEventListener('touchcancel', () => {
    isTracking = false;
    isHorizontal = false;
    hasTriggered = false;
  });
}

function buildFlightBlock(flights, label, cls) {
  if (!flights || !flights.length) return '';

  const rows = flights.map(f => `
    <div class="flight-row">
      <div class="flight-route">${f.route}</div>
      <div class="flight-times">${f.dep} → ${f.arr}</div>
      ${f.note ? `<div class="flight-note">${f.note}</div>` : ''}
    </div>
  `).join('');

  return `
    <div class="flight-block">
      <div class="flight-block-header">
        <span class="plane-badge ${cls}">${label}</span>
      </div>
      ${rows}
    </div>
  `;
}

function buildSameShiftCards(rosterList) {
  return rosterList.map(r => {
    const members = (APP.crew?.[r] || []).filter(m => m && (m.name || m.phone || (m.code && m.code.trim())));

    const peopleHtml = members.length
      ? members.map(info => {
          const name = info.name || info.code || '';
          const phone = (info.phone || '').replace(/\D/g, '');

          return phone
            ? `<a class="wa-pill" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">${name}</a>`
            : `<span style="font-size:11px;font-weight:600;color:var(--text);white-space:nowrap;">${name}</span>`;
        }).join('')
      : `<span style="font-size:11px;color:var(--text3);">No contacts</span>`;

    return `
      <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-left:3px solid var(--blue);border-radius:10px;margin:0 16px 6px;">
        <div style="background:var(--blue);color:white;width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;flex-shrink:0;">${r}</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">${peopleHtml}</div>
      </div>
    `;
  }).join('');
}

function buildSwapCard(c) {
  const colleagues = (APP.crew?.[c.roster] || []).filter(x => x && x.code && x.code.trim());

  const inner = colleagues.length > 0
    ? colleagues.map(x => {
        const phone = (x.phone || '').replace(/\D/g, '');
        const name = x.name || x.code;

        return phone
          ? `
            <div style="margin-top:4px">
              <a class="wa-pill" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">
                ${name}
              </a>
            </div>
          `
          : `
            <div style="font-family:JetBrains Mono,monospace;font-size:13px;margin-top:4px;">
              ${name}
            </div>
          `;
      }).join('')
    : `<div class="swap-codes empty">No crew codes yet</div>`;

  return `
    <div class="swap-card ${c.certain === false ? 'maybe' : ''}">
      <div class="swap-roster-badge">
        <span class="srb-label">Roster</span>
        <span class="srb-num">${c.roster}</span>
      </div>
      <div class="swap-info">${inner}</div>
    </div>
  `;
}

// ── Collapsible section helper ─────────────────────────────────
function _homeCollapsibleSection(id, title, contentHtml) {
  return `
    <div onclick="toggleHomeSection('${id}')"
      style="display:flex;align-items:center;justify-content:space-between;
             margin:18px 16px 6px;padding:8px 14px;border-radius:10px;
             background:var(--surface);border:1px solid var(--border);
             cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;">
      <span style="font-size:11px;font-weight:700;letter-spacing:1.5px;
                   text-transform:uppercase;color:var(--text2);">${title}</span>
      <span id="${id}-arrow"
            style="font-size:14px;color:var(--text3);font-weight:700;">›</span>
    </div>
    <div id="${id}-body" style="display:none;">${contentHtml}</div>
  `;
}

function toggleHomeSection(id) {
  const body = document.getElementById(id + '-body');
  const arrow = document.getElementById(id + '-arrow');
  if (!body) return;
  const isOpen = body.style.display !== 'none';
  body.style.display = isOpen ? 'none' : 'block';
  if (arrow) arrow.textContent = isOpen ? '›' : '⌄';
}

window.toggleHomeSection = toggleHomeSection;
