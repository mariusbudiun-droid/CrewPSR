// ══════════════════════════════════════════════════════════════
// SHARE WEEKLY SCHEDULE (PDF)
// ══════════════════════════════════════════════════════════════
// Builds a one-file PDF of the whole week straight from SCHEDULE data:
// every day, both aircraft, report times and all flights.
//
// jsPDF is loaded lazily from CDN the first time the user taps Share, so it
// costs nothing at startup and doesn't bloat the offline cache. If the CDN is
// unreachable (offline), we fall back to sharing a plain-text version, which
// always works.

(function () {

  const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  // Monday-first order. SCHEDULE.days is keyed 0=Sun … 6=Sat.
  const WEEK = [
    { key: 1, name: 'Monday'    },
    { key: 2, name: 'Tuesday'   },
    { key: 3, name: 'Wednesday' },
    { key: 4, name: 'Thursday'  },
    { key: 5, name: 'Friday'    },
    { key: 6, name: 'Saturday'  },
    { key: 0, name: 'Sunday'    },
  ];

  // ── Lazy CDN loader ──────────────────────────────────────────
  let _jspdfPromise = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (_jspdfPromise) return _jspdfPromise;

    _jspdfPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = JSPDF_CDN;
      s.onload = () => {
        if (window.jspdf && window.jspdf.jsPDF) resolve(window.jspdf.jsPDF);
        else reject(new Error('jsPDF loaded but not available'));
      };
      s.onerror = () => reject(new Error('Could not load PDF library'));
      document.head.appendChild(s);
      // Don't hang forever on a flaky connection
      setTimeout(() => reject(new Error('PDF library timed out')), 15000);
    });
    return _jspdfPromise;
  }

  // ── PDF builder ──────────────────────────────────────────────
  // One A4 landscape page: a table with the days as columns and
  // Early (A1, A2) then Late (A1, A2) as rows. Each cell = report time + flights.
  function buildPdf(jsPDF) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });

    const PAGE_W = 297, PAGE_H = 210;
    const M = 10;
    const LABEL_W = 20;
    const COL_W = (PAGE_W - M * 2 - LABEL_W) / 7;
    const BLUE = [45, 90, 200];

    // ── Header ──
    let y = M + 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(30, 30, 40);
    doc.text('CrewPSR — Weekly Flight Schedule', M, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110, 110, 125);
    doc.text(`Pescara (PSR)  ·  ${SCHEDULE.version}  ·  ${SCHEDULE.period}  ·  Italian time  ·  Report = 45 min before first departure`,
      PAGE_W - M, y, { align: 'right' });
    y += 5;

    // ── Table geometry ──
    const ROWS = [
      { label: 'A1', sub: 'Early', plane: 'a1', rep: 'reportEarly', fl: 'early' },
      { label: 'A2', sub: 'Early', plane: 'a2', rep: 'reportEarly', fl: 'early' },
      { label: 'A1', sub: 'Late',  plane: 'a1', rep: 'reportLate',  fl: 'late'  },
      { label: 'A2', sub: 'Late',  plane: 'a2', rep: 'reportLate',  fl: 'late'  },
    ];
    const HEAD_H = 8;
    const tableTop = y;
    const tableBottom = PAGE_H - 12;
    const ROW_H = (tableBottom - tableTop - HEAD_H) / ROWS.length;
    const colX = i => M + LABEL_W + i * COL_W;

    // Day header row
    doc.setFillColor(...BLUE);
    doc.rect(M, tableTop, PAGE_W - M * 2, HEAD_H, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    WEEK.forEach((d, i) => doc.text(d.name, colX(i) + COL_W / 2, tableTop + 5.4, { align: 'center' }));

    // Body rows
    ROWS.forEach((row, r) => {
      const ry = tableTop + HEAD_H + r * ROW_H;
      const late = row.sub === 'Late';
      // Row background (Early light, Late a bit darker)
      doc.setFillColor(...(late ? [236, 240, 250] : [250, 251, 254]));
      doc.rect(M, ry, PAGE_W - M * 2, ROW_H, 'F');

      // Row label
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...BLUE);
      doc.text(row.label, M + LABEL_W / 2, ry + ROW_H / 2 - 1, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(90, 90, 105);
      doc.text(row.sub, M + LABEL_W / 2, ry + ROW_H / 2 + 4, { align: 'center' });

      WEEK.forEach((d, i) => {
        const plane = ((SCHEDULE.days[d.key] || {})[row.plane]) || {};
        const flights = plane[row.fl] || [];
        const x = colX(i) + 2;
        let cy = ry + 6.5;
        if (!flights.length) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(165, 165, 175);
          doc.text('—', colX(i) + COL_W / 2, ry + ROW_H / 2 + 1, { align: 'center' });
          return;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(30, 30, 40);
        doc.text(`Report ${plane[row.rep] || '—'}`, x, cy);
        cy += 6.5;
        flights.forEach(f => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(35, 35, 45);
          doc.text(f.route || '', x, cy);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(70, 70, 85);
          doc.text(`${f.dep || '--:--'}–${f.arr || '--:--'}`, colX(i) + COL_W - 2, cy, { align: 'right' });
          cy += 5.8;
        });
      });
    });

    // Grid lines
    doc.setDrawColor(200, 205, 220);
    doc.setLineWidth(0.25);
    for (let r = 0; r <= ROWS.length; r++) {
      const ly = tableTop + HEAD_H + r * ROW_H;
      doc.setLineWidth(r === 2 ? 0.7 : 0.25);   // thicker line between Early and Late
      doc.line(M, ly, PAGE_W - M, ly);
    }
    doc.setLineWidth(0.25);
    for (let i = 0; i <= 7; i++) doc.line(colX(i), tableTop, colX(i), tableBottom);
    doc.line(M, tableTop, M, tableBottom);
    doc.line(PAGE_W - M, tableTop, PAGE_W - M, tableBottom);

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(155, 155, 168);
    doc.text(`CrewPSR · generated ${new Date().toLocaleDateString('en-GB')}`, M, PAGE_H - 6);
    doc.text('— = not known yet', PAGE_W - M, PAGE_H - 6, { align: 'right' });

    return doc;
  }
  window._buildSchedulePdf = buildPdf;

  // ── Plain-text fallback (works offline) ──────────────────────
  function buildText() {
    const lines = [];
    lines.push('CrewPSR — Weekly Flight Schedule');
    lines.push(`Pescara (PSR) · ${SCHEDULE.version} · ${SCHEDULE.period}`);
    lines.push('Report = 45 min before first departure');
    lines.push('');

    WEEK.forEach(day => {
      const sched = SCHEDULE.days[day.key] || {};
      lines.push(`── ${day.name.toUpperCase()} ──`);
      [['Aereo 1', sched.a1], ['Aereo 2', sched.a2]].forEach(([label, plane]) => {
        if (!plane) return;
        lines.push(`${label}`);
        lines.push(`  Morning — Report ${plane.reportEarly || '—'}`);
        (plane.early || []).forEach(f => lines.push(`    ${f.route}  ${f.dep}-${f.arr}`));
        lines.push(`  Evening — Report ${plane.reportLate || '—'}`);
        (plane.late || []).forEach(f => lines.push(`    ${f.route}  ${f.dep}-${f.arr}`));
      });
      lines.push('');
    });

    return lines.join('\n');
  }

  // ── Share / download ─────────────────────────────────────────
  function shareBlob(blob, filename) {
    const file = new File([blob], filename, { type: blob.type });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({
        files: [file],
        title: 'CrewPSR — Weekly Schedule',
      }).catch(() => downloadBlob(blob, filename));
    }
    return Promise.resolve(downloadBlob(blob, filename));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 30000);
  }

  function shareText(text) {
    if (navigator.share) {
      return navigator.share({ title: 'CrewPSR — Weekly Schedule', text })
        .catch(() => {});
    }
    // Last resort: clipboard
    if (navigator.clipboard) {
      return navigator.clipboard.writeText(text)
        .then(() => alert('Schedule copied to clipboard.'))
        .catch(() => {});
    }
    return Promise.resolve();
  }

  // ── Public entry point ───────────────────────────────────────
  async function shareSchedulePdf() {
    const btn = document.getElementById('schedShareBtn');
    const setBusy = on => {
      if (!btn) return;
      btn.disabled = on;
      btn.textContent = on ? '⏳ …' : '📤 PDF';
    };

    setBusy(true);
    try {
      const jsPDF = await loadJsPdf();
      const doc = buildPdf(jsPDF);
      const blob = doc.output('blob');
      const tag = String(SCHEDULE.version || 'schedule').replace(/[^\w.-]/g, '');
      await shareBlob(blob, `CrewPSR-Schedule-${tag}.pdf`);
    } catch (err) {
      console.warn('PDF share failed, falling back to text:', err);
      // Offline or CDN blocked — share the text version instead.
      await shareText(buildText());
    } finally {
      setBusy(false);
    }
  }

  window.shareSchedulePdf = shareSchedulePdf;
})();
