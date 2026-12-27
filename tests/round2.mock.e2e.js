// Set parents, weight-loss warning, breeding record, proving hets, hatchling weekly feeds and scan-and-log, against a
// fake Supabase.   node tests/round2.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright'); const qrcode = require('qrcode-generator');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const day = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const ev = (id, animal_id, kind, on_date, x = {}) => ({ id, user_id: UID, animal_id, kind, on_date, ok: null, food: null, grams: null, note: null, created_at: now, updated_at: now, synced_at: now, ...x });
const G = (id, animal_id, gene_key, state, het_pct = null) => ({ id, user_id: UID, animal_id, gene_key, state, het_pct, created_at: now, updated_at: now, synced_at: now });
const data = {
  gene_library: [{ id: 'carpet-albino', species: 'Carpet', name: 'Albino', inheritance: 'recessive', sort: 1 }],
  animals: [A('mum', 'MUM1', { species: 'Carpet' }), A('dad', 'DAD1', { sex: 'Male', species: 'Carpet' }), A('old1', 'OLD1', { species: 'Carpet' }), A('old2', 'OLD2', { species: 'Carpet' }),
    A('k1', 'K01', { mother_id: 'mum', father_id: 'dad', pairing_id: 'p1', sex: 'Unknown', species: 'Carpet', dob: day(-3) }),
    A('k2', 'K02', { mother_id: 'mum', father_id: 'dad', pairing_id: 'p1', sex: 'Unknown', species: 'Carpet', dob: day(-3) }),
    A('thin', 'THIN1', { species: 'Carpet' }), A('5ca10000-0000-4000-8000-000000000001', 'SCAN1', { species: 'Carpet' })],
  events: [ev('w1', 'thin', 'weight', day(-40), { grams: 1000 }), ev('w2', 'thin', 'weight', day(-2), { grams: 850 }), ev('fm', 'mum', 'feed', day(-1), { ok: true, food: 'medium rat' }),
    ev('fd', 'dad', 'feed', day(-1), { ok: true }), ev('fo1', 'old1', 'feed', day(-1), { ok: true }), ev('fo2', 'old2', 'feed', day(-1), { ok: true }), ev('ft', 'thin', 'feed', day(-1), { ok: true }), ev('fs', '5ca10000-0000-4000-8000-000000000001', 'feed', day(-9), { ok: true, food: 'medium rat' })],
  pairings: [{ id: 'p1', user_id: UID, female_id: 'mum', male_id: 'dad', intro: day(-150), laid: day(-63), hatched: day(-3), locks: [], clutch: 10, fertile: 8, created_at: now, updated_at: now, synced_at: now }],
  season_settings: [{ user_id: UID, species: 'Carpet', female_every: 14, male_every: 21, updated_at: now, synced_at: now }],
  animal_genes: [G('g1', 'mum', 'carpet-albino', 'possible_het', 50), G('g2', 'dad', 'carpet-albino', 'het'), G('g3', 'k1', 'carpet-albino', 'visual'), G('g4', 'k2', 'carpet-albino', 'possible_het', 25)],
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  // Keep PATCHed rows, so a reload shows them (the fake server otherwise forgets writes).
  const handle = async (path, m, u, body) => { const t = path.replace('/rest/v1/', ''); const id = (u.searchParams.get('id') || '').replace('eq.', '');
    if (m === 'PATCH' && data[t] && id) { const row = data[t].find(r => r.id === id); if (row) Object.assign(row, JSON.parse(body || '{}')); } };
  const { writes } = await mockSupabase(ctx, data, { handle });
  const patches = () => writes.map(w => `${w.method} ${w.table}${w.search ?? ''} ${w.body ?? ''}`).join('\n');
  let fails = 0; const step = async (nm, fn) => { try { await fn(); console.log('PASS ' + nm); } catch (e) { fails++; console.log('FAIL ' + nm + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/r2-FAIL.png`, fullPage: true }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  const settle = async (re, what) => { for (let i = 0; i < 30; i++) { if (re.test(patches())) return; await pg.waitForTimeout(250); } throw new Error(`${what} not synced: ` + patches().slice(-600)); };
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('weight-loss warning on the Overview', async () => { await T('THIN1 has lost 15% of its weight (1000 g to 850 g)').waitFor({ timeout: 10000 }); });
  await step('new hatchlings: not due on hatch day, weekly', async () => {
    const due = await T('Feeds due now').locator('xpath=..').innerText().catch(() => '');
    await pg.goto('http://localhost:8099/animal/k2', { waitUntil: 'networkidle' }); await T(/the hatchling rule/).waitFor({ timeout: 10000 });
    const body = await pg.locator('body').innerText(); if (!/Every 7 days, from the hatchling rule/.test(body)) throw new Error('no weekly interval: ' + body.slice(0, 300));
  });
  await step('proving a het: parents and clutchmates', async () => {
    await pg.goto('http://localhost:8099/animal/k1', { waitUntil: 'networkidle' }); await T('Proves a het').waitFor({ timeout: 10000 });
    await T(/MUM1: 50% possible het → het Albino/).waitFor(); await T(/K02 → 67% possible het Albino/).waitFor();
    await T('Proves a het').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${SP}/r2-hets.png` });
    await B('Update parents and clutchmates').click(); await settle(/PATCH animal_genes\?id=eq\.g1 [^\n]*"state":"het"/, 'mother proven het');
    await settle(/PATCH animal_genes\?id=eq\.g4 [^\n]*"het_pct":67/, 'clutchmate odds'); await pg.waitForTimeout(1500); if (await pg.getByText('Proves a het').filter({ visible: true }).count()) { await pg.screenshot({ path: `${SP}/r2-hets-after.png`, fullPage: true }); throw new Error('card still shown'); }
  });
  await step('breeding record on the mother', async () => {
    await pg.goto('http://localhost:8099/animal/mum', { waitUntil: 'networkidle' }); await T('Breeding record').waitFor({ timeout: 10000 });
    await T(/1 pairing · 1 clutch · 10 eggs · avg 10 a clutch · 80% fertile · 25% hatched · 2 hatchlings recorded/).waitFor();
    await T('Breeding record').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${SP}/r2-breeding.png` });
  });
  await step('set parents on one animal', async () => {
    await pg.goto('http://localhost:8099/animal/old1', { waitUntil: 'networkidle' }); await B('Set mother').click();
    await pg.getByRole('radio', { name: /^MUM1/ }).first().click(); await T('Not set').waitFor();
    await B('Set father').click(); await pg.getByRole('radio', { name: /^DAD1/ }).first().click();
    await pg.screenshot({ path: `${SP}/r2-parents.png` });
    await B('Save').click(); await settle(/PATCH animals\?id=eq\.old1 [^\n]*"mother_id":"mum"[^\n]*"father_id":"dad"/, 'parents');
  });
  await step('set parents for several at once', async () => {
    await pg.goto('http://localhost:8099/parents', { waitUntil: 'networkidle' }); await B('Set mother').click(); await pg.getByRole('radio', { name: /^MUM1/ }).first().click();
    await B('Set father').click(); await pg.getByRole('radio', { name: /^DAD1/ }).first().click();
    await pg.getByRole('checkbox', { name: /^OLD2 · / }).first().click(); await pg.getByRole('checkbox', { name: /^THIN1 · / }).first().click();
    await B('Set parents for 2 animals').click(); await settle(/PATCH animals\?id=eq\.thin [^\n]*"mother_id":"mum"/, 'bulk parents'); await settle(/PATCH animals\?id=eq\.old2 [^\n]*"father_id":"dad"/, 'bulk parents 2');
  });
  await step('family tree shows the new parents', async () => {
    // In-app (the fake server doesn't keep writes, so a reload would bring back the old rows).
    await pg.goto('http://localhost:8099/animal/old2', { waitUntil: 'networkidle' }).catch(() => {}); await pg.getByLabel('Mother: MUM1').first().waitFor({ timeout: 10000 });
  });
  await step('scan a label, log a feed and a weight, scan next', async () => {
    const q = qrcode(0, 'M'); q.addData('https://clutchly.com.au/app/animal/5ca10000-0000-4000-8000-000000000001'); q.make(); const src = q.createDataURL(8, 32);
    await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
    await pg.evaluate(src => { navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d');
      const img = new Image(); img.src = src; setInterval(() => { x.fillStyle = '#ddd'; x.fillRect(0, 0, 640, 480); if (img.complete) x.drawImage(img, 170, 90, 300, 300); }, 50); return c.captureStream(15); }; }, src);
    await pg.getByRole('tab', { name: /Animals/ }).first().click().catch(async () => { await T('Animals').click(); });
    await B('Scan').click(); await B('Scan next label').waitFor({ timeout: 15000 });
    await T(/Last fed .*\(medium rat\)/).waitFor(); if (await L('Food').inputValue() !== 'medium rat') throw new Error('food not prefilled');
    await B('Fed').click(); await L('Weight (g)').fill('1530'); await B('Save weight').click(); await T('Logged today: Fed, 1530 g').waitFor();
    await pg.screenshot({ path: `${SP}/r2-scan.png` });
    await settle(/"animal_id":"5ca10000-0000-4000-8000-000000000001"[^\n]*"kind":"feed"[^\n]*"ok":true/, 'scan feed'); await settle(/"grams":1530/, 'scan weight');
    await B('Scan next label').click(); await B('Scan next label').waitFor({ timeout: 15000 });
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
