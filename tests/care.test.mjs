// Treatment courses, cleaning due dates and food stock matching (pure parts). Compile, then run:
//   npx tsc lib/health.ts lib/cleaning.ts lib/food.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --esModuleInterop --skipLibCheck --resolveJsonModule
//   node tests/care.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const req = createRequire(import.meta.url); const D = process.argv[2]; const Mod = req('module');
const orig = Mod._load; Mod._load = (r, p, m) => /^(react-native|@react-native-async-storage.*)$|\/supabase$/.test(r) ? { supabase: {} } : orig(r, p, m);
const H = req(path.resolve(D, 'lib/health.js')), Cl = req(path.resolve(D, 'lib/cleaning.js')), F = req(path.resolve(D, 'lib/food.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
ok(H.nextDue('2026-12-01', 7, 2) === '2026-12-08' && H.nextDue('2026-12-01', 7, 0) === null && H.nextDue('2026-12-01', 7, null) === '2026-12-08' && H.nextDue('2026-12-01', null, null) === null, 'next dose dates');
const h = (id, animal, title, on, due, at = on) => ({ id, animal_id: animal, title, on_date: on, due_on: due, created_at: at + 'T00:00:00Z' });
const list = [h('1', 'a', 'Mite spray', '2026-12-01', '2026-12-08'), h('2', 'a', 'mite spray ', '2026-12-08', '2026-12-15'),
  h('3', 'b', 'Wormer', '2026-12-20', '2026-12-27'), h('4', 'c', 'Vet', '2026-12-01', null), h('5', 'gone', 'X', '2026-12-01', '2026-12-02')];
const due = H.dueDoses(list, '2026-12-27', new Set(['a', 'b', 'c']));
ok(due.map(x => x.id).join() === '2,3', 'latest dose of each course, due by today, owned animals only', due.map(x => x.id));
ok(H.courseText({ every_days: 7, doses_left: 1 }) === 'every 7 days, 1 more dose' && H.courseText({ every_days: null }) === '', 'course text');
const animals = [{ id: 'a', name: 'A1', species: 'Carpet python', status: 'Active' }, { id: 'b', name: 'B1', species: 'Carpet python', status: 'Active', clean_every: 7 },
  { id: 'c', name: 'C1', species: 'Spotted python', status: 'Active' }, { id: 'd', name: 'D1', species: 'Carpet python', status: 'Died' }];
const seasons = [{ species: 'Carpet python', clean_every: 30 }];
const ev = [{ animal_id: 'a', kind: 'clean', on_date: '2026-12-20' }, { animal_id: 'b', kind: 'clean', on_date: '2026-12-01' }, { animal_id: 'a', kind: 'feed', on_date: '2026-12-26' }];
const c = Cl.cleans(animals, ev, seasons, '2026-12-27');
ok(c.length === 2 && c[0].animal.id === 'b' && c[0].isDue && c[0].every === 7 && c[1].animal.id === 'a' && !c[1].isDue && c[1].due === '2027-01-19', 'own interval beats species; not-due later; no schedule and died left out', c.map(x => [x.animal.id, x.due, x.isDue]));
ok(Cl.cleans([{ id: 'n', name: 'N', species: 'Carpet python', status: 'Active' }], [], seasons, '2026-12-27')[0].isDue, 'never cleaned: due now');
ok(F.isLow({ count: 3, low_at: 3 }) && !F.isLow({ count: 4, low_at: 3 }) && !F.isLow({ count: 0, low_at: 0 }), 'low stock');
ok(F.stockFor([{ item: 'Medium rat' }], ' medium RAT ')?.item === 'Medium rat' && !F.stockFor([{ item: 'Medium rat' }], ''), 'food matches its stock item');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
