// Vercel Serverless Function — api/calendar.js
// Subscribed calendar feed (webcal://…/api/calendar?t=TOKEN) for iPhone
// Calendar, so the next flight shows on the Apple Watch calendar complication.
//
// The app (calendar-feed.js) uploads the event list to Supabase whenever the
// roster changes; this function only reads it back by its secret token and
// turns it into iCalendar. No alarms: alerts come from Web Push.
// No env vars, no npm dependencies.

const SUPA_URL = 'https://wudxxjidvajrfutgvnoa.supabase.co';
const SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1ZHh4amlkdmFqcmZ1dGd2bm9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5MzkwNjQsImV4cCI6MjA5MjUxNTA2NH0.HwbS7g4cjK3IV_J7bvsTLKExfnCd_qGOd_m-AcB4PMo';

const esc = s => String(s ?? '')
  .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// 2026-12-13T05:15:00.000Z → 20261213T051500Z
const icsUtc = iso => {
  const d = new Date(iso);
  if (isNaN(d)) return null;
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
};

// Fold lines longer than 75 octets (RFC 5545 §3.1)
function fold(line) {
  const buf = Buffer.from(line);
  if (buf.length <= 75) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(events, updatedAt, kind = '') {
  const calName = kind === 'early' ? 'CrewPSR Early' : kind === 'late' ? 'CrewPSR Late' : 'CrewPSR ✈️';
  const stamp = icsUtc(updatedAt || new Date().toISOString());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CrewPSR//Flights//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${calName}`,
    'X-WR-TIMEZONE:Europe/Rome',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  const ymd = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.replace(/-/g, '') : null);
  for (const e of events || []) {
    if (!e.uid || (kind && e.cat !== kind)) continue;
    let when;
    if (e.allDay) {
      const d = ymd(e.date), d2 = ymd(e.endDate);
      if (!d || !d2) continue;
      when = [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`];
    } else {
      const start = icsUtc(e.start), end = icsUtc(e.end);
      if (!start || !end) continue;
      when = [`DTSTART:${start}`, `DTEND:${end}`];
    }
    lines.push(
      'BEGIN:VEVENT',
      `UID:${esc(e.uid)}@crewpsr`,
      `DTSTAMP:${stamp}`,
      ...when,
      `SUMMARY:${esc(e.title)}`,
      ...(e.loc ? [`LOCATION:${esc(e.loc)}`] : []),
      ...(e.note ? [`DESCRIPTION:${esc(e.note)}`] : []),
      e.allDay ? 'TRANSP:TRANSPARENT' : 'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export default async function handler(req, res) {
  const token = String(req.query?.t || '').replace(/\.ics$/i, '');
  const kind = ['early', 'late'].includes(req.query?.k) ? req.query.k : '';
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return res.status(404).send('Not found');

  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/cal_get`, {
      method: 'POST',
      headers: { apikey: SUPA_ANON, Authorization: `Bearer ${SUPA_ANON}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
    });
    if (!r.ok) return res.status(502).send('Upstream error');
    const feed = await r.json();
    if (!feed) return res.status(404).send('Not found');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="crewpsr${kind ? '-' + kind : ''}.ics"`);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    return res.status(200).send(buildIcs(feed.events, feed.updated_at, kind));
  } catch (e) {
    return res.status(500).send('Error');
  }
}
