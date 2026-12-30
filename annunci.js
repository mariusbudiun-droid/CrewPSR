// ══════════════════════════════════════════════════════════════
// ANNUNCI — recorded scratch-card announcements (Marius mode only)
// annunci.js — loaded after marius-sync.js, before app.js
// ══════════════════════════════════════════════════════════════
//
// The MP3s are NOT in this repo (it is public): they live in a private table
// readable only by the owner's account (supabase/annunci.sql). Each device
// downloads them once, after a successful sync, and keeps them in IndexedDB.
// Not in Cache Storage: app updates and "Check for updates" empty that.
// Without Marius mode nothing here runs, and neither does it on a computer.

const ANN_DB = 'crewpsr_audio';
const ANN_LANGS = { it: 'Italiano', en: 'Inglese', ro: 'Romeno', fr: 'Francese', es: 'Spagnolo', pl: 'Polacco', nl: 'Olandese', de: 'Tedesco' };
// Airport → languages offered on top of Italian and English.
// New route: add it here (the languages must exist in ANN_LANGS).
const ANN_ROUTES = { OTP: ['ro'], CRL: ['fr', 'nl'], VLC: ['es'], KRK: ['pl'], WRO: ['pl'], NRN: ['de'] };

const _annOn = () => !!APP.mariusMode && !matchMedia('(hover:hover) and (pointer:fine)').matches;

const _annClips = {};      // lang → { hash, url }, ready in memory so play() starts inside the tap
let _annLoaded = null;     // promise: IndexedDB → memory, once
let _annChecked = false;   // server list compared during this session
let _annBusy = null;
let _annAudio = null;
let _annPlaying = null;    // lang
let _annError = '';

// ── Which languages for a day ────────────────────────────────────
function annForDay(ds) {
  const assign = APP.assignments?.[ds];
  const flights = assign === 'HSBY' || assign === 'AD' || assign === 'CUSTOM'
    ? (APP.customFlights?.[ds] || []).filter(f => f.from && f.to && !/^DH\b/i.test(f.flightNum || ''))
    : _getFlights(ds, assign);
  if (!flights.length) return [];
  const byLang = {};
  flights.forEach(f => [f.from, f.to].forEach(a => {
    const code = String(a).trim().toUpperCase();
    (ANN_ROUTES[code] || []).forEach(lang => (byLang[lang] = byLang[lang] || new Set()).add(code));
  }));
  return [
    ...Object.keys(byLang).map(lang => ({ lang, where: [...byLang[lang]].join(' · ') })),
    { lang: 'it', where: '' },
    { lang: 'en', where: '' },
  ];
}

// Every recording, whatever the day: Marius mode panel → Annunci.
function annAll() {
  return Object.keys(ANN_LANGS).map(lang => ({
    lang, where: Object.keys(ANN_ROUTES).filter(a => ANN_ROUTES[a].includes(lang)).join(' · '),
  }));
}

function openAnnunci() {
  document.getElementById('settingModalTitle').textContent = '📢 Annunci';
  document.getElementById('settingModalBody').innerHTML = `
    <button class="btn secondary" style="margin-bottom:12px" onclick="annClosed();openMariusPanel()">‹ Marius mode</button>
    <div class="ann-list" id="annAll">${_annInner(annAll())}</div>
    <button class="btn secondary" style="margin-top:16px" onclick="closeModal('settingModal')">Chiudi</button>`;
  document.getElementById('settingModal').classList.add('open');
}

// The list with all of them goes away: nothing keeps playing without a stop button.
function annClosed() {
  const all = document.getElementById('annAll');
  if (!all) return;
  all.remove();
  annStop();
}

// ── Section in the day detail ────────────────────────────────────
function annSectionHtml(ds) {
  const list = _annOn() ? annForDay(ds) : [];
  if (_annPlaying && !list.some(x => x.lang === _annPlaying)) annStop();
  if (!list.length) return '';
  // Closed like "Swap available"; stays open only while something is playing.
  return _ddCollapsible('Annunci', `<span id="annCount">${_annCount(list)}</span>`,
    `<div class="ann-list" id="annCard" data-ds="${ds}">${_annInner(list)}</div>`, !!_annPlaying);
}

// Next to the title: what is playing, visible also with the menu closed.
function _annCount(list) {
  return _annPlaying ? `${ANN_LANGS[_annPlaying]} ${_annLeft()}` : `${list.length} lingue`;
}

function _annInner(list) {
  const missing = list.some(x => !_annClips[x.lang]);
  const note = _annError ? _annError
    : !missing ? ''
    : _annBusy ? 'Scarico gli audio…'
    : !msActive() ? 'Accedi a Marius mode per scaricare gli audio.'
    : 'Audio non ancora su questo dispositivo: apri l\'app una volta con internet.';
  return `
    ${list.map(({ lang, where }) => {
      const on = _annPlaying === lang;
      return `<button class="ann-row${on ? ' on' : ''}" data-lang="${lang}" onclick="annToggle('${lang}')"
          aria-label="${on ? 'Stop' : 'Play'} ${ANN_LANGS[lang]}"${_annClips[lang] ? '' : ' disabled'}>
        <span class="ann-ico"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${on
          ? '<rect x="6" y="6" width="12" height="12" rx="2"/>' : '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/>'}</svg></span>
        <span class="ann-name">${ANN_LANGS[lang]}</span>
        <span class="ann-side">${on ? _annLeft() : where}</span>
        <span class="ann-bar"></span>
      </button>`;
    }).join('')}
    ${note ? `<div class="ann-note">${note}</div>` : ''}`;
}

