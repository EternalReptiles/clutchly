// Launch check against a fake Supabase with a big collection (500 animals, ~15,000 history entries, 80 pairings):
// how long the main screens take, every screen opens without errors, and buttons and fields have names for screen
// readers.   node tests/launch.mock.e2e.js <dir>  (web build on :8099)
const { chromium } = require('playwright');
const SP = process.argv[2]; const { mockSupabase, A, UID, now } = require('./mockSupabase.cjs');
const SPECIES = ['Carpet python', 'Spotted python', 'Children\'s python', 'Bearded dragon', 'Blue tongue skink'];
const day = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const animals = Array.from({ length: 500 }, (_, i) => A(`a${i}`, `ER${String(i).padStart(3, '0')}`, { species: SPECIES[i % 5], sex: ['Female', 'Male', 'Unknown'][i % 3],
  status: i % 25 === 0 ? 'Sold' : i % 40 === 0 ? 'Died' : 'Active', dob: day(100 + i) }));
const events = []; let e = 0;
for (const a of animals) for (let k = 0; k < 30; k++) events.push({ id: `e${e++}`, user_id: UID, animal_id: a.id, kind: ['feed', 'feed', 'feed', 'shed', 'weight'][k % 5],
  on_date: day(k * 7 + (e % 5)), ok: k % 9 === 0 ? false : true, food: k % 5 < 3 ? 'Medium rat' : null, grams: k % 5 === 4 ? 300 + k * 10 : null, note: null, created_at: now, updated_at: now, synced_at: now });
const pairings = Array.from({ length: 80 }, (_, i) => ({ id: `p${i}`, user_id: UID, female_id: `a${i * 6}`, male_id: `a${i * 6 + 1}`, intro: day(200 + i), laid: i % 2 ? day(60 + i) : null,
  hatched: i % 4 === 1 ? day(5 + i) : null, clutch: i % 2 ? 8 : null, fertile: i % 2 ? 6 : null, locks: [], updated_at: now, synced_at: now, created_at: now }));
const data = { animals, events, pairings, season_settings: SPECIES.map(sp => ({ user_id: UID, species: sp, female_every: 14, male_every: 10, clean_every: 30, updated_at: now, synced_at: now })) };
const ROUTES = ['/', '/animals', '/pairings', '/settings', '/animal/a7', '/animal/new', '/history/a7', '/pairing/p3', '/calculator', '/feed', '/labels', '/handover',
  '/records', '/expenses', '/record-report', '/waitlist', '/food', '/cleaning', '/calendar', '/clutch/p3', '/parents', '/season-summary', '/account', '/licence', '/import', '/paywall', '/support', '/support/contact', '/scan', '/claim'];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU' });
  const pg = await ctx.newPage(); const errs = []; let where = 'start';
  pg.on('pageerror', x => errs.push(`${where}: PAGEERROR ${x.message}`));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|expo-notifications|cdp\.expo/.test(m.text())) errs.push(`${where}: console ${m.text().slice(0, 200)}`); });
  pg.on('dialog', d => d.accept());
  await mockSupabase(ctx, data, {});
  const live = pg.locator(':not([inert] *)'); const T = t => pg.getByText(t).and(live).filter({ visible: true }).first();
  let fails = 0; const step = async (nm, fn) => { try { const r = await fn(); console.log('PASS ' + nm + (r ? ` (${r})` : '')); } catch (x) { fails++; console.log('FAIL ' + nm + ': ' + x.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/launch-FAIL.png` }).catch(() => {}); } };
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in and first load of 500 animals under 8 s', async () => {
    await pg.getByLabel('Email', { exact: true }).fill('mock@example.com'); await pg.getByLabel('Password', { exact: true }).fill('whatever-1');
    const t0 = Date.now(); await pg.getByRole('button', { name: 'Sign in', exact: true }).click(); await T('Feeds due now').waitFor({ timeout: 30000 });
    const ms = Date.now() - t0; if (ms > 8000) throw new Error(`${ms} ms`); return `${ms} ms`;
  });
  await step('reopen (from the phone\'s copy) under 4 s', async () => {
    const t0 = Date.now(); await pg.reload(); await T('Feeds due now').waitFor({ timeout: 30000 }); const ms = Date.now() - t0; if (ms > 4000) throw new Error(`${ms} ms`); return `${ms} ms`;
  });
  await step('Animals tab under 2 s, search under 1 s', async () => {
    let t0 = Date.now(); await pg.getByRole('tab', { name: 'Animals' }).click(); await T('ER001').waitFor({ timeout: 20000 }); const open = Date.now() - t0;
    t0 = Date.now(); await pg.getByPlaceholder('Search ID, species or genes').fill('ER499'); await T(/Showing 1 of/).waitFor({ timeout: 20000 }); const search = Date.now() - t0;
    if (open > 2000 || search > 1000) throw new Error(`open ${open} ms, search ${search} ms`); return `open ${open} ms, search ${search} ms`;
  });
  await step('Overview tab under 2 s', async () => {
    const t0 = Date.now(); await pg.getByRole('tab', { name: 'Overview' }).click(); await T('Feeds due now').waitFor({ timeout: 20000 }); const ms = Date.now() - t0;
    if (ms > 2000) throw new Error(`${ms} ms`); return `${ms} ms`;
  });
  const unnamed = [];
  for (const route of ROUTES) {
    await step(`opens ${route}`, async () => {
      where = route; const before = errs.length; const t0 = Date.now();
      await pg.goto('http://localhost:8099' + route, { waitUntil: 'networkidle' }); await pg.waitForTimeout(600);
      const body = await pg.locator('body').innerText();
      if (/Something went wrong|Unmatched Route|This screen doesn't exist/i.test(body)) throw new Error('error screen: ' + body.slice(0, 120));
      if (errs.length > before) throw new Error(errs.slice(before).join(' | '));
      // Screen readers: buttons, links, switches and fields need a name.
      const bad = await pg.evaluate(() => [...document.querySelectorAll('[role=button],[role=link],[role=switch],[role=checkbox],button,a,input,textarea,select')]
        .filter(el => el.offsetParent !== null && !el.closest('[inert]'))
        .filter(el => { const n = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
          const lab = el.id && document.querySelector(`label[for="${el.id}"]`); const by = el.getAttribute('aria-labelledby'); return !n && !lab && !by; })
        .map(el => (el.getAttribute('role') || el.tagName.toLowerCase()) + ':' + (el.outerHTML.slice(0, 80))));
      if (bad.length) unnamed.push(`${route}: ${bad.length} without a name, e.g. ${bad[0]}`);
      return `${Date.now() - t0} ms`;
    });
  }
  console.log(unnamed.length ? 'UNNAMED CONTROLS:\n' + unnamed.join('\n') : 'Every button, link and field has a name.');
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
