// ══════════════════════════════════════════════════════════════
// CrewPSR — Push notifications + landing countdown
// push.js — loaded after sync.js, before app.js
// ══════════════════════════════════════════════════════════════
//
// How it works:
//   iOS PWAs can't schedule local notifications, so the app computes the
//   upcoming reminders (next 14 days) and uploads them to Supabase. A Supabase
//   pg_cron job calls api/send-push.js (Vercel) every minute, which sends the
//   ones that are due as real Web Push. They arrive with the app closed and are
//   mirrored to Apple Watch when the iPhone is locked.
//
//   Requirements on iPhone: iOS 16.4+, app added to the Home Screen.
//
//   Roster times are Europe/Rome local time, converted to UTC here so the
//   reminders are right even if the phone is set to another timezone.
//
// Supabase side (see supabase/push.sql): tables push_subscriptions/push_queue,
// RPCs push_subscribe / push_unsubscribe / push_replace_queue; sender api/send-push.js.

const PUSH_VAPID_PUBLIC = 'BB3ywJck1LJ4DPiCR8pMfJ39mvDMWwWicS71OO9VXa9UtSn1XvvI3oXiUPPyttxludhWgmjjZX_i-iWiHz0CTVI';
const PUSH_DAYS_AHEAD = 14;
const PUSH_DEFAULTS = { enabled: false, report: true, dep10: true, dep: true, arr: true };

// ── Time helpers (Europe/Rome → real Date) ───────────────────
function _pushPad(n) { return String(n).padStart(2, '0'); }

function _romeOffsetMs(utcMs) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Rome', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const p = {};
  parts.forEach(x => { p[x.type] = x.value; });
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - utcMs;
}

// ds = 'YYYY-MM-DD', hhmm = 'HH:MM', dayOffset = days to add (cross-midnight)
function romeTime(ds, hhmm, dayOffset = 0) {
  const [y, mo, d] = ds.split('-').map(Number);
  const [h, m] = hhmm.split(':').map(Number);
  const naive = Date.UTC(y, mo - 1, d + dayOffset, h, m);
  let t = naive - _romeOffsetMs(naive);
  t = naive - _romeOffsetMs(t); // second pass handles DST edges
  return new Date(t);
}

function _hm(date) {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date);
  return p;
}