function _annRedraw() {
  const all = document.getElementById('annAll');
  if (all) all.innerHTML = _annInner(annAll());
  const card = document.getElementById('annCard');
  if (!card) return;
  const list = annForDay(card.dataset.ds);
  card.innerHTML = _annInner(list);
  document.getElementById('annCount').textContent = _annCount(list);
}

function _annLeft() {
  const s = _annAudio && isFinite(_annAudio.duration) ? Math.ceil(_annAudio.duration - _annAudio.currentTime) : 0;
  return s > 0 ? `0:${String(s).padStart(2, '0')}` : '';
}

function _annTick() {
  if (!_annPlaying || !_annAudio.duration) return;
  document.querySelectorAll(`.ann-list .ann-row[data-lang="${_annPlaying}"]`).forEach(row => {
    row.querySelector('.ann-side').textContent = _annLeft();
    row.querySelector('.ann-bar').style.width = (100 * _annAudio.currentTime / _annAudio.duration) + '%';
  });
  const count = document.getElementById('annCount');
  if (count) count.textContent = _annCount([]);
}

// ── Play / stop ──────────────────────────────────────────────────
function annToggle(lang) {
  if (_annPlaying === lang) { annStop(); return; }
  if (!_annClips[lang]) return;
  if (!_annAudio) {
    _annAudio = new Audio();
    _annAudio.addEventListener('timeupdate', _annTick);
    _annAudio.addEventListener('ended', annStop);
    // Paused from outside (a call, the lock screen): show it as stopped.
    _annAudio.addEventListener('pause', () => { if (_annPlaying && _annAudio.paused) annStop(); });
  }
  _annError = '';
  // Heard also with the iPhone in silent mode.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  _annPlaying = null;
  _annAudio.src = _annClips[lang].url;
  _annPlaying = lang;
  _annAudio.play().catch(e => {
    if (e.name === 'AbortError' || _annPlaying !== lang) return; // stopped or switched meanwhile
    console.warn('[annunci]', e);
    _annError = 'Non riesco a riprodurre l\'audio. Riprova.';
    annStop();
  });
  _annRedraw();
}

function annStop() {
  if (_annPlaying === null) return;
  _annPlaying = null;
  _annAudio.pause();
  try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
  _annRedraw();
}

// ── Storage on the device ────────────────────────────────────────
function _annStore(mode, work) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(ANN_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('clips', { keyPath: 'lang' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('clips', mode);
      const req = work(tx.objectStore('clips'));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function _annUse(clip) {
  if (_annClips[clip.lang]) URL.revokeObjectURL(_annClips[clip.lang].url);
  _annClips[clip.lang] = { hash: clip.hash, url: URL.createObjectURL(new Blob([clip.mp3], { type: 'audio/mpeg' })) };
}

function _annLoad() {
  if (!_annLoaded) {
    _annLoaded = _annStore('readonly', s => s.getAll()).then(all => { all.forEach(_annUse); _annRedraw(); });
    _annLoaded.catch(() => { _annLoaded = null; });
  }
  return _annLoaded;
}

// Removes the recordings from this device ("Esci e cancella", "Reset all data").
async function annWipe() {
  annStop();
  try { await _annStore('readwrite', s => s.clear()); } catch (e) { console.warn('[annunci]', e); }
}

// ── Download: called after every successful sync ─────────────────
function annSync() {
  if (_annChecked || _annBusy || !_annOn() || !msActive()) return;
  const run = async () => {
    await _annLoad();
    const remote = await _msRpc('ann_list'); // [{ lang, hash }]
    for (const { lang, hash } of remote) {
      if (!ANN_LANGS[lang] || _annClips[lang]?.hash === hash) continue;
      const bin = atob(await _msRpc('ann_get', { p_lang: lang }));
      const mp3 = Uint8Array.from(bin, c => c.charCodeAt(0)).buffer;
      if (!msActive()) return; // logged out meanwhile
      await _annStore('readwrite', s => s.put({ lang, hash, mp3 }));
      if (_annPlaying === lang) annStop();
      _annUse({ lang, hash, mp3 });
      _annRedraw();
    }
    _annChecked = remote.length > 0;
    if (_annChecked) navigator.storage?.persist?.().catch(() => {});
  };
  // On failure the next sync tries again; clips already saved are kept.
  _annBusy = run().catch(e => console.warn('[annunci]', e)).finally(() => { _annBusy = null; _annRedraw(); });
  _annRedraw();
}

// From the device first, so everything is ready offline.
window.addEventListener('DOMContentLoaded', () => {
  if (_annOn()) _annLoad().catch(e => console.warn('[annunci]', e));
});
