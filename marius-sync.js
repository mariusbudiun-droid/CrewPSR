// ══════════════════════════════════════════════════════════════
// MARIUS SYNC — owner login + roster sync between devices
// marius-sync.js — loaded after calendar-feed.js, before app.js
// ══════════════════════════════════════════════════════════════
//
// Marius mode is unlocked with a Supabase Auth account (email + password).
// Same account on iPhone and computer = same roster. Nothing here runs for
// the other users: without a session in 'crewpsr_msync' every entry point
// returns immediately. Server side: supabase/marius-sync.sql.
//
// How it works: each device keeps `base`, the last copy it had in common
// with the account. On every sync it downloads the account copy and does a
// three-way merge (base / this device / account), so edits made on both
// sides are kept. If both changed the SAME day, the account copy wins when it
// was written after the edit made here, otherwise this device wins.
// Writes carry the version they are based on; if another device wrote in
// between the server refuses and we merge again.

const MSYNC_KEY = 'crewpsr_msync';
const MSYNC_BEFORE_KEY = 'crewpsr_v1_before_sync'; // copy replaced at first login

// Only these leave the device. Everything else in APP stays local: PIN and
// password, push subscription, calendar token.
const MSYNC_DAY_MAPS = ['assignments', 'customFlights', 'assignDetails'];
const MSYNC_MAPS     = ['actualFlt', 'actualArr'];
// Added in v1.25.0 (schema 2). Kept out of the account copy while empty, so a
// device that never had them cannot look like it deleted them. Older clients
// use msync_get / msync_put, which hide and preserve these keys on the server.
const MSYNC_EXTRA    = ['crew', 'salaryHistory']; // roster → people, month → payslip
const MSYNC_SCHEMA   = 2;
const MSYNC_VALUES   = ['roster', 'refDate', 'role', 'lang', 'themeName', 'themeMode', 'glass', 'fmlFix261223'];

let _ms = null;            // { uid, email, access, refresh, exp, version, base, editedAt, lastSync }
let _msStatus = 'idle';    // idle | syncing | ok | offline | login | choose | guard | error
let _msRemote = null;      // account copy waiting for a choice (choose / guard)
let _msRunning = null;
let _msAgain = false;
let _msTimer = null;
let _msEditSeq = 0;

function _msLoadState() {
  try { _ms = JSON.parse(localStorage.getItem(MSYNC_KEY) || 'null'); } catch (e) { _ms = null; }
}
function _msSaveState() {
  if (_ms) localStorage.setItem(MSYNC_KEY, JSON.stringify(_ms));
  else localStorage.removeItem(MSYNC_KEY);
}
_msLoadState();

function msActive() { return !!(_ms && _ms.refresh && APP.mariusMode); }
function _msDevice() {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'PC Windows' : 'Computer';
}

// ── Pack / unpack / merge (pure) ─────────────────────────────────
// JSON with sorted keys: the database does not keep the key order.
function _msStr(v) {
  if (Array.isArray(v)) return '[' + v.map(_msStr).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + _msStr(v[k])).join(',') + '}';
  }
  return JSON.stringify(v === undefined ? null : v);
}

const _msHolds = v => v && typeof v === 'object' ? Object.values(v).some(_msHolds) : !!v;
const _msSbUsed = d => !!d && ((d.candidates || []).length > 0 || _msHolds(d.overrides));

// One entry per day, so a day is always taken whole from one device.
function msPack(app) {
  const out = { days: {} };
  MSYNC_DAY_MAPS.forEach(m => Object.keys(app[m] || {}).forEach(ds => {
    if (app[m][ds] == null) return;
    (out.days[ds] = out.days[ds] || {})[m] = app[m][ds];
  }));
  MSYNC_MAPS.forEach(m => { out[m] = app[m] || {}; });
  MSYNC_VALUES.forEach(k => { if (app[k] !== undefined && app[k] !== null) out[k] = app[k]; });
  const crew = {};
  Object.keys(app.crew || {}).forEach(r => {
    if ((app.crew[r] || []).some(m => m && (m.code || m.name || m.phone))) crew[r] = app.crew[r];
  });
  if (Object.keys(crew).length) out.crew = crew;
  if (Object.keys(app.salaryHistory || {}).length) out.salaryHistory = app.salaryHistory;
  if (_msSbUsed(app.scheduleBuilder)) out.scheduleBuilder = app.scheduleBuilder;
  return JSON.parse(JSON.stringify(out));
}

