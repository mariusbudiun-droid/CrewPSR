// ══════════════════════════════════════════════════════════════
// ROSTER IMPORT — Ryanair Connect PDF + Screenshot (AI vision)
// Requires PDF.js loaded via CDN in index.html
// ══════════════════════════════════════════════════════════════

// Italy DST: +2 (last Sun Mar → last Sun Oct), else +1
function getItalyOffset(dateStr) {
  const d = new Date(dateStr);
  const year = d.getFullYear();
  const dstStart = new Date(year, 2, 31);
  dstStart.setDate(31 - dstStart.getDay());
  const dstEnd = new Date(year, 9, 31);
  dstEnd.setDate(31 - dstEnd.getDay());
  d.setHours(12);
  return (d >= dstStart && d < dstEnd) ? 2 : 1;
}

function addHours(timeStr, hours) {
  if (!timeStr || timeStr === '') return '';
  timeStr = timeStr.replace(/\s*Z$/i, '').trim();
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + hours * 60;
  const hh = Math.floor((total % 1440) / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
}

const MON_MAP = {
  jan:0,feb:1,mar:2,apr:3,may:4,jun:5,
  jul:6,aug:7,sep:8,oct:9,nov:10,dec:11
};

function parseDateStr(raw) {
  const m = raw.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2,4})/);
  if (!m) return null;
  const day   = parseInt(m[1]);
  const month = MON_MAP[m[2].toLowerCase()];
  let year    = parseInt(m[3]);
  if (year < 100) year += 2000;
  if (month === undefined) return null;
  return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

function parseRosterText(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const results = {};

  let currentDate = null;
  let currentDuty = null;
  let currentFlights = [];
  let hsbyStart = null;
  let hsbyEnd   = null;

  function flush() {
    if (!currentDate) return;
    const offset = getItalyOffset(currentDate);
    if (currentDuty === 'OFF') {
      results[currentDate] = { duty: 'OFF' };
    } else if (currentDuty === 'HSBY') {
      results[currentDate] = {
        duty: 'HSBY',
        start: hsbyStart ? addHours(hsbyStart, offset) : '',
        end:   hsbyEnd   ? addHours(hsbyEnd,   offset) : ''
      };
    } else if (currentDuty === 'AD') {
      results[currentDate] = {
        duty: 'AD',
        start: hsbyStart ? addHours(hsbyStart, offset) : '',
        end:   hsbyEnd   ? addHours(hsbyEnd,   offset) : ''
      };
    } else if (currentDuty === 'FLIGHTS' && currentFlights.length > 0) {
      results[currentDate] = {
        duty: 'CUSTOM',
        flights: currentFlights.map(f => ({
          from: f.from,
          to:   f.to,
          dep:  addHours(f.dep, offset),
          arr:  addHours(f.arr, offset)
        }))
      };
    }
    currentDate    = null;
    currentDuty    = null;
    currentFlights = [];
    hsbyStart      = null;
    hsbyEnd        = null;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const dateMatch = line.match(/^(\d{1,2}\s+[A-Za-z]{3}\s+\d{2,4}|[A-Za-z]{3,},?\s+\d{1,2}\s+[A-Za-z]{3}\s+\d{2,4})/);
    if (dateMatch) {
      flush();
      currentDate = parseDateStr(line);
      if (/\bOFF\b/.test(line)) { currentDuty = 'OFF'; }
      else if (/\bHSBY\b/.test(line)) {
        currentDuty = 'HSBY';
        const times = line.match(/(\d{2}:\d{2})\s*Z.*?(\d{2}:\d{2})\s*Z/);
        if (times) { hsbyStart = times[1]; hsbyEnd = times[2]; }
      }
      else if (/\bAD\b/.test(line) && !/FR\d/.test(line)) {
        currentDuty = 'AD';
        const times = line.match(/(\d{2}:\d{2})\s*Z.*?(\d{2}:\d{2})\s*Z/);
        if (times) { hsbyStart = times[1]; hsbyEnd = times[2]; }
      }
      continue;
    }

    if (!currentDate) continue;

    if (/^\s*OFF\s*$/.test(line)) {
      currentDuty = 'OFF';
      continue;
    }

    if (/\bHSBY\b/.test(line) && !/FR\d/.test(line)) {
      currentDuty = 'HSBY';
      const times = line.match(/(\d{2}:\d{2})\s*Z[^\d]*(\d{2}:\d{2})\s*Z/);
      if (times) { hsbyStart = times[1]; hsbyEnd = times[2]; }
      continue;
    }

    if (/\bAD\b/.test(line) && !/FR\d/.test(line)) {
      currentDuty = 'AD';
      const times = line.match(/(\d{2}:\d{2})\s*Z[^\d]*(\d{2}:\d{2})\s*Z/);
      if (times) { hsbyStart = times[1]; hsbyEnd = times[2]; }
      continue;
    }

    const flightMatch = line.match(/FR\d+\s*[|\s]\s*([A-Z]{3})\s*[|\s]\s*(\d{2}:\d{2})\s*Z\s*[|\s]\s*(\d{2}:\d{2})\s*Z\s*[|\s]\s*([A-Z]{3})/);
    if (flightMatch) {
      currentDuty = 'FLIGHTS';
      currentFlights.push({
        from: flightMatch[1],
        dep:  flightMatch[2],
        arr:  flightMatch[3],
        to:   flightMatch[4]
      });
      continue;
    }

    if (/CHECK-OUT/.test(line) && currentDuty === 'AD') {
      const t = line.match(/(\d{2}:\d{2})\s*Z/);
      if (t && !hsbyEnd) hsbyEnd = t[1];
    }
  }

  flush();
  return results;
}

