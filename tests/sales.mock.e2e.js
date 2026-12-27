// Sale prices against a fake Supabase: a buyer PDF with Mark them Sold is saved to Sales and purchases with its price;
// a handover gets a price there; totals add up; the CSVs download.   node tests/sales.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2]; const { mockSupabase, A, UID } = require('./mockSupabase.cjs');
const data = { animals: [A('a1', 'ER101'), A('a2', 'ER102', { sex: 'Male' }), A('a3', 'ER103'), A('a4', 'ER104', { status: 'Sold' })], events: [] };
const sales = []; let n = 0;
const transfers = [{ code: 'HAND012345', animal_id: 'a9', new_animal_id: null, seller_id: UID, accepted_by: 'u2', requested_by: 'u2', animal_name: 'ER099', species: 'Carpet python',
  created_at: '2026-12-01T00:00:00Z', expires_at: '2027-01-01T00:00:00Z', accepted_at: '2026-12-10T02:00:00Z', seller_licence: { full_name: 'Sam Seller', licence_no: 'WL123' },
  buyer_licence: { full_name: 'Bo Buyer', licence_no: 'WL777', address: '7 Rd' }, from_name: null, include_notes: false, share_seller_licence: true, batch: null }];
const handle = async (path, m, u, body) => {
  if (path.endsWith('/transfers') && m === 'GET') return transfers;
  if (path.endsWith('/sales')) {
    if (m === 'GET') return sales;
    if (m === 'POST') { const b = JSON.parse(body); const row = { id: 's' + (++n), ref: null, buyer: null, price: null, price_text: null, ...b };
      const i = row.ref ? sales.findIndex(x => x.ref === row.ref) : -1; if (i >= 0) sales[i] = { ...sales[i], ...b }; else sales.push(row); return []; }
    if (m === 'PATCH') { const id = u.searchParams.get('id').replace('eq.', ''); Object.assign(sales.find(x => x.id === id), JSON.parse(body)); return null; }
  }
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU', acceptDownloads: true });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  await mockSupabase(ctx, data, { handle });
  let fails = 0; const step = async (nm, fn) => { try { await fn(); console.log('PASS ' + nm); } catch (e) { fails++; console.log('FAIL ' + nm + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/sa-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('bulk PDF with Mark them Sold saves the sale with its price', async () => {
    await pg.getByRole('tab', { name: 'Animals' }).click(); await B('Hand over').click(); await T("PDF (buyer doesn't)").click();
    for (const x of ['ER101', 'ER102']) await pg.getByRole('checkbox', { name: x }).and(live).first().click();
    await L("Buyer's name").fill('Jo Buyer'); await L('Price (optional)').fill('$1,200 for both');
    await pg.getByRole('checkbox', { name: /Mark them Sold/ }).and(live).first().click();
    const dl = pg.waitForEvent('download', { timeout: 20000 }); await B('Make PDF for 2 animals').click(); await dl;
    for (let i = 0; i < 20 && !sales.length; i++) await pg.waitForTimeout(250);
    const s = sales[0]; if (!s || s.kind !== 'pdf' || s.price !== 1200 || s.price_text !== '$1,200 for both' || s.animals.length !== 2 || s.buyer.name !== 'Jo Buyer') throw new Error(JSON.stringify(sales));
  });
  await step('Sales and purchases lists both, with totals', async () => {
    await pg.goto('http://localhost:8099/records', { waitUntil: 'networkidle' }); await T('ER101, ER102').waitFor({ timeout: 10000 }); await T('ER099').waitFor();
    await T(/Sold 3 animals · \$1,200 \(1 without a price\)/).waitFor();
    await pg.screenshot({ path: `${SP}/sa-1-records.png`, fullPage: true });
  });
  await step('add a price to the handover', async () => {
    const card = pg.locator('div').filter({ hasText: /^.*ER099/ }).and(live);
    await pg.getByRole('button', { name: 'Add price' }).and(live).last().click(); await L('Price').fill('450'); await B('Save price').click();
    await T(/Sold 3 animals · \$1,650$/).waitFor({ timeout: 10000 });
    const h = sales.find(x => x.kind === 'handover'); if (!h || h.ref !== 'HAND012345' || h.price !== 450) throw new Error(JSON.stringify(sales));
    await pg.screenshot({ path: `${SP}/sa-2-priced.png`, fullPage: true });
  });
  await step('an animal marked Sold earlier can be added by hand', async () => {
    await T('Sold, not in your records yet (1)').waitFor(); await B('Add sale').click();
    await L('Buyer (optional)').fill('Old Buyer'); await L('Price (optional)').fill('300'); await B('Add to records').click();
    await T(/added by hand/).waitFor({ timeout: 10000 }); await T(/Sold 4 animals · \$1,950$/).waitFor();
    if (await pg.getByText(/not in your records yet/).count()) throw new Error('still listed as missing');
    const m = sales.find(x => x.kind === 'manual'); if (!m || m.price !== 300 || m.animals[0].name !== 'ER104' || m.buyer.name !== 'Old Buyer') throw new Error(JSON.stringify(sales));
  });
  await step('sales CSV downloads with prices', async () => {
    const dl = pg.waitForEvent('download', { timeout: 10000 }); await B('Download CSV (Excel)').click(); const d = await dl;
    const txt = fs.readFileSync(await d.path(), 'utf8'); const rows = txt.trim().split('\r\n');
    if (rows.length !== 4 || !/"Price \(\$\)"/.test(rows[0]) || !rows.some(r => r.includes('"ER101; ER102"') && r.includes('"1200"')) || !rows.some(r => r.includes('"ER099"') && r.includes('"450"'))) throw new Error(txt);
  });
  await step('animals CSV downloads from Account', async () => {
    await pg.goto('http://localhost:8099/account', { waitUntil: 'networkidle' });
    const dl = pg.waitForEvent('download', { timeout: 10000 }); await B('Download animals (CSV)').click(); const d = await dl;
    const txt = fs.readFileSync(await d.path(), 'utf8'); if (txt.trim().split('\r\n').length !== 5 || !txt.includes('"ER103"')) throw new Error(txt);
    await B('Email me when a buyer responds').or(pg.getByLabel('Email me when a buyer responds')).first().waitFor();
  });
  console.log(logs.filter(l => !/^DIALOG: PDF made/.test(l)).join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