function msUnpack(data, app) {
  data = JSON.parse(JSON.stringify(data));
  MSYNC_DAY_MAPS.forEach(m => {
    app[m] = {};
    Object.keys(data.days || {}).forEach(ds => { if (data.days[ds][m] !== undefined) app[m][ds] = data.days[ds][m]; });
  });
  MSYNC_MAPS.forEach(m => { app[m] = data[m] || {}; });
  MSYNC_VALUES.forEach(k => { if (data[k] !== undefined) app[k] = data[k]; else delete app[k]; });
  app.crew = data.crew || {};
  for (let i = 1; i <= 16; i++) {
    if (!app.crew[i]) app.crew[i] = Array.from({ length: 5 }, () => ({ code: '', phone: '', name: '' }));
  }
  app.salaryHistory = data.salaryHistory || {};
  if (data.scheduleBuilder) app.scheduleBuilder = data.scheduleBuilder;
  else if (_msSbUsed(app.scheduleBuilder)) delete app.scheduleBuilder;
}

function _msMergeMap(base, mine, theirs, mineWins) {
  base = base || {}; mine = mine || {}; theirs = theirs || {};
  const out = {};
  new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]).forEach(k => {
    const b = _msStr(base[k]), m = _msStr(mine[k]), t = _msStr(theirs[k]);
    const v = m === t ? mine[k] : m === b ? theirs[k] : t === b ? mine[k] : (mineWins ? mine[k] : theirs[k]);
    if (v !== undefined) out[k] = v;
  });
  return out;
}

function msMerge(base, mine, theirs, mineWins) {
  const flat = d => { const o = { ...(d || {}) }; delete o.days; [...MSYNC_MAPS, ...MSYNC_EXTRA].forEach(m => delete o[m]); return o; };
  const out = _msMergeMap(flat(base), flat(mine), flat(theirs), mineWins);
  ['days', ...MSYNC_MAPS].forEach(m => {
    out[m] = _msMergeMap(base && base[m], mine && mine[m], theirs && theirs[m], mineWins);
  });
  MSYNC_EXTRA.forEach(m => {
    const v = _msMergeMap(base && base[m], mine && mine[m], theirs && theirs[m], mineWins);
    if (Object.keys(v).length) out[m] = v;
  });
  return out;
}

const _msDays = d => Object.keys((d && d.days) || {}).length;
// More than half of a real roster (or crew directory, or payslips) gone at
// once is never a normal edit.
const _msTooMuchLost = (from, to) => [['days', 10], ['crew', 3], ['salaryHistory', 3]].some(([m, min]) => {
  const keys = Object.keys(from[m] || {});
  return keys.length >= min && keys.filter(k => (to[m] || {})[k]).length < keys.length / 2;
});

