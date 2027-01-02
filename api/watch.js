// Vercel Serverless Function — api/watch.js
// Small JSON for Apple Watch complication apps that read a URL (Complica):
//   https://<host>/api/watch?t=TOKEN
//
// Same data and same secret token as api/calendar.js (uploaded by
// calendar-feed.js). Returns only what matters right now, one step at a time:
// report → dep → landing (EST/ACT) → next dep … → checkout → next duty.
// Made for Complica's rectangular layout: `title` is the small top line,
// `value` the big one (about 8 characters fit), `next` the bottom line (about 16).
// Read only. No env vars, no npm dependencies.

const SUPA_URL = 'https://wudxxjidvajrfutgvnoa.supabase.co';
const SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1ZHh4amlkdmFqcmZ1dGd2bm9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5MzkwNjQsImV4cCI6MjA5MjUxNTA2NH0.HwbS7g4cjK3IV_J7bvsTLKExfnCd_qGOd_m-AcB4PMo';

const MIN = 60000;
const DEP_HOLD = 10 * MIN;      // calendar-feed.js ends the "dep" event at dep + 10 min
const TURNAROUND = 25 * MIN;
// The Watch freezes on the last screen when the internet goes at departure, so the
// flight screen ("Landing …") comes up 10 min early (asked by Marius; 20 was too soon at boarding).
// The departure screen still gets at least 10 min in a short turnaround.
const FLIGHT_EARLY = 10 * MIN;
const DEP_MIN = 10 * MIN;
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

const dmy = ds => `${ds.slice(8)}/${ds.slice(5, 7)}/${ds.slice(2, 4)}`; // 30/12/26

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
        title: kind === 'TRAINING' ? `Training${code ? ' ' + code : ''}` : kind,
        time: start || (/Late/.test(e.title) ? 'Late' : 'Early'),
        from: e.allDay ? null : new Date(e.start),
        end: e.allDay ? '' : romeHm(new Date(e.end)),
      });
    } else if (e.allDay) {
      leaves[ds] = rest === 'SWAP' ? 'OFF (Swap)' : rest;
    }
  }

  for (const [ds, day] of Object.entries(days)) {
    const flights = day.flights.filter(f => f && f.dep && f.arr);
    if (!flights.length) continue;
    const route = f => f.dep.title.split(' ')[0];
    const fno = f => String(f.dep.fno || '').trim().slice(0, 10); // "FR983", "DH FR985"
    // Before report: where the day goes, "CRL-STN" for PSR-CRL-PSR-STN-PSR
    const places = flights.map(f => route(f).split('-')[1]).filter(to => to !== 'PSR').join('-');
    if (day.report) {
      steps.push({ ds, kind: 'REPORT', starts: true, until: new Date(day.report.end), title: places || route(flights[0]), time: firstTime(day.report.title) });
    }
    let prevArr = null;
    flights.forEach((f, i) => {
      let depAt = new Date(new Date(f.dep.end) - DEP_HOLD);
      // Landed after the planned next departure: keep DEP for a turnaround
      if (prevArr && depAt <= prevArr) depAt = new Date(+prevArr + TURNAROUND);
      const arrAt = new Date(f.arr.end);
      const shownFrom = prevArr || (day.report ? new Date(day.report.end) : new Date(0));
      const flip = new Date(Math.min(depAt, Math.max(depAt - FLIGHT_EARLY, +shownFrom + DEP_MIN)));
      const act = /Landing ACT/.test(f.arr.note || '');
      steps.push({ ds, kind: 'DEP', starts: !day.report && i === 0, until: flip, title: route(f), fno: fno(f), time: firstTime(f.dep.title), arr: firstTime(f.arr.title) });
      steps.push({ ds, kind: 'ARR', until: arrAt, title: route(f), fno: fno(f), time: firstTime(f.arr.title), tag: act ? 'ACT' : 'EST',
        dep: firstTime(f.dep.title) });
      prevArr = arrAt;
    });
    const out = new Date(+prevArr + CHECKOUT_AFTER);
    steps.push({ ds, kind: 'CHECKOUT', until: out, title: route(flights[flights.length - 1]), time: romeHm(out) });
  }
  steps.sort((a, b) => a.until - b.until);
  return { steps, leaves };
}

