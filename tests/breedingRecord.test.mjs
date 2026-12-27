// Unit tests for lib/breedingRecord.ts. Run: npx tsc lib/breedingRecord.ts --outDir <dir> --rootDir . --module commonjs --target es2020 && node tests/breedingRecord.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const B = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/breedingRecord.js'));
let fails = 0; const ok = (c, m, g) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(g))); if (!c) fails++; };
const animals = [{ id: 'f', name: 'MUM' }, { id: 'm1', name: 'DAD1' }, { id: 'm2', name: 'DAD2' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ id: 'k' + i, name: 'K' + i, pairing_id: 'p1' })), ...[1, 2, 3, 4].map(i => ({ id: 'j' + i, name: 'J' + i, pairing_id: 'p2' }))];
const pairings = [{ id: 'p1', female_id: 'f', male_id: 'm1', laid: '2025-11-01', hatched: '2026-01-05', clutch: 12, fertile: 10 },
  { id: 'p2', female_id: 'f', male_id: 'm2', laid: '2026-11-20', clutch: 8, fertile: 4, hatched: '2027-01-20' },
  { id: 'p3', female_id: 'x', male_id: 'm1', intro: '2026-08-01' }];
const b = B.breedingRecord('f', pairings, animals);
ok(b.rows.length === 2 && b.rows[0].mate === 'DAD2' && b.rows[1].babies === 8, 'newest first, mate and babies', b.rows);
ok(b.eggs === 20 && b.fertile === 14 && b.fertileRate === 70 && b.avgClutch === 10, 'totals and fertile rate', b);
ok(b.hatchRate === 86 && b.gapDays === 384, 'hatch rate and gap between clutches', [b.hatchRate, b.gapDays]);
const m = B.breedingRecord('m1', pairings, animals);
ok(m.rows.length === 2 && m.rows.some(r => r.mate === '?') && m.rows[0].year === '2026', 'male: both pairings, unknown mate shown as ?', m.rows);
ok(B.breedingRecord('k1', pairings, animals) === null, 'never paired: nothing');
process.exit(fails ? 1 : 0);
