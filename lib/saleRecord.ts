// A one-animal record for its buyer, as a PDF: details, genes, parents, both sides' licence details and the whole
// feeding, shed and weight history. For buyers who don't use the app (a handover link gives app users their own copy).
// Pure: builds the record from rows (tests/saleRecord.test.mjs) and the HTML that phones turn into a PDF (expo-print).
// The web app draws the same record with jsPDF (lib/saleRecordPdf.web.ts).
import { eventLabel, newestFirst, shedStats, type Ev } from './history';
import { speciesInfo } from './species';

export type RecordInput = {
  animal: { name: string; species: string; sex: string; dob?: string | null; notes?: string | null };
  morph?: string; mother?: string; father?: string; bredBySeller?: boolean; grandparents?: string;
  events: Ev[]; seller: string[]; sellerName?: string; buyer: string[]; saleDate: string; price?: string;
  includeNotes: boolean; photo?: string | null;   // a JPEG data URL
};
export type SaleRecord = {
  name: string; facts: [string, string][]; seller: string[]; buyer: string[]; summary: string[];
  history: [string, string][]; notes: string | null; photo: string | null; made: string;
};

export function buildRecord(x: RecordInput, fmt: (d: string) => string, today: string): SaleRecord {
  const a = x.animal; const latin = speciesInfo(a.species)?.latin;
  const ev = x.events.filter(e => e.kind !== 'in_shed' && e.kind !== 'clean').sort(newestFirst);
  const feeds = ev.filter(e => e.kind === 'feed' && e.ok !== null), lastFed = feeds.find(e => e.ok);
  const lastShed = ev.find(e => e.kind === 'shed'), lastW = ev.find(e => e.kind === 'weight' && e.grams != null);
  const sh = shedStats(ev);
  const facts: [string, string][] = ([
    ['ID', a.name], ['Species', latin && latin !== a.species ? `${a.species} (${latin})` : a.species], ['Sex', a.sex],
    ['Hatched / born', a.dob ? fmt(a.dob) : ''], ['Genes', x.morph || ''],
    ['Parents', x.mother || x.father ? `${x.mother || '?'} × ${x.father || '?'}${x.bredBySeller ? ' (bred by the seller)' : ''}` : ''],
    ['Grandparents', x.grandparents || ''],
    ['Date of sale', fmt(x.saleDate)], ['Price', x.price?.trim() || ''],
  ] as [string, string][]).filter(([, v]) => v);
  const summary = [
    lastFed && `Last fed ${fmt(lastFed.on_date)}${lastFed.food ? ` (${lastFed.food})` : ''}`,
    feeds.length > 0 && `${feeds.length} feed${feeds.length === 1 ? '' : 's'} offered, ${feeds.filter(e => !e.ok).length} refused`,
    lastShed && `Last shed ${fmt(lastShed.on_date)}${sh.avgDays ? `, about every ${sh.avgDays} days` : ''}`,
    lastW && `Latest weight ${lastW.grams} g (${fmt(lastW.on_date)})`,
  ].filter(Boolean) as string[];
  return {
    name: a.name, facts, seller: x.sellerName && x.seller[0] !== x.sellerName ? [x.sellerName, ...x.seller] : x.seller, buyer: x.buyer, summary,
    history: ev.map(e => [fmt(e.on_date), eventLabel(e) + (e.note ? ` · ${e.note}` : '')]),
    notes: x.includeNotes && a.notes?.trim() ? a.notes.trim() : null, photo: x.photo ?? null, made: fmt(today),
  };
}

export const recordFileName = (r: SaleRecord) => `${r.name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Animal'} record.pdf`;
export const BLANK_BUYER = ['Name', 'Licence number', 'Licence expiry', 'Address'];

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** One record, or several (each starting on a new page), as A4 HTML (phones print it to a PDF with expo-print). */
export function recordHtml(rs: SaleRecord | SaleRecord[], appName = 'Clutchly'): string {
  const list = Array.isArray(rs) ? rs : [rs];
  const pages = list.map(r => recordBody(r, appName));
  return pages[0].replace(/<\/body><\/html>$/, '') + pages.slice(1).map(p => `<div style="break-before:page">${p.slice(p.indexOf('<body>') + 6, p.lastIndexOf('</body>'))}</div>`).join('') + '</body></html>';
}
function recordBody(r: SaleRecord, appName: string): string {
  const party = (t: string, lines: string[]) => `<div class="p"><h3>${t}</h3>${lines.length ? lines.map(l => `<div>${esc(l)}</div>`).join('')
    : BLANK_BUYER.map(l => `<div class="blank">${l}</div>`).join('')}<div class="blank">Signature</div></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(r.name)} record</title><style>
@page{size:A4;margin:16mm}body{font-family:Helvetica,Arial,sans-serif;color:#111;font-size:10.5pt;margin:0}
h1{font-size:20pt;margin:0}h2{font-size:12pt;margin:16px 0 6px;border-bottom:1px solid #999;padding-bottom:2px}h3{font-size:10.5pt;margin:0 0 4px}
.top{display:flex;gap:14px;align-items:flex-start}.top img{max-width:50mm;max-height:50mm;border-radius:4px}
.mu{color:#555;font-size:9pt}table{border-collapse:collapse;width:100%}td{padding:2px 6px 2px 0;vertical-align:top}
.f td:first-child{color:#555;width:32mm}.h td{border-bottom:1px solid #ddd}.h td:first-child{width:32mm;white-space:nowrap}
.ps{display:flex;gap:14px}.p{flex:1;border:1px solid #bbb;border-radius:4px;padding:8px}.blank{border-bottom:1px solid #999;height:20px;color:#777;font-size:8.5pt;margin-top:6px}
.notes{white-space:pre-wrap}</style></head><body>
<div class="top">${r.photo ? `<img src="${r.photo}">` : ''}<div style="flex:1"><div class="mu">Animal record</div><h1>${esc(r.name)}</h1>
<table class="f">${r.facts.filter(([k]) => k !== 'ID').map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table></div></div>
<h2>Seller and buyer</h2><div class="ps">${party('Seller', r.seller)}${party('Buyer', r.buyer)}</div>
${r.summary.length ? `<h2>Summary</h2>${r.summary.map(s => `<div>${esc(s)}</div>`).join('')}` : ''}
${r.notes ? `<h2>Notes</h2><div class="notes">${esc(r.notes)}</div>` : ''}
<h2>History (${r.history.length})</h2>${r.history.length ? `<table class="h">${r.history.map(([d, t]) => `<tr><td>${d}</td><td>${esc(t)}</td></tr>`).join('')}</table>` : '<div class="mu">No feeds, sheds or weights recorded.</div>'}
<p class="mu" style="margin-top:16px">Made with ${appName} on ${r.made}.</p></body></html>`;
}
