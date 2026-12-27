// Family tree, prey size guide, clutch sheet, calendar and photo history against a fake Supabase.
//   node tests/family.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const day = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const ev = (id, animal_id, kind, on_date, x = {}) => ({ id, user_id: UID, animal_id, kind, on_date, ok: null, food: null, grams: null, note: null, created_at: now, updated_at: now, synced_at: now, ...x });
const data = {
  animals: [A('gm', 'GM1'), A('gf', 'GF1', { sex: 'Male' }), A('mum', 'MUM1', { mother_id: 'gm', father_id: 'gf', species: 'Carpet' }), A('dad', 'DAD1', { sex: 'Male', species: 'Carpet' }),
    A('k1', 'K01', { mother_id: 'mum', father_id: 'dad', pairing_id: 'p1', sex: 'Unknown', species: 'Carpet', dob: day(-30) }),
    A('k2', 'K02', { mother_id: 'mum', father_id: 'dad', pairing_id: 'p1', sex: 'Unknown', species: 'Carpet', dob: day(-30) }),
    A('k3', 'K03', { mother_id: 'mum', father_id: 'dad', pairing_id: 'p1', sex: 'Unknown', species: 'Carpet', dob: day(-30) })],
  events: [ev('w1', 'mum', 'weight', day(-3), { grams: 1200 }), ev('f1', 'mum', 'feed', day(-2), { ok: true, food: 'small rat' }), ev('fk', 'k1', 'feed', day(-6), { ok: true, food: 'pinkie' })],
  pairings: [{ id: 'p1', user_id: UID, female_id: 'mum', male_id: 'dad', intro: day(-150), laid: day(-90), hatched: day(-30), locks: [], clutch: 3, fertile: 3, created_at: now, updated_at: now, synced_at: now },
    { id: 'p2', user_id: UID, female_id: 'mum', male_id: 'dad', intro: day(-60), laid: day(-20), locks: [], created_at: now, updated_at: now, synced_at: now }],
  season_settings: [{ user_id: UID, species: 'Carpet', clean_every: 30, updated_at: now, synced_at: now }],
  animal_photos: [{ id: 'ph1', user_id: UID, animal_id: 'k1', path: 'u/k1/a.jpg', is_cover: false, created_at: day(-25) + 'T01:00:00Z', synced_at: now, updated_at: now },
    { id: 'ph2', user_id: UID, animal_id: 'k1', path: 'u/k1/b.jpg', is_cover: true, created_at: day(-1) + 'T01:00:00Z', synced_at: now, updated_at: now }],
};
const handle = async (path, m, u, body) => {
  if (path.includes('/storage/v1/object/sign')) { const b = JSON.parse(body || '{}'); return (b.paths ?? []).map(p => ({ path: p, signedURL: `/object/sign/animal-photos/${p}?token=t`, error: null })); }
  if (path.endsWith('/health_records') && m === 'GET') return [{ id: 'h1', animal_id: 'k2', title: 'Mite spray', on_date: day(-7), created_at: now, due_on: day(2), every_days: 7, doses_left: 1, kind: 'Treatment', note: null }];
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  const { writes } = await mockSupabase(ctx, data, { handle });
  let fails = 0; const step = async (nm, fn) => { try { await fn(); console.log('PASS ' + nm); } catch (e) { fails++; console.log('FAIL ' + nm + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/family-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('family tree: grandparents, parents, clutchmates', async () => {
    await pg.goto('http://localhost:8099/animal/k1', { waitUntil: 'networkidle' }); await T('Family tree').waitFor({ timeout: 10000 });
    for (const l of ["Mother's mother: GM1", "Mother's father: GF1", 'Mother: MUM1', 'Father: DAD1', "Father's mother: unknown"]) await pg.getByLabel(l).first().waitFor();
    await T('Clutchmates (2)').waitFor();
    await pg.getByText('Family tree').first().scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${SP}/family-1-tree.png` });
    await pg.getByLabel("Mother's mother: GM1").first().click(); await pg.waitForURL(/\/animal\/gm/);
  });
  await step('photo history with age', async () => {
    await pg.goto('http://localhost:8099/animal/k1', { waitUntil: 'networkidle' }); await B('Photo history').click();
    await T(/days old/).waitFor({ timeout: 10000 }); await T(/4 weeks old/).waitFor();
    await pg.screenshot({ path: `${SP}/family-2-photos.png` }); await B('Close').click();
  });
  await step('prey guide on a snake, size up flag', async () => {
    await pg.goto('http://localhost:8099/animal/mum', { waitUntil: 'networkidle' }); await T('Food size guide').waitFor({ timeout: 10000 });
    await T(/At 1200 g, about 120–180 g a meal: medium rat/).waitFor(); await T(/Last fed small rat: looks ready to size up/).waitFor();
    await T('Food size guide').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${SP}/family-3-prey.png` });
  });
  await step('clutch sheet: set sexes and weights', async () => {
    await pg.goto('http://localhost:8099/pairing/p1', { waitUntil: 'networkidle' }); await B('Set sexes and weights').click();
    await T('MUM1 × DAD1').waitFor({ timeout: 10000 });
    const cards = pg.locator('text=K01').first();
    await pg.getByRole('button', { name: 'Female', exact: true }).nth(0).click(); await pg.getByRole('button', { name: 'Male', exact: true }).nth(1).click();
    await L('K01 weight (g)').fill('32.5'); await L('K02 weight (g)').fill('30');
    await pg.screenshot({ path: `${SP}/family-4-clutch.png`, fullPage: true });
    await B('Save all').click(); await pg.waitForTimeout(2500);
    const body = writes.map(w => w.body ?? '').join('\n');
    if (!/"sex":"Female"/.test(body) || !/"sex":"Male"/.test(body) || !/"grams":32\.5/.test(body) || !/"grams":30/.test(body)) throw new Error('not synced: ' + body.slice(0, 400));
  });
  await step('calendar: hatch, dose, clean, feeds', async () => {
    await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' }); await B('Open calendar').click(); await T(/The next 8 weeks/).waitFor({ timeout: 10000 });
    await T(/Hatch expected · MUM1 × DAD1/).waitFor(); await T('Mite spray · K02').waitFor(); await T(/^Clean \d+:/).waitFor(); await T(/^Feed \d+:/).waitFor();
    await pg.screenshot({ path: `${SP}/family-5-calendar.png`, fullPage: true });
    await T('Mite spray · K02').click(); await pg.waitForURL(/\/animal\/k2/);
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
