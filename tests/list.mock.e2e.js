// Animals list sort and filter, and a note with a quick log entry, against the fake Supabase (tests/mockSupabase.cjs).
// Serve the web build on :8099 (see README), then: node tests/list.mock.e2e.js <screenshot-dir>
const { chromium } = require('playwright');
const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const SP = process.argv[2];
const iso = k => { const d = new Date(); d.setDate(d.getDate() - k); return d.toISOString().slice(0, 10); };
const ev = (id, animal_id, k) => ({ id, user_id: UID, animal_id, kind: 'feed', ok: true, food: 'Rat', on_date: iso(k), updated_at: now, synced_at: now, created_at: now });
const data = {
  animals: [A('a1', 'ER10', { species: 'Jungle carpet python' }), A('a2', 'ER2', { species: 'Coastal carpet python', sex: 'Male' }),
    A('a3', 'ER3', { species: 'Spotted python' }), A('a4', 'ER4', { species: 'Jungle carpet python', status: 'Sold' })],
  events: [ev('e1', 'a1', 2), ev('e2', 'a2', 40), ev('e3', 'a4', 90)],
  gene_library: [{ id: 'carpet-jaguar', species: 'Carpet', name: 'Jaguar', inheritance: 'dominant', sort: 1 }],
  animal_genes: [{ id: 'g1', user_id: UID, animal_id: 'a1', gene_key: 'carpet-jaguar', state: 'visual', updated_at: now, synced_at: now, created_at: now }],
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  const { writes } = await mockSupabase(ctx, data);
  let fails = 0; const step = async (n, fn) => { try { await fn(); console.log('PASS ' + n); } catch (e) { fails++; console.log('FAIL ' + n + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/ls-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = (t, o) => pg.getByText(t, o).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  // The animal names in the list, top to bottom.
  const names = () => pg.locator('[data-testid], div').and(live).evaluateAll(() => [...document.querySelectorAll('div')].filter(d => !d.closest('[inert]') && /^ER\d+$/.test(d.textContent) && d.children.length === 0 && d.offsetParent).map(d => d.textContent));
  const list = async () => [...new Set(await names())].join();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake), open Animals', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click();
    await T('Feeds due now').waitFor({ timeout: 15000 }); await pg.getByRole('tab', { name: 'Animals' }).click(); await T('ER10', { exact: true }).waitFor(); });
  await step('default: owned only, by ID; sold behind a button', async () => { const x = await list(); if (x !== 'ER2,ER3,ER10') throw new Error(x);
    if (await pg.getByRole('button', { name: 'Sold animals (1)', exact: true }).and(live).count() !== 2) throw new Error('want the Sold button at the top and the bottom');
    await B('Sold animals (1)').click(); await T('Showing sold animals').waitFor(); const y = await list(); if (y !== 'ER4') throw new Error('sold view ' + y);
    await pg.screenshot({ path: `${SP}/ls-sold.png` }); await B('Back to my animals').click(); await T('ER10', { exact: true }).waitFor();
    if (await list() !== 'ER2,ER3,ER10') throw new Error('back ' + await list()); });
  await step('search by gene', async () => { await pg.getByPlaceholder('Search ID, species or genes').and(live).first().fill('jaguar');
    await pg.waitForTimeout(300); const x = await list(); if (x !== 'ER10') throw new Error(x);
    const box = pg.getByPlaceholder('Search ID, species or genes').and(live).first(); await box.click(); await box.press('Control+A'); await box.press('Backspace'); await T('ER2', { exact: true }).waitFor(); });
  await step('filters: owned, not fed 30+ days', async () => {
    await B('Sort & filter').click(); await T('30+ days', { exact: true }).click(); await pg.waitForTimeout(300);
    const x = await list(); if (x !== 'ER2,ER3') throw new Error(x); await T('Showing 2 of 4').waitFor();
    await pg.screenshot({ path: `${SP}/ls-filter.png` });
  });
  await step('filters remembered after reload', async () => {
    await pg.reload({ waitUntil: 'networkidle' }); await pg.getByRole('tab', { name: 'Animals' }).click(); await B('Sort & filter (1)').waitFor({ timeout: 10000 });
    const x = await list(); if (x !== 'ER2,ER3') throw new Error(x);
  });
  await step('clear, sort longest unfed', async () => {
    await B('Sort & filter (1)').click(); await B('Clear filters').click(); await T('Longest unfed', { exact: true }).click(); await pg.waitForTimeout(300);
    const x = await list(); if (x !== 'ER3,ER2,ER10') throw new Error(x); await B('Done').click(); await T('Sort', { exact: true }).waitFor({ state: 'hidden' });
  });
  await step('log a feed with a note', async () => {
    await T('ER10', { exact: true }).click(); await L('Note (optional, saved with the next entry)').fill('took it fast');
    await B('Fed').click(); await T(/· took it fast$/).waitFor();
    if (await L('Note (optional, saved with the next entry)').inputValue() !== '') throw new Error('note not cleared');
    await pg.waitForTimeout(1500);
    if (!writes.some(w => w.table === 'events' && /"note":"took it fast"/.test(w.body ?? ''))) throw new Error('note not sent: ' + JSON.stringify(writes.map(w => w.table)));
    await B('Shed').click(); await pg.waitForTimeout(1500);
    if (writes.some(w => w.table === 'events' && /"kind":"shed"/.test(w.body ?? '') && /took it fast/.test(w.body))) throw new Error('note reused on next entry');
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
