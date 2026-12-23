// Vercel Serverless Function — api/import-roster.js
// Receives one base64 image (or several consecutive ones), calls Gemini 2.5 Pro Vision, returns structured roster JSON.
//
// Migrated from Anthropic Claude → Google Gemini on v1.10.0.
// Why: Gemini has a free tier (100 RPD on 2.5 Pro) sufficient for this app's
// usage pattern (~60 users × 1 import/week = ~9/day average, with picks up
// to ~30-50 around new roster releases). If we hit RPD, users retry next day.
//
// Required env var: GEMINI_API_KEY (set on Vercel — Settings → Environment Variables).
// Get one at https://aistudio.google.com/ (no credit card required).

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server' });

  const { imageBase64, mediaType, role, today, part, images: imagesIn } = req.body;
  // Either one image (imageBase64) or several consecutive screenshots in order
  // (images: [{ base64, mediaType }]) — the Ryanair Connect app Roster list
  // only shows ~1.5 days per screen, so users pick several at once.
  const images = Array.isArray(imagesIn) && imagesIn.length
    ? imagesIn.filter(im => im && im.base64).slice(0, 6)
    : (imageBase64 ? [{ base64: imageBase64, mediaType }] : []);
  if (!images.length) return res.status(400).json({ error: 'No image provided' });

  const isPilot = role === 'pilot';
  const roleContext = isPilot
    ? `This is a PILOT roster from Ryanair Connect. Pilots at PSR follow an 18-day cycle: 5 Early + 4 Off + 5 Late + 4 Off. Flight numbers and routes are typically visible alongside duties.`
    : `This is a CABIN CREW roster from Ryanair Connect. Cabin crew at PSR follow a 16-day cycle: 5 Early + 3 Off + 5 Late + 3 Off.`;

  const multi = images.length > 1;
  const prompt = `You are extracting roster data from Ryanair Connect screenshot${multi ? 's' : ''}.

${roleContext}

Analyze ${multi ? `these ${images.length} screenshots` : 'this roster screenshot'} and extract ALL visible duty days.
${multi ? `\nThe ${images.length} images are CONSECUTIVE screenshots of the same scrolling list, in order (image 1 is the top). Consecutive images usually overlap a little. A duty can start at the bottom of one image and continue at the top of the next: join them into one day. Return each date only once. If the FIRST image starts in the middle of a duty whose date is not visible above it, skip those rows.\n` : ''}${part ? `\nThis is ${part} of a longer roster that was cut in pieces. Extract every complete day you can see; skip a day only if its date is cut off.\n` : ''}
${today ? `Today is ${today}.` : ''}

THE SCREENSHOT CAN BE ONE OF THREE FORMATS:

FORMAT 1 — Ryanair Connect APP, "Roster" list (dark cards, one card per day):
- Card header: "DUTY", "DAY OFF", "LEAVE" (or the duty code) on the left, "FLIGHT TIME: 6h 40m" on the right. Ignore FLIGHT TIME, "VTO Offer Available", "SEE ACTIONS" and red dots.
- Below it the date: "22 DEC 26, TUE" = 22 December 2026, Tuesday. The two digits after the month are the YEAR.
- Then rows. Every time is printed twice: a big time with "Z" (UTC) and under it a smaller time with "LT" (local time of that airport). ALWAYS use the "Z" time, NEVER the "LT" time.
  * "14:00 Z PSR / 15:00 LT  CHECKIN" = check-in (do not return it as a flight).
  * The flight box can show the aircraft registration under the flight number (e.g. "FR4360 / 9HQAU"): flightNum is only "FR4360", ignore the registration.
  * "14:45 Z PSR  [FR928]  TRN 16:05 Z" = flight FR928 from PSR dep 14:45 to TRN arr 16:05 (left = departure airport and time, right = arrival airport and time).
  * "CHECKOUT  PSR 23:10 Z" = check-out (do not return it as a flight).
- A duty that ends after midnight shows a SECOND date line inside the same card (e.g. "8 JAN 27, FRI" with check-in and flights, then "9 JAN 27, SAT" with only CHECKOUT). That second date line is only the end of the first duty: all its flights belong to the first date, and do NOT return a day for the second date from that card. A day is returned only from a card where that date is the FIRST date line.
- A card without flights shows a box with the code between two Z times:
  * "00:00 Z  [OFF]  21:00 Z" = day off → type "off", no times.
  * "10:30 Z PSR  [Home Standby / HSBY]  21:30 Z" = type "hsby", hsbyStart "10:30", hsbyEnd "21:30".
  * Airport duty (AD) the same way, with type "ad" and its two Z times.
  * Leave: grey card header "LEAVE", and the box shows the leave code, sometimes with a suffix: "A/L A" or "A/L" → type "al"; "PR/L(IT)" or "PR/L" → type "pl"; "UL" or "U/L" → type "ul"; "FML" → type "fml" (family leave, a different leave from PR/L: NEVER return it as "pl"). Ignore the 00:00 Z / 23:59 Z times. Any other leave code → type "other" with assignment set to the code. Only if a day shows just "L" with no other detail → type "other", assignment "L".
  * "Dead Head / FR985" box with airports and Z times = a deadhead flight: return it in flights with flightNum "DH FR985".
  * "Training / <code>" box (purple) between two Z times = ground training. The code under "Training" varies (3R/T = fire training, CRMS, and others): copy it exactly as printed. Put it in "training": { "code": e.g. "3R/T" or "CRMS", "place": airport shown on the left (e.g. "STN"), "start": first Z time, "end": second Z time }. If the same day also has flights (e.g. deadhead home), type stays "flight" with those flights AND the training. If it has no flights, type "training".
  * "NTSP" box (striped) = rest marker: ignore it.
  * Other codes (VTO, SICK, ...) → see the codes list below, no times needed.

FORMAT 2 — Ryanair Connect APP, "Calendar" month grid:
- Month title like "December 2026", then a Mon..Sun grid. Each day number has a code under it: OFF, L (= any leave, type unknown → type "other", assignment "L"), AD, VTO, H... (= HSBY, the label is cut), or "4 ✈" (= a flight day with 4 sectors).
- The grid has NO times and NO flight details. Return the days with a code (OFF, AD, VTO, HSBY, L, ...), without times. Do NOT return the "N ✈" flight days at all (their details come from the Roster list).
- Take month and year from the month title above that grid. The grid may show two months: keep them apart.

FORMAT 3 — connect.ryanair.com web roster table (see below).

HOW TO READ THE WEB TABLE (FORMAT 3):
- The roster has TWO tables: "PUBLISHED ROSTER" and below it "THE REST OF THIS ROSTER IS PLANNED". Extract the rows of BOTH tables, down to the very last row. Never stop after the first table.
- Each row starts with a date like "1 Jan 27, Fri" = day 1, month Jan, year 2027, weekday Fri. The two digits after the month are the YEAR (26 = 2026, 27 = 2027), never the day. The roster often crosses New Year: "31 Dec 26" is followed by "1 Jan 27". Always take the year from the row itself.
- A date row can have several lines (CHECK-IN, flights, CHECK-OUT). All lines until the next date belong to that date.
- A CHECK-OUT time at the top of a date (e.g. "9 Jan 27  CHECK-OUT 00:15 Z" followed by "HSBY") is the end of the previous night's duty. Ignore that CHECK-OUT for this date and read the rest of the row (here: HSBY with its own times).
- "DH FR985" is a deadhead (positioning) flight: return it as a normal flight with flightNum "DH FR985".
- Codes (all formats): HSBY = Home Standby, AD = Airport Duty, OFF = day off, A/L = annual leave (al), PR/L = parental leave (pl), FML = family leave (fml, NOT pl), VTO, SICK, UL. Any other code with no flights (L, B/HOL, NTSP, ...) → type "other" with assignment set to the code exactly as printed (e.g. "L").

IMPORTANT: Return the UTC (Zulu, "Z") times EXACTLY as shown — do NOT convert, and never use the "LT" times. The app will handle timezone conversion.

For each day return:
- date: "YYYY-MM-DD"
- dow: weekday as printed, "Mon".."Sun"
- type: one of "flight", "hsby", "ad", "training", "off", "al", "vto", "sick", "ul", "pl", "fml", "other"
- assignment: one of "A1E", "A1L", "A2E", "A2L", "HSBY", "AD", "OFF", "AL", "VTO", "SICK", "UL", "PL", "FML", "CUSTOM"
  (A1E = Aereo 1 Early, A1L = Aereo 1 Late, A2E = Aereo 2 Early, A2L = Aereo 2 Late)
  If you cannot determine A1/A2 or Early/Late, use "CUSTOM"
- code: only for days without flights, the code exactly as printed in the box (e.g. "FML", "PR/L(IT)", "A/L A", "OFF")
- flights: array of flight objects (only if type is "flight"):
  { from: "PSR", to: "STN", dep: "06:25", arr: "08:05", flightNum: "FR1234" }
- hsbyStart: "HH:MM" in UTC (only if HSBY or AD, if visible)
- hsbyEnd: "HH:MM" in UTC (only if HSBY or AD, if visible)
- training: { code, place, start, end } with UTC "HH:MM" times (only if the day has a training session)

Rules:
- Departure airport is almost always PSR (Pescara)
- Return ALL times exactly as shown in UTC — do not adjust for timezone
- Time format MUST be "HH:MM" exactly — no "Z", no "UTC", no seconds, no AM/PM. Examples: "06:25", "14:50", "23:10". WRONG: "06:25 Z", "06:25 UTC", "6:25am".
- If a day shows flight numbers and routes, it's a flight day
- HSBY = Home Standby, AD = Airport Duty
- OFF = day off (including rest days)
- Include every date that is visible, from the first to the last (in the web table: in both tables)

Respond ONLY with a valid JSON array, no markdown, no explanation:
[
  {
    "date": "2026-04-21",
    "dow": "Tue",
    "type": "flight",
    "assignment": "A1E",
    "flights": [
      {"from": "PSR", "to": "STN", "dep": "04:25", "arr": "06:05", "flightNum": "FR1234"},
      {"from": "STN", "to": "PSR", "dep": "06:45", "arr": "08:30", "flightNum": "FR1235"}
    ]
  }
]`;

  // Gemini endpoint — using 2.5 Flash. We initially tried 2.5 Pro but new
  // Google Cloud projects often get 0 RPD on Pro until usage history builds up.
  // Flash has a more generous free tier (250 RPD standard, sometimes restricted
  // to 25 RPD on new accounts — should auto-increase after a few weeks of usage).
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            ...images.map(im => ({
              inlineData: { mimeType: im.mediaType || 'image/jpeg', data: im.base64 },
            })),
            { text: prompt },
          ],
        }],
        generationConfig: {
          temperature: 0.1,        // deterministic extraction
          maxOutputTokens: 32768,  // raised from 8192 — long roster screenshots (full month, multi-day) can exceed 8k tokens
          responseMimeType: 'application/json',  // ask Gemini to enforce JSON output
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini API error:', response.status, errText);

      // Friendly message for the most common failure modes
      if (response.status === 429) {
        return res.status(429).json({
          error: 'Limite giornaliero raggiunto. Riprova domani.',
          detail: errText,
        });
      }
      if (response.status === 403 || response.status === 401) {
        return res.status(500).json({
          error: 'API key non valida o quota esaurita. Contatta il supporto.',
          detail: errText,
        });
      }
      return res.status(500).json({
        error: `Gemini API error ${response.status}`,
        detail: errText,
      });
    }

    const data = await response.json();

    // Gemini response structure:
    // data.candidates[0].content.parts[0].text — contains the model's output
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    if (!text) {
      console.error('Gemini returned empty text. Full response:', JSON.stringify(data).slice(0, 500));
      return res.status(500).json({ error: 'Gemini returned empty response', detail: data });
    }

    // Strip markdown fences just in case (responseMimeType=application/json should prevent them,
    // but defensive parsing never hurts).
    const clean = text.replace(/```json|```/g, '').trim();

    // Log the finish reason — "MAX_TOKENS" means we hit the output token limit
    // and the JSON is truncated.
    const finishReason = data.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
      console.warn('Gemini finished with reason:', finishReason);
    }

    let days;
    try {
      days = JSON.parse(clean);
    } catch (parseErr) {
      console.error('JSON parse failed. Finish reason:', finishReason, 'Raw text length:', clean.length);
      console.error('Raw text head:', clean.slice(0, 300));
      console.error('Raw text tail:', clean.slice(-300));

      const truncated = finishReason === 'MAX_TOKENS';
      return res.status(500).json({
        error: truncated
          ? 'Risposta troppo lunga. Prova un screenshot di meno giorni alla volta.'
          : 'AI returned invalid JSON. Try again with a clearer screenshot.',
        finishReason,
        detail: clean.slice(0, 200),
      });
    }

    if (!Array.isArray(days)) {
      return res.status(500).json({
        error: 'AI did not return an array. Try again with a clearer screenshot.',
      });
    }

    // Defensive sanitisation: strip any stray time suffixes that some models add
    // despite the explicit prompt instructions (e.g. "15:40 Z", "06:25 UTC").
    // Returns "HH:MM" or null/undefined if the input wasn't a parsable time.
    function sanitiseTime(t) {
      if (!t || typeof t !== 'string') return t;
      // Match "HH:MM" anywhere in the string and return just that portion
      const m = t.match(/(\d{1,2}):(\d{2})/);
      if (!m) return t;
      return `${m[1].padStart(2, '0')}:${m[2]}`;
    }

    for (const day of days) {
      if (day.hsbyStart) day.hsbyStart = sanitiseTime(day.hsbyStart);
      if (day.hsbyEnd)   day.hsbyEnd   = sanitiseTime(day.hsbyEnd);
      if (day.training && typeof day.training === 'object') {
        day.training.start = sanitiseTime(day.training.start);
        day.training.end   = sanitiseTime(day.training.end);
      }
      if (Array.isArray(day.flights)) {
        for (const f of day.flights) {
          if (f.dep) f.dep = sanitiseTime(f.dep);
          if (f.arr) f.arr = sanitiseTime(f.arr);
        }
      }
    }

    return res.status(200).json({ success: true, days });

  } catch (err) {
    console.error('Unexpected error:', err);
    return res.status(500).json({ error: err.message });
  }
}
