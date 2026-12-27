// Calendar (lib/calendar.ts). Compile, then run:
//   npx tsc lib/calendar.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --skipLibCheck --resolveJsonModule && node tests/calendar.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const K = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/calendar.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const t = '2026-12-27';
const A = (id, x = {}) => ({ id, name: id, species: 'Carpet', sex: 'Female', status: 'Active', last_feed: null, ...x });
const animals = [A('F1', { last_feed: '2026-12-20' }), A('F2', { last_feed: '2026-12-25' }), A('M1', { sex: 'Male', last_feed: '2026-12-27' }),
  A('OLD', { last_feed: '2026-12-01' }), A('GONE', { status: 'Sold', last_feed: '2020-01-01' }), A('C1', { clean_every: 7, last_feed: '2026-12-27' })];
const events = [{ animal_id: 'C1', kind: 'clean', on_date: '2026-12-25' }];
const seasons = [{ species: 'Carpet', female_every: 7, male_every: 21, pair_start: '01-15' }];
const pairings = [{ id: 'p1', female_id: 'F2', male_id: 'M1', laid: '2026-12-01', locks: [] }];
const doses = [{ id: 'h1', animal_id: 'F1', title: 'Wormer', on_date: '2026-12-20', created_at: '2026-12-20T00:00:00Z', due_on: '2026-12-27' },
  { id: 'h2', animal_id: 'GONE', title: 'X', on_date: '2026-12-20', created_at: '2026-12-20T00:00:00Z', due_on: '2026-12-21' }];
const cal = K.calendar(animals, events, pairings, seasons, t, 60, doses);
const on = d => (cal.find(x => x.date === d)?.items ?? []).map(i => i.kind + ':' + i.text + (i.since ? '@' + i.since : ''));
ok(on(t).join('|') === 'dose:Wormer · F1|feed:Feed 2: F1, OLD', 'today: dose first, feeds due incl. overdue', on(t));
ok(on(t).every(x => !x.includes('GONE')), 'sold animals left out');
ok(on('2027-01-01').includes('feed:Feed 1: F2') && on('2027-01-01').includes('clean:Clean 1: C1'), 'next feed and next clean on their days', on('2027-01-01'));
ok(on('2027-01-15').includes('season:Pairing season starts · Carpet'), 'pairing season start');
ok(cal.some(d => d.items.some(i => i.kind === 'hatch' && i.text === 'Hatch expected · F2 × M1')), 'estimated hatch for a laid clutch');
ok(cal.every(d => d.date >= t && d.date <= '2027-02-24'), 'within the 60 days');
ok(K.nextYearly('02-29', '2027-01-01') === '2027-02-28' && K.nextYearly('12-27', t) === t, 'yearly dates');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
