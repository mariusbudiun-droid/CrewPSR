// ══════════════════════════════════════════════════════════════
// RELEASE NOTES — what's new popup
// ══════════════════════════════════════════════════════════════
//
// Shown on first launch after an update. Tracks "last seen version" in
// localStorage; if it differs from APP_VERSION, the user sees every release
// note between the two. Closing the popup updates the marker.
//
// To add a new release: prepend an entry to RELEASES (newest first).
// Keep notes short, user-friendly, in English, emoji-prefixed for scanning.

const RELEASES = [
  {
    version: '1.30.0',
    date: 'Dec 2026',
    title: 'Your flight, live',
    notes: [
      "✈️ On flight days Home opens on your flight: countdown to report, departure and landing, from 3 hours before departure until checkout",
      "👈 Swipe left for today, swipe again for tomorrow",
      "✎ Tap DEP or ARR to enter the actual time",
      "📅 It works as long as your duties are in the CrewPSR calendar",
    ],
  },
  {
    version: '1.20.0',
    date: 'Dec 2026',
    title: 'Training days',
    notes: [
      "🎓 Import now reads training sessions (e.g. Training 3R/T at STN) with their times, also on days with deadhead flights",
      "📅 Training shows in the day detail, on Home and in the automatic calendar",
    ],
  },
  {
    version: '1.19.0',
    date: 'Dec 2026',
    title: 'Import from a screen recording',
    notes: [
      "🎥 Record your screen while you slowly scroll the Roster list in the Ryanair Connect app, then choose the video in Import: no more screenshots one by one",
    ],
  },
  {
    version: '1.18.0',
    date: 'Dec 2026',
    title: 'Import from the Ryanair Connect app',
    notes: [
      "📲 Import now reads the Roster list of the Ryanair Connect app (CHECKIN, flights, CHECKOUT)",
      "🖼️ Take a screenshot, scroll, take another… then select them all at once in Import (up to 20)",
      "🌐 The connect.ryanair.com table still works as before",
    ],
  },
  {
    version: '1.17.1',
    date: 'Dec 2026',
    title: 'Flight time is automatic',
    notes: [
      "⏱️ Flight time is always calculated: set ACT departure and ACT landing and it becomes the actual flight time",
    ],
  },
  {
    version: '1.17.0',
    date: 'Dec 2026',
    title: 'Departure, flight time and arrival',
    notes: [
      "✈️ The flight card on Home now shows DEP, FLIGHT time and ARR, all EST from the roster",
      "✎ Tap any of the three to set the ACT time. Set two and the third is calculated (e.g. ACT departure + ACT landing = actual flight time)",
      "⏱️ An ACT departure also moves the countdown, the notifications and the Watch calendar",
    ],
  },
  {
    version: '1.16.0',
    date: 'Dec 2026',
    title: 'Watch calendar: one step at a time',
    notes: [
      "⌚️ On flight days the automatic calendar now shows one thing at a time: Report until report time, then the departure until 10 min after, then the landing, and so on for every sector",
      "🛬 If you change a landing time (EST → ACT), the calendar updates too (the iPhone fetches it every 15 min–1 h)",
    ],
  },
  {
    version: '1.15.3',
    date: 'Dec 2026',
    title: 'Roster import fixed',
    notes: [
      "📥 Roster import now reads the whole screenshot, including the planned weeks and days after New Year (e.g. '1 Jan 27')",
      "✈️ Deadhead (DH) flights are imported too",
    ],
  },
  {
    version: '1.15.2',
    date: 'Dec 2026',
    title: 'Schedule PDF as a table',
    notes: [
      "📄 Schedule → PDF is now one landscape page: a table with the days across and Early then Late down (A1, A2), with report times and all flights",
    ],
  },
  {
    version: '1.15.0',
    date: 'Dec 2026',
    title: 'Winter schedule (V4, partial)',
    notes: [
      "✈️ Flight schedule updated to winter V4 (from 01 Nov 2026, based on the regular Feb–Mar week). Rotations not confirmed yet show 'Not known yet': on those days the app shows your shift without flights",
      "📊 Summer days keep the V3 flights, so your past statistics don't change",
    ],
  },
  {
    version: '1.14.2',
    date: 'Dec 2026',
    title: 'More page fix, bigger What\'s new',
    notes: [
      "🐛 The More page scrolls again, so you can reach every item on smaller iPhones",
      "✨ Bigger 'What's new' button, now at the bottom of the Home screen",
    ],
  },
  {
    version: '1.14.1',
    date: 'Dec 2026',
    title: "What's new button",
    notes: [
      "✨ New 'What's new' button on the Home screen: tap it anytime to see the latest updates",
    ],
  },
  {
    version: '1.14.0',
    date: 'Dec 2026',
    title: "What's new in December",
    // Shown again with every update until this date, together with the newer notes.
    stickyUntil: '2027-01-31',
    notes: [
      "🔔 Real notifications, even with the app closed and on Apple Watch: 1h before report, 10 min before departure, at departure and at landing. Turn them on in Settings (iPhone: iOS 16.4+ and CrewPSR on the Home Screen)",
      "⏱ Live countdown to landing on the Home screen. Tap the landing time to switch it from EST to ACT",
      "⌚️ Automatic Calendar: your roster in the iPhone Calendar and on the Apple Watch face, always up to date. More → Automatic Calendar → Turn on, then Subscribe Early and Subscribe Late (only once)",
      "🎨 Two calendars, CrewPSR Early and CrewPSR Late, so each can have its own colour",
      "✈️ One event per sector (e.g. PSR→CRL 06:00–08:05), plus HSBY and Airport Duty with their times and leave (AL, VTO, Sick, UL, PL, Swap). Italian time",
      "🫧 New iOS 27 Liquid Glass theme: translucent glass cards, floating tab bar and blurred bars. Plus a new Glass effect switch to add glass to any other theme (Settings → Theme)",
      "🗑 'Export to Calendar' is gone: the Automatic Calendar replaces it",
      "🙏 No more 'help with the schedule' popup at every launch",
    ],
  },
  {
    version: '1.11.8',
    date: 'Aug 2026',
    title: 'Fixed: leave days on the home screen',
    notes: [
      "🐛 Fixed a bug where the home screen showed your cycle shift (e.g. '3rd Late') with flights on days you actually had leave (PL, AL, Sick, VTO, etc). It now correctly shows the leave, matching the calendar",
    ],
  },
  {
    version: '1.11.6',
    date: 'Jun 2026',
    title: 'Share the weekly schedule',
    notes: [
      "📤 New Share button on the Schedule screen — sends a PDF with the whole week: every day, both aircraft, report times and all flights",
      "🌙 Late finish now counts arrivals from 01:00 onwards (was 00:30)",
    ],
  },
  {
    version: '1.11.4',
    date: 'May 2026',
    title: 'Schedule V3 — June to September',
    notes: [
      "✈️ Flight schedule updated to V3 (01 Jun – 24 Sep 2026)",
      "🆕 Monday A1 Early now has 4 flights — added PSR-MXP/MXP-PSR (11:05/12:55)",
      "🔄 Tuesday A1 Early & Wednesday A2 Early: PSR-TIA replaced by PSR-AHO (Alghero)",
      "🔄 Saturday A1 Late: PSR-TRN replaced by PSR-AHO (Alghero)",
    ],
  },
  {
    version: '1.11.3',
    date: 'May 2026',
    title: 'Release notes are here',
    notes: [
      "🆕 You'll now see a quick popup after every update telling you what's new",
      "📋 Find the full history anytime under More → Info → Release notes",
    ],
  },
  {
    version: '1.11.2',
    date: 'May 2026',
    title: 'Auto-updates & better offline',
    notes: [
      "🚀 App updates itself now — no more 'Check for Updates' tap needed",
      "📷 Smarter roster setup — upload a screenshot and the app finds your cycle day automatically",
      "✈️ Better offline — app opens instantly even with no signal",
      "⏱️ Heads up: roster import can take up to 1 minute. Please don't close the app while AI is reading",
    ],
  },
  {
    version: '1.10.3',
    date: 'May 2026',
    title: 'Swap days from roster',
    notes: [
      "🔄 If you gave a shift away and Ryanair shows OFF, the app now marks it as 'Swap' automatically when you import the roster",
    ],
  },
  {
    version: '1.10.0',
    date: 'May 2026',
    title: 'Roster import is back',
    notes: [
      "🤖 Roster import via screenshot is now powered by Google Gemini",
      "🧹 Removed the 'paste text' option — screenshot is the only way now (it works much better)",
    ],
  },
  {
    version: '1.9.11',
    date: 'May 2026',
    title: 'Mark a swap manually',
    notes: [
      "🔄 New 'OFF (Swap)' option in Edit leave — mark a day off when you gave your shift to a colleague",
      "📅 The day appears green on the calendar with 'Swap' label, and the day detail shows colleagues who were off and could have taken your shift",
    ],
  },
  {
    version: '1.9.10',
    date: 'May 2026',
    title: 'More airports recognised',
    notes: [
      "📍 Expanded the airport database from ~35 to ~180 airports across Europe, Morocco, Israel, and Jordan — your statistics now correctly classify flights to HHN, AHO, and many others",
    ],
  },
  {
    version: '1.9.9',
    date: 'May 2026',
    title: 'Schedule V2 — May 2026',
    notes: [
      "✈️ Flight schedule updated to V2 (05 May – 30 May 2026)",
      "🔄 Monday A1 Late: PSR-CTA replaced by PSR-MXP",
      "🔄 Thursday A1 Late & A2 Early: PSR-BGY replaced by PSR-MXP, Thursday A2 Early report time changed to 06:20",
    ],
  },
];

