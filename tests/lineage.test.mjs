// Family tree (lib/lineage.ts). Compile, then run:
//   npx tsc lib/lineage.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --skipLibCheck && node tests/lineage.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const L = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/lineage.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const A = (id, mother_id = null, father_id = null, pairing_id = null) => ({ id, name: id, mother_id, father_id, pairing_id });
const all = [A('GM'), A('GF'), A('MUM', 'GM', 'GF'), A('DAD'), A('K10', 'MUM', 'DAD', 'p1'), A('K2', 'MUM', 'DAD', 'p1'), A('K3', 'MUM', 'DAD'), A('HALF', 'MUM', 'OTHER'), A('GK', 'K2')];
const t = L.pedigree(all, all[4]);
ok(t.mother?.id === 'MUM' && t.father?.id === 'DAD' && t.mm?.id === 'GM' && t.mf?.id === 'GF' && !t.fm && !t.ff, 'parents and grandparents');
ok(L.siblings(all, all[4]).map(x => x.id).join() === 'K2,K3', 'clutchmates: same pairing or same two parents, number order; not half-siblings', L.siblings(all, all[4]).map(x => x.id));
ok(L.offspringOf(all, 'MUM').map(x => x.id).join() === 'HALF,K2,K3,K10', 'offspring', L.offspringOf(all, 'MUM').map(x => x.id));
ok(L.grandparentsText(t) === "Mother's side: GM × GF", 'grandparents text, one side', L.grandparentsText(t));
ok(L.grandparentsText(L.pedigree(all, all[8])) === "Mother's side: MUM × DAD", 'grandchild', L.grandparentsText(L.pedigree(all, all[8])));
ok(L.grandparentsText(L.pedigree(all, A('X', 'nobody'))) === '' && !L.pedigree(all, A('X', 'nobody')).mother, 'unknown parents: nothing');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
