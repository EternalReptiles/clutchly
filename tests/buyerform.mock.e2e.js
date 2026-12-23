// Buyer details form, end to end against a fake Supabase: the seller sends a form from Hand over several (PDF), a
// signed-out buyer fills it in on their phone, and the seller puts the answers on the buyer PDF.
//   node tests/buyerform.mock.e2e.js <screenshot-dir>   (web build served on :8099)
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2]; const { mockSupabase, A } = require('./mockSupabase.cjs');
const data = { animals: [A('a1', 'ER101'), A('a2', 'ER102', { sex: 'Male' })], events: [] };
const forms = {}; let n = 0;
const handler = mine => async (path, m, u, body) => {
  const b = body ? JSON.parse(body) : {}; const clean = s => String(s ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  if (path.endsWith('/rpc/create_buyer_form')) { const c = 'ABCDE2345' + (++n); forms[c] = { code: c, from_name: b.p_from_name || null, created_at: new Date().toISOString(), expires_at: '2027-01-30T00:00:00Z', submitted_at: null }; return c; }
  if (path.endsWith('/rpc/buyer_form_info')) { const f = forms[clean(b.p_code)]; return f ? { from_name: f.from_name || 'Sam Seller', submitted: !!f.submitted_at, expires_at: f.expires_at, mine } : null; }
  if (path.endsWith('/rpc/submit_buyer_form')) { const f = forms[clean(b.p_code)]; if (f.submitted_at) return undefined;
    Object.assign(f, { submitted_at: new Date().toISOString(), full_name: b.p_full_name.trim(), licence_no: b.p_licence_no, address: b.p_address, region: b.p_region, licence_class: b.p_licence_class || null, expires: b.p_expires, phone: b.p_phone || null, email: b.p_email || null }); return true; }
  if (path.endsWith('/buyer_forms') && m === 'GET') return Object.values(forms).reverse();
  if (path.endsWith('/buyer_forms') && m === 'DELETE') { delete forms[u.searchParams.get('code').replace('eq.', '')]; return null; }
};
(async () => {
  const b = await chromium.launch(); let fails = 0; const logs = [];
  const mk = async (who, mine) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-AU', deviceScaleFactor: 2, acceptDownloads: true });
    await mockSupabase(ctx, data, { handle: handler(mine) }); const pg = await ctx.newPage();
    pg.on('pageerror', e => logs.push(`${who} PAGEERROR: ${e.message}`)); pg.on('dialog', d => { logs.push(`${who} DIALOG: ${d.message()}`); d.accept(); }); return pg; };
  const seller = await mk('seller', true), buyer = await mk('buyer', false);
  const H = pg => { const live = pg.locator(':not([inert] *)');
    return { T: t => pg.getByText(t).and(live).filter({ visible: true }).first(), L: t => pg.getByLabel(t, { exact: true }).and(live).filter({ visible: true }).first(),
      B: t => pg.getByRole('button', { name: t, exact: true }).and(live).filter({ visible: true }).first(), live }; };
  const step = async (name, pg, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); await pg.screenshot({ path: `${SP}/bf-FAIL.png` }).catch(() => {}); } };
  const S = H(seller), Bu = H(buyer);
  await seller.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await step('seller signs in (fake)', seller, async () => { await S.L('Email').fill('mock@example.com'); await S.L('Password').fill('whatever-1'); await S.B('Sign in').click(); await S.T('Feeds due now').waitFor({ timeout: 15000 }); });
  await step('seller sends a form from Hand over several (PDF)', seller, async () => {
    await seller.getByRole('tab', { name: 'Animals' }).click(); await S.B('Hand over').click(); await S.T("PDF (buyer doesn't)").click();
    await seller.getByRole('checkbox', { name: 'ER101' }).and(S.live).first().click();
    await S.B('Send the buyer a form for their details').click(); await S.T('Waiting for the buyer · ABCDE-23451').waitFor({ timeout: 10000 });
    if (!logs.some(l => /seller DIALOG: (Link copied|Couldn't share the link)/.test(l))) throw new Error('no share/copy: ' + logs.join(' | '));
    await seller.screenshot({ path: `${SP}/bf-1-seller-waiting.png` });
  });
  await step('buyer (signed out) opens the link and sees the form', buyer, async () => {
    await buyer.goto('http://localhost:8099/details/abcde-23451', { waitUntil: 'networkidle' });
    await Bu.T('Your licence details').waitFor({ timeout: 15000 }); await Bu.T(/Sam Seller needs your wildlife licence details/).waitFor();
    await buyer.screenshot({ path: `${SP}/bf-2-buyer-form.png`, fullPage: true });
  });
  await step('buyer: incomplete is refused on the page', buyer, async () => { await Bu.L('Full name (as on your licence)').fill('Jo Buyer'); await Bu.B('Send to Sam Seller').click(); await Bu.T(/Fill in your full name, licence number, licence expiry date and address/).waitFor(); });
  await step('buyer fills in and sends', buyer, async () => {
    await Bu.L('Wildlife licence number').fill('WL9988776'); await Bu.L('Address').fill('2 Gum Tree Rd, Sippy Downs QLD 4556');
    await Bu.B('Send to Sam Seller').click(); await Bu.T(/licence expiry date and address/).waitFor();
    await Bu.L('Licence expiry date').fill('2027-06-30'); await buyer.getByRole('button', { name: 'QLD' }).first().click();
    await Bu.L('Licence class (optional)').fill('Advanced');  await Bu.L('Address').fill('2 Gum Tree Rd, Sippy Downs QLD 4556');
    await Bu.L('Phone (optional)').fill('0400 111 222'); await Bu.B('Send to Sam Seller').click(); await Bu.T('Thanks, all done').waitFor({ timeout: 10000 });
    await buyer.screenshot({ path: `${SP}/bf-3-buyer-done.png` });
  });
  await step('buyer reopening the link sees "Already filled in"', buyer, async () => { await buyer.reload({ waitUntil: 'networkidle' }); await Bu.T('Already filled in').waitFor({ timeout: 10000 }); });
  await step('seller checks for answers and uses them', seller, async () => {
    await S.B('Check for answers').click(); await S.T('Jo Buyer').waitFor({ timeout: 10000 });
    await S.B('Use these details').click(); await seller.waitForTimeout(300);
    const v = async l => S.L(l).inputValue();
    if (await v("Buyer's name") !== 'Jo Buyer') throw new Error('name ' + await v("Buyer's name"));
    if (await v("Buyer's licence number") !== 'WL9988776 (QLD, Advanced)') throw new Error('licence ' + await v("Buyer's licence number"));
    if (await v("Buyer's licence expiry (optional)") !== '2027-06-30') throw new Error('expiry ' + await v("Buyer's licence expiry (optional)"));
    if (await v("Buyer's address") !== '2 Gum Tree Rd, Sippy Downs QLD 4556 · Ph 0400 111 222') throw new Error('address ' + await v("Buyer's address"));
    await S.T('Jo Buyer').scrollIntoViewIfNeeded(); await seller.screenshot({ path: `${SP}/bf-4-seller-answers.png` });
  });
  await step('the PDF is made with them', seller, async () => {
    const dl = seller.waitForEvent('download', { timeout: 20000 }); await S.B('Make PDF for 1 animal').click(); const d = await dl;
    await d.saveAs(`${SP}/bf.pdf`); if (fs.statSync(`${SP}/bf.pdf`).size < 1000) throw new Error('tiny pdf');
  });
  await step('the form also shows on an animal\'s Buyer record', seller, async () => {
    await seller.goto('http://localhost:8099/animal/a2', { waitUntil: 'networkidle' }); await S.B('Make buyer record').click(); await S.T('Jo Buyer').waitFor({ timeout: 10000 });
  });
  console.log(logs.filter(l => !/DIALOG: (Link copied|Couldn't share|Buyer details filled|PDF made)/.test(l)).join('\n')); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