function _toMinsSafe(t) {
  if (!t || !t.includes(':')) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// ── Actual times (DEP / FLIGHT TIME / ARR) ───────────────────
// Each sector shows departure, flight time and arrival, all EST from the
// roster. Any of the three can be set to ACT:
//   • one ACT  → the others follow as estimates (e.g. ACT dep 12:40 moves
//                the EST arrival by the same delay)
//   • two ACT  → the third is calculated and shown as ACT too
//   • setting a third one drops the oldest of the two already set
// APP.actualFlt = { 'YYYY-MM-DD|idx': { dep:'HH:MM', arr:'HH:MM', ft:minutes, order:['dep','arr'] } }
// (older versions stored only the landing in APP.actualArr; still read.)
const ACT_FIELDS = ['dep', 'ft', 'arr'];

function getActualFlt(ds, idx) {
  const key = `${ds}|${idx}`;
  const e = APP.actualFlt?.[key];
  if (e) return e;
  const oldArr = APP.actualArr?.[key];
  return oldArr ? { arr: oldArr, order: ['arr'] } : null;
}

function setActualField(ds, idx, field, value) {
  const key = `${ds}|${idx}`;
  if (!APP.actualFlt) APP.actualFlt = {};
  const e = { ...(getActualFlt(ds, idx) || {}) };
  e.order = (e.order || ACT_FIELDS.filter(k => e[k] != null)).filter(k => k !== field);
  if (value == null) {
    delete e[field];
  } else {
    e[field] = value;
    e.order.push(field);
    while (e.order.length > 2) delete e[e.order.shift()];
  }
  if (APP.actualArr) delete APP.actualArr[key]; // migrated into actualFlt
  if (e.order.length) APP.actualFlt[key] = e;
  else delete APP.actualFlt[key];
  // Drop overrides older than 30 days
  const cutoff = toDateStr(new Date(Date.now() - 30 * 864e5));
  Object.keys(APP.actualFlt).forEach(k => { if (k.split('|')[0] < cutoff) delete APP.actualFlt[k]; });
  save();
}

// Back-compat helper (landing only)
function setActualArr(ds, idx, hhmm) { setActualField(ds, idx, 'arr', hhmm); }

function _minsToHm(m) {
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${_pushPad(Math.floor(m / 60))}:${_pushPad(m % 60)}`;
}

function _fmtFt(m) {
  return `${Math.floor(m / 60)}:${_pushPad(m % 60)}`;
}

// Puts a clock time (minutes of day) on the day closest to the reference
// absolute minute (handles delays across midnight).
function _nearAbs(mod, refAbs) {
  let a = Math.floor(refAbs / 1440) * 1440 + mod;
  if (a - refAbs > 720) a -= 1440;
  if (refAbs - a > 720) a += 1440;
  return a;
}

function _absAt(ds, abs) {
  const day = Math.floor(abs / 1440);
  return romeTime(ds, _minsToHm(abs - day * 1440), day);
}

// ── Duty timeline for one day ────────────────────────────────
// Returns { flights:[{route,from,to,dep,ft,arr,depAt,arrAt,…Est,…IsActual,idx}], reportAt, label }
function getDutyTimeline(ds) {
  const assign = APP.assignments?.[ds];
  if (!assign) return null;

  if (assign === 'HSBY' || assign === 'AD') {
    const start = APP.assignDetails?.[ds]?.start;
    if (!start) return null;
    return { kind: assign, startAt: romeTime(ds, start), start, flights: [] };
  }

  const raw = typeof _getFlights === 'function' ? _getFlights(ds, assign) : [];
  if (!raw.length) return null;

  let dayOff = 0;
  let prevDep = null;
  const flights = raw.map((f, idx) => {
    const depM = _toMinsSafe(f.dep);
    if (prevDep !== null && depM < prevDep) dayOff++;
    prevDep = depM;

    // Estimates from the roster (absolute minutes from 00:00 of ds)
    const estDep = dayOff * 1440 + depM;
    const estFt = (((_toMinsSafe(f.arr) - depM) % 1440) + 1440) % 1440;
    const act = getActualFlt(ds, idx) || {};
    const has = k => act[k] != null;
    const n = ['dep', 'ft', 'arr'].filter(has).length;
    const aDep = has('dep') ? _nearAbs(_toMinsSafe(act.dep), estDep) : null;
    const aArr = has('arr') ? _nearAbs(_toMinsSafe(act.arr), (aDep ?? estDep) + (has('ft') ? act.ft : estFt)) : null;

    let dep, ft;
    if (has('dep') && has('arr')) { dep = aDep; ft = aArr - aDep; }
    else if (has('dep') && has('ft')) { dep = aDep; ft = act.ft; }
    else if (has('ft') && has('arr')) { ft = act.ft; dep = aArr - ft; }
    else if (has('dep')) { dep = aDep; ft = estFt; }
    else if (has('arr')) { dep = estDep; ft = aArr - estDep; }
    else if (has('ft')) { dep = estDep; ft = act.ft; }
    else { dep = estDep; ft = estFt; }
    if (ft < 0) ft += 1440;
    const arr = dep + ft;

    // ACT = typed in, or calculated from the other two ACT values
    const isAct = k => has(k) || n >= 2;
    return {
      idx,
      from: f.from, to: f.to,
      route: `${f.from}-${f.to}`,
      dep: _minsToHm(dep),
      depEst: f.dep,
      depIsActual: isAct('dep'),
      ft,
      ftEst: estFt,
      ftIsActual: isAct('ft'),
      arr: _minsToHm(arr),
      arrEst: f.arr,
      arrIsActual: isAct('arr'),
      typed: ['dep', 'ft', 'arr'].filter(has),
      depAt: _absAt(ds, dep),
      arrAt: _absAt(ds, arr),
    };
  });

  // Report stays on the roster departure, even if the ACT departure changes
  const reportAt = new Date(romeTime(ds, raw[0].dep).getTime() - 45 * 60000);
  return { kind: 'FLIGHTS', assign, flights, reportAt, report: _hm(reportAt) };
}

// ── Build the reminder list ──────────────────────────────────
function buildPushItems() {
  const prefs = { ...PUSH_DEFAULTS, ...(APP.push || {}) };
  const now = Date.now();
  const items = [];
  const add = (at, title, body, tag) => {
    if (at.getTime() > now + 30000) items.push({ send_at: at.toISOString(), title, body, tag });
  };

  for (let i = -1; i <= PUSH_DAYS_AHEAD; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const ds = toDateStr(d);
    const tl = getDutyTimeline(ds);
    if (!tl) continue;

    if (tl.kind === 'HSBY' || tl.kind === 'AD') {
      if (prefs.report) {
        const name = tl.kind === 'HSBY' ? 'Home Standby' : 'Airport Duty';
        add(new Date(tl.startAt.getTime() - 3600000), `${name} in 1 hour`, `Starts at ${tl.start}`, `${ds}-start`);
      }
      continue;
    }

    const routes = tl.flights.map(f => f.route).join(' · ');
    if (prefs.report) {
      add(new Date(tl.reportAt.getTime() - 3600000), `Report in 1 hour · ${tl.report}`, routes, `${ds}-report`);
    }
    tl.flights.forEach(f => {
      const arrLbl = `${f.arrIsActual ? 'ACT' : 'EST'} ${f.arr}`;
      if (prefs.dep10) {
        add(new Date(f.depAt.getTime() - 600000), `${f.from} → ${f.to} in 10 min`, `Departure ${f.depIsActual ? 'ACT' : 'EST'} ${f.dep} · Landing ${arrLbl}`, `${ds}-dep10-${f.idx}`);
      }
      if (prefs.dep) {
        add(f.depAt, `${f.from} → ${f.to} departing`, `Landing ${arrLbl} · open CrewPSR for the countdown`, `${ds}-dep-${f.idx}`);
      }
      if (prefs.arr) {
        add(f.arrAt, `Landed in ${f.to}`, `${f.route} · ${arrLbl}`, `${ds}-arr-${f.idx}`);
      }
    });
  }
  return items.sort((a, b) => a.send_at.localeCompare(b.send_at)).slice(0, 200);
}

// ── Supabase RPC helper ──────────────────────────────────────
async function _pushRpc(fn, args) {
  const res = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: SUPA_ANON,
      Authorization: `Bearer ${SUPA_ANON}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`push ${fn} ${res.status}: ${await res.text().catch(() => '')}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

function _b64ToUint8(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function pushIsStandalone() {
  return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

async function _getSubscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: _b64ToUint8(PUSH_VAPID_PUBLIC),
    });
  }
  return sub;
}

// ── Enable / disable ─────────────────────────────────────────
async function pushEnable() {
  if (!pushSupported()) {
    alert(pushIsStandalone()
      ? 'This device does not support push notifications (iOS 16.4+ needed).'
      : 'On iPhone: tap Share → "Add to Home Screen", open CrewPSR from the Home Screen icon, then enable notifications here.');
    return;
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      alert('Notifications are blocked. Enable them for CrewPSR in your phone settings (iPhone: Settings → Notifications; Android: site settings in Chrome).');
      return renderPushSettings();
    }
    const sub = await _getSubscription(true);
    const j = sub.toJSON();
    await _pushRpc('push_subscribe', {
      p_endpoint: j.endpoint,
      p_p256dh: j.keys.p256dh,
      p_auth: j.keys.auth,
      p_profile_id: APP.syncProfileId || null,
    });
    APP.push = { ...PUSH_DEFAULTS, ...(APP.push || {}), enabled: true };
    APP.pushLastHash = null;
    save();
    await pushSyncQueue(true);
    renderPushSettings();
  } catch (e) {
    console.warn('[push] enable failed', e);
    alert('Could not enable notifications: ' + e.message);
  }
}

async function pushDisable() {
  APP.push = { ...PUSH_DEFAULTS, ...(APP.push || {}), enabled: false };
  APP.pushLastHash = null;
  save();
  try {
    const sub = await _getSubscription(false);
    if (sub) {
      await _pushRpc('push_unsubscribe', { p_endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
  } catch (e) {}
  renderPushSettings();
}

function pushSetPref(key, val) {
  APP.push = { ...PUSH_DEFAULTS, ...(APP.push || {}), [key]: val };
  save();
  pushSyncQueue(true);
  renderPushSettings();
}

async function pushTest() {
  try {
    const sub = await _getSubscription(false);
    if (!sub) return alert('Enable notifications first.');
    const at = new Date(Date.now() + 60000).toISOString();
    await _pushRpc('push_add_test', { p_endpoint: sub.endpoint, p_send_at: at });
    alert('Test sent: it arrives within ~1-2 minutes. Lock the phone to see it on the Watch.');
  } catch (e) {
    alert('Test failed: ' + e.message);
  }
}

// ── Upload the reminder queue ────────────────────────────────
let _pushSyncTimer = null;
let _pushSyncing = false;

async function pushSyncQueue(force = false) {
  if (!APP.push?.enabled || !pushSupported() || Notification.permission !== 'granted') return;
  if (_pushSyncing) return;
  _pushSyncing = true;
  try {
    const sub = await _getSubscription(false);
    if (!sub) return;
    const items = buildPushItems();
    const hash = JSON.stringify(items);
    const fresh = APP.pushLastSync && Date.now() - APP.pushLastSync < 6 * 3600000;
    if (!force && fresh && hash === APP.pushLastHash && APP.pushEndpoint === sub.endpoint) return;
    if (APP.pushEndpoint !== sub.endpoint) {
      const j = sub.toJSON();
      await _pushRpc('push_subscribe', {
        p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth,
        p_profile_id: APP.syncProfileId || null,
      });
    }
    await _pushRpc('push_replace_queue', { p_endpoint: sub.endpoint, p_items: items });
    APP.pushLastHash = hash;
    APP.pushLastSync = Date.now();
    APP.pushEndpoint = sub.endpoint;
    localStorage.setItem('crewpsr_v1', JSON.stringify(APP));
  } catch (e) {
    console.warn('[push] sync failed', e);
  } finally {
    _pushSyncing = false;
  }
}

function pushScheduleSync() {
  clearTimeout(_pushSyncTimer);
  _pushSyncTimer = setTimeout(() => pushSyncQueue(false), 4000);
}

// Re-sync after any data change (roster, custom flights, actual landing...).
(function wrapSave() {
  const orig = save;
  save = function () {
    orig.apply(this, arguments);
    if (APP.push?.enabled) pushScheduleSync();
  };
})();

// ── Settings card ────────────────────────────────────────────
function renderPushSettings() {
  const el = document.getElementById('pushSettings');
  if (!el) return;
  const p = { ...PUSH_DEFAULTS, ...(APP.push || {}) };
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const on = p.enabled && perm === 'granted';

  let status = '';
  if (!pushSupported()) status = pushIsStandalone() ? 'Not supported on this device' : 'Add CrewPSR to the Home Screen first';
  else if (perm === 'denied') status = 'Blocked in phone settings';
  else if (on) status = /iPhone|iPad/.test(navigator.userAgent) ? 'On · also on Apple Watch' : 'On';
  else status = 'Off';

  const tog = (key, label, sub) => `
    <label class="setting-row" style="padding:11px 16px;cursor:pointer">
      <div><div class="setting-label">${label}</div><div class="setting-sub">${sub}</div></div>
      <input type="checkbox" ${p[key] ? 'checked' : ''} onchange="pushSetPref('${key}', this.checked)" style="width:20px;height:20px;margin:0">
    </label>`;

  el.innerHTML = `
    <div class="setting-row" style="padding:13px 16px;border:none">
      <div><div class="setting-label">🔔 Flight notifications</div><div class="setting-sub">${status}</div></div>
      <button class="btn ${on ? 'secondary' : ''}" style="width:auto;margin:0;padding:7px 14px;font-size:13px"
        onclick="${on ? 'pushDisable()' : 'pushEnable()'}">${on ? 'Turn off' : 'Turn on'}</button>
    </div>
    ${on ? `
      ${tog('report', 'Report', '1 hour before report (and HSBY / AD start)')}
      ${tog('dep10', 'Before departure', '10 minutes before every flight')}
      ${tog('dep', 'Departure', 'At every departure')}
      ${tog('arr', 'Landing', 'At landing time (EST, or ACT if you edit it)')}
      <div style="padding:10px 16px 13px;border-top:1px solid var(--border)">
        <button class="btn secondary" style="margin:0" onclick="pushTest()">Send a test notification</button>
      </div>` : ''}
  `;
}

(function wrapRenderSettings() {
  const orig = renderSettings;
  renderSettings = function () {
    orig.apply(this, arguments);
    renderPushSettings();
  };
})();

// ── Landing countdown on Home ────────────────────────────────
// Shows the flight in progress (or the next one within 3h) with a live timer.
function _findCurrentFlight() {
  const now = Date.now();
  let next = null;
  for (let i = -1; i <= 1; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const ds = toDateStr(d);
    const tl = getDutyTimeline(ds);
    if (!tl || tl.kind !== 'FLIGHTS') continue;
    for (const f of tl.flights) {
      const dep = f.depAt.getTime(), arr = f.arrAt.getTime();
      if (now >= dep && now < arr + 10 * 60000) return { ds, f, state: now < arr ? 'air' : 'landed' };
      if (dep > now && dep - now < 3 * 3600000 && (!next || dep < next.f.depAt.getTime())) next = { ds, f, state: 'next' };
    }
  }
  return next;
}

function _fmtDur(ms) {
  const tot = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(tot / 60), m = tot % 60;
  return h ? `${h}h ${_pushPad(m)}m` : `${m} min`;
}

function renderFlightCountdown() {
  const el = document.getElementById('flightCountdown');
  if (!el) return;
  const cur = _findCurrentFlight();
  if (!cur) { el.style.display = 'none'; el.innerHTML = ''; return; }

  const { ds, f, state } = cur;
  const now = Date.now();
  const dep = f.depAt.getTime(), arr = f.arrAt.getTime();
  let big, small;
  if (state === 'next') { big = _fmtDur(dep - now); small = `to departure · ${f.dep}`; }
  else if (state === 'air') { big = _fmtDur(arr - now); small = 'to landing'; }
  else { big = 'Landed'; small = `at ${f.arr}`; }
  const pct = state === 'air' ? Math.min(100, Math.max(0, ((now - dep) / (arr - dep)) * 100)) : state === 'landed' ? 100 : 0;
  const cell = (field, label, val, isAct, est, align) => {
    const typed = f.typed.includes(field);
    const col = isAct ? 'var(--green)' : 'var(--text2)';
    const sub = isAct && val !== est ? `EST ${est}` : (isAct && !typed ? 'calculated' : '&nbsp;');
    return `
      <div onclick="editActual('${ds}', ${f.idx}, '${field}')" style="cursor:pointer;flex:1;text-align:${align}">
        <div style="font-size:11px;font-weight:700;letter-spacing:.3px;color:${col}">${isAct ? 'ACT' : 'EST'} ${label}</div>
        <div style="font-size:19px;font-weight:800;color:var(--text)">${val} <span style="font-size:12px;color:var(--text2)">✎</span></div>
        <div style="font-size:11px;color:var(--text2)">${sub}</div>
      </div>`;
  };

  el.style.display = 'block';
  el.innerHTML = `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px 16px">
      <div style="font-weight:800;font-size:15px;color:var(--text)">✈️ ${f.from} → ${f.to}</div>
      <div style="display:flex;align-items:baseline;gap:8px;margin-top:6px">
        <div style="font-size:28px;font-weight:800;color:var(--text)">${big}</div>
        <div style="font-size:13px;color:var(--text2)">${small}</div>
      </div>
      <div style="height:6px;border-radius:3px;background:var(--border);margin-top:8px;overflow:hidden">
        <div style="height:100%;width:${pct}%;background:var(--blue)"></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px">
        ${cell('dep', 'DEP', f.dep, f.depIsActual, f.depEst, 'left')}
        ${cell('ft', 'FLIGHT', _fmtFt(f.ft), f.ftIsActual, _fmtFt(f.ftEst), 'center')}
        ${cell('arr', 'ARR', f.arr, f.arrIsActual, f.arrEst, 'right')}
      </div>
      <div style="font-size:11px;color:var(--text2);text-align:center;margin-top:4px">
        ${f.typed.length >= 2 ? 'The third time is calculated from the other two' : 'Tap a time to set ACT · set two and the third is calculated'}
      </div>
    </div>`;
}

function editActual(ds, idx, field) {
  const tl = getDutyTimeline(ds);
  const f = tl?.flights?.[idx];
  if (!f) return;
  const names = { dep: 'departure time (HH:MM)', ft: 'flight time (H:MM)', arr: 'landing time (HH:MM)' };
  const est = { dep: f.depEst, ft: _fmtFt(f.ftEst), arr: f.arrEst }[field];
  const cur = { dep: f.dep, ft: _fmtFt(f.ft), arr: f.arr }[field];
  const typed = f.typed.includes(field);
  const dropNote = !typed && f.typed.length >= 2
    ? `\nThis replaces ACT ${{ dep: 'departure', ft: 'flight time', arr: 'landing' }[f.typed[0]]}.` : '';
  const val = prompt(
    `${f.route} ACT ${names[field]}\nEST ${est}${typed ? ` · ACT ${cur}` : ''}${dropNote}\nLeave empty to go back to EST.`,
    cur
  );
  if (val === null) return;
  const v = val.trim().replace('.', ':');
  let out = null;
  if (v) {
    if (field === 'ft') {
      const m = v.match(/^(\d{1,2}):([0-5]\d)$/) || v.match(/^()(\d{1,3})$/);
      if (!m) return alert('Use the format H:MM, e.g. 1:35');
      out = (+m[1] || 0) * 60 + +m[2];
      if (out <= 0 || out > 20 * 60) return alert('Use the format H:MM, e.g. 1:35');
      if (out === f.ftEst && !f.typed.length) out = null;
    } else {
      if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) return alert('Use the format HH:MM, e.g. 08:12');
      out = v.split(':').map((x, i) => (i === 0 ? x.padStart(2, '0') : x)).join(':');
      if (out === est && !f.typed.length) out = null;
    }
  }
  setActualField(ds, idx, field, out);
  renderFlightCountdown();
}

// Back-compat (old onclick)
function editActualArr(ds, idx) { editActual(ds, idx, 'arr'); }

setInterval(renderFlightCountdown, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    renderFlightCountdown();
    pushSyncQueue(false);
  }
});

(function wrapRenderHome() {
  const orig = renderHome;
  renderHome = function () {
    orig.apply(this, arguments);
    renderFlightCountdown();
  };
})();

// Initial sync shortly after boot
setTimeout(() => pushSyncQueue(false), 3000);
