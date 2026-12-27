// Photo history captions (lib/photoHistory.ts). Compile, then run:
//   npx tsc lib/photoHistory.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --skipLibCheck --resolveJsonModule && node tests/photoHistory.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const H = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/photoHistory.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
ok(H.ageText('2026-12-20', '2026-12-27') === '7 days old' && H.ageText('2026-12-01', '2026-12-27') === '3 weeks old', 'days and weeks');
ok(H.ageText('2026-03-10', '2026-12-27') === '9 months old' && H.ageText('2024-09-30', '2026-12-27') === '2 years 2 months old' && H.ageText('2025-12-27', '2026-12-27') === '1 year old', 'months and years', [H.ageText('2026-03-10', '2026-12-27'), H.ageText('2024-09-30', '2026-12-27'), H.ageText('2025-12-27', '2026-12-27')]);
ok(H.ageText(null, '2026-12-27') === '' && H.ageText('2027-01-01', '2026-12-27') === '', 'no hatch date, or before it');
const w = [{ date: '2026-10-01', grams: 50 }, { date: '2026-12-20', grams: 80 }, { date: '2026-12-30', grams: 85 }];
ok(H.weightNear(w, '2026-12-27')?.grams === 85 && H.weightNear(w, '2026-11-15') === null, 'closest weight within 30 days');
const c = H.photoCaption('2026-12-27', '2026-12-01', w);
ok(c.includes('3 weeks old') && c.includes('85 g (weighed'), 'caption', c);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