// Returns the list of releases the user hasn't seen yet (since their last visit).
function getUnseenReleases() {
  const lastSeen = localStorage.getItem('crewpsr_last_seen_version');
  if (!lastSeen) {
    // First time we ever check — show just the current release, not the whole history.
    // (User wouldn't want a giant popup on first install.)
    return RELEASES.slice(0, 1);
  }
  // Find the index of the last-seen version in the list. Return everything newer than it.
  const idx = RELEASES.findIndex(r => r.version === lastSeen);
  if (idx === -1) {
    // User on a version we don't have in our list — show only the current one.
    return RELEASES.slice(0, 1);
  }
  return withSticky(RELEASES.slice(0, idx));
}

// Releases marked stickyUntil keep showing in the popup after every update
// (below the newer notes) until that date.
function withSticky(list) {
  if (!list.length) return list;
  const today = new Date().toISOString().slice(0, 10);
  const extra = RELEASES.filter(r => r.stickyUntil && r.stickyUntil >= today && !list.includes(r));
  return list.concat(extra);
}

function markReleasesSeen() {
  if (RELEASES.length === 0) return;
  localStorage.setItem('crewpsr_last_seen_version', RELEASES[0].version);
}

// Renders the popup. Pass `allHistory=true` to show every release in our history
// (used by the "Release notes" item in the Info menu).
// Home "What's new" button: latest release + the sticky ones.
function showWhatsNew() {
  showReleaseNotes(false, withSticky(RELEASES.slice(0, 1)));
}

