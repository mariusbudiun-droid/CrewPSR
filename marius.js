// ══════════════════════════════════════════════════════════════
// MARIUS MODE — hidden admin panel (local only)
// ══════════════════════════════════════════════════════════════
//
// A maintenance panel only the app owner sees. Unlocked by tapping the
// CrewPSR logo 3 times, then entering the admin password. The unlocked
// flag lives in localStorage (APP.mariusMode) so it persists, but it
// grants NOTHING on the server — everything here is local tooling that
// helps Marius prepare updates that are then shipped to everyone the
// normal way (new app version on GitHub/Vercel).
//
// Part 1 (this file): unlock + distinct admin UI + Schedule Builder's
//   data layer: import colleagues' rosters to ACCUMULATE flight data into
//   a local draft, WITHOUT touching the personal calendar/assignments.
// Part 2 (later): the visual 7×2 grid, manual A1↔A2 / early↔late moves,
//   conflict resolution, "no flights" marking, and code export.
//
// Extension points left open for later admin features: renderMariusPanel()
// is a simple tile list — diagnostics and in-app user approval each become
// one more tile + one more render function. Approve users is live (v1.21.0).

const MARIUS_PWD = 'Marius87';

// How many logo taps unlock the password prompt, and the time window.
const MARIUS_TAP_COUNT  = 3;
const MARIUS_TAP_WINDOW = 1500; // ms

let _mariusTaps = [];

// The schedule we build only becomes real from this date onward. Flights
// dated before it are ignored (they belong to the previous season).
// Stored on the draft so it survives reloads; this is just the default.

// ── Unlock flow ──────────────────────────────────────────────────
// Wired to the logo via onclick in index.html → mariusLogoTap().
function mariusLogoTap() {
  // Already unlocked → tapping the logo opens the panel directly.
  if (APP.mariusMode) { openMariusPanel(); return; }

  const now = Date.now();
  _mariusTaps = _mariusTaps.filter(t => now - t < MARIUS_TAP_WINDOW);
  _mariusTaps.push(now);

  if (_mariusTaps.length >= MARIUS_TAP_COUNT) {
    _mariusTaps = [];
    _promptMariusPassword();
  }
}

function _promptMariusPassword() {
  const title = document.getElementById('settingModalTitle');
  const body  = document.getElementById('settingModalBody');
  if (!title || !body) return;

  title.textContent = '🔧 Marius mode';
  body.innerHTML = `
    <div style="font-size:13px;color:var(--text2);line-height:1.6;margin-bottom:14px">
      Enter the admin password to unlock maintenance tools.
    </div>
    <input type="password" id="mariusPwdInput" placeholder="Password"
           style="width:100%;box-sizing:border-box;margin-bottom:12px;text-align:center;
                  font-size:16px;letter-spacing:2px"
           onkeydown="if(event.key==='Enter') mariusCheckPassword()">
    <div id="mariusPwdErr" style="display:none;color:var(--red);font-size:13px;
         text-align:center;margin-bottom:10px">Wrong password</div>
    <button class="btn" onclick="mariusCheckPassword()">Unlock</button>
    <button class="btn secondary" style="margin-top:8px"
            onclick="closeModal('settingModal')">Cancel</button>
  `;
  document.getElementById('settingModal').classList.add('open');
  setTimeout(() => document.getElementById('mariusPwdInput')?.focus(), 150);
}

function mariusCheckPassword() {
  const input = document.getElementById('mariusPwdInput');
  if (!input) return;
  if (input.value !== MARIUS_PWD) {
    const err = document.getElementById('mariusPwdErr');
    if (err) err.style.display = 'block';
    input.value = '';
    input.focus();
    return;
  }
  APP.mariusMode = true;
  save();
  applyMariusChrome();
  openMariusPanel();
}

function exitMariusMode() {
  if (!confirm('Exit Marius mode? You can re-enable it by tapping the logo 3 times.')) return;
  APP.mariusMode = false;
  save();
  applyMariusChrome();
  closeModal('settingModal');
}

// ── Visual chrome: amber accent + badge while in Marius mode ─────
// Adds a body class the stylesheet keys off, plus a badge in the top bar.
function applyMariusChrome() {
  const on = !!APP.mariusMode;
  document.body.classList.toggle('marius-mode', on);

  let badge = document.getElementById('mariusBadge');
  if (on) {
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'mariusBadge';
      badge.textContent = 'MARIUS MODE';
      badge.onclick = (e) => { e.stopPropagation(); openMariusPanel(); };
    }
    // Sits in the top bar, right after the CrewPSR logo.
    const logo = document.querySelector('.topbar-logo');
    if (logo && badge.previousElementSibling !== logo) logo.after(badge);
    else if (!logo && !badge.parentNode) document.body.appendChild(badge);
  } else if (badge) {
    badge.remove();
  }
}

