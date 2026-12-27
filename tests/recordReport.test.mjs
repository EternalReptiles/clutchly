// Record report, expenses, waitlist messages and licence reminder (pure parts). Compile, then run:
//   npx tsc lib/recordReport.ts lib/expenses.ts lib/waitlist.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --esModuleInterop --skipLibCheck --resolveJsonModule
//   node tests/recordReport.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const req = createRequire(import.meta.url); const D = process.argv[2]; const Mod = req('module');
const orig = Mod._load; Mod._load = (r, p, m) => /^(react-native|@react-native-async-storage.*)$|\/(supabase|transfers)$/.test(r) ? { supabase: {} } : orig(r, p, m);
const R = req(path.resolve(D, 'lib/recordReport.js')), E = req(path.resolve(D, 'lib/expenses.js')), W = req(path.resolve(D, 'lib/waitlist.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const animals = [{ id: 'f', name: 'ER1', species: 'Carpet python', sex: 'Female', status: 'Active' }, { id: 'm', name: 'ER2', species: 'Carpet python', sex: 'Male', status: 'Active' },
  { id: 'h1', name: 'ER50', species: 'Carpet python', sex: 'Male', status: 'Sold', pairing_id: 'p', mother_id: 'f', father_id: 'm', dob: '2026-12-01' },
  { id: 'h2', name: 'ER51', species: 'Carpet python', sex: 'Female', status: 'Active', pairing_id: 'p', mother_id: 'f', father_id: 'm', dob: '2026-12-01' },
  { id: 'old', name: 'ER9', species: 'Carpet python', sex: 'Female', status: 'Active', pairing_id: 'q', dob: '2025-01-01' },
  { id: 's', name: 'SP1', species: 'Spotted python', sex: 'Male', status: 'Active' }];
const list = [{ key: 'a', day: '2026-12-20', dir: 'Sold', how: 'Buyer PDF', animals: [{ id: 'h1', name: 'ER50', species: 'Carpet python' }], other: ['Jo Buyer', 'Licence WL1'], otherLabel: 'Buyer', price: 400, priceText: null },
  { key: 'b', day: '2026-08-01', dir: 'Bought', how: 'Handover', animals: [{ id: 's', name: 'SP1', species: 'Spotted python' }], other: ['Sam Seller', 'Licence WL9', '1 St'], otherLabel: 'Seller', price: null, priceText: null },
  { key: 'c', day: '2025-08-01', dir: 'Sold', how: 'Handover', animals: [{ id: null, name: 'GONE', species: 'Carpet python' }], other: ['X'], otherLabel: 'Buyer', price: null, priceText: null }];
const x = R.recordReport(list, animals, '2026-07-01', '2027-06-30');
ok(x.moves.length === 4, 'four movements in the year', x.moves);
const cp = x.species.find(s => s.species === 'Carpet python');
ok(cp.hatched === 2 && cp.sold === 1 && cp.bought === 0 && cp.keptNow === 4, 'carpet counts', cp);
ok(x.moves.find(m => m.move === 'Hatched or born' && m.animal === 'ER50').details === 'Parents ER1 × ER2', 'parents');
ok(x.moves.find(m => m.move === 'Bought').person === 'Sam Seller' && x.moves.find(m => m.move === 'Bought').details === 'Licence WL9, 1 St', 'bought from, with licence');
ok(x.species[0].species === 'Carpet python' && x.species[1].species === 'Spotted python', 'species sorted');
const sp = E.spentBetween([{ spent_on: '2026-07-01', amount: 10.1, category: 'Food' }, { spent_on: '2026-09-01', amount: 20.2, category: 'Food' },
  { spent_on: '2026-10-01', amount: 100, category: 'Vet' }, { spent_on: '2026-06-30', amount: 999, category: 'Vet' }], '2026-07-01', '2027-06-30');
ok(sp.total === 130.3 && sp.count === 3 && sp.byCategory[0].category === 'Vet' && sp.byCategory[1].total === 30.3, 'expenses in the year by category', sp);
ok(W.contactKind('jo@example.com').kind === 'email' && W.contactKind('Ph 0400 111 222').to === '0400111222' && W.contactKind('0400 111 222').kind === 'sms'
  && W.contactKind('@jo_reptiles').kind === 'other' && W.contactKind(null).kind === 'other', 'contact kinds');
const t = W.offerText({ name: 'Jo Keen', species: 'Carpet python', sex: 'Female', wants: 'jaguar' }, [{ name: 'ER51', sex: 'Female', species: 'Carpet python', morph: 'Jaguar' }]);
ok(t === "Hi Jo, you're on my waitlist for female Carpet python · jaguar. I've got a female Jaguar Carpet python (ER51) that matches. Are you still interested?", 'offer text', t);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
