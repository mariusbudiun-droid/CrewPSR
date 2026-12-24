// Vercel Serverless Function — api/watch.js
// Small JSON for Apple Watch complication apps that read a URL (Complica):
//   https://<host>/api/watch?t=TOKEN
//
// Same data and same secret token as api/calendar.js (uploaded by
// calendar-feed.js). Returns only what matters right now, one step at a time:
// REPORT → DEP → ARR (EST/ACT) → next DEP … → CHECKOUT → next duty.
// Read only. No env vars, no npm dependencies.

const SUPA_URL = 'https://wudxxjidvajrfutgvnoa.supabase.co';
const SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1ZHh4amlkdmFqcmZ1dGd2bm9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5MzkwNjQsImV4cCI6MjA5MjUxNTA2NH0.HwbS7g4cjK3IV_J7bvsTLKExfnCd_qGOd_m-AcB4PMo';

const MIN = 60000;
const DEP_HOLD = 10 * MIN;      // calendar-feed.js ends the "dep" event at dep + 10 min
const TURNAROUND = 25 * MIN;
const CHECKOUT_AFTER = 30 * MIN; // same as calcCheckout() in calendar.js

const LOOK = {
  REPORT:   { icon: 'clock.fill',            color: '#4DA3FF' },
  DEP:      { icon: 'airplane.departure',    color: '#FFB340' },
  ARR:      { icon: 'airplane.arrival',      color: '#40C8E0' },
  ACT:      { icon: 'airplane.arrival',      color: '#34C759' },
  CHECKOUT: { icon: 'checkmark.circle.fill', color: '#BF8CFF' },
  HSBY:     { icon: 'house.fill',            color: '#4DA3FF' },
  AD:       { icon: 'building.2.fill',       color: '#4DA3FF' },
  TRAINING: { icon: 'graduationcap.fill',    color: '#4DA3FF' },
  NONE:     { icon: 'airplane',              color: '#8E8E93' },
};

