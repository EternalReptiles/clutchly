// Deaths and escapes, health log, food stock and cleaning against a fake Supabase.
//   node tests/care.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const day = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const data = { animals: [A('a1', 'ER1'), A('a2', 'ER2'), A('a3', 'ER3', { species: 'Spotted python' })], events: [],
  season_settings: [{ user_id: UID, species: 'Carpet python', clean_every: 30, updated_at: now, synced_at: now }] };
const health = [{ id: 'h0', animal_id: 'a2', on_date: day(-8), kind: 'Treatment', title: 'Wormer', note: null, every_days: 7, doses_left: 1, due_on: day(-1), created_at: now }];
let writes = [];
const food = [{ id: 'f1', item: 'Medium rat', count: 2, low_at: 3, updated_at: now }]; const expenses = []; let n = 0;
const handle = async (path, m, u, body) => {
  const id = (u.searchParams.get('id') ?? '').replace('eq.', '');
  if (path.endsWith('/health_records')) {
    if (m === 'GET') { const a = (u.searchParams.get('animal_id') ?? '').replace('eq.', ''); return health.filter(h => !a || h.animal_id === a).sort((x, y) => y.on_date.localeCompare(x.on_date) || y.created_at.localeCompare(x.created_at)); }
    if (m === 'POST') { health.push({ id: 'h' + (++n), note: null, created_at: new Date().toISOString(), ...JSON.parse(body) }); return []; }
    if (m === 'PATCH') { Object.assign(health.find(h => h.id === id), JSON.parse(body)); return null; }
  }
  if (path.endsWith('/food_stock')) {
    if (m === 'GET') return food;
    if (m === 'PATCH') { Object.assign(food.find(f => f.id === id), JSON.parse(body)); return null; }
  }
  if (path.endsWith('/expenses') && m === 'POST') { expenses.push(JSON.parse(body)); return []; }
  // Like the real server: an edit is applied and gets a new synced_at, so the next sync brings back the new version.
  if (path.endsWith('/animals') && m === 'PATCH') { Object.assign(data.animals.find(x => x.id === id), JSON.parse(body), { synced_at: new Date().toISOString() });
    writes.push({ table: 'animals', method: m, body }); return null; }
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  ({ writes } = await mockSupabase(ctx, data, { handle }));
  let fails = 0; const step = async (nm, fn) => { try { await fn(); console.log('PASS ' + nm); } catch (e) { fails++; console.log('FAIL ' + nm + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/care-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('Overview shows the treatment due, low food and cleaning due', async () => {
    await T('Treatments due').waitFor({ timeout: 10000 }); await T(/Wormer/).waitFor();
    await T('Food running low').waitFor(); await T(/Medium rat: 2 left/).waitFor();
    await T('Cleaning due').waitFor(); await T(/2 enclosures due a full clean/).waitFor();
    await pg.screenshot({ path: `${SP}/care-1-overview.png`, fullPage: true });
  });
  await step('Given records the dose and clears it', async () => {
    await B('Given').click(); await pg.waitForTimeout(800);
    const g = health.find(h => h.id !== 'h0'); if (!g || g.title !== 'Wormer' || g.doses_left !== 0 || g.due_on !== null || g.on_date !== day(0)) throw new Error(JSON.stringify(health));
    if (await pg.getByText('Treatments due').count()) throw new Error('still showing');
  });
  await step('Cleaning: mark all cleaned', async () => {
    await T('Cleaning due').click(); await T('Due now (2)').waitFor({ timeout: 10000 });
    await B('Mark all cleaned today').click(); await pg.waitForTimeout(500);
    if (await pg.getByText('Cleaned ✓').count() !== 2) throw new Error('not ticked');
    await pg.waitForTimeout(2500);
    if (writes.filter(w => w.table === 'events' && /"kind":"clean"/.test(w.body ?? '')).length < 1) throw new Error('no clean entries synced: ' + JSON.stringify(writes.map(w => w.table)));
  });
  await step('Food stock: add stock with a cost', async () => {
    await pg.goto('http://localhost:8099/food', { waitUntil: 'networkidle' }); await T('Medium rat').waitFor({ timeout: 10000 });
    await B('Add stock').click(); await L('How many you got').fill('10'); await L('Cost (optional, goes into Expenses)').fill('45'); await B('Add to stock').click();
    await pg.waitForTimeout(800);
    if (food[0].count !== 12 || expenses.length !== 1 || expenses[0].amount !== 45 || expenses[0].category !== 'Food') throw new Error(JSON.stringify({ food, expenses }));
    await pg.screenshot({ path: `${SP}/care-2-food.png`, fullPage: true });
  });
  await step('Health: add a course on an animal', async () => {
    await pg.goto('http://localhost:8099/animal/a1', { waitUntil: 'networkidle' }); await B('+ Add health record').click();
    await L('What').fill('Mite spray'); await B('Course').click(); await L('Every (days)').fill('7'); await L('More doses after this one (blank: until you stop it)').fill('2');
    await B('Save health record').click(); await T(/every 7 days, 2 more doses/).waitFor({ timeout: 10000 }); await T(/Next dose due/).waitFor();
    const h = health.find(x => x.title === 'Mite spray'); if (!h || h.due_on !== day(7)) throw new Error(JSON.stringify(h));
    await T('Medium rat').waitFor();   // the food chip under Food
    await pg.screenshot({ path: `${SP}/care-3-health.png`, fullPage: true });
  });
  await step('Mark an animal Died with a cause', async () => {
    await pg.goto('http://localhost:8099/animal/a2', { waitUntil: 'networkidle' }); await T('ER2').waitFor({ timeout: 10000 });
    if (await pg.getByText(/Next dose was due/).count()) throw new Error('an old dose still shows as due');
    await B('Died').click(); await L('Cause (optional)').fill('Respiratory infection');
    await pg.screenshot({ path: `${SP}/care-4-died.png`, fullPage: true });
    await B('Save').click(); await pg.waitForTimeout(800);
    if (!(await pg.getByRole('tab', { name: 'Animals' }).count())) await pg.getByText('Home').first().click();
    await pg.getByRole('tab', { name: 'Animals' }).click();
    await B('Died or escaped (1)').click(); await T('Showing animals that died or escaped').waitFor(); await T('ER2').waitFor();
    await pg.waitForTimeout(2500);
    if (!writes.some(w => w.table === 'animals' && /"status":"Died"/.test(w.body ?? '') && /Respiratory infection/.test(w.body ?? '') && /"lost_on":"\d{4}-/.test(w.body ?? ''))) throw new Error('not synced');
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
