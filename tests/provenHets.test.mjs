// Unit tests for lib/provenHets.ts. Run: npx tsc lib/provenHets.ts --outDir <dir> --rootDir . --module commonjs --target es2020 && node tests/provenHets.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const P = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/provenHets.js'));
let fails = 0; const ok = (c, m, g) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(g))); if (!c) fails++; };
const G = (key, name, inheritance, species = 'Carpet') => [key, { key, name, inheritance, species }];
const lib = { genes: new Map([G('alb', 'Albino', 'recessive'), G('alb2', 'Albino', 'recessive', 'Olive'), G('car', 'Caramel', 'incomplete_dominant')]), combos: [] };
const R = (animal_id, gene_key, state, het_pct = null, id = animal_id + gene_key) => ({ id, animal_id, gene_key, state, het_pct });
const clutch = ['k1', 'k2', 'k3'];
// Mum possible het (50%), dad het; k1 visual; k2 25% possible het; k3 nothing.
let rows = [R('mum', 'alb', 'possible_het', 50), R('dad', 'alb', 'het'), R('k1', 'alb', 'visual'), R('k2', 'alb', 'possible_het', 25), R('k1', 'car', 'visual')];
let c = P.provenHets(lib, 'k1', 'mum', 'dad', clutch, rows);
ok(c.length === 3 && c[0].animal_id === 'mum' && c[0].state === 'het' && c[0].row.id === 'mumalb', 'possible-het mother proven het; het father unchanged', c);
ok(c.some(x => x.animal_id === 'k2' && x.state === 'possible_het' && x.het_pct === 67 && x.row) && c.some(x => x.animal_id === 'k3' && x.het_pct === 67 && !x.row), 'clutchmates to 67% possible het', c);
ok(!c.some(x => x.gene_key === 'car'), 'dominant genes ignored');
// Nothing recorded on the father; Olive Albino key counts as the same gene.
c = P.provenHets(lib, 'k1', 'mum', 'dad', [], [R('mum', 'alb2', 'het'), R('k1', 'alb', 'visual')]);
ok(c.length === 1 && c[0].animal_id === 'dad' && c[0].gene_key === 'alb' && !c[0].row, 'unrecorded parent gets het; same gene by name', c);
// Already proven: nothing to suggest.
ok(P.provenHets(lib, 'k1', 'mum', 'dad', clutch, [R('mum', 'alb', 'het'), R('dad', 'alb', 'het'), R('k1', 'alb', 'visual')]).length === 0, 'already het: nothing');
ok(P.provenHets(lib, 'k1', null, 'dad', clutch, rows).length === 0, 'a parent unknown: nothing');
// Visual × het: clutchmates are het for sure.
c = P.provenHets(lib, 'k1', 'mum', 'dad', ['k1', 'k2'], [R('mum', 'alb', 'visual'), R('k1', 'alb', 'visual')]);
ok(c.length === 2 && c[1].animal_id === 'k2' && c[1].state === 'het' && c[1].het_pct === null, 'visual mother: clutchmates het', c);
process.exit(fails ? 1 : 0);