const rome = (d, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', ...opts }).format(d);
const romeHm = d => rome(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const romeDs = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const firstTime = s => (String(s || '').match(/\d{1,2}:\d{2}/) || [''])[0];
const arrow = route => route.replace('-', ' → ');

// '' today, 'Sat' within a week, '2 Jan' later
function dayLabel(ds, today) {
  if (ds === today) return '';
  const d = new Date(`${ds}T12:00:00Z`);
  const days = Math.round((d - new Date(`${today}T12:00:00Z`)) / 864e5);
  return days > 0 && days < 7 ? rome(d, { weekday: 'short' }) : rome(d, { day: 'numeric', month: 'short' });
}

// Feed events → ordered steps. `until` = when the step stops being the current one.
export function buildSteps(events) {
  const steps = [];
  const leaves = {};
  const days = {};
  for (const e of events || []) {
    const m = String(e.uid || '').match(/^(\d{4}-\d{2}-\d{2})-(.+)$/);
    if (!m) continue;
    const [, ds, rest] = m;
    const flight = rest.match(/^(\d+)-(dep|arr)$/);
    if (flight) {
      const day = (days[ds] = days[ds] || { flights: [] });
      (day.flights[+flight[1]] = day.flights[+flight[1]] || {})[flight[2]] = e;
    } else if (rest === 'report') {
      (days[ds] = days[ds] || { flights: [] }).report = e;
    } else if (['HSBY', 'AD', 'TRG'].includes(rest)) {
      const kind = rest === 'TRG' ? 'TRAINING' : rest;
      const code = kind === 'TRAINING' ? (e.title.match(/^Training (.*?)\s*\d{1,2}:\d{2}/) || [])[1] : '';
      const start = firstTime(e.title);
      steps.push({
        ds, kind, starts: true,
        until: e.allDay ? new Date(`${ds}T23:00:00Z`) : new Date(e.end),
        title: kind === 'AD' ? 'Airport Duty' : kind === 'TRAINING' ? `Training${code ? ' ' + code : ''}` : 'HSBY',
        time: start || (/Late/.test(e.title) ? 'Late' : 'Early'),
        span: start && e.end ? `${start}–${romeHm(new Date(e.end))}` : '',
      });
    } else if (e.allDay) {
      leaves[ds] = rest === 'SWAP' ? 'OFF (Swap)' : rest;
    }
  }

  for (const [ds, day] of Object.entries(days)) {
    const flights = day.flights.filter(f => f && f.dep && f.arr);
    if (!flights.length) continue;
    const route = f => arrow(f.dep.title.split(' ')[0]);
    if (day.report) {
      steps.push({ ds, kind: 'REPORT', starts: true, until: new Date(day.report.end), title: route(flights[0]), time: firstTime(day.report.title) });
    }
    let prevArr = null;
    flights.forEach((f, i) => {
      let depAt = new Date(new Date(f.dep.end) - DEP_HOLD);
      // Landed after the planned next departure: keep DEP for a turnaround
      if (prevArr && depAt <= prevArr) depAt = new Date(+prevArr + TURNAROUND);
      const arrAt = new Date(f.arr.end);
      const act = /Landing ACT/.test(f.arr.note || '');
      steps.push({ ds, kind: 'DEP', starts: !day.report && i === 0, until: depAt, title: route(f), time: firstTime(f.dep.title) });
      steps.push({ ds, kind: 'ARR', until: arrAt, title: route(f), time: firstTime(f.arr.title), tag: act ? 'ACT' : 'EST' });
      prevArr = arrAt;
    });
    const out = new Date(+prevArr + CHECKOUT_AFTER);
    steps.push({ ds, kind: 'CHECKOUT', until: out, title: route(flights[flights.length - 1]), time: romeHm(out) });
  }
  steps.sort((a, b) => a.until - b.until);
  return { steps, leaves };
}

export function buildWatch(events, updatedAt, now = new Date()) {
  const { steps, leaves } = buildSteps(events);
  const today = romeDs(now);
  const i = steps.findIndex(s => s.until > now);
  const base = { updatedAt: updatedAt || null };
  if (i < 0) return { title: leaves[today] || 'OFF', value: 'No duty', next: '', phase: 'OFF', time: '', ...LOOK.NONE, ...base };

  const line = s => {
    const day = s.starts ? dayLabel(s.ds, today) : '';
    const name = s.kind === 'TRAINING' ? 'TRG' : s.kind;
    if (s.span && !day) return s.span;
    return [name, day, s.time, s.tag].filter(Boolean).join(' ');
  };
  const s = steps[i];
  const day = s.starts ? dayLabel(s.ds, today) : '';
  // Nothing else today: say what today is (OFF, FML…), unless a duty just ended
  const free = day && (leaves[today] || !steps.some(x => x.ds === today));
  const named = ['HSBY', 'AD', 'TRAINING'].includes(s.kind); // the title already says it
  return {
    title: free ? leaves[today] || 'OFF' : s.title,
    value: day && named && !free ? `${day} ${s.time}` : line(s),
    next: steps[i + 1] ? line(steps[i + 1]) : '',
    phase: { CHECKOUT: 'OUT', REPORT: 'REP', TRAINING: 'TRG' }[s.kind] || s.kind,
    time: day || s.time,
    ...LOOK[s.tag === 'ACT' ? 'ACT' : s.kind],
    ...base,
  };
}

export default async function handler(req, res) {
  const token = String(req.query?.t || '');
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return res.status(404).json({ error: 'Not found' });

  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/cal_get`, {
      method: 'POST',
      headers: { apikey: SUPA_ANON, Authorization: `Bearer ${SUPA_ANON}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
    });
    if (!r.ok) return res.status(502).json({ error: 'Upstream error' });
    const feed = await r.json();
    if (!feed) return res.status(404).json({ error: 'Not found' });

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    return res.status(200).json(buildWatch(feed.events, feed.updated_at));
  } catch (e) {
    return res.status(500).json({ error: 'Error' });
  }
}
