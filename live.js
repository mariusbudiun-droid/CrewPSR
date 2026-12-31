// ══════════════════════════════════════════════════════════════
// LIVE FLIGHT PAGE (Marius mode, phone only)
// ══════════════════════════════════════════════════════════════
//
// While a flight is live (same window as the Home flight card: from 3h before
// departure to 10 min after landing) Home gets an extra page right after
// Today: swipe left to open it, swipe left again for tomorrow.
// home.js owns the page position (homeLiveView), push.js calls
// renderLiveFlight() every time the flight card is refreshed.

const _liveOn = () => !!APP.mariusMode && !matchMedia('(hover:hover) and (pointer:fine)').matches;

function renderLiveFlight(cur) {
  const slides = document.getElementById('homeSlides');
  const dots = document.getElementById('homeDots');
  const card = document.getElementById('flightCountdown');
  if (!slides || !slides.children.length) return;

  const on = _liveOn();
  card.classList.toggle('live-card', on);
  // Swiping on the flight card itself turns the page too
  if (on) addSwipeListener(card, dir => { if (_liveOn()) homeSwipe(dir); });

  let page = document.getElementById('liveFlight');
  if (!on || !cur) {
    if (page) { page.remove(); document.getElementById('liveDot')?.remove(); }
    if (page || homeLiveView) { homeLiveView = false; homeMove(false); }
    return;
  }
  if (!page) {
    page = document.createElement('div');
    page.id = 'liveFlight';
    page.style.cssText = 'overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;min-height:100%';
    slides.insertBefore(page, slides.children[1]);
    const dot = document.createElement('div');
    dot.id = 'liveDot';
    dot.className = 'home-dot';
    dot.onclick = goToHomeLive;
    dots.insertBefore(dot, dots.children[1]);
    page.innerHTML = _liveHtml(cur);
    homeMove(false);
    return;
  }
  page.innerHTML = _liveHtml(cur);
}

function _liveHtml({ ds, f, state }) {
  const now = Date.now();
  const dep = f.depAt.getTime(), arr = f.arrAt.getTime();
  const t = state === 'next' ? 0 : state === 'landed' ? 1 : Math.min(1, Math.max(0, (now - dep) / (arr - dep)));
  const big = state === 'next' ? _fmtDur(dep - now) : state === 'air' ? _fmtDur(arr - now) : 'Landed';
  const small = state === 'next' ? 'to departure' : state === 'air' ? 'to landing' : `at ${f.arr}`;
  const status = state === 'next' ? 'Next flight' : state === 'air' ? 'In flight' : 'Landed';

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

  const tl = getDutyTimeline(ds);
  const rows = tl.flights.map(x => {
    const done = now >= x.arrAt.getTime();
    const mark = done ? '✓' : x.idx === f.idx ? '●' : '○';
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
      ${rows}
      ${checkout ? `<div class="live-row"><span></span><b>Checkout</b><span>${checkout}</span></div>` : ''}
    </div>`;
}