function showReleaseNotes(allHistory = false, forced = null) {
  const list = forced || (allHistory ? RELEASES : getUnseenReleases());
  if (list.length === 0) return;

  const cards = list.map(r => `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;
                padding:14px 16px;margin-bottom:12px">
      <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:4px">
        <span style="font-size:15px;font-weight:800;color:var(--text)">v${r.version}</span>
        <span style="font-size:11px;color:var(--text3)">${r.date}</span>
      </div>
      <div style="font-size:14px;font-weight:700;color:var(--blue);margin-bottom:8px">${r.title}</div>
      <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:var(--text2)">
        ${r.notes.map(n => `<li style="margin-bottom:4px">${n}</li>`).join('')}
      </ul>
    </div>
  `).join('');

  const titleText = allHistory ? 'Release notes' : (forced || list.length === 1 ? "What's new" : "What's new (recent updates)");

  // Build the modal — we use settingModal which is already in index.html
  document.getElementById('settingModalTitle').textContent = titleText;
  document.getElementById('settingModalBody').innerHTML = `
    <div style="max-height:65vh;overflow-y:auto;margin-bottom:14px">
      ${cards}
    </div>
    <button class="btn" onclick="_closeReleaseNotes()">Got it</button>
  `;
  document.getElementById('settingModal').classList.add('open');
}

function _closeReleaseNotes() {
  closeModal('settingModal');
  markReleasesSeen();
}

// Auto-show on launch if there are unseen releases.
// Called from app.js after init.
function autoShowReleasesIfNeeded() {
  const unseen = getUnseenReleases();
  if (unseen.length > 0) {
    // Small delay so the home renders first and the popup feels less abrupt.
    setTimeout(() => showReleaseNotes(false), 800);
  }
}

window.showReleaseNotes = showReleaseNotes;
window.autoShowReleasesIfNeeded = autoShowReleasesIfNeeded;
window._closeReleaseNotes = _closeReleaseNotes;
