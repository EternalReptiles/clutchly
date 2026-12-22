// Hand over several › PDF, against a fake Supabase (every request to the project is answered here), so it runs
// without an account or a connection. Serve the web build on :8099 (see README), then:
//   node tests/bulkpdf.mock.e2e.js <screenshot-dir>
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2]; const UID = '00000000-0000-4000-8000-00000000000a';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'mock@example.com', user_metadata: { onboarded: true }, app_metadata: {} };
const now = new Date().toISOString();
const A = (id, name, extra = {}) => ({ id, user_id: UID, name, species: 'Carpet python', sex: 'Female', status: 'Active', dob: '2025-01-10', notes: 'Calm', updated_at: now, synced_at: now, created_at: now, ...extra });
const data = {
  animals: [A('a1', 'ER101'), A('a2', 'ER102', { sex: 'Male' }), A('a3', 'ER103'), A('a4', 'ER104', { species: 'Spotted python' })],
  events: Array.from({ length: 30 }, (_, i) => ({ id: 'e' + i, user_id: UID, animal_id: i % 2 ? 'a1' : 'a2', kind: 'feed', ok: i % 7 !== 3, food: 'Rat', on_date: `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + i % 27).padStart(2, '0')}`, updated_at: now, synced_at: now, created_at: now })),
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU', acceptDownloads: true });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  const patches = [];
  await ctx.route(/supabase\.co\//, async route => {
    const u = new URL(route.request().url()), m = route.request().method();
    const J = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return J({});
    if (u.pathname.startsWith('/auth/v1/token')) return J({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user });
    if (u.pathname.startsWith('/auth/v1/user')) return J(user);
    if (u.pathname.startsWith('/auth/v1/')) return J({});
    const t = u.pathname.replace('/rest/v1/', '');
    if (m !== 'GET') { if (t === 'animals') patches.push(route.request().postData()); return J(m === 'POST' ? [] : null, m === 'POST' ? 201 : 204); }
    const single = (route.request().headers()['accept'] || '').includes('vnd.pgrst.object');
    const lic = { full_name: 'Sam Seller', licence_no: 'WL123', address: '1 Example St' };
    if (t === 'licences') return J(single ? lic : [lic]);
    if (single) return J(null);
    if (t.startsWith('rpc/')) return J(null);
    // Only the first page of each table has rows (the store pages by synced_at).
    const first = !u.searchParams.toString().includes('synced_at=gt');
    return J(first ? data[t] ?? [] : []);
  });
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
  await step('marked Sold', async () => {
    const sold = patches.filter(p => /"status":"Sold"/.test(p ?? '')).length; if (sold < 1) throw new Error('no Sold update sent: ' + patches.length);
    if (!logs.some(l => /^DIALOG: PDF made/.test(l))) throw new Error('no confirmation');
  });
  await step('single animal page: buyer record still works', async () => {
    await pg.goto('http://localhost:8099/animal/a4', { waitUntil: 'networkidle' }); await B('Make buyer record').click();
    const dl = pg.waitForEvent('download', { timeout: 20000 }); await B('Make PDF').click(); const d = await dl;
    if (d.suggestedFilename() !== 'ER104 record.pdf') throw new Error('name ' + d.suggestedFilename());
  });
  console.log(logs.filter(l => !/^DIALOG: PDF made/.test(l)).join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
