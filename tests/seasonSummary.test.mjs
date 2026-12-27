// Season summary and waitlist matching. Compile, then run:
//   npx tsc lib/seasonSummary.ts lib/animalFilter.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --esModuleInterop --skipLibCheck
//   node tests/seasonSummary.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const req = createRequire(import.meta.url);
const S = req(path.resolve(process.argv[2], 'lib/seasonSummary.js')), F = req(path.resolve(process.argv[2], 'lib/animalFilter.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
ok(S.seasonOf('2026-07-15') === '2026–27' && S.seasonOf('2027-02-01') === '2026–27' && S.seasonOf('2026-03-31') === '2025–26' && S.seasonOf('2026-04-01') === '2026–27', 'season edges');
const animals = [{ id: 'f', name: 'ER1', status: 'Active' }, { id: 'm', name: 'ER2', status: 'Active' }, { id: 'f2', name: 'ER3', status: 'Active' },
  ...[1, 2, 3, 4, 5].map(i => ({ id: 'b' + i, name: 'B' + i, status: i <= 2 ? 'Sold' : 'Active', pairing_id: 'p1' }))];
const pairings = [{ id: 'p1', female_id: 'f', male_id: 'm', intro: '2026-07-01', laid: '2026-10-20', hatched: '2026-12-20', clutch: 8, fertile: 6 },
  { id: 'p2', female_id: 'f2', male_id: 'm', intro: '2026-08-01' }, { id: 'p3', female_id: 'f', male_id: 'm', intro: '2025-07-01', clutch: 4 }];
const x = S.seasonSummary(pairings, animals, '2026–27');
ok(x.pairings === 2 && x.clutches === 1 && x.eggs === 8 && x.fertile === 6 && x.babies === 5, 'counts', x);
ok(x.sold === 2 && x.here === 3 && x.hatchRate === 83, 'sold, here, hatch rate 5/6', x);
ok(x.rows[0].female === 'ER1' && x.rows[0].male === 'ER2', 'names');
ok(JSON.stringify(S.seasonsOf(pairings)) === JSON.stringify(['2026–27', '2025–26']), 'seasons newest first', S.seasonsOf(pairings));
ok(S.seasonSummary(pairings, animals, '2024–25').rows.length === 0, 'empty season');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