// ── UI ──────────────────────────────────────────────────────


// ══════════════════════════════════════════════════════════════
// IMPORT ENTRY POINT
// ══════════════════════════════════════════════════════════════
// Shows a brief instructional modal with the exact steps to get the right
// screenshots (Connect app Roster list, or the connect.ryanair.com table),
// then opens the file picker. The instructions matter — many users were
// uploading the wrong screenshot before this was added.
function triggerRosterImport() {
  document.getElementById('settingModalTitle').textContent = 'Import Roster';
  document.getElementById('settingModalBody').innerHTML = `
    <div style="font-size:13px;color:var(--text2);line-height:1.6;margin-bottom:14px">
      Upload a screen recording or screenshots of your roster. The AI will read them and update your calendar.
    </div>

    <div style="background:var(--blue-lt);border:1px solid var(--blue);border-radius:12px;
                padding:12px 14px;margin-bottom:10px">
      <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;
                  color:var(--blue);margin-bottom:8px">Ryanair Connect app</div>
      <ol style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:var(--text)">
        <li>Open <strong>Roster</strong> (the list with CHECKIN, flights and times, not the Calendar grid)</li>
        <li>Open Control Center and tap <strong>Screen Recording</strong></li>
        <li>Scroll the list <strong>slowly</strong> down to the last day you need, then stop the recording</li>
        <li>Come back here and choose the video</li>
      </ol>
      <div style="font-size:12px;color:var(--text2);margin-top:8px;line-height:1.5">
        Or take screenshots while you scroll and select <strong>all of them at once</strong>, in order (max ${_MAX_IMPORT_FILES}).
      </div>
    </div>

    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;
                padding:10px 14px;margin-bottom:16px;font-size:12px;line-height:1.5;color:var(--text2)">
      Or from <strong>connect.ryanair.com</strong> in the browser: open <strong>Roster</strong>
      and upload one screenshot of the whole table.
    </div>

    <button class="btn" onclick="triggerScreenshotImport()"
            style="background:var(--blue);color:white;margin-bottom:8px">
      📷 Choose video or screenshots
    </button>
    <button class="btn secondary" onclick="closeModal('settingModal')">Cancel</button>
  `;
  document.getElementById('settingModal').classList.add('open');
}

// ── Screenshot path (Vision API) ──────────────────────────────
function _showImportOverlay(msg) {
  let ov = document.getElementById('importOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'importOverlay';
    ov.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.7);
      z-index:9999;display:flex;flex-direction:column;align-items:center;
      justify-content:center;gap:16px`;
    document.body.appendChild(ov);
  }
  ov.innerHTML = `
    <div style="width:48px;height:48px;border:4px solid rgba(255,255,255,0.3);
                border-top-color:white;border-radius:50%;
                animation:spin 0.8s linear infinite"></div>
    <div style="color:white;font-family:'Outfit',sans-serif;font-size:15px;
                font-weight:600;text-align:center;padding:0 32px;line-height:1.6;
                white-space:pre-line">${msg}</div>`;
  if (!document.getElementById('importSpinStyle')) {
    const s = document.createElement('style');
    s.id = 'importSpinStyle';
    s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}';
    document.head.appendChild(s);
  }
  ov.style.display = 'flex';
}

function _hideImportOverlay() {
  const ov = document.getElementById('importOverlay');
  if (ov) ov.remove();
}

function _showImportError(msg) {
  let ov = document.getElementById('importOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'importOverlay';
    ov.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.75);
      z-index:9999;display:flex;flex-direction:column;align-items:center;
      justify-content:center;gap:16px;padding:32px`;
    document.body.appendChild(ov);
  }
  ov.innerHTML = `
    <div style="font-size:36px">❌</div>
    <div style="color:white;font-family:'Outfit',sans-serif;font-size:15px;
                font-weight:600;text-align:center;line-height:1.5">${msg}</div>
    <button onclick="document.getElementById('importOverlay').remove()"
      style="padding:12px 28px;border-radius:10px;border:none;background:white;
             font-family:'Outfit',sans-serif;font-size:14px;font-weight:700;
             color:#111;cursor:pointer;margin-top:8px">OK</button>`;
  ov.style.display = 'flex';
}