// ── Server ───────────────────────────────────────────────────────
async function _msAuth(path, body, token) {
  let res;
  try {
    res = await fetch(`${SUPA_URL}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json', Authorization: `Bearer ${token || SUPA_ANON}` },
      body: JSON.stringify(body || {}),
    });
  } catch (e) { throw Object.assign(new Error('offline'), { offline: true }); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(j.msg || j.error_description || j.message || `HTTP ${res.status}`),
      { status: res.status, code: j.error_code || j.error || '' });
  }
  return j;
}

function _msTakeSession(s) {
  _ms.access = s.access_token;
  _ms.refresh = s.refresh_token;
  _ms.exp = Date.now() + (s.expires_in || 3600) * 1000;
  _msSaveState();
}

// Shared: the sync and the announcements download may both need it at once.
let _msRefreshing = null;
function _msRefresh() {
  return _msRefreshing = _msRefreshing || _msRenew().finally(() => { _msRefreshing = null; });
}
async function _msRenew() {
  try {
    _msTakeSession(await _msAuth('token?grant_type=refresh_token', { refresh_token: _ms.refresh }));
  } catch (e) {
    if (e.status >= 400 && e.status < 500 && e.status !== 429) e.login = true;
    throw e;
  }
}

async function _msRpc(fn, args, retry = true) {
  if (Date.now() > _ms.exp - 60000) await _msRefresh();
  let res;
  try {
    res = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json', Authorization: `Bearer ${_ms.access}` },
      body: JSON.stringify(args || {}),
    });
  } catch (e) { throw Object.assign(new Error('offline'), { offline: true }); }
  if (res.status === 401 && retry) { await _msRefresh(); return _msRpc(fn, args, false); }
  if (!res.ok) throw Object.assign(new Error(`${fn} ${res.status}`), { status: res.status });
  return res.json();
}

// ── Sync ─────────────────────────────────────────────────────────
function msSync() {
  if (!msActive()) return Promise.resolve();
  if (_msRunning) { _msAgain = true; return _msRunning; }
  const run = async () => {
    // One tab at a time; another tab may have renewed the session meanwhile.
    const job = async () => { _msLoadState(); if (msActive()) await _msSyncOnce(); };
    _msSetStatus('syncing');
    try {
      if (navigator.locks) await navigator.locks.request('crewpsr-msync', job);
      else await job();
    } catch (e) {
      console.warn('[msync]', e);
      _msSetStatus(e.login ? 'login' : e.offline ? 'offline' : 'error');
    }
  };
  _msRunning = run().finally(() => {
    _msRunning = null;
    if (_msStatus === 'ok') annSync();
    if (_msAgain) { _msAgain = false; if (_msStatus === 'ok') msSync(); }
  });
  return _msRunning;
}

async function _msSyncOnce(force) {
  // The app data was replaced or reset under us: treat as a first login.
  if (_ms.base && APP.msyncUid !== _ms.uid) { _ms.base = null; _ms.version = 0; }

  for (let i = 0; i < 5; i++) {
    // After an update from schema 1 the common copy lacks the new sections:
    // ask for the whole account copy again, whatever its version.
    const upgraded = _ms.base && _ms.schema !== MSYNC_SCHEMA;
    if (upgraded && APP.roster) localStorage.setItem(MSYNC_BEFORE_KEY, JSON.stringify(APP));
    const r = await _msRpc('msync_get2', { p_version: _ms.base && !upgraded ? _ms.version : -1 });
    const hasLocal = !!(APP.roster && APP.refDate);
    const mine = msPack(APP);
    const seq = _msEditSeq;
    let theirs = r.version === 0 ? null : (r.data || _ms.base);
    let next;

    if (!theirs) {
      if (!hasLocal) { _msSetStatus('empty'); return; }
      next = mine;
    } else if (!_ms.base) {
      if (!hasLocal || _msStr(mine) === _msStr(theirs)) next = theirs;
      else if (force === 'mine') next = mine;
      else if (force === 'theirs') next = theirs;
      else { _msRemote = { data: theirs, updated_at: r.updated_at, device: r.device }; _msSetStatus('choose'); return; }
    } else {
      const mineWins = (_ms.editedAt || 0) > Date.parse(r.updated_at || 0);
      next = force === 'theirs' ? theirs : force === 'mine' ? mine : msMerge(_ms.base, mine, theirs, mineWins);
      if (!force && (_msTooMuchLost(theirs, next) || _msTooMuchLost(mine, next))) {
        _msRemote = { data: theirs, updated_at: r.updated_at, device: r.device };
        _msSetStatus('guard');
        return;
      }
    }

    // From here to the end of the block nothing awaits: no edit can slip in.
    if (_msStr(next) !== _msStr(mine)) {
      if (!_ms.base && hasLocal) localStorage.setItem(MSYNC_BEFORE_KEY, JSON.stringify(APP));
      msUnpack(next, APP);
      _msApplied(hasLocal);
    } else if (APP.msyncUid !== _ms.uid) {
      _msApplied(true);
    }
    if (theirs) { _ms.base = theirs; _ms.version = r.version; _ms.schema = MSYNC_SCHEMA; _msSaveState(); }

    if (!theirs || _msStr(next) !== _msStr(theirs)) {
      const v = await _msRpc('msync_put2', { p_version: theirs ? r.version : 0, p_data: next, p_device: _msDevice() });
      if (v === -1) continue; // another device wrote first: merge again
      _ms.base = next;
      _ms.version = v;
      _ms.schema = MSYNC_SCHEMA;
    }
    _ms.lastSync = Date.now();
    if (seq === _msEditSeq) _ms.editedAt = 0;
    else _msAgain = true;
    _msRemote = null;
    _msSaveState();
    _msSetStatus('ok');
    return;
  }
  throw new Error('too many conflicts');
}

// Save + redraw after the account copy changed something on this device.
// Goes through the normal save() chain so reminders and calendar follow.
function _msApplied(redraw) {
  APP.msyncUid = _ms.uid;
  _msQuiet = true;
  try { save(); } finally { _msQuiet = false; }
  if (!redraw || document.getElementById('mainApp').style.display === 'none') { location.reload(); return; }
  _msRedraw();
}
function _msRedraw() {
  try {
    if (typeof applyTheme === 'function') applyTheme();
    renderHome();
    renderCalendar();
    renderSettings();
    if (crewUnlocked) renderCrewList();
  } catch (e) { console.warn('[msync] redraw', e); }
}

let _msQuiet = false;
(function wrapSaveMs() {
  const orig = save;
  save = function () {
    orig.apply(this, arguments);
    if (_msQuiet || !msActive()) return;
    if (_ms.base && _msStr(msPack(APP)) === _msStr(_ms.base)) return;
    _msEditSeq++;
    _ms.editedAt = Date.now();
    _msSaveState();
    clearTimeout(_msTimer);
    _msTimer = setTimeout(msSync, 1500);
  };
})();

function _msAuto() {
  if (msActive() && !['login', 'choose', 'guard'].includes(_msStatus)) msSync();
}
document.addEventListener('visibilitychange', _msAuto);
window.addEventListener('online', _msAuto);
setInterval(() => { if (document.visibilityState === 'visible') _msAuto(); }, 60000);
setTimeout(_msAuto, 300);

// Two tabs on the same computer: keep the other tab's memory up to date,
// or its next save would put old data back.
window.addEventListener('storage', e => {
  if (!_ms && !APP.mariusMode) return;
  if (e.key === MSYNC_KEY) _msLoadState();
  if (e.key === 'crewpsr_v1' && !e.newValue) { location.reload(); return; } // wiped in the other tab
  if (e.key === 'crewpsr_v1' && e.newValue && APP.mariusMode) {
    try { APP = { ...APP, ...JSON.parse(e.newValue) }; _msRedraw(); } catch (err) {}
  }
});

// ── Login ────────────────────────────────────────────────────────
function openMariusLogin(note) {
  const title = document.getElementById('settingModalTitle');
  const body  = document.getElementById('settingModalBody');
  if (!title || !body) return;
  title.textContent = '🔧 Marius mode';
  body.innerHTML = `
    <form onsubmit="event.preventDefault(); msLogin()">
      <label class="inp-label" for="msEmail">Email</label>
      <input type="email" id="msEmail" name="email" autocomplete="username" autocapitalize="off" inputmode="email"
             style="width:100%;box-sizing:border-box;margin-bottom:12px;font-size:16px">
      <label class="inp-label" for="msPwd">Password</label>
      <input type="password" id="msPwd" name="password" autocomplete="current-password"
             style="width:100%;box-sizing:border-box;margin-bottom:12px;font-size:16px">
      <div id="msErr" style="display:none;font-size:13px;line-height:1.5;margin-bottom:10px"></div>
      <button class="btn" id="msLoginBtn" type="submit">Accedi</button>
    </form>
    <button class="btn secondary" id="msSignupBtn" style="margin-top:8px" onclick="msSignup()">Prima volta: crea l'account</button>
    <button class="btn secondary" style="margin-top:8px" onclick="closeModal('settingModal')">Chiudi</button>
  `;
  document.getElementById('msEmail').value = (_ms && _ms.email) || '';
  if (note) _msErr(note);
  const modal = document.getElementById('settingModal');
  if (document.getElementById('mainApp').style.display === 'none') modal.style.zIndex = 1000; // above the setup screen
  modal.classList.add('open');
}

function _msErr(text, good) {
  const el = document.getElementById('msErr');
  if (!el) return;
  el.textContent = text;
  el.style.color = good ? 'var(--green, #16a34a)' : 'var(--red)';
  el.style.display = 'block';
}
function _msBusy(on) {
  ['msLoginBtn', 'msSignupBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = on; });
}
function _msErrText(e) {
  if (e.offline) return 'Nessuna connessione. Riprova quando sei online.';
  if (e.code === 'email_not_confirmed') return 'Apri prima l\'email di conferma e tocca il link, poi torna qui e accedi.';
  if (e.code === 'invalid_credentials' || e.code === 'invalid_grant') return 'Email o password sbagliata.';
  if (e.code === 'user_already_exists' || e.code === 'email_exists') return 'Questo account esiste già: tocca Accedi.';
  if (e.code === 'weak_password') return 'Password troppo debole: usane una più lunga.';
  if (e.status === 429) return 'Troppi tentativi. Aspetta qualche minuto e riprova.';
  return 'Errore: ' + e.message;
}
function _msForm() {
  const email = (document.getElementById('msEmail')?.value || '').trim().toLowerCase();
  const password = document.getElementById('msPwd')?.value || '';
  if (!email || !password) { _msErr('Scrivi email e password.'); return null; }
  return { email, password };
}

async function msLogin() {
  const f = _msForm();
  if (!f) return;
  _msBusy(true);
  try { await _msEnter(await _msAuth('token?grant_type=password', f), f.email); }
  catch (e) { _msErr(_msErrText(e)); }
  finally { _msBusy(false); }
}

async function msSignup() {
  const f = _msForm();
  if (!f) return;
  if (f.password.length < 10) { _msErr('Scegli una password di almeno 10 caratteri, diversa da quella vecchia.'); return; }
  _msBusy(true);
  try {
    const s = await _msAuth(`signup?redirect_to=${encodeURIComponent(location.origin)}`, f);
    if (s.access_token) await _msEnter(s, f.email);
    else _msErr('Ti ho mandato un\'email: tocca il link di conferma (anche se poi la pagina dà errore), torna qui e tocca Accedi.', true);
  } catch (e) { _msErr(_msErrText(e)); }
  finally { _msBusy(false); }
}

async function _msEnter(session, email) {
  const old = _ms;
  const uid = session.user.id;
  // Same account again (session expired): keep the common copy, so edits
  // made in the meantime on both sides are merged and nothing is lost.
  _ms = old && old.uid === uid ? { ...old, email } : { uid, email, version: 0, base: null, editedAt: 0 };
  let owner = false;
  try {
    _msTakeSession(session);
    owner = await _msRpc('msync_claim');
  } catch (e) { _ms = old; _msSaveState(); throw e; }
  if (owner !== true) {
    _msAuth('logout?scope=local', {}, session.access_token).catch(() => {});
    _ms = old; _msSaveState();
    _msErr('Questo account non è abilitato per Marius mode.');
    return;
  }
  APP.mariusMode = true;
  _msStatus = 'idle';
  if (!APP.roster || !APP.refDate) {
    // New device, still on the setup screen: load everything from the account.
    _msErr('Carico i tuoi voli…', true);
    await msSync();
    if (_msStatus === 'empty') {
      _ms = null; _msSaveState(); APP.mariusMode = false;
      _msErr('L\'account è ancora vuoto. Accedi prima sull\'iPhone, dove ci sono i tuoi voli, poi riprova qui.');
    } else if (_msStatus !== 'ok') {
      _ms = null; _msSaveState(); APP.mariusMode = false;
      _msErr('Non sono riuscito a caricare i dati. Riprova.');
    }
    return;
  }
  _msQuiet = true;
  try { save(); } finally { _msQuiet = false; }
  applyMariusChrome();
  openMariusPanel();
  msSync();
}

async function msLogout(wipe) {
  if (wipe) {
    if (!confirm('Uscire e cancellare i voli da QUESTO dispositivo? Restano nel tuo account.')) return;
    await msSync();
    if (_msStatus !== 'ok') { alert('Le ultime modifiche non sono ancora nell\'account. Riprova quando la sincronizzazione è a posto.'); return; }
  } else if (!confirm('Uscire da Marius mode? I voli restano su questo dispositivo ma non si sincronizzano più.')) return;
  const token = _ms && _ms.access;
  if (token) _msAuth('logout?scope=local', {}, token).catch(() => {});
  _ms = null;
  _msSaveState();
  localStorage.removeItem(MSYNC_BEFORE_KEY);
  if (wipe) {
    localStorage.removeItem('crewpsr_v1');
    await annWipe();
    location.reload();
    return;
  }
  APP.mariusMode = false;
  delete APP.msyncUid;
  save();
  applyMariusChrome();
  closeModal('settingModal');
}

// ── Status tile in the Marius panel ──────────────────────────────
function _msSetStatus(s) {
  _msStatus = s;
  const el = document.getElementById('msTile');
  if (el) el.innerHTML = _msTileInner();
  const badge = document.getElementById('mariusBadge');
  if (badge) badge.textContent = 'MARIUS MODE' + (['login', 'choose', 'guard'].includes(s) ? ' ⚠️' : '');
}
function _msWhen(t) {
  return t ? new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
}
function _msTileInner() {
  const row = (icon, head, sub, extra = '') => `
    <div style="display:flex;gap:12px;align-items:center">
      <div class="marius-tile-icon">${icon}</div>
      <div style="flex:1;min-width:0"><div class="marius-tile-title">${head}</div><div class="marius-tile-sub">${sub}</div></div>
    </div>${extra}`;
  const btn = (label, fn, sec) => `<button class="btn${sec ? ' secondary' : ''}" style="margin-top:8px" onclick="${fn}">${label}</button>`;
  if (!_ms) return row('🔄', 'Sincronizza', 'Accedi con il tuo account per avere gli stessi voli su iPhone e computer', btn('Accedi', 'openMariusLogin()'));

  const mail = _mariusEsc(_ms.email);
  const r = _msRemote;
  const src = r ? `${_msDays(r.data)} giorni, aggiornati ${_msWhen(r.updated_at)} da ${_mariusEsc(r.device || '?')}` : '';
  const pick = btn(`Usa quelli dell'account`, `msChoose('theirs')`) + btn('Usa quelli di questo dispositivo', `msChoose('mine')`, true);
  switch (_msStatus) {
    case 'choose': return row('⚠️', 'Quali dati tengo?',
      `Nell'account: ${src}.<br>Su questo dispositivo: ${_msDays(msPack(APP))} giorni.`, pick);
    case 'guard': return row('⚠️', 'Sincronizzazione in pausa',
      `Sparirebbe più di metà dei voli, della rubrica o degli stipendi, quindi non ho toccato niente.<br>Nell'account: ${src}.<br>Su questo dispositivo: ${_msDays(msPack(APP))} giorni.`, pick);
    case 'login': return row('🔑', 'Accedi di nuovo', 'La sessione è scaduta. I voli su questo dispositivo sono al sicuro.', btn('Accedi', 'openMariusLogin()'));
    case 'offline': return row('✈️', 'Offline', `Sincronizzo appena torna la connessione. Ultima volta: ${_msWhen(_ms.lastSync)}`);
    case 'error': return row('⚠️', 'Sincronizzazione non riuscita', `Riprovo da solo. Ultima volta: ${_msWhen(_ms.lastSync)}`, btn('Riprova ora', 'msSync()', true));
    case 'syncing': return row('🔄', 'Sincronizzo…', mail);
    default: return row('✅', 'Sincronizzato', `${mail}<br>Ultima volta: ${_msWhen(_ms.lastSync)}`);
  }
}

async function msChoose(which) {
  const what = which === 'mine' ? 'I dati nell\'account verranno sostituiti con quelli di questo dispositivo.' : 'I dati su questo dispositivo verranno sostituiti con quelli dell\'account.';
  if (!confirm(what + ' Continuare?')) return;
  if (_msRunning) await _msRunning;
  _msSetStatus('syncing');
  try { await _msSyncOnce(which); }
  catch (e) { console.warn('[msync]', e); _msSetStatus(e.login ? 'login' : e.offline ? 'offline' : 'error'); }
}

window.openMariusLogin = openMariusLogin;
window.msLogin  = msLogin;
window.msSignup = msSignup;
window.msLogout = msLogout;
window.msChoose = msChoose;
window.msSync   = msSync;