// ══════════════════════════════════════════════════════════════
// PANEL
// ══════════════════════════════════════════════════════════════
function openMariusPanel() {
  const title = document.getElementById('settingModalTitle');
  const body  = document.getElementById('settingModalBody');
  if (!title || !body) return;

  const draft = _sbGetDraft();
  const dayCount = draft.candidates.length;

  title.textContent = '🔧 Marius mode';
  body.innerHTML = `
    <div style="font-size:12px;color:var(--text2);line-height:1.6;margin-bottom:16px">
      Owner tools. Everything here is local to this phone until you export
      and ship it to everyone.
    </div>

    <div class="marius-tile" onclick="openScheduleBuilder()">
      <div class="marius-tile-icon">🗓️</div>
      <div style="flex:1">
        <div class="marius-tile-title">Schedule Builder</div>
        <div class="marius-tile-sub">
          ${dayCount
            ? `${dayCount} giorni di volo raccolti`
            : 'Costruisci lo schedule dai roster dei colleghi'}
        </div>
      </div>
      <div style="color:var(--text3)">›</div>
    </div>

    <div class="marius-tile" onclick="openSalary()">
      <div class="marius-tile-icon">💶</div>
      <div style="flex:1">
        <div class="marius-tile-title">Stipendio</div>
        <div class="marius-tile-sub">Stima la busta paga dal roster (solo tu, solo locale)</div>
      </div>
      <div style="color:var(--text3)">›</div>
    </div>

    <div class="marius-tile" onclick="copyBackup(this)">
      <div class="marius-tile-icon">💾</div>
      <div style="flex:1">
        <div class="marius-tile-title">Copy backup</div>
        <div class="marius-tile-sub" id="mariusBackupSub">Copia tutti i dati dell'app, per reinstallarla senza perdere nulla</div>
      </div>
    </div>

    <div class="marius-tile marius-tile-muted">
      <div class="marius-tile-icon">🩺</div>
      <div style="flex:1">
        <div class="marius-tile-title">Diagnostics</div>
        <div class="marius-tile-sub">Coming soon</div>
      </div>
    </div>

    <div class="marius-tile" onclick="openApproveUsers()">
      <div class="marius-tile-icon">✅</div>
      <div style="flex:1">
        <div class="marius-tile-title">Approve users</div>
        <div class="marius-tile-sub" id="mariusApproveSub">Approva o revoca i colleghi registrati</div>
      </div>
      <div style="color:var(--text3)">›</div>
    </div>

    <button class="btn secondary" style="margin-top:16px" onclick="exitMariusMode()">
      Exit Marius mode
    </button>
  `;
  document.getElementById('settingModal').classList.add('open');
  _mariusUpdatePendingCount();
}

// ══════════════════════════════════════════════════════════════
// APPROVE USERS — replaces the old separate admin.html page
// ══════════════════════════════════════════════════════════════
// Same server mechanism as admin.html: the Supabase RLS policy
// "profiles_admin_approve" allows UPDATE of profiles.approved only when
// the request carries this x-admin-secret header.
const MARIUS_ADMIN_SECRET = 'psr_admin_kx9m2pq7vnw3rt8';

function _mariusEsc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function _mariusLoadProfiles() {
  return (await _supa('profiles?select=id,display_name,crew_code,roster_num,approved,created_at&order=created_at.desc')) || [];
}

// Shows "N in attesa" on the panel tile without blocking the panel.
async function _mariusUpdatePendingCount() {
  try {
    const users = await _mariusLoadProfiles();
    const n = users.filter(u => !u.approved).length;
    const el = document.getElementById('mariusApproveSub');
    if (el && n) el.innerHTML = `<b style="color:var(--red)">${n} in attesa di approvazione</b>`;
  } catch (e) { /* offline: keep the default subtitle */ }
}

async function openApproveUsers() {
  const title = document.getElementById('settingModalTitle');
  const body  = document.getElementById('settingModalBody');
  if (!title || !body) return;
  title.textContent = '✅ Approve users';
  body.innerHTML = `
    <button class="btn secondary" style="margin-bottom:12px" onclick="openMariusPanel()">‹ Marius mode</button>
    <div id="mariusUserList" style="font-size:13px;color:var(--text2)">Loading…</div>
  `;
  document.getElementById('settingModal').classList.add('open');
  await _mariusRenderUsers();
}

