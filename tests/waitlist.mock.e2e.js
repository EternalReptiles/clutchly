// Waitlist and season summary against a fake Supabase.   node tests/waitlist.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const data = { animals: [A('f', 'ER1'), A('m', 'ER2', { sex: 'Male' }), A('h1', 'ER50', { pairing_id: 'p1', status: 'Sold' }), A('h2', 'ER51', { pairing_id: 'p1' }),
    A('h3', 'ER52', { pairing_id: 'p1', sex: 'Male' }), A('s1', 'ER60', { species: 'Spotted python' })],
  pairings: [{ id: 'p1', user_id: UID, female_id: 'f', male_id: 'm', intro: '2026-07-01', laid: '2026-10-20', hatched: '2026-12-20', clutch: 6, fertile: 4, locks: [], updated_at: now, synced_at: now, created_at: now }] };
const wl = []; let n = 0;
const handle = async (path, m, u, body) => {
  if (!path.endsWith('/waitlist')) return;
  const id = (u.searchParams.get('id') ?? '').replace('eq.', '');
  if (m === 'GET') return wl;
  if (m === 'POST') { wl.push({ id: 'w' + (++n), created_at: new Date().toISOString(), done_at: null, ...JSON.parse(body) }); return []; }
  if (m === 'PATCH') { Object.assign(wl.find(x => x.id === id), JSON.parse(body)); return null; }
  if (m === 'DELETE') { wl.splice(wl.findIndex(x => x.id === id), 1); return null; }
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  await mockSupabase(ctx, data, { handle });
  let fails = 0; const step = async (nm, fn) => { try { await fn(); console.log('PASS ' + nm); } catch (e) { fails++; console.log('FAIL ' + nm + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/wl-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('Animals > Waitlist > add a person wanting a female carpet', async () => {
    await pg.getByRole('tab', { name: 'Animals' }).click(); await B('Waitlist').click(); await T('Nobody on the waitlist.').waitFor({ timeout: 10000 });
    await B('+ Add someone').click(); await L('Name').fill('Jo Keen'); await L('Phone, email or social (optional)').fill('0400 000 111');
    await B('Carpet python').click(); await B('Female').click(); await B('Save').click();
    await T('Jo Keen').waitFor(); await T('Wants: Female Carpet python').waitFor();
    await T('2 of your animals match').waitFor();   // ER1 and ER51 (ER50 is sold, ER52 male, ER60 spotted)
    await T('ER51 · Female').waitFor();
    await pg.screenshot({ path: `${SP}/wl-1.png`, fullPage: true });
  });
  await step('a matching animal shows the person on its page', async () => {
    await T('ER51 · Female').click(); await T('On your waitlist').waitFor({ timeout: 10000 }); await T(/Jo Keen · 0400 000 111/).waitFor();
  });
  await step('a non-matching animal does not', async () => {
    await pg.goto('http://localhost:8099/animal/h3', { waitUntil: 'networkidle' }); await T('ER52').waitFor({ timeout: 10000 }); await pg.waitForTimeout(800);
    if (await pg.getByText('On your waitlist').count()) throw new Error('shown on a male');
  });
  await step('Done moves them off the list', async () => {
    await pg.goto('http://localhost:8099/waitlist', { waitUntil: 'networkidle' }); await T('Jo Keen').waitFor({ timeout: 10000 }); await B('Done').click();
    await B('Done (1)').waitFor(); if (!wl[0].done_at) throw new Error('not saved');
  });
  await step('Season summary', async () => {
    await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' }); await pg.getByRole('tab', { name: 'Pairings' }).click(); await B('Season summary').click();
    await T('Season 2026–27').waitFor({ timeout: 10000 }); await T('ER1 × ER2').waitFor();
    await T('6 eggs or babies · 4 fertile · 3 added').waitFor(); await T('1 sold · 2 still here').waitFor(); await T('75%').waitFor();
    await pg.screenshot({ path: `${SP}/wl-2-season.png`, fullPage: true });
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
