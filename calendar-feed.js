// ══════════════════════════════════════════════════════════════
// CrewPSR — Automatic calendar (webcal subscription)
// calendar-feed.js — loaded after push.js, before app.js
// ══════════════════════════════════════════════════════════════
//
// Subscribe once from Settings → iPhone Calendar fetches
// webcal://<host>/api/calendar?t=<secret token> on its own and keeps it up
// to date. The Apple Watch calendar complication then shows the next flight.
//
// The app uploads the event list to Supabase (RPC cal_publish) every time the
// roster changes, with the same debounce as push.js. One event per sector,
// title like "PSR→CRL 06:00–08:05" so it reads on the Watch. No alarms.
// Server side: supabase/calendar.sql + api/calendar.js.

const CALFEED_DAYS_BACK = 7;
const CALFEED_DAYS_AHEAD = 62;
// Leave shown as all-day events. Plain OFF days are never exported.
const CALFEED_LEAVES = {
  AL: '🌴 Annual Leave', VTO: '✋ VTO', SICK: '🤒 Sick', UL: '📄 Unpaid Leave',
  PL: '📄 Parental Leave', SWAP: '🔄 OFF (Swap)',
};

function _calToken() {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function calFeedUrl(scheme = 'webcal', kind = '') {
  if (!APP.calFeed?.token) return '';
  return `${scheme}://${location.host}/api/calendar?t=${APP.calFeed.token}${kind ? '&k=' + kind : ''}`;
}

// 'early' | 'late': A1E/A2E early, A1L/A2L late, else saved shiftType, else
// which side of noon the duty spans, else the roster cycle (default early)
function _calCategory(ds, assign, detail) {
  if (assign === 'A1E' || assign === 'A2E') return 'early';
  if (assign === 'A1L' || assign === 'A2L') return 'late';
  if (detail?.shiftType === 'early' || detail?.shiftType === 'late') return detail.shiftType;
  const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const spans = [];
  if (assign === 'CUSTOM') (APP.customFlights?.[ds] || []).forEach(f => { if (f.dep && f.arr) spans.push([f.dep, f.arr]); });
  else if (detail?.start && detail?.end) spans.push([detail.start, detail.end]);
  if (spans.length) {
    let before = 0, after = 0;
    for (const [a, b] of spans) {
      let s = toM(a), e = toM(b);
      if (e <= s) e += 1440;
      before += Math.max(0, Math.min(e, 720) - s);
      after += Math.max(0, e - Math.max(s, 720));
    }
    return after > before ? 'late' : 'early';
  }
  if (detail?.start) return toM(detail.start) >= 720 ? 'late' : 'early';
  try {
    const t = shiftType(cycleDay(APP.roster, ds));
    if (t === 'late') return 'late';
  } catch (e) {}
  return 'early';
}

function _calNextDs(ds) {
  const [y, m, d] = ds.split('-').map(Number);
  return toDateStr(new Date(y, m - 1, d + 1));
}

function buildCalFeedEvents() {
  const events = [];
  for (let i = -CALFEED_DAYS_BACK; i <= CALFEED_DAYS_AHEAD; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const ds = toDateStr(d);
    const assign = APP.assignments?.[ds];
    if (!assign) continue;
    const detail = APP.assignDetails?.[ds];

    if (CALFEED_LEAVES[assign]) {
      events.push({
        uid: `${ds}-${assign}`, cat: _calCategory(ds, assign, detail), allDay: true,
        date: ds, endDate: _calNextDs(ds),
        title: CALFEED_LEAVES[assign],
      });
      continue;
    }

    if (assign === 'HSBY' || assign === 'AD') {
      const cat = _calCategory(ds, assign, detail);
      const name = assign === 'HSBY' ? 'HSBY' : 'Airport Duty';
      const start = detail?.start, end = detail?.end;
      if (start && start.includes(':')) {
        const startAt = romeTime(ds, start);
        let endAt = end && end.includes(':') ? romeTime(ds, end) : new Date(startAt.getTime() + 8 * 3600000);
        if (endAt <= startAt) endAt = new Date(endAt.getTime() + 864e5);
        events.push({
          uid: `${ds}-${assign}`, cat,
          start: startAt.toISOString(), end: endAt.toISOString(),
          title: `${name} ${start}${end ? '–' + end : ''}`,
          loc: 'PSR',
        });
      } else {
        // No times in the roster: all-day event, so it still shows up
        events.push({
          uid: `${ds}-${assign}`, cat, allDay: true,
          date: ds, endDate: _calNextDs(ds),
          title: `${name} (${cat === 'late' ? 'Late' : 'Early'})`,
          loc: 'PSR',
        });
      }
      continue;
    }

    let tl = null;
    try { tl = getDutyTimeline(ds); } catch (e) {}
    if (!tl || tl.kind !== 'FLIGHTS') continue;
    const cat = _calCategory(ds, assign, detail);

    const n = tl.flights.length;
    tl.flights.forEach((f, k) => {
      const arrTag = f.arrIsActual ? 'ACT' : 'EST';
      const note = [
        k === 0 ? `Report ${tl.report}` : null,
        `Sector ${k + 1}/${n} · ${tl.flights.map(x => x.route).join(' · ')}`,
        `Landing ${arrTag} ${f.arr}`,
      ].filter(Boolean).join('\n');
      events.push({
        uid: `${ds}-${k}-${f.route}`, cat,
        start: f.depAt.toISOString(), end: f.arrAt.toISOString(),
        title: `${f.from}→${f.to} ${f.dep}–${f.arr}`,
        loc: f.from,
        note,
      });
    });
  }
  return events.slice(0, 600);
}

let _calTimer = null;
let _calSyncing = false;

async function calFeedSync(force = false) {
  if (!APP.calFeed?.token) return;
  if (_calSyncing) return;
  _calSyncing = true;
  try {
    const events = buildCalFeedEvents();
    const hash = JSON.stringify(events);
    const fresh = APP.calFeed.lastSync && Date.now() - APP.calFeed.lastSync < 12 * 3600000;
    if (!force && fresh && hash === APP.calFeed.lastHash) return;
    await _pushRpc('cal_publish', { p_token: APP.calFeed.token, p_events: events });
    APP.calFeed.lastHash = hash;
    APP.calFeed.lastSync = Date.now();
    localStorage.setItem('crewpsr_v1', JSON.stringify(APP));
  } catch (e) {
    console.warn('[calfeed] sync failed', e);
  } finally {
    _calSyncing = false;
  }
}

async function calFeedEnable() {
  if (!APP.calFeed?.token) APP.calFeed = { token: _calToken() };
  save();
  await calFeedSync(true);
  if (!APP.calFeed.lastSync) {
    alert('Could not create the calendar. Check your connection and try again.');
    return renderCalFeedSettings();
  }
  renderCalFeedSettings();
}

async function calFeedDisable() {
  if (!confirm('Turn off the automatic calendar? The subscribed calendars on your iPhone will become empty. You can then delete them in Calendar → Calendars.')) return;
  const token = APP.calFeed?.token;
  APP.calFeed = null;
  save();
  if (token) await _pushRpc('cal_delete', { p_token: token }).catch(() => {});
  renderCalFeedSettings();
}

async function calFeedCopy(kind) {
  const url = calFeedUrl('https', kind);
  try { await navigator.clipboard.writeText(url); alert('Link copied.'); }
  catch (e) { prompt('Copy this link:', url); }
}

// Opened from More → Automatic Calendar (uses the shared settingModal)
function openCalFeed() {
  const title = document.getElementById('settingModalTitle');
  if (!title) return;
  title.textContent = '⌚️ Automatic Calendar';
  renderCalFeedSettings();
  document.getElementById('settingModal').classList.add('open');
}

function renderCalFeedSettings() {
  const el = document.getElementById('settingModalBody');
  const title = document.getElementById('settingModalTitle');
  if (!el || !title || !title.textContent.includes('Automatic Calendar')) return;
  const on = !!APP.calFeed?.token;
  const last = APP.calFeed?.lastSync
    ? new Date(APP.calFeed.lastSync).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
  el.innerHTML = `
    <div style="font-size:13px;color:var(--text2);line-height:1.6;margin-bottom:14px">
      Your roster in the iPhone Calendar and on the Apple Watch face, always up to date:
      flights (one event per sector), HSBY, Airport Duty and leave (AL, VTO, Sick, UL, PL, Swap).
      Italian time. When the roster changes, the calendar updates by itself.
    </div>
    ${on ? `
      <div style="font-size:12px;color:var(--text3);margin-bottom:10px">On · updated ${last}</div>
      <div style="font-size:13px;color:var(--text);font-weight:600;margin-bottom:8px">Subscribe to both (only once): Early and Late can each have their own colour.</div>
      <button class="btn" onclick="location.href=calFeedUrl('webcal','early')">🌅 Subscribe Early</button>
      <button class="btn" onclick="location.href=calFeedUrl('webcal','late')">🌙 Subscribe Late</button>
      <div style="font-size:11px;color:var(--text3);line-height:1.5;margin:6px 0 14px">
        Tip: iPhone Settings → Calendar → Accounts → Subscribed Calendars → Fetch: every 15 minutes.
        On the Watch, add the Calendar complication to your watch face.
      </div>
      <button class="btn secondary" onclick="calFeedDisable()">Turn off</button>
    ` : `
      <button class="btn" onclick="calFeedEnable()">Turn on</button>
    `}
    <button class="btn secondary" onclick="closeModal('settingModal')">Close</button>
  `;
}

(function wrapSaveCal() {
  const orig = save;
  save = function () {
    orig.apply(this, arguments);
    if (APP.calFeed?.token) {
      clearTimeout(_calTimer);
      _calTimer = setTimeout(() => calFeedSync(false), 4000);
    }
  };
})();


document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') calFeedSync(false);
});
setTimeout(() => calFeedSync(false), 3500);