async function _mariusRenderUsers() {
  const el = document.getElementById('mariusUserList');
  if (!el) return;
  let users;
  try {
    users = await _mariusLoadProfiles();
  } catch (e) {
    el.innerHTML = `<div style="color:var(--red)">Error loading users: ${_mariusEsc(e.message)}</div>
      <button class="btn secondary" style="margin-top:10px" onclick="_mariusRenderUsers()">Retry</button>`;
    return;
  }
  if (!users.length) { el.textContent = 'No users yet.'; return; }
  // Pending first, then approved; each group newest first (server order).
  users.sort((a, b) => (a.approved ? 1 : 0) - (b.approved ? 1 : 0));
  el.innerHTML = users.map(u => {
    const date = u.created_at ? new Date(u.created_at).toLocaleDateString() : '-';
    const badge = u.approved
      ? '<span style="background:var(--green,#16a34a);color:#fff;border-radius:8px;padding:1px 7px;font-size:10px;font-weight:700;margin-left:6px">Approved</span>'
      : '<span style="background:var(--red);color:#fff;border-radius:8px;padding:1px 7px;font-size:10px;font-weight:700;margin-left:6px">Pending</span>';
    const btn = u.approved
      ? `<button class="btn secondary" style="width:auto;margin:0;padding:8px 12px;font-size:13px" onclick="mariusSetApproved('${_mariusEsc(u.id)}', false, this)">Revoke</button>`
      : `<button class="btn" style="width:auto;margin:0;padding:8px 12px;font-size:13px" onclick="mariusSetApproved('${_mariusEsc(u.id)}', true, this)">Approve</button>`;
    return `
      <div class="marius-tile" style="cursor:default">
        <div style="flex:1;min-width:0">
          <div class="marius-tile-title">${_mariusEsc(u.display_name || '-')}${badge}</div>
          <div class="marius-tile-sub">${_mariusEsc(u.crew_code || '-')} • Roster ${_mariusEsc(u.roster_num ?? '-')} • ${date}</div>
        </div>
        ${btn}
      </div>`;
  }).join('');
}

async function mariusSetApproved(id, val, btn) {
  if (!val && !confirm('Revoke access for this user?')) return;
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try {
    const updated = await _supa(`profiles?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'x-admin-secret': MARIUS_ADMIN_SECRET },
      body: JSON.stringify({ approved: val }),
    });
    // RLS can answer 200 with 0 rows when the secret doesn't match.
    if (!Array.isArray(updated) || !updated.length) throw new Error('No rows updated');
    await _mariusRenderUsers();
  } catch (e) {
    alert(`Update failed: ${e.message}`);
    if (btn) { btn.disabled = false; btn.textContent = val ? 'Approve' : 'Revoke'; }
  }
}

// ══════════════════════════════════════════════════════════════
// BACKUP / RESTORE — move all local data to a fresh Home Screen install
// ══════════════════════════════════════════════════════════════
// Everything the app keeps lives in localStorage 'crewpsr_v1' (APP).
// Copy it here; on a new install, the setup screen has "Restore from a
// backup" (restoreBackup in this file) to paste it back.
async function copyBackup() {
  save();
  const data = localStorage.getItem('crewpsr_v1') || '';
  const text = data; // plain JSON: a 'NAME:' prefix makes iOS treat it as a link
  const sub = document.getElementById('mariusBackupSub');
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e2) {}
    ta.remove();
  }
  if (sub) sub.innerHTML = `<b style="color:var(--green,#16a34a)">Copiato (${Math.round(text.length / 1024)} KB). Incollalo in Note per sicurezza.</b>`;
}

function openRestoreBackup() {
  const box = document.getElementById('restoreBox');
  if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
}

function restoreBackup() {
  const err = document.getElementById('restoreErr');
  const show = (t) => { if (err) { err.textContent = t; err.style.display = 'block'; } };
  const raw = (document.getElementById('restoreText')?.value || '').trim();
  // iOS can turn "CREWPSR-BACKUP:{...}" into a link when it is pasted
  // (looks like a URL scheme), so the text may arrive percent-encoded.
  const tries = [raw];
  try { tries.push(decodeURIComponent(raw)); } catch (e) {}
  try { tries.push(decodeURIComponent(raw.replace(/\s+/g, ''))); } catch (e) {}
  let data = null;
  for (const t of tries) {
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j <= i) continue;
    try { data = JSON.parse(t.slice(i, j + 1)); break; } catch (e) {}
  }
  if (!data || typeof data !== 'object') { show('This is not a CrewPSR backup (or it is incomplete).'); return; }
  if (!data.roster) { show('This backup has no roster in it.'); return; }
  localStorage.setItem('crewpsr_v1', JSON.stringify(data));
  location.reload();
}

// ── Boot: restore chrome if already unlocked ─────────────────────
function initMariusMode() {
  if (APP.mariusMode) applyMariusChrome();
}

window.mariusLogoTap     = mariusLogoTap;
window.mariusCheckPassword = mariusCheckPassword;
window.exitMariusMode    = exitMariusMode;
window.openMariusPanel   = openMariusPanel;
window.initMariusMode    = initMariusMode;
window.openApproveUsers  = openApproveUsers;
window.mariusSetApproved = mariusSetApproved;
window.copyBackup        = copyBackup;
window.openRestoreBackup = openRestoreBackup;
window.restoreBackup     = restoreBackup;
window._mariusRenderUsers = _mariusRenderUsers;
