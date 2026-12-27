// Sale prices, year totals and CSV. Compile, then run:
//   npx tsc lib/sales.ts lib/saveFile.ts lib/collectionCsv.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --esModuleInterop --skipLibCheck --jsx react-jsx
//   node tests/sales.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const req = createRequire(import.meta.url); const Mod = require('module');
// The CSV helpers sit next to file-saving code that needs the phone; stub those imports.
const orig = Mod._load; Mod._load = (r, p, m) => /^(react-native|expo-sharing|expo-file-system)$|pdfShare|\/supabase$/.test(r) ? {} : orig(r, p, m);
function require(x) { return req(x); }
const S = req(path.resolve(process.argv[2], 'lib/sales.js')), F = req(path.resolve(process.argv[2], 'lib/saveFile.js')), C = req(path.resolve(process.argv[2], 'lib/collectionCsv.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
ok(S.parsePrice('$1,200') === 1200, '$1,200', S.parsePrice('$1,200'));
ok(S.parsePrice('$900 for all 3') === 900, 'first amount', S.parsePrice('$900 for all 3'));
ok(S.parsePrice('450.50') === 450.5 && S.parsePrice('') === null && S.parsePrice('free') === null, 'decimals, empty, words');
ok(S.money(1200) === '$1,200' && S.money(450.5) === '$450.50', 'money', [S.money(1200), S.money(450.5)]);
ok(JSON.stringify(S.financialYear('2026-12-27')) === JSON.stringify({ from: '2026-07-01', to: '2027-06-30', label: '2026–27' }), 'FY in December', S.financialYear('2026-12-27'));
ok(S.financialYear('2027-03-01').from === '2026-07-01' && S.financialYear('2026-06-30').from === '2025-07-01' && S.financialYear('2026-07-01').from === '2026-07-01', 'FY edges');
const t = S.totalBetween([{ day: '2026-08-01', animals: 3, price: 900 }, { day: '2026-12-01', animals: 1, price: null }, { day: '2026-05-01', animals: 2, price: 500 }], '2026-07-01', '2027-06-30');
ok(t.animals === 4 && t.money === 900 && t.unpriced === 1, 'totals inside the year only', t);
const csv = F.toCsv(['A', 'B'], [['x "q"', '=HYPERLINK("x")'], [5, null]]);
ok(csv.startsWith('\uFEFF"A","B"\r\n') && csv.includes('"x ""q"""') && csv.includes(`"'=HYPERLINK(""x"")"`) && csv.includes('"5",""'), 'CSV quoting and formula guard', csv);
const cc = C.collectionCsv([{ id: '1', name: 'ER10', species: 'Carpet python', sex: 'Female', status: 'Sold' }, { id: '2', name: 'ER2', species: 'Carpet python', sex: 'Male', status: 'Active', mother_id: '1', last_weight: 350 }], { 2: 'Jaguar' });
const lines = cc.trim().split('\r\n');
ok(lines.length === 3 && lines[1].startsWith('"ER2","Carpet python","Male","Jaguar"') && lines[1].includes('"350"') && lines[1].includes('"ER10"') && lines[2].includes('"Sold"'), 'collection CSV: owned first, genes, mother by ID', lines);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
