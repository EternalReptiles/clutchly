// The buyer's record (lib/saleRecord.ts) as an A4 PDF in the web app, drawn with jsPDF. Phones use recordHtml and
// expo-print instead (lib/saleRecordPdf.ts). Same content and order as recordHtml.
import { jsPDF } from 'jspdf';
import { BLANK_BUYER, type SaleRecord } from './saleRecord';

const M = 16, W = 210 - 2 * M, BOTTOM = 297 - M, PT = 25.4 / 72;

/** One record, or several (each starting on a new page, for a buyer taking several animals). */
export function recordPdf(rs: SaleRecord | SaleRecord[], appName = 'Clutchly'): Blob {
  const list = Array.isArray(rs) ? rs : [rs];
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: list.length === 1 ? `${list[0].name} record` : `Records for ${list.length} animals` });
  let y = M; const ranges: { name: string; from: number; to: number }[] = [];
  list.forEach((r, i) => {
    if (i) { doc.addPage(); y = M; }
    const from = doc.getNumberOfPages();
    drawRecord(r);
    ranges.push({ name: r.name, from, to: doc.getNumberOfPages() });
  });
  // Footer on records longer than a page: "ER014 · page 2 of 3".
  for (const g of ranges) if (g.to > g.from) for (let i = g.from; i <= g.to; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(85);
    doc.text(`${g.name} · page ${i - g.from + 1} of ${g.to - g.from + 1}`, M + W, 297 - 8, { align: 'right' });
  }
  return doc.output('blob');

  function drawRecord(r: SaleRecord) {
    const font = (pt: number, bold = false, grey = false) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(pt); doc.setTextColor(grey ? 85 : 17); };
    const lh = (pt: number) => pt * 1.3 * PT;
    const room = (h: number) => { if (y + h > BOTTOM) { doc.addPage(); y = M; } };
    const para = (t: string, x: number, w: number, pt: number) => { for (const l of doc.splitTextToSize(t, w) as string[]) { room(lh(pt)); doc.text(l, x, y + lh(pt) * 0.75); y += lh(pt); } };
    const heading = (t: string) => {
      room(14); y += 5; font(12, true); doc.text(t, M, y + 4.5); y += 6.2;
      doc.setDrawColor(150); doc.setLineWidth(0.25); doc.line(M, y, M + W, y); y += 2;
    };

    // Photo, name and details. The photo keeps its shape, fitted into a 50 mm box.
    let x = M, ph = 0;
    if (r.photo) { try { const ip = doc.getImageProperties(r.photo); const k = Math.min(50 / ip.width, 50 / ip.height);
      doc.addImage(r.photo, 'JPEG', M, y, ip.width * k, ip.height * k, undefined, 'FAST'); x = M + ip.width * k + 5; ph = ip.height * k; } catch { /* leave the photo out */ } }
    const top = y; font(9, false, true); doc.text('Animal record', x, y + 3); y += 4.5;
    font(20, true); for (const l of doc.splitTextToSize(r.name, M + W - x) as string[]) { doc.text(l, x, y + 6.5); y += 8.5; }
    y += 1;
    for (const [k, v] of r.facts.filter(([k]) => k !== 'ID')) {
      font(10.5, false, true); doc.text(k, x, y + 3.6);
      font(10.5); const ls = doc.splitTextToSize(v, M + W - x - 32) as string[];
      ls.forEach((l, i) => doc.text(l, x + 32, y + 3.6 + i * lh(10.5))); y += ls.length * lh(10.5) + 0.6;
    }
    y = Math.max(y, top + ph);

    // Seller and buyer side by side; the buyer's box has lines to fill in when no details were given.
    heading('Seller and buyer');
    const bw = (W - 6) / 2, boxTop = y;
    const box = (t: string, lines: string[], bx: number) => {
      let by = boxTop + 3; font(10.5, true); doc.text(t, bx + 3, by + 3.6); by += 5.5;
      font(10.5);
      if (lines.length) for (const l of lines) for (const s of doc.splitTextToSize(l, bw - 6) as string[]) { doc.text(s, bx + 3, by + 3.6); by += lh(10.5); }
      for (const b of lines.length ? ['Signature'] : [...BLANK_BUYER, 'Signature']) {
        by += 6; doc.setDrawColor(150); doc.line(bx + 3, by, bx + bw - 3, by); font(8, false, true); doc.text(b, bx + 3, by + 3); by += 3; font(10.5);
      }
      return by + 3;
    };
    room(60);
    const h = Math.max(box('Seller', r.seller, M), box('Buyer', r.buyer, M + bw + 6)) - boxTop;
    doc.setDrawColor(187); doc.roundedRect(M, boxTop, bw, h, 1.5, 1.5); doc.roundedRect(M + bw + 6, boxTop, bw, h, 1.5, 1.5);
    y = boxTop + h;

    if (r.summary.length) { heading('Summary'); font(10.5); for (const s of r.summary) para(s, M, W, 10.5); }
    if (r.notes) { heading('Notes'); font(10.5); for (const p of r.notes.split('\n')) para(p || ' ', M, W, 10.5); }

    heading(`History (${r.history.length})`);
    if (!r.history.length) { font(9, false, true); para('No feeds, sheds or weights recorded.', M, W, 9); }
    for (const [d, t] of r.history) {
      font(10.5); const ls = doc.splitTextToSize(t, W - 34) as string[]; const rh = ls.length * lh(10.5) + 1;
      room(rh); doc.text(d, M, y + 3.6); ls.forEach((l, i) => doc.text(l, M + 34, y + 3.6 + i * lh(10.5)));
      y += rh; doc.setDrawColor(221); doc.line(M, y - 0.4, M + W, y - 0.4);
    }
    y += 4; room(6); font(9, false, true); doc.text(`Made with ${appName} on ${r.made}.`, M, y + 3);
  }
}
