// Buyer record (lib/saleRecord.ts, lib/saleRecordPdf.web.ts). Compile, then run:
//   npx tsc lib/saleRecord.ts lib/saleRecordPdf.web.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --resolveJsonModule --esModuleInterop --skipLibCheck
//   node tests/saleRecord.test.mjs <dir> [<pdf-out-dir>]
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire(import.meta.url); const dir = path.resolve(process.argv[2]), out = process.argv[3];
const R = req(path.join(dir, 'lib/saleRecord.js')); const P = req(path.join(dir, 'lib/saleRecordPdf.web.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
const ev = (kind, on_date, x = {}) => ({ id: kind + on_date + (x.food ?? x.grams ?? ''), animal_id: 'a', kind, on_date, ok: null, food: null, grams: null, ...x });
const events = [];
for (let i = 0; i < 70; i++) { const d = new Date(Date.UTC(2025, 2, 1) + i * 7 * 864e5).toISOString().slice(0, 10); events.push(ev('feed', d, { ok: i % 9 !== 4, food: i < 30 ? 'Mouse pinky' : 'Rat weaner' })); }
events.push(ev('shed', '2025-05-10'), ev('shed', '2025-07-02'), ev('shed', '2025-08-30'), ev('in_shed', '2025-08-20'), ev('weight', '2025-06-01', { grams: 120 }), ev('weight', '2026-06-01', { grams: 455, note: 'after feed' }));
const base = { animal: { name: 'ER2025-CL3-07', species: 'Jungle carpet python', sex: 'Female', dob: '2025-01-20', notes: 'Calm.\nTakes f/t rats from tongs.' },
  morph: 'Jaguar het Albino', mother: 'ER014', father: 'ER035', bredBySeller: true, events,
  seller: ['Sam Breeder', 'Licence WL123456 · QLD · Recreational', '1 Example St, Brisbane QLD 4000'], sellerName: 'Eternal Reptiles',
  buyer: [], saleDate: '2026-12-23', price: '$450', includeNotes: false, photo: null };
const r = R.buildRecord(base, fmt, '2026-12-22');
ok(r.facts.find(f => f[0] === 'Species')[1] === 'Jungle carpet python (Morelia spilota cheynei)' || r.facts.find(f => f[0] === 'Species')[1].startsWith('Jungle carpet python'), 'species with latin name', r.facts);
ok(r.facts.find(f => f[0] === 'Parents')[1] === 'ER014 × ER035 (bred by the seller)', 'parents');
ok(r.facts.find(f => f[0] === 'Genes')[1] === 'Jaguar het Albino' && r.facts.find(f => f[0] === 'Price')[1] === '$450', 'genes and price');
ok(r.history.length === 75 && !r.history.some(h => h[1] === 'In shed'), 'whole history, newest first, In shed left out', r.history.length);
ok(r.history[0][1] === 'Fed (Rat weaner)', 'newest entry first', r.history[0]);
ok(r.history.some(h => h[1] === '455 g · after feed'), 'weight with its note');
ok(r.summary.some(s => /^Last fed .+ \(Rat weaner\)$/.test(s)) && r.summary.some(s => /^70 feeds offered, 8 refused$/.test(s)) && r.summary.some(s => /^Last shed .+, about every 56 days$/.test(s)) && r.summary.some(s => /^Latest weight 455 g/.test(s)), 'summary', r.summary);
ok(r.notes === null, 'notes left out unless ticked');
ok(R.buildRecord({ ...base, includeNotes: true }, fmt, '2026-12-22').notes.startsWith('Calm.'), 'notes when ticked');
ok(r.seller[0] === 'Eternal Reptiles' && r.seller[1] === 'Sam Breeder', 'business name above licence name');
ok(R.recordFileName({ name: 'ER/1: test' }) === 'ER-1- test record.pdf', 'safe file name');
const empty = R.buildRecord({ ...base, events: [], morph: undefined, mother: undefined, father: undefined, price: '' }, fmt, '2026-12-22');
ok(!empty.facts.some(f => ['Genes', 'Parents', 'Price'].includes(f[0])) && empty.summary.length === 0 && empty.history.length === 0, 'empty fields left out');
const html = R.recordHtml({ ...r, name: 'A<b>' });
ok(html.includes('A&lt;b&gt;') && !html.includes('A<b>'), 'HTML escapes text');
ok((html.match(/class="blank"/g) || []).length === 6, 'blank buyer lines (name, licence, licence expiry, address, 2 signatures)', (html.match(/class="blank"/g) || []).length);
{ const g = R.buildRecord({ ...base, mother: 'MUM', father: 'DAD', grandparents: "Mother's side: GM × GF" }, fmt, '2026-12-22');
  ok(g.facts.some(([k, v]) => k === 'Grandparents' && v === "Mother's side: GM × GF") && !R.buildRecord(base, fmt, '2026-12-22').facts.some(([k]) => k === 'Grandparents'), 'grandparents line only when known'); }
// PDF
const pdf = Buffer.from(await P.recordPdf(r).arrayBuffer()), txt = pdf.toString('latin1');
ok(txt.startsWith('%PDF-'), 'is a PDF');
const pages = (txt.match(/\/Type \/Page\b/g) || []).length; ok(pages >= 2 && pages <= 4, '75 history rows over 2-4 A4 pages', pages);
const withBuyer = Buffer.from(await P.recordPdf(R.buildRecord({ ...base, buyer: ['Jo Buyer', 'Licence WL999', '2 Other Rd'], includeNotes: true, events: events.slice(0, 5) }, fmt, '2026-12-22')).arrayBuffer());
ok((withBuyer.toString('latin1').match(/\/Type \/Page\b/g) || []).length === 1, 'short history fits one page');
if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'record-blank.pdf'), pdf); fs.writeFileSync(path.join(out, 'record-buyer.pdf'), withBuyer); fs.writeFileSync(path.join(out, 'record.html'), html); }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
