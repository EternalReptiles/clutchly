// Waitlist and season summary against a fake Supabase.   node tests/waitlist.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const data = { animals: [A('f', 'ER1'), A('m', 'ER2', { sex: 'Male' }), A('h1', 'ER50', { pairing_id: 'p1', status: 'Sold' }), A('h2', 'ER51', { pairing_id: 'p1' }),
    A('h3', 'ER52', { pairing_id: 'p1', sex: 'Male' }), A('s1', 'ER60', { species: 'Spotted python' })],
  pairings: [{ id: 'p1', user_id: UID, female_id: 'f', male_id: 'm', intro: '2026-07-01', laid: '2026-10-20', hatched: '2026-12-20', clutch: 6, fertile: 4, locks: [], updated_at: now, synced_at: now, created_at: now }] };
const wl = []; let n = 0; let link = null;
const clean = s => String(s ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
const handle = async (path, m, u, body) => {
  const b = body ? JSON.parse(body) : {};
  if (path.endsWith('/rpc/waitlist_link')) { if (!link || b.p_new) link = 'WAITL2345' + (++n); return link; }
  if (path.endsWith('/waitlist_links') && m === 'GET') return link ? { code: link } : null;
  if (path.endsWith('/waitlist_links') && m === 'DELETE') { link = null; return null; }
  if (path.endsWith('/rpc/waitlist_link_info')) return clean(b.p_code) === link ? { from_name: 'Eternal Reptiles', mine: false, species: ['Carpet python', 'Spotted python'] } : null;
  if (path.endsWith('/rpc/join_waitlist')) { if (clean(b.p_code) !== link) return undefined;
    wl.push({ id: 'w' + (++n), created_at: new Date().toISOString(), done_at: null, from_link: true, name: b.p_name, contact: b.p_contact, species: b.p_species, sex: b.p_sex, wants: b.p_wants, notes: b.p_notes }); return true; }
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
  await step('Message opens a text to them', async () => {
    await pg.goto('http://localhost:8099/waitlist', { waitUntil: 'networkidle' }); await T('Jo Keen').waitFor({ timeout: 10000 });
    const opened = []; await pg.exposeFunction('__open', u => opened.push(u)).catch(() => {});
    await pg.evaluate(() => { window.open = (u) => { window.__open(String(u)); return null; }; });
    await B('Message').click(); await pg.waitForTimeout(800);
    if (!opened.some(u => u.startsWith('sms:0400000111') && decodeURIComponent(u).includes("I've got 2 animals (ER1, ER51) that match"))) throw new Error(JSON.stringify(opened) + logs.join('|'));
  });
  await step('Done moves them off the list', async () => {
    await pg.goto('http://localhost:8099/waitlist', { waitUntil: 'networkidle' }); await T('Jo Keen').waitFor({ timeout: 10000 }); await B('Done').click();
    await B('Done (1)').waitFor(); if (!wl[0].done_at) throw new Error('not saved');
  });
  await step('make and share a waitlist link', async () => {
    await pg.goto('http://localhost:8099/waitlist', { waitUntil: 'networkidle' }); await B('Make my waitlist link').click();
    await T(/\/app\/join\/WAITL-2345/).waitFor({ timeout: 10000 });
    if (!logs.some(l => /DIALOG: (Link copied|Couldn't share the link)/.test(l))) throw new Error('no share/copy');
    await pg.screenshot({ path: `${SP}/wl-3-link.png`, fullPage: true });
  });
  await step('someone signed out joins with the link', async () => {
    const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' }); await mockSupabase(ctx2, data, { handle });
    const p2 = await ctx2.newPage(); const live2 = p2.locator(':not([inert] *)');
    const T2 = t => p2.getByText(t).and(live2).filter({ visible: true }).first(), L2 = t => p2.getByLabel(t, { exact: true }).and(live2).filter({ visible: true }).first(),
      B2 = t => p2.getByRole('button', { name: t, exact: true }).and(live2).filter({ visible: true }).first();
    await p2.goto(`http://localhost:8099/join/${link.toLowerCase()}`, { waitUntil: 'networkidle' });
    await T2("Join Eternal Reptiles' waitlist").waitFor({ timeout: 15000 });
    await B2('Join the waitlist').click(); await T2('Add your name and a way to contact you.').waitFor();
    await L2('Your name').fill('Kim Keen'); await L2('Phone, email or Instagram').fill('@kimkeen');
    await B2('Spotted python').click(); await B2('Male').click(); await L2('Morph or genes (optional)').fill('granite');
    await p2.screenshot({ path: `${SP}/wl-4-join.png`, fullPage: true });
    await B2('Join the waitlist').click(); await T2("You're on the waitlist").waitFor({ timeout: 10000 });
    const e = wl.find(x => x.name === 'Kim Keen'); if (!e || e.species !== 'Spotted python' || e.sex !== 'Male' || e.contact !== '@kimkeen') throw new Error(JSON.stringify(wl));
    await ctx2.close();
  });
  await step('the seller sees them on the waitlist', async () => {
    await pg.goto('http://localhost:8099/waitlist', { waitUntil: 'networkidle' }); await T('Kim Keen').waitFor({ timeout: 10000 }); await T(/Joined with your link/).waitFor();
  });
  await step('turn the link off', async () => {
    await B('Turn off').click(); await B('Make my waitlist link').waitFor({ timeout: 10000 }); if (link) throw new Error('still on');
  });
  await step('Season summary', async () => {
    await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' }); await pg.getByRole('tab', { name: 'Pairings' }).click(); await B('Season summary').click();
    await T('Season 2026–27').waitFor({ timeout: 10000 }); await T('ER1 × ER2').waitFor();
    await T('6 eggs or babies · 4 fertile · 3 added').waitFor(); await T('1 sold · 2 still here').waitFor(); await T('75%').waitFor();
    await pg.screenshot({ path: `${SP}/wl-2-season.png`, fullPage: true });
  });
  console.log(logs.join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
