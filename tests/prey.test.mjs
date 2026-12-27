// Prey size guide (lib/prey.ts). Compile, then run:
//   npx tsc lib/prey.ts --outDir <dir> --rootDir . --module commonjs --target es2020 --skipLibCheck --resolveJsonModule && node tests/prey.test.mjs <dir>
import { createRequire } from 'module'; import path from 'path';
const P = createRequire(import.meta.url)(path.resolve(process.argv[2], 'lib/prey.js'));
let fails = 0; const ok = (c, m, got) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  got ' + JSON.stringify(got))); if (!c) fails++; };
const names = g => P.preyFor(g).fits.map(f => f.name).join();
ok(P.preyFor(300).lo === 30 && P.preyFor(300).hi === 45 && names(300) === 'Large mouse,Weaner rat', '300 g snake: 30-45 g, large mouse or weaner rat', P.preyFor(300));
ok(names(30) === 'Fuzzy mouse', '30 g hatchling: fuzzy mouse', names(30));
ok(names(1200) === 'Medium rat', '1.2 kg: medium rat', names(1200));
ok(names(5000) === 'Jumbo rat', 'very big: nearest is jumbo rat', names(5000));
ok(P.preyOf('2 x Medium rats')?.name === 'Medium rat' && P.preyOf('rat weaner')?.name === 'Weaner rat' && P.preyOf('mice')?.name === 'Adult mouse'
  && P.preyOf('pinkie')?.name === 'Pinkie mouse' && P.preyOf('large mouse')?.name === 'Large mouse' && P.preyOf('quail') === null && P.preyOf('') === null, 'reads the size from a food entry');
ok(P.sizeUp(P.preyOf('hopper'), 300) && !P.sizeUp(P.preyOf('weaner rat'), 300) && !P.sizeUp(null, 300), 'size up when last food is too small');
ok(P.isSnake('Carpet') && P.isSnake('Spotted python') && !P.isSnake('Bearded dragon') && !P.isSnake('Blue-tongue skink'), 'snakes only');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
