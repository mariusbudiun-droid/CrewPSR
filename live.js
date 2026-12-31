// ══════════════════════════════════════════════════════════════
// LIVE FLIGHT PAGE (phone only)
// ══════════════════════════════════════════════════════════════
//
// Around a flight duty, from 3h before the first departure (when the small
// flight card appears) to checkout, Home gets an extra first page
// with only the flight, and opens on it. Swipe left for Today, again for
// tomorrow. Before the report it counts down to the report.
// home.js owns the position (homeLiveView), push.js calls renderLiveFlight()
// every time the flight card is refreshed.

// The PC layout has its own Home (desktop.js)
const _liveOn = () => !matchMedia('(hover:hover) and (pointer:fine)').matches;

// The flight to show now, or null outside a flight duty. Checkout is 30 min
// after the last landing (the later of roster and ACT time).
function _liveCurrent() {
  const now = Date.now();
  for (let i = -1; i <= 0; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const ds = toDateStr(d);
    const tl = getDutyTimeline(ds);
    if (!tl || tl.kind !== 'FLIGHTS') continue;
    const last = tl.flights[tl.flights.length - 1];
    const early = ((_toMinsSafe(last.arrEst) - _toMinsSafe(last.arr) + 2160) % 1440) - 720;
    const checkout = last.arrAt.getTime() + (Math.max(0, early) + 30) * 60000;
    if (now < tl.flights[0].depAt.getTime() - 3 * 3600000 || now >= checkout) continue;
    const f = tl.flights.find(x => now < x.arrAt.getTime() + 10 * 60000) || last;
    const state = now < tl.reportAt.getTime() ? 'report' : now < f.depAt.getTime() ? 'next' : now < f.arrAt.getTime() ? 'air' : 'landed';
    return { ds, f, state };
  }
  return null;
}

function renderLiveFlight() {
  const slides = document.getElementById('homeSlides');
  const dots = document.getElementById('homeDots');
  if (!slides || !slides.children.length) return;

  const cur = _liveOn() ? _liveCurrent() : null;
  const on = !!cur;
  // The page repeats everything on the small flight card, so hide the card
  document.getElementById('flightCountdown').classList.toggle('live-away', on);

  let page = document.getElementById('liveFlight');
  if (!on) {
    if (page) {
      page.remove();
      document.getElementById('liveDot')?.remove();
      homeMove(false);
    }
    return;
  }
  const isNew = !page;
  if (isNew) {
    page = document.createElement('div');
    page.id = 'liveFlight';
    page.style.cssText = 'overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;min-height:100%';
    slides.prepend(page);
    const dot = document.createElement('div');
    dot.id = 'liveDot';
    dot.className = 'home-dot';
    dot.onclick = goToHomeLive;
    dots.prepend(dot);
  }
  page.innerHTML = _liveHtml(cur);
  if (isNew) homeMove(false);
}

function _liveHtml({ ds, f, state }) {
  const now = Date.now();
  const dep = f.depAt.getTime(), arr = f.arrAt.getTime();
  const tl = getDutyTimeline(ds);
  const t = state === 'next' || state === 'report' ? 0 : state === 'landed' ? 1 : Math.min(1, Math.max(0, (now - dep) / (arr - dep)));
  const big = state === 'report' ? _fmtDur(tl.reportAt.getTime() - now) : state === 'next' ? _fmtDur(dep - now) : state === 'air' ? _fmtDur(arr - now) : 'Landed';
  const small = state === 'report' ? 'to report' : state === 'next' ? 'to departure' : state === 'air' ? 'to landing' : `at ${f.arr}`;
  const status = state === 'report' ? `Report ${tl.report}` : state === 'next' ? 'Next flight' : state === 'air' ? 'In flight' : 'Landed';

  // Route arc: quadratic curve, cut at t for the part already flown
  const P0 = [24, 84], P1 = [160, -36], P2 = [296, 84];
  const mix = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const A = mix(P0, P1), B = mix(P1, P2), P = mix(A, B);
  const ang = Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI;
  const n = v => v.toFixed(1);

  const cell = (field, label, val, isAct, est) => {
    const tap = field !== 'ft';
    const sub = isAct && val !== est ? `EST ${est}` : '';
    return `
      <div class="live-cell"${tap ? ` onclick="editActual('${ds}', ${f.idx}, '${field}')"` : ''}>
        <div class="live-lbl${isAct ? ' act' : ''}">${isAct ? 'ACT' : 'EST'} ${label}</div>
        <div class="live-val">${val}${tap ? ' <span>✎</span>' : ''}</div>
        <div class="live-sub">${sub}</div>
      </div>`;
  };

  const rows = tl.flights.map(x => {
    const done = now >= x.arrAt.getTime();
    const mark = done ? '✓' : x.idx === f.idx && state !== 'report' ? '●' : '○';
    return `
      <div class="live-row${x.idx === f.idx ? ' now' : done ? ' done' : ''}">
        <span>${mark}</span><b>${x.from} → ${x.to}</b><span>${x.dep} – ${x.arr}</span>
      </div>`;
  }).join('');
  const checkout = calcCheckout(ds, tl.assign);

  return `
    <div class="today-hero live-hero">
      <div class="live-top"><span>${status}</span><span>${f.flightNum}</span></div>
      <svg viewBox="0 0 320 96" aria-hidden="true">
        <path d="M${P0} Q${P1} ${P2}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8"/>
        <path d="M${P0} Q${n(A[0])},${n(A[1])} ${n(P[0])},${n(P[1])}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="${P0[0]}" cy="${P0[1]}" r="5" fill="#fff"/><circle cx="${P2[0]}" cy="${P2[1]}" r="5" fill="#fff"/>
        <g transform="translate(${n(P[0])} ${n(P[1])}) rotate(${n(ang + 90)}) scale(1.25) translate(-12 -12)">
          <path fill="#fff" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
        </g>
      </svg>
      <div class="live-route"><span>${f.from}</span><span>${f.to}</span></div>
      <div class="live-big">${big}</div>
      <div class="live-small">${small}</div>
    </div>
    <div class="live-box live-times">
      ${cell('dep', 'DEP', f.dep, f.depIsActual, f.depEst)}
      ${cell('ft', 'FLIGHT', _fmtFt(f.ft), f.ftIsActual, _fmtFt(f.ftEst))}
      ${cell('arr', 'ARR', f.arr, f.arrIsActual, f.arrEst)}
    </div>
    <div class="live-box">
      <div class="live-row${state === 'report' ? '' : ' done'}"><span>${state === 'report' ? '○' : '✓'}</span><b>Report</b><span>${tl.report}</span></div>
      ${rows}
      ${checkout ? `<div class="live-row"><span></span><b>Checkout</b><span>${checkout}</span></div>` : ''}
    </div>`;
}