function buildFields(events, updatedAt, now) {
  const { steps, leaves } = buildSteps(events);
  const today = romeDs(now);
  const i = steps.findIndex(s => s.until > now);
  const base = { updatedAt: updatedAt || null };
  if (i < 0) return { title: leaves[today] || 'OFF', value: 'No duty', next: '', phase: 'OFF', time: '', ...LOOK.NONE, ...base };

  const s = steps[i];
  const after = steps[i + 1];
  const day = s.starts ? dayLabel(s.ds, today) : '';
  const look = { ...LOOK[s.tag === 'ACT' ? 'ACT' : s.kind], ...base };
  const phase = { CHECKOUT: 'OUT', REPORT: 'REP', TRAINING: 'TRG' }[s.kind] || s.kind;

  // The duty in a few words: "AD C/I 05:40", "CRL-STN 05:00"
  const duty = x => ({
    REPORT: `${x.title.length > 7 ? 'Report' : x.title} ${x.time}`,
    DEP: `Dep ${x.time}`,
    AD: `AD C/I ${x.time}`,
    TRAINING: `Training ${x.time}`,
  }[x.kind] || `${x.title} ${x.time}`);

  // Free day: what today is, big, and the next duty in the bottom line
  if (day && (leaves[today] || !steps.some(x => x.ds === today))) {
    const name = { TRAINING: 'TRG', REPORT: 'Rep', DEP: 'Dep' }[s.kind] || s.title;
    return {
      title: 'Today', value: (leaves[today] || 'OFF').replace(' (Swap)', ''),
      next: `${dmy(s.ds).slice(0, 5)} ${name} ${s.time}`,
      phase, time: day, ...look, icon: LOOK.HSBY.icon,
    };
  }
  // Duty just finished today: what the next one is, big, then date and start
  if (day) {
    const flying = s.kind === 'REPORT' || s.kind === 'DEP';
    const what = flying ? (s.title.length > 7 ? 'Flights' : s.title) : s.kind === 'TRAINING' ? 'TRG' : s.title;
    const start = { REPORT: 'Rep ', DEP: 'Dep ', AD: 'C/I ' }[s.kind] || '';
    return { title: 'Next duty', value: what, next: `${dmy(s.ds).slice(0, 5)} ${start}${s.time}`, phase, time: day, ...look };
  }

  const then = !after ? ''
    : after.starts && after.ds !== s.ds ? `Next ${dmy(after.ds).slice(0, 5)} ${after.time}`
    : { DEP: `Dep ${after.time}`, ARR: `Landing ${after.time}`, CHECKOUT: `Out ${after.time}`, REPORT: `Report ${after.time}` }[after.kind] || duty(after);

  let title = s.title, value = s.time, next = then;
  if (s.kind === 'REPORT') title = `${s.title} · Report`;
  else if (s.kind === 'DEP') title = `${s.title} · Dep`;
  else if (s.kind === 'ARR') {
    title = `Landing ${s.title.split('-')[1]}`;
    next = `${s.tag} · Dep ${s.dep}`; // departure of this same flight, not of the next one
  } else if (s.kind === 'CHECKOUT') title = 'Checkout';
  else if (s.from && now < s.from) { // HSBY, AD, training still to start
    title = `${s.title} · ${s.kind === 'AD' ? 'C/I' : 'Start'}`;
    next = `End ${s.end}`;
  } else if (s.from) {
    title = `${s.title} · End`;
    value = s.end;
  }
  // Flight number in the small top line: next flight on the ground, current one in the air
  if (s.fno) title = `${s.fno} · ${title}`;
  // "BGY 06:15-07:25" at boarding, then only the landing, "BGY 07:25". The flight
  // step starts 10 min before departure, so it is already there when offline.
  const flying = s.kind === 'DEP' || s.kind === 'ARR';
  const line = flying ? `${s.title.split('-')[1]} ${s.kind === 'DEP' ? `${s.time}-${s.arr}` : s.time}` : '';
  return { title, value, next, phase, time: value, ...look, line, leg: flying ? [s.fno, s.title].filter(Boolean).join(' · ') : '', num: flying ? s.fno.replace(/\D/g, '') : '' };
}

// For an app that shows one short line per complication (Complicator, about 15
// characters): `line` for the rectangular one, `num` for a round one next to it.
// `text` = `line` first, then the full details, which Complicator shows on tap.
//   in flight "BGY 07:25" + "2323", free day "OFF 1/1 05:30" + "REP"
export function buildWatch(events, updatedAt, now = new Date()) {
  const { line, num, leg = '', ...w } = buildFields(events, updatedAt, now);
  const date = (w.next.match(/^(\d{2})\/(\d{2}) /) || []).slice(1).map(Number).join('/');
  const at = (w.next.match(/\d{1,2}:\d{2}$/) || [''])[0];
  const early = w.title === 'Today' || w.title === 'Next duty';
  const one = line || (early ? [w.value, w.value.length < 6 ? date : '', at].filter(Boolean).join(' ')
      : w.phase === 'OFF' ? w.value
      : `${{ REP: 'Report', OUT: 'Checkout' }[w.phase] || w.phase}${/· End$/.test(w.title) ? ' end' : ''} ${w.value}`);
  // Second short line, for another Complicator complication under the first one:
  // "FR928 PSR-TRN" at boarding, "FR928 Dep 12:00" in flight
  const fno = leg.includes(' · ') ? leg.split(' · ')[0].replace(/^DH /, '') : '';
  const line2 = w.phase === 'DEP' && leg ? leg.replace(' · ', ' ')
    : w.phase === 'ARR' ? `${fno} ${w.next.split(' · ')[1]}`.trim()
    : w.title === 'Today' ? `Next ${w.phase}`
    : w.title === 'Next duty' ? w.title
    : w.next.replace(/^Next /, '') || w.title;
  return {
    ...w,
    line: one,
    text: [one, w.title, w.value, w.next].filter(Boolean).join('\n'),
    line2,
    num: num || w.phase,
    image: imageUrl(w),
  };
}

