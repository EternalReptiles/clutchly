// seller-notify: emails a seller when a buyer acts. Called by database triggers (migration 031) through pg_net:
//   { kind: 'form', code }     a buyer details form was filled in
//   { kind: 'request', code }  a buyer asked for an animal on a handover link (a bulk link's rows share a batch)
//   { kind: 'waitlist', code } someone added themselves with the waitlist link (code = the waitlist row id)
// One email per event (seller_notices), only if the seller hasn't turned it off (notification_settings.email_buyers).
// Secrets: CRON_SECRET (sent by the trigger, as for daily-digest), RESEND_API_KEY, optional SUPPORT_FROM and SITE_URL.
// Deploy with JWT verification off. ?dry=1 works it out and returns the email without sending or recording.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { formEmail, requestEmail, waitlistEmail } from './message.ts';

Deno.serve(async req => {
  if (!Deno.env.get('CRON_SECRET') || req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const body = await req.json().catch(() => ({})); const code = String(body.code ?? '');
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const siteUrl = Deno.env.get('SITE_URL') ?? 'https://clutchly.com.au';

  let seller: string, key: string, mail: { subject: string; text: string };
  if (body.kind === 'form') {
    const { data: f } = await db.from('buyer_forms').select('code,seller_id,submitted_at,full_name,licence_no,expires').eq('code', code).maybeSingle();
    if (!f?.submitted_at) return Response.json({ skipped: 'no such form' });
    seller = f.seller_id; key = `form:${f.code}`; mail = formEmail(f, siteUrl);
  } else if (body.kind === 'request') {
    const { data: t } = await db.from('transfers').select('code,batch,seller_id,requested_by,requested_at,accepted_at').eq('code', code).maybeSingle();
    if (!t?.requested_by || t.accepted_at) return Response.json({ skipped: 'no request' });
    const rows = t.batch
      ? (await db.from('transfers').select('code,batch,animal_name,buyer_licence').eq('batch', t.batch).eq('requested_by', t.requested_by).is('accepted_at', null).order('animal_name')).data ?? []
      : (await db.from('transfers').select('code,batch,animal_name,buyer_licence').eq('code', t.code)).data ?? [];
    seller = t.seller_id; key = `req:${t.batch ?? t.code}:${t.requested_by}:${t.requested_at}`; mail = requestEmail(rows, siteUrl);
  } else if (body.kind === 'waitlist') {
    const { data: w } = await db.from('waitlist').select('id,user_id,name,contact,species,sex,wants,notes,from_link').eq('id', code).maybeSingle();
    if (!w?.from_link) return Response.json({ skipped: 'no such entry' });
    seller = w.user_id; key = `wait:${w.id}`; mail = waitlistEmail(w, siteUrl);
  } else return Response.json({ error: 'bad kind' }, { status: 400 });

  const { data: ns } = await db.from('notification_settings').select('email_buyers').eq('user_id', seller).maybeSingle();
  if (ns && ns.email_buyers === false) return Response.json({ skipped: 'turned off' });
  const { data: u } = await db.auth.admin.getUserById(seller); const to = u?.user?.email;
  if (!to) return Response.json({ skipped: 'no email' });
  if (dry) return Response.json({ dry: true, key, mail });
  // Claim the event first, so the other rows of a bulk request don't send it again.
  const claim = await db.from('seller_notices').insert({ key });
  if (claim.error) return Response.json({ skipped: 'already sent' });
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return Response.json({ skipped: 'no RESEND_API_KEY' });
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: Deno.env.get('SUPPORT_FROM') ?? 'Clutchly <no-reply@clutchly.com.au>', to: [to], subject: mail.subject,
      text: `${mail.text}\n\n—\nYou can turn these emails off in Clutchly: Account > Notifications > Email me when a buyer responds.` }) }).catch(() => null);
  if (!r?.ok) { await db.from('seller_notices').delete().eq('key', key); return Response.json({ error: 'send failed', status: r?.status, detail: await r?.text().catch(() => '') }, { status: 502 }); }
  return Response.json({ sent: true });
});
