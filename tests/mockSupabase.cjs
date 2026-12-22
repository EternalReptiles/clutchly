// A fake Supabase for browser tests that don't need the real project: signs in anyone, serves `data` (rows per
// table, first page only), a complete licence, and records writes. Used by tests/*.mock.e2e.js.
const UID = '00000000-0000-4000-8000-00000000000a';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'mock@example.com', user_metadata: { onboarded: true }, app_metadata: {} };
const now = new Date().toISOString();
const A = (id, name, extra = {}) => ({ id, user_id: UID, name, species: 'Carpet python', sex: 'Female', status: 'Active', dob: '2025-01-10', notes: 'Calm', updated_at: now, synced_at: now, created_at: now, ...extra });
/** Routes the project's requests in `ctx` to the fake. Returns { writes }: [{ table, method, body }]. */
async function mockSupabase(ctx, data) {
  const writes = [];
  await ctx.route(/supabase\.co\//, async route => {
    const u = new URL(route.request().url()), m = route.request().method();
    const J = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return J({});
    if (u.pathname.startsWith('/auth/v1/token')) return J({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user });
    if (u.pathname.startsWith('/auth/v1/user')) return J(user);
    if (u.pathname.startsWith('/auth/v1/')) return J({});
    const t = u.pathname.replace('/rest/v1/', '');
    if (m !== 'GET') { writes.push({ table: t, method: m, body: route.request().postData() }); return J(m === 'POST' ? [] : null, m === 'POST' ? 201 : 204); }
    const single = (route.request().headers()['accept'] || '').includes('vnd.pgrst.object');
    const lic = { full_name: 'Sam Seller', licence_no: 'WL123', address: '1 Example St' };
    if (t === 'licences') return J(single ? lic : [lic]);
    if (single) return J(null);
    if (t.startsWith('rpc/')) return J(null);
    const first = !u.searchParams.toString().includes('synced_at=gt');
    return J(first ? data[t] ?? [] : []);
  });
  return { writes };
}
module.exports = { mockSupabase, A, UID, now };
