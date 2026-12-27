// Animals list search, filters and sort. Compile, then run:
//   npx tsc lib/animalFilter.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --resolveJsonModule --esModuleInterop --skipLibCheck
//   node tests/animalFilter.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const F = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/animalFilter.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const t = '2026-12-22';
const A = (id, name, species, sex, last_feed, x = {}) => ({ id, name, species, sex, status: 'Active', last_feed, ...x });
const rows = [A('1', 'ER10', 'Jungle carpet python', 'Female', '2026-12-20', { dob: '2024-01-01', created_at: '2026-01-01' }),
  A('2', 'ER2', 'Coastal carpet python', 'Male', '2026-11-01', { dob: '2025-02-01', created_at: '2026-03-01' }),
  A('3', 'ER3', 'Spotted python', 'Female', null, { dob: '2026-01-05', created_at: '2026-02-01' }),
  A('4', 'ER4', 'Jungle carpet python', 'Unknown', '2026-10-01', { status: 'Sold' })];
const morphs = { 1: 'Jaguar het Albino', 2: 'Albino' };
const run = x => F.filterAnimals(rows, { ...F.DEFAULT_FILTER, ...x }, morphs, t).map(a => a.name).join();
ok(run({}) === 'ER2,ER3,ER10', 'default: owned only (sold left out), by ID with numbers in order', run({}));
ok(run({ status: 'All' }) === 'ER2,ER3,ER4,ER10', 'All includes sold', run({ status: 'All' }));
ok(F.upgradeFilter({ status: 'Any', sex: 'Male' }).status === 'Owned', 'old saved "Any" becomes owned only');
ok(run({ q: 'jaguar' }) === 'ER10', 'search by gene');
ok(run({ q: 'het albino' }) === 'ER10' && run({ q: 'albino' }) === 'ER2,ER10', 'search by several words', run({ q: 'albino' }));
ok(run({ q: 'JUNGLE', status: 'All' }) === 'ER4,ER10', 'search by species, any case');
ok(run({ sex: 'Female' }) === 'ER3,ER10', 'sex');
ok(run({ species: 'Jungle carpet python', status: 'Owned' }) === 'ER10', 'species + owned');
ok(run({ status: 'Sold' }) === 'ER4', 'sold only');
ok(run({ notFed: 30 }) === 'ER2,ER3', 'not fed 30+ days (never fed counts; sold left out)', run({ notFed: 30 }));
ok(run({ notFed: 60 }) === 'ER3', 'not fed 60+ days');
ok(run({ sort: 'Longest unfed', status: 'All' }) === 'ER3,ER4,ER2,ER10', 'longest unfed first, never fed at the top', run({ sort: 'Longest unfed' }));
ok(run({ sort: 'Species', status: 'All' }) === 'ER2,ER4,ER10,ER3', 'by species then ID', run({ sort: 'Species' }));
ok(run({ sort: 'Youngest', status: 'All' }) === 'ER3,ER2,ER10,ER4', 'youngest first', run({ sort: 'Youngest' }));
ok(run({ sort: 'Newest added', status: 'All' }) === 'ER2,ER3,ER10,ER4', 'newest added first', run({ sort: 'Newest added' }));
ok(F.activeFilters({ ...F.DEFAULT_FILTER, sex: 'Male', notFed: 14, q: 'x', sort: 'Species' }) === 2, 'active filter count');
ok(F.activeFilters({ ...F.DEFAULT_FILTER, status: 'Sold' }) === 1, 'showing sold counts as a filter');
{ const rows = [{ id: '1', name: 'A', species: 'Carpet python', sex: 'Female', status: 'Active' }, { id: '2', name: 'B', species: 'Carpet python', sex: 'Female', status: 'Died' },
    { id: '3', name: 'C', species: 'Carpet python', sex: 'Female', status: 'Escaped' }, { id: '4', name: 'D', species: 'Carpet python', sex: 'Female', status: 'Sold' }];
  const ids = st => F.filterAnimals(rows, { ...F.DEFAULT_FILTER, status: st }, {}, '2026-12-27').map(a => a.id).join('');
  ok(ids(F.OWNED) === '1' && ids(F.LOST_F) === '23' && ids('Sold') === '4' && ids(F.ALL) === '1234', 'owned, died or escaped, sold, all'); }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