function triggerScreenshotImport() {
  closeModal('settingModal');

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,video/*';
  input.multiple = true;   // Connect app Roster list: several screenshots at once
  input.style.cssText = 'position:fixed;top:-100px;left:-100px;opacity:0;width:1px;height:1px';
  document.body.appendChild(input);

  input.onchange = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, _MAX_IMPORT_FILES);
    document.body.removeChild(input);
    if (!files.length) return;

    _showImportOverlay(`Sending ${files.length > 1 ? files.length + ' screenshots' : 'to AI'}…\nThis can take up to 1 minute\n⚠️ Please don't close the app`);

    try {
      const today = toDateStr(new Date());
      const role = APP.role || 'cabin';
      const post = async (body) => {
        const response = await fetch('/api/import-roster', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, role, today }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          const detail = result.detail ? `\n${String(result.detail).substring(0,200)}` : '';
          throw new Error((result.error || `Server error ${response.status}`) + detail);
        }
        return result.days || [];
      };

      let results;
      const isVideo = f => /^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name || '');
      if (files.length === 1 && !isVideo(files[0])) {
        // One screenshot (web roster): tall ones get cut into overlapping
        // pieces, one request each — one long image made the AI stop early.
        const pieces = await _splitRosterImage(files[0]);
        results = await Promise.all(pieces.map((pc, i) => post({
          imageBase64: pc.base64, mediaType: pc.mediaType,
          part: pieces.length > 1 ? `part ${i + 1} of ${pieces.length}` : undefined,
        })));
      } else {
        // Several screenshots of the Connect app Roster list, in the order
        // picked. Sent in groups of 4 consecutive images; each group repeats
        // the last image of the previous one so a day cut between two
        // screenshots is read whole at least once.
        const pieces = [];
        for (const f of files) {
          if (isVideo(f)) {
            // Screen recording of the Connect app Roster list: take frames
            // while it scrolls, one every ~70% of a screen.
            pieces.push(...await _videoToFrames(f, (msg) => _showImportOverlay(msg)));
          } else {
            pieces.push(...await _splitRosterImage(f, true));
          }
        }
        if (pieces.length > _MAX_IMPORT_PIECES) pieces.length = _MAX_IMPORT_PIECES;
        if (!pieces.length) throw new Error('Could not read the video. Try again or use screenshots.');
        const groups = [];
        for (let i = 0; i < pieces.length; i += 3) {
          groups.push(pieces.slice(i, i + 4));
          if (i + 4 >= pieces.length) break;
        }
        results = [];
        for (let i = 0; i < groups.length; i += 2) {   // max 2 requests at a time
          _showImportOverlay(`Reading screenshots… ${Math.min(i + 2, groups.length)}/${groups.length}\n⚠️ Please don't close the app`);
          results.push(...await Promise.all(groups.slice(i, i + 2).map(g =>
            post({ images: g.map(pc => ({ base64: pc.base64, mediaType: pc.mediaType })) }))));
        }
      }
      _hideImportOverlay();

      const days = _mergeVisionDays(results);
      if (days.length === 0) {
        _showImportError('No roster data found. Try a clearer screenshot.');
        return;
      }

      const parsed = convertVisionDays(days);
      if (Object.keys(parsed).length === 0) {
        _showImportError('Could not parse any days from the screenshot.');
        return;
      }
      showImportPreview(parsed);

    } catch (err) {
      _hideImportOverlay();
      console.error('Vision import error:', err);
      _showImportError('Error: ' + (err.message || 'Unknown error'));
    }
  };

  // Small delay needed on iOS before triggering
  setTimeout(() => input.click(), 80);
}

const _MAX_IMPORT_FILES = 20;
const _MAX_IMPORT_PIECES = 40;

// ── Screen recording → frames ─────────────────────────────────
// The user records the screen while scrolling the Connect app Roster list.
// We sample the video every 0.25 s, measure how far the list scrolled between
// samples (by matching the brightness profile of the rows), and keep a frame
// each time ~70% of a screen has scrolled by, plus the last one. Static top
// and bottom bars are left out of the measurement.
function _seekVideo(video, t) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    video.addEventListener('seeked', finish, { once: true });
    setTimeout(finish, 1500);
    video.currentTime = t;
  });
}

async function _videoToFrames(file, onProgress) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  video.src = url;
  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(new Error('This video format cannot be read. Try screenshots.'));
      video.load();
      setTimeout(() => reject(new Error('The video took too long to open. Try screenshots.')), 15000);
    });
    // iOS Safari only paints frames after playback has started once
    try { await video.play(); video.pause(); } catch (e) {}

    const W = video.videoWidth, H = video.videoHeight;
    const duration = Math.min(video.duration || 0, 180);
    if (!W || !H || !duration) throw new Error('Could not read the video. Try screenshots.');

    // Small canvas for measuring scroll, big one for the frames we keep
    const SW = 60, SH = 300;
    const small = document.createElement('canvas');
    small.width = SW; small.height = SH;
    const sctx = small.getContext('2d', { willReadFrequently: true });
    const lo = Math.round(SH * 0.14), hi = Math.round(SH * 0.92);   // skip header / home bar
    const profile = () => {
      sctx.drawImage(video, 0, 0, SW, SH);
      const px = sctx.getImageData(0, 0, SW, SH).data;
      const rows = new Float32Array(SH);
      for (let y = 0; y < SH; y++) {
        let sum = 0;
        for (let x = 0; x < SW; x++) {
          const i = (y * SW + x) * 4;
          sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
        }
        rows[y] = sum / SW;
      }
      return rows;
    };
    // Scroll (in small-canvas rows) from prev to cur: content moves up by s
    const shiftBetween = (prev, cur) => {
      let best = 0, bestErr = Infinity;
      for (let sh = -40; sh <= 160; sh++) {
        let err = 0, n = 0;
        for (let y = lo; y < hi; y++) {
          const py = y + sh;
          if (py < lo || py >= hi) continue;
          err += Math.abs(prev[py] - cur[y]); n++;
        }
        if (n < (hi - lo) * 0.3) continue;
        err /= n;
        if (err < bestErr - 0.01) { bestErr = err; best = sh; }
      }
      return best;
    };

    const scale = Math.min(1, 1000 / W);
    const big = document.createElement('canvas');
    big.width = Math.round(W * scale); big.height = Math.round(H * scale);
    const bctx = big.getContext('2d');
    const grab = () => {
      bctx.drawImage(video, 0, 0, big.width, big.height);
      return { base64: big.toDataURL('image/jpeg', 0.85).split(',')[1], mediaType: 'image/jpeg' };
    };

    const keepAfter = (hi - lo) * 0.7;
    const out = [];
    let prev = null, moved = 0, lastKeptT = -1;
    const step = 0.25;
    for (let t = 0; t <= duration; t += step) {
      await _seekVideo(video, Math.min(t, duration - 0.05));
      const cur = profile();
      if (!prev) { out.push(grab()); lastKeptT = t; prev = cur; continue; }
      moved += Math.max(0, shiftBetween(prev, cur));
      prev = cur;
      if (moved >= keepAfter) { out.push(grab()); lastKeptT = t; moved = 0; }
      if (out.length >= _MAX_IMPORT_PIECES) break;
      if (onProgress && Math.round(t / step) % 8 === 0) {
        onProgress(`Reading the video… ${Math.round(t / duration * 100)}%\n⚠️ Please don't close the app`);
      }
    }
    if (moved > 0 && lastKeptT < duration - step && out.length < _MAX_IMPORT_PIECES) {
      await _seekVideo(video, Math.max(0, duration - 0.05));
      out.push(grab());
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute('src');
  }
}

// ── Image split + date fixes for the AI import ─────────────────
const _DOW_IDX = { sun:0, mon:1, tue:2, wed:3, thu:4, fri:5, sat:6 };

function _loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function _fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Returns [{base64, mediaType}]. Images taller than 2.5× their width (the
// full web roster) are cut in horizontal pieces (~1.4× width tall) with 12%
// overlap so no row is lost. A normal phone screenshot (~2.2×) stays whole.
// With shrink=true (several screenshots in one request) every image is
// re-encoded as a JPEG ≤1000 px wide so the request stays small.
async function _splitRosterImage(file, shrink) {
  const whole = async () => [{ base64: await _fileToBase64(file), mediaType: file.type || 'image/jpeg' }];
  let img;
  try { img = await _loadImage(file); } catch (e) { return whole(); }
  const W = img.naturalWidth, H = img.naturalHeight;
  if (!W || !H) return whole();
  const tall = H / W > 2.5;
  if (!tall && !shrink) return whole();

  const n = tall ? Math.min(4, Math.ceil(H / (W * 1.4))) : 1;
  const overlap = n > 1 ? Math.round(H * 0.06) : 0;
  const step = H / n;
  const scale = Math.min(1, (shrink ? 1000 : 1600) / W);
  const out = [];
  for (let i = 0; i < n; i++) {
    const y0 = Math.max(0, Math.round(i * step - overlap));
    const y1 = Math.min(H, Math.round((i + 1) * step + overlap));
    const c = document.createElement('canvas');
    c.width = Math.round(W * scale);
    c.height = Math.round((y1 - y0) * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, y0, W, y1 - y0, 0, 0, c.width, c.height);
    out.push({ base64: c.toDataURL('image/jpeg', 0.88).split(',')[1], mediaType: 'image/jpeg' });
  }
  return out;
}

// How much a day entry tells us — used to pick the better copy of a date
// read twice in the overlap between two pieces.
function _visionDayScore(d) {
  return (d.flights?.length || 0) * 10 + (d.training ? 5 : 0) + (d.hsbyStart ? 2 : 0) + (d.hsbyEnd ? 2 : 0) + (d.type ? 1 : 0);
}

// The AI sometimes gives "1 Jan 27" the wrong year (2026-01-01). Pick the
// year (±1) that matches the printed weekday and is closest to today.
function _fixVisionDate(d, todayMs) {
  const m = String(d.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, day = +m[3];
  const want = _DOW_IDX[String(d.dow || '').slice(0, 3).toLowerCase()];
  let best = null;
  for (const yy of [y, y + 1, y - 1]) {
    const t = Date.UTC(yy, mo, day);
    const dt = new Date(t);
    if (dt.getUTCMonth() !== mo) continue;
    if (want !== undefined && dt.getUTCDay() !== want) continue;
    const dist = Math.abs(t - todayMs);
    if (!best || dist < best.dist) best = { yy, dist };
  }
  if (!best) best = { yy: y };
  return `${best.yy}-${m[2]}-${m[3]}`;
}

function _mergeVisionDays(lists) {
  const now = new Date();
  const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const byDate = {};
  for (const list of lists) {
    for (const d of (Array.isArray(list) ? list : [])) {
      const ds = _fixVisionDate(d, todayMs);
      if (!ds) continue;
      const day = { ...d, date: ds };
      if (!byDate[ds] || _visionDayScore(day) > _visionDayScore(byDate[ds])) byDate[ds] = day;
    }
  }
  return Object.keys(byDate).sort().map(k => byDate[k]);
}

function _addHoursToTime(t, h) {
  if (!t || !t.includes(':')) return t;
  const [hh, mm] = t.split(':').map(Number);
  const total = (hh * 60 + mm + h * 60 + 1440) % 1440;
  return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`;
}

function _italyOffset(ds) {
  // CEST (UTC+2): last Sun Mar → last Sun Oct
  const d = new Date(ds + 'T12:00:00Z');
  const y = d.getUTCFullYear();
  const lastSunMar = new Date(Date.UTC(y,2,31));
  lastSunMar.setUTCDate(31 - lastSunMar.getUTCDay());
  const lastSunOct = new Date(Date.UTC(y,9,31));
  lastSunOct.setUTCDate(31 - lastSunOct.getUTCDay());
  return (d >= lastSunMar && d < lastSunOct) ? 2 : 1;
}

function _shiftType(startTime, endTime) {
  if (!startTime || !endTime) return null;
  const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
  const s    = toM(startTime);
  const e    = toM(endTime);
  const noon = 12 * 60; // 720

  // Handle overnight (end < start)
  const duration = e >= s ? e - s : e + 1440 - s;
  if (duration === 0) return null;

  // Minutes of duty that fall before noon
  let beforeNoon = 0;
  if (s < noon) {
    // duty starts before noon
    const effectiveEnd = e >= s ? Math.min(e, noon) : noon; // if overnight, count up to noon
    beforeNoon = effectiveEnd - s;
  }
  // everything else is after noon
  const afterNoon = duration - beforeNoon;

  return beforeNoon > afterNoon ? 'early' : 'late';
}

function convertVisionDays(days) {
  const result = {};
  for (const d of days) {
    if (!d.date) continue;
    const ds = d.date;
    const offset = _italyOffset(ds);
    // Ground training (e.g. "Training 3R/T" at STN), in Italian time like flights
    const training = (d.training && (d.training.code || d.training.start)) ? {
      code:  String(d.training.code || '').trim(),
      place: String(d.training.place || '').trim(),
      start: d.training.start ? _addHoursToTime(d.training.start, offset) : '',
      end:   d.training.end   ? _addHoursToTime(d.training.end,   offset) : '',
    } : null;
    if (training && d.type === 'training' && !(Array.isArray(d.flights) && d.flights.length)) {
      result[ds] = { duty: 'CUSTOM', assignment: 'CUSTOM', flights: [], training,
                     shiftType: _shiftType(training.start, training.end) };
      continue;
    }

    // The printed code wins: the AI tends to file FML under parental leave
    if (d.type === 'fml' || d.assignment === 'FML' || /^FML\b/i.test(String(d.code || '').trim())) {
      result[ds] = { duty: 'FML' };

    } else if (d.type === 'off' || d.assignment === 'OFF') {
      result[ds] = { duty: 'OFF' };

    } else if (d.type === 'hsby' || d.assignment === 'HSBY') {
      const start = d.hsbyStart ? _addHoursToTime(d.hsbyStart, offset) : '';
      const end   = d.hsbyEnd   ? _addHoursToTime(d.hsbyEnd,   offset) : '';
      result[ds] = {
        duty: 'HSBY',
        start,
        end,
        shiftType: _shiftType(start, end),
      };

    } else if (d.type === 'ad' || d.assignment === 'AD') {
      const start = d.hsbyStart ? _addHoursToTime(d.hsbyStart, offset) : '';
      const end   = d.hsbyEnd   ? _addHoursToTime(d.hsbyEnd,   offset) : '';
      result[ds] = {
        duty: 'AD',
        start,
        end,
        shiftType: _shiftType(start, end),
      };

    } else if (d.type === 'al' || d.assignment === 'AL') {
      result[ds] = { duty: 'AL' };

    } else if (d.type === 'vto' || d.assignment === 'VTO') {
      result[ds] = { duty: 'VTO' };

    } else if (d.type === 'sick' || d.assignment === 'SICK') {
      result[ds] = { duty: 'SICK' };

    } else if (d.type === 'ul' || d.assignment === 'UL') {
      result[ds] = { duty: 'UL' };

    } else if (d.type === 'pl' || d.assignment === 'PL') {
      result[ds] = { duty: 'PL' };

    } else if (Array.isArray(d.flights) && d.flights.length > 0) {
      const assign = ['A1E','A1L','A2E','A2L'].includes(d.assignment) ? d.assignment : 'CUSTOM';
      const flights = d.flights.map(f => ({
        from:      f.from || 'PSR',
        to:        f.to   || '',
        dep:       f.dep  ? _addHoursToTime(f.dep, offset) : '',
        arr:       f.arr  ? _addHoursToTime(f.arr, offset) : '',
        flightNum: f.flightNum || '',
      }));

      // Calculate early/late from majority of actual flight minutes
      const toM = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
      const noon = 720;
      let before = 0, after = 0;
      for (const f of flights) {
        if (!f.dep || !f.arr) continue;
        let s = toM(f.dep), e = toM(f.arr);
        if (e <= s) e += 1440;
        before += Math.max(0, Math.min(e, noon) - s);
        after  += Math.max(0, e - Math.max(s, noon));
      }
      const shiftType = after > before ? 'late' : 'early';

      result[ds] = {
        duty:       'CUSTOM',
        assignment: assign,
        shiftType,
        flights,
      };
      if (training) result[ds].training = training;
    }
  }
  return result;
}

// ── Shared UI ─────────────────────────────────────────────────
async function readPdfText(file) {
  const pdfjsLib = window['pdfjs-dist/build/pdf'];
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let lastY = null, rowText = '';
    for (const item of content.items) {
      const y = Math.round(item.transform[5]);
      if (lastY !== null && y !== lastY) { fullText += rowText.trim() + '\n'; rowText = ''; }
      rowText += item.str + ' ';
      lastY = y;
    }
    if (rowText.trim()) fullText += rowText.trim() + '\n';
  }
  return fullText;
}

function showImportLoading(msg = 'Processing...') {
  const el = document.getElementById('rosterImportMsg');
  if (el) {
    el.textContent = `⏳ ${msg}`;
    el.style.color = 'var(--text2)';
    el.style.display = 'block';
  }
}

function showImportError(msg) {
  const el = document.getElementById('rosterImportMsg');
  if (el) {
    el.textContent = `❌ ${msg}`;
    el.style.color = 'var(--red)';
    el.style.display = 'block';
  }
}

function showImportPreview(parsed) {
  const keys = Object.keys(parsed).sort();
  const DOW2 = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS2 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  let html = `
    <div style="position:fixed;inset:0;background:var(--bg);z-index:300;overflow-y:auto;
                padding-bottom:max(20px,env(safe-area-inset-bottom))" id="importPreviewScreen">
      <div style="display:flex;align-items:center;justify-content:space-between;
                  padding:14px 16px;padding-top:calc(env(safe-area-inset-top) + 14px + min(env(safe-area-inset-top), 1px) * 14);
                  background:var(--surface);border-bottom:1px solid var(--border);
                  position:sticky;top:0;z-index:10">
        <button onclick="closeImportPreview()"
          style="padding:8px 14px;border-radius:10px;border:1.5px solid var(--border);
                 background:var(--bg);font-family:'Outfit',sans-serif;font-size:14px;
                 font-weight:600;color:var(--text);cursor:pointer">✕ Cancel</button>
        <div style="font-size:16px;font-weight:700;color:var(--text)">Import Preview</div>
        <button onclick="confirmRosterImport()"
          style="padding:8px 16px;border-radius:10px;border:none;background:var(--blue);
                 font-family:'Outfit',sans-serif;font-size:14px;font-weight:700;
                 color:white;cursor:pointer">✅ Import</button>
      </div>
      <div style="padding:12px 16px 6px;font-size:12px;color:var(--text3)">
        ${keys.length} days found · Times converted to Italian time
      </div>`;

  for (const ds of keys) {
    const d = new Date(ds + 'T12:00:00');
    const dow = DOW2[d.getDay()];
    const dateLabel = `${dow} ${d.getDate()} ${MONTHS2[d.getMonth()]}`;
    const entry = parsed[ds];

    let dutyHtml = '';
    let bg = 'var(--surface)';
    let borderColor = 'var(--border)';

    if (entry.duty === 'OFF') {
      // Show "Swap" hint if this OFF day falls on a cycle working day —
      // it'll be marked as SWAP on confirm.
      const dayInCycle = (typeof cycleDay === 'function') ? cycleDay(APP.roster, ds) : null;
      const isCycleWorking = dayInCycle && (
        (dayInCycle >= 1 && dayInCycle <= 5) ||
        (dayInCycle >= 9 && dayInCycle <= 13)
      );
      if (isCycleWorking) {
        dutyHtml = `<span style="color:var(--off);font-weight:700">🔄 Off (Swap)</span>
          <span style="font-size:11px;color:var(--text3);margin-left:6px">shift given away</span>`;
      } else {
        dutyHtml = `<span style="color:var(--off);font-weight:700">🌿 Day Off</span>`;
      }
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    } else if (entry.duty === 'HSBY') {
      dutyHtml = `<span style="color:var(--yellow);font-weight:700">☎️ HSBY</span>
        <span style="font-size:12px;color:var(--text2);margin-left:8px">${entry.start || ''}–${entry.end || ''}</span>`;
      bg = 'var(--yellow-lt)';
      borderColor = 'var(--yellow)';
    } else if (entry.duty === 'AD') {
      dutyHtml = `<span style="color:var(--red);font-weight:700">🏢 Airport Duty</span>
        <span style="font-size:12px;color:var(--text2);margin-left:8px">${entry.start || ''}–${entry.end || ''}</span>`;
      bg = 'var(--red-lt)';
      borderColor = 'var(--red)';
    } else if (entry.duty === 'CUSTOM') {
      const routes = entry.flights.map(f => `
        <div style="font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--text2)">
          ${f.from}-${f.to} &nbsp; ${f.dep}→${f.arr}
        </div>
      `).join('');
      dutyHtml = (entry.flights.length ? `<span style="color:var(--blue);font-weight:700">✈️ Flights</span>${routes}` : '')
        + (entry.training ? `<div style="color:var(--purple,#7e22ce);font-weight:700;margin-top:${entry.flights.length ? 6 : 0}px">🎓 ${trainingLabel(entry.training)}</div>` : '');
      bg = 'var(--early-lt)';
      borderColor = 'var(--early)';
    } else if (entry.duty === 'AL') {
      dutyHtml = `<span style="color:var(--off);font-weight:700">🌴 Annual Leave</span>`;
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    } else if (entry.duty === 'VTO') {
      dutyHtml = `<span style="color:var(--off);font-weight:700">✋ VTO</span>`;
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    } else if (entry.duty === 'SICK') {
      dutyHtml = `<span style="color:var(--red);font-weight:700">🤒 Sick</span>`;
      bg = 'var(--red-lt)';
      borderColor = 'var(--red)';
    } else if (entry.duty === 'UL') {
      dutyHtml = `<span style="color:var(--off);font-weight:700">📄 Unpaid Leave</span>`;
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    } else if (entry.duty === 'PL') {
      dutyHtml = `<span style="color:var(--off);font-weight:700">📄 Parental Leave</span>`;
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    } else if (entry.duty === 'FML') {
      dutyHtml = `<span style="color:var(--off);font-weight:700">🏠 Family Leave (FML)</span>`;
      bg = 'var(--off-lt)';
      borderColor = 'var(--off)';
    }

    html += `
      <div style="margin:0 16px 8px;padding:12px 14px;border-radius:12px;
                  background:${bg};border:1.5px solid ${borderColor}">
        <div style="font-size:13px;font-weight:700;color:var(--text);margin-bottom:4px">${dateLabel}</div>
        ${dutyHtml}
      </div>`;
  }

  html += `
      <div style="padding:16px">
        <button onclick="confirmRosterImport()"
          style="width:100%;padding:14px;border-radius:12px;border:none;background:var(--blue);
                 font-family:'Outfit',sans-serif;font-size:15px;font-weight:700;
                 color:white;cursor:pointer">✅ Import ${keys.length} days</button>
      </div>
    </div>`;

  window._pendingImport = parsed;
  const div = document.createElement('div');
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);

  const msgEl = document.getElementById('rosterImportMsg');
  if (msgEl) msgEl.style.display = 'none';
}

function closeImportPreview() {
  const screen = document.getElementById('importPreviewScreen');
  if (screen) screen.remove();

  const msgEl = document.getElementById('rosterImportMsg');
  if (msgEl) msgEl.style.display = 'none';

  window._pendingImport = null;
}

function confirmRosterImport() {
  const parsed = window._pendingImport;
  if (!parsed) return;

  if (!APP.assignments)   APP.assignments   = {};
  if (!APP.customFlights) APP.customFlights = {};
  if (!APP.assignDetails) APP.assignDetails = {};

  for (const [ds, entry] of Object.entries(parsed)) {
    if (entry.duty === 'OFF') {
      // If Ryanair shows OFF on a day that the cycle says is a working day
      // (Early 1-5 or Late 9-13), it means the user gave the shift away (swap).
      // Mark it as SWAP so the day appears "Off · Swap" in the calendar.
      // On a true cycle off-day, just clear the assignment.
      const dayInCycle = (typeof cycleDay === 'function') ? cycleDay(APP.roster, ds) : null;
      const isCycleWorking = dayInCycle && (
        (dayInCycle >= 1 && dayInCycle <= 5) ||      // Early block
        (dayInCycle >= 9 && dayInCycle <= 13)        // Late block (cabin crew)
      );
      if (isCycleWorking) {
        APP.assignments[ds] = 'SWAP';
        delete APP.customFlights[ds];
        delete APP.assignDetails[ds];
      } else {
        delete APP.assignments[ds];
        delete APP.customFlights[ds];
        delete APP.assignDetails[ds];
      }

    } else if (entry.duty === 'HSBY') {
      APP.assignments[ds] = 'HSBY';
      APP.assignDetails[ds] = {
        start:     entry.start     || '',
        end:       entry.end       || '',
        shiftType: entry.shiftType || null,
      };
      delete APP.customFlights[ds];

    } else if (entry.duty === 'AD') {
      APP.assignments[ds] = 'AD';
      APP.assignDetails[ds] = {
        start:     entry.start     || '',
        end:       entry.end       || '',
        shiftType: entry.shiftType || null,
      };
      delete APP.customFlights[ds];

    } else if (['A1E','A1L','A2E','A2L'].includes(entry.duty)) {
      // Standard rotation identified by Vision API
      APP.assignments[ds] = entry.duty;
      delete APP.assignDetails[ds];
      // Store flights as custom so times are correct
      if (entry.flights && entry.flights.length) {
        APP.customFlights[ds] = entry.flights;
        APP.assignments[ds] = 'CUSTOM'; // store as custom with correct times
      } else {
        delete APP.customFlights[ds];
      }

    } else if (entry.duty === 'CUSTOM') {
      APP.assignments[ds] = 'CUSTOM';
      APP.customFlights[ds] = entry.flights;
      delete APP.assignDetails[ds];
      if (entry.shiftType || entry.training) {
        APP.assignDetails[ds] = {};
        if (entry.shiftType) APP.assignDetails[ds].shiftType = entry.shiftType;
        if (entry.training)  APP.assignDetails[ds].training  = entry.training;
      }

    } else if (entry.duty === 'AL') {
      APP.assignments[ds] = 'AL';
      delete APP.customFlights[ds];
      delete APP.assignDetails[ds];

    } else if (['VTO','SICK','UL','PL','FML'].includes(entry.duty)) {
      APP.assignments[ds] = entry.duty;
      delete APP.customFlights[ds];
      delete APP.assignDetails[ds];
    }
  }

  save();
  closeImportPreview();
  renderCalendar();
  renderHome();

  const msgEl = document.getElementById('rosterImportMsg');
  if (msgEl) {
    msgEl.textContent = `✅ Imported ${Object.keys(parsed).length} days successfully!`;
    msgEl.style.color = 'var(--green)';
    msgEl.style.display = 'block';
    setTimeout(() => { msgEl.style.display = 'none'; }, 4000);
  }

  window._pendingImport = null;
}

// "Training 3R/T · STN 09:00–11:30" (times already in Italian time)
function trainingLabel(t) {
  if (!t) return '';
  const times = t.start && t.end ? `${t.start}–${t.end}` : (t.start || '');
  return ['Training' + (t.code ? ' ' + t.code : ''), [t.place, times].filter(Boolean).join(' ')]
    .filter(Boolean).join(' · ');
}
