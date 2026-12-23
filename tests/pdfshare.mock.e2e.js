// The web app added to an iPhone home screen: iOS only opens the share sheet straight after a tap. Making a buyer PDF
// takes a moment, so the first try is refused and "Your PDF is ready" asks for a fresh tap. The browser here pretends
// to be that: home-screen mode, and navigator.share refuses unless it's called during a click.
//   node tests/pdfshare.mock.e2e.js <screenshot-dir>   (web build served on :8099)
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2]; const { mockSupabase, A } = require('./mockSupabase.cjs');
const data = { animals: [A('a1', 'ER101'), A('a2', 'ER102', { sex: 'Male' }), A('a3', 'ER103')], events: [] };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU', deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('standalone') ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : mm(q);
    window.__shared = []; window.__refused = 0;
    navigator.canShare = () => true;
    navigator.share = async d => { const e = window.event; if (!e || !/click|pointerup|touchend|mouseup/.test(e.type)) { window.__refused++; throw new DOMException('The request is not allowed by the user agent', 'NotAllowedError'); } window.__shared.push(d.files[0].name + ':' + d.files[0].size); };
  });
  const pg = await ctx.newPage(); const logs = []; pg.on('pageerror', e => logs.push('PAGEERROR: ' + e.message)); pg.on('dialog', d => { logs.push('DIALOG: ' + d.message()); d.accept(); });
  const { writes } = await mockSupabase(ctx, data);
  let fails = 0; const step = async (n, fn) => { try { await fn(); console.log('PASS ' + n); } catch (e) { fails++; console.log('FAIL ' + n + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/ps-FAIL.png` }).catch(() => {}); } };
  const live = pg.locator(':not([inert] *)');
  const T = t => pg.getByText(t).and(live).filter({ visible: true }).first(); const L = t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first();
  const B = t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first();
  const ev = s => pg.evaluate(s);
  await pg.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('sign in (fake)', async () => { await L('Email').fill('mock@example.com'); await L('Password').fill('whatever-1'); await B('Sign in').click(); await T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('bulk PDF: first share refused, "Your PDF is ready" shown, no error', async () => {
    await pg.getByRole('tab', { name: 'Animals' }).click(); await B('Hand over').click(); await T("PDF (buyer doesn't)").click();
    for (const n of ['ER101', 'ER102', 'ER103']) await pg.getByRole('checkbox', { name: n }).and(live).first().click();
    await L("Buyer's name").fill('Jo Buyer'); await B('Make PDF for 3 animals').click();
    await pg.getByText('Your PDF is ready').first().waitFor({ timeout: 15000 });
    if (await ev('window.__refused') < 1) throw new Error('share was not refused first (test setup)');
    if (logs.some(l => /make the PDF/i.test(l))) throw new Error('error shown: ' + logs.join(' | '));
    await pg.waitForTimeout(400); await pg.screenshot({ path: `${SP}/ps-ready.png` });
  });
  await step('Share PDF opens the share sheet with the file', async () => {
    await pg.getByRole('button', { name: 'Share PDF' }).first().click(); await pg.waitForTimeout(500);
    const s = await ev('window.__shared'); if (s.length !== 1 || !/^Records for 3 animals\.pdf:\d{4,}/.test(s[0])) throw new Error(JSON.stringify(s));
    if (await pg.getByText('Your PDF is ready').count()) throw new Error('dialog still open');
  });
  await step('not marked Sold (box unticked)', async () => { if (writes.some(w => w.table === 'animals' && /"Sold"/.test(w.body ?? ''))) throw new Error('marked Sold'); });
  await step('labels PDF in the home-screen app also gets the dialog', async () => {
    await pg.goto('http://localhost:8099/labels', { waitUntil: 'networkidle' }); await pg.getByRole('checkbox', { name: 'ER101' }).and(live).first().click();
    const btn = pg.getByRole('button', { name: /PDF|Share|Print/ }).and(live).filter({ visible: true });
    await btn.last().click(); await pg.waitForTimeout(1500);
    const s = await ev('window.__shared'); const ready = await pg.getByText('Your PDF is ready').count();
    if (s.length < 1 && !ready) throw new Error('neither shared nor dialog; ' + logs.slice(-2).join(' | '));
    console.log('  labels: ' + (ready ? 'dialog shown' : 'shared straight away: ' + s[0]));
    if (ready) { await pg.getByRole('button', { name: 'Share PDF' }).first().click(); await pg.waitForTimeout(400); if ((await ev('window.__shared')).length < 1) throw new Error('labels not shared'); }
  });
  console.log(logs.filter(l => !/^DIALOG: PDF made/.test(l)).join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