// Link of the picture for ComplicaJSON ("Image URL" field), drawn by api/watch-img.js
// with the same look as Complica. The texts are in the link, never the token.
const IMG = 'https://crew-psr-wyvq.vercel.app/api/watch-img';
export const imageUrl = w => `${IMG}?${new URLSearchParams({ a: w.title, b: w.value, n: w.next, i: w.icon, c: w.color.slice(1), v: 2, f: '.png' })}`; // raise `v` when the drawing changes

// File for the app "Complicated" (&f=c): it draws what we write here, one entry per
// complication shape. Format as in https://devsincloud.com/complicated/example.json
export function buildComplicated(events, updatedAt, now = new Date()) {
  const w = buildWatch(events, updatedAt, now);
  const { leg } = buildFields(events, updatedAt, now);
  let header = w.title, body1 = w.value, body2 = w.next;
  if (leg) {
    header = leg; // "FR2323 · PSR-BGY", then departure and landing with their names
    body1 = `${w.phase === 'DEP' ? 'Dep' : 'Landing'} ${w.value}`;
    if (w.phase === 'ARR') body2 = w.next.split(' · ').reverse().join(' · ');
  } else if (w.phase === 'REP' && w.title.endsWith(' · Report')) {
    header = w.title.slice(0, -9);
    body1 = `Report ${w.value}`;
  }
  const color = w.color;
  const big = { header, headerColor: color, body1, body2: body2 || ' ' };
  const two = { line1: w.num, line1Color: color, line2: (w.value.match(/^\d{1,2}:\d{2}$/) || w.next.match(/\d{1,2}:\d{2}$/) || [' '])[0] };
  const fam = (family, tpl, fields) => ({ family, class: `CLKComplicationTemplate${tpl}`, ...fields });
  return {
    name: 'CrewPSR',
    showOnLockScreen: true,
    views: [{ type: 'text', body: [header, body1, body2].filter(Boolean).join('\n') }],
    families: [
      fam('graphicRectangular', 'GraphicRectangularStandardBody', big),
      fam('modularLarge', 'ModularLargeStandardBody', big),
      fam('graphicCircular', 'GraphicCircularStackText', two),
      fam('circularSmall', 'CircularSmallStackText', two),
      fam('modularSmall', 'ModularSmallStackText', two),
      fam('graphicCorner', 'GraphicCornerStackText', { innerText: w.line, outerText: two.line2, outerTextColor: color }),
      fam('graphicBezel', 'GraphicBezelCircularText', { line1: two.line1, line2: two.line2, text: w.line }),
      fam('utilitarianSmall', 'UtilitarianSmallFlat', { text: two.line2 }),
      fam('utilitarianLarge', 'UtilitarianLargeFlat', { text: w.line, textColor: color }),
    ],
  };
}

// How long the Watch may reuse this answer without asking again. In the air there
// is no internet: an answer that is still "fresh" can be shown from the device's
// own HTTP cache, while `no-store` left Complica with nothing but "Error".
// The flight screen (up from 10 min before departure) lasts until 10 min after
// landing; the departure screen only until the flight screen is due.
// One hour when nothing changes for the next 3 hours (free time, long standby).
// At any other time less than Complica's 15 min refresh, so nothing is delayed.
const KEEP_AFTER = 10 * MIN;
const KEEP_SHORT = 10 * MIN;
const KEEP_IDLE = 60 * MIN;
export function keepSeconds(events, now = new Date()) {
  const { steps } = buildSteps(events);
  const i = steps.findIndex(s => s.until > now);
  const s = steps[i];
  let ms = KEEP_SHORT;
  if (s && s.kind === 'ARR') ms = s.until - now + KEEP_AFTER;
  else if (s && s.kind === 'DEP' && s.until - now < KEEP_SHORT) return Math.max(60, Math.round((s.until - now) / 1000));
  else if (s && (s.from && now < s.from ? s.from : s.until) - now > 3 * 60 * MIN) ms = KEEP_IDLE;
  return Math.round(Math.max(KEEP_SHORT, Math.min(ms, 8 * 60 * MIN)) / 1000);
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

    // `private`: only the device keeps it, never Vercel's shared cache
    res.setHeader('Cache-Control', `private, max-age=${keepSeconds(feed.events)}`);
    // &d=1: the picture travels inside the answer itself, so the Watch has no second
    // download that can fail without internet
    if (req.query?.d === '1') {
      const w = buildWatch(feed.events, feed.updated_at);
      const { drawPng } = await import('./watch-img.js');
      const png = drawPng(Object.fromEntries(new URL(w.image).searchParams));
      return res.status(200).json({ image: `data:image/png;base64,${png.toString('base64')}`, line: w.line });
    }
    const build = req.query?.f === 'c' ? buildComplicated : buildWatch;
    return res.status(200).json(build(feed.events, feed.updated_at));
  } catch (e) {
    return res.status(500).json({ error: 'Error' });
  }
}
