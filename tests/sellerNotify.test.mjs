// seller-notify email text. Compile, then run:
//   npx tsc supabase/functions/seller-notify/message.ts --outDir <dir> --module commonjs --target es2020
//   node tests/sellerNotify.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const M = createRequire(import.meta.url)(path.resolve(process.argv[2], 'message.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const f = M.formEmail({ code: 'ABCDE23456', full_name: ' Jo Buyer ', licence_no: 'WL1', expires: '2027-06-30' }, 'https://clutchly.com.au/');
ok(f.subject === 'Jo Buyer filled in your buyer details form', 'form subject', f.subject);
ok(f.text.includes('(ABCDE-23456)') && f.text.includes('https://clutchly.com.au/app/handover'), 'form text has code and link', f.text);
ok(!f.text.includes('WL1'), 'form email leaves the licence out (it\'s in the app)');
ok(M.formEmail({ code: 'X', full_name: null }, 'https://x').subject === 'Your buyer filled in your buyer details form', 'form without name');
const one = M.requestEmail([{ code: 'C1', batch: null, animal_name: 'ER10', buyer_licence: { full_name: 'Bo' } }], 'https://clutchly.com.au');
ok(one.subject === 'Bo has asked for ER10' && one.text.includes("Overview") && one.text.endsWith('https://clutchly.com.au/app'), 'single request', one);
const rows = Array.from({ length: 8 }, (_, i) => ({ code: 'C' + i, batch: 'BATCH12345', animal_name: 'ER' + i, buyer_licence: { full_name: 'Bo' } }));
const many = M.requestEmail(rows, 'https://clutchly.com.au');
ok(many.subject === 'Bo has asked for 8 animals', 'bulk subject', many.subject);
ok(many.text.includes('ER0, ER1, ER2, ER3, ER4 and 3 more') && many.text.includes('/app/handover?batch=BATCH12345'), 'bulk list and link', many.text);
ok(M.requestEmail(rows.slice(0, 3), 'x').text.includes('3 animals (ER0, ER1, ER2)'), 'short bulk list in full');
const w = M.waitlistEmail({ name: 'Kim', contact: '@kim', species: 'Spotted python', sex: 'Male', wants: 'granite', notes: null }, 'https://clutchly.com.au/');
ok(w.subject === 'Kim joined your waitlist' && w.text.includes('Wants: Male Spotted python, granite') && w.text.includes('Contact: @kim') && w.text.includes('https://clutchly.com.au/app/waitlist') && !w.text.includes('Notes'), 'waitlist email', w);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
