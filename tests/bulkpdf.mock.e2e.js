// Hand over several › PDF, against a fake Supabase (every request to the project is answered here), so it runs
// without an account or a connection. Serve the web build on :8099 (see README), then:
//   node tests/bulkpdf.mock.e2e.js <screenshot-dir>
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const data = {
  animals: [A('a1', 'ER101'), A('a2', 'ER102', { sex: 'Male' }), A('a3', 'ER103'), A('a4', 'ER104', { species: 'Spotted python' })],
  events: Array.from({ length: 30 }, (_, i) => ({ id: 'e' + i, user_id: UID, animal_id: i % 2 ? 'a1' : 'a2', kind: 'feed', ok: i % 7 !== 3, food: 'Rat', on_date: `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + i % 27).padStart(2, '0')}`, updated_at: now, synced_at: now, created_at: now })),
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU', acceptDownloads: true });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  const { writes } = await mockSupabase(ctx, data);
  let fails = 0; const step = async (n, fn) => { try { await fn(); console.log('PASS ' + n); } catch (e) { fails++; console.log('FAIL ' + n + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/bp-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = (t, o) => pg.getByText(t, o).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('Animals › Hand over › PDF mode', async () => {
    await pg.getByRole('tab', { name: 'Animals' }).click(); await B('Hand over').click();
    await T("PDF (buyer doesn't)").click(); await T('ER104').waitFor();
    await pg.screenshot({ path: `${SP}/bp-1-pick.png` });
  });
  await step('pick three, fill buyer, make PDF', async () => {
    for (const n of ['ER101', 'ER102', 'ER103']) await pg.getByRole('checkbox', { name: n }).and(live).first().click();
    await L("Buyer's name").fill('Jo Buyer'); await L('Price (optional)').fill('$900 for all 3');
    const dl = pg.waitForEvent('download', { timeout: 20000 }); await B('Make PDF for 3 animals').click(); const d = await dl;
    if (d.suggestedFilename() !== 'Records for 3 animals.pdf') throw new Error('name ' + d.suggestedFilename());
    await d.saveAs(`${SP}/bulk.pdf`); const txt = fs.readFileSync(`${SP}/bulk.pdf`, 'latin1');
    const pages = (txt.match(/\/Type \/Page\b/g) || []).length; if (pages !== 3) throw new Error('pages ' + pages);
    await T('PDF made').waitFor({ timeout: 5000 }).catch(() => {});
  });
  const soldWrites = () => writes.filter(w => w.table === 'animals' && /"status":"Sold"/.test(w.body ?? '')).length;
  await step('not marked Sold unless asked (box starts unticked)', async () => {
    await pg.waitForTimeout(1500); if (soldWrites()) throw new Error('marked Sold without the box ticked');
    if (!logs.some(l => /^DIALOG: PDF made/.test(l))) throw new Error('no confirmation');
  });
  await step('ticking Mark them Sold marks them Sold', async () => {
    await pg.getByRole('checkbox', { name: 'Mark them Sold' }).and(live).first().click();
    const dl = pg.waitForEvent('download', { timeout: 20000 }); await B('Make PDF for 3 animals').click(); await dl;
    for (let i = 0; i < 20 && !soldWrites(); i++) await pg.waitForTimeout(250);
    if (soldWrites() < 1) throw new Error('no Sold update sent: ' + writes.length);
  });
  await step('single animal page: buyer record still works', async () => {
    await pg.goto('http://localhost:8099/animal/a4', { waitUntil: 'networkidle' }); await B('Make buyer record').click();
    const dl = pg.waitForEvent('download', { timeout: 20000 }); await B('Make PDF').click(); const d = await dl;
    if (d.suggestedFilename() !== 'ER104 record.pdf') throw new Error('name ' + d.suggestedFilename());
  });
  console.log(logs.filter(l => !/^DIALOG: PDF made/.test(l)).join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
