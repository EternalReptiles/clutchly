// The email text for seller-notify (pure, so it can be tested: tests/sellerNotify.test.mjs).
export type FormRow = { code: string; full_name: string | null; licence_no: string | null; expires: string | null };
export type ReqRow = { code: string; batch: string | null; animal_name: string | null; buyer_licence: { full_name?: string | null } | null };
const site = (s: string) => s.replace(/\/+$/, '');
const dash = (c: string) => c.length === 10 ? `${c.slice(0, 5)}-${c.slice(5)}` : c;

export function formEmail(f: FormRow, siteUrl: string) {
  const who = f.full_name?.trim() || 'Your buyer';
  return { subject: `${who} filled in your buyer details form`,
    text: [`${who} has filled in the buyer details form you sent (${dash(f.code)}).`, '',
      'To put their details on a buyer record: open Clutchly, go to Animals > Hand over > PDF (or an animal\'s Buyer record), tap Check for answers, then Use these details.', '',
      `${site(siteUrl)}/app/handover`].join('\n') };
}
export function requestEmail(rows: ReqRow[], siteUrl: string) {
  const who = rows[0]?.buyer_licence?.full_name?.trim() || 'A buyer';
  const names = rows.map(r => r.animal_name || 'an animal'); const n = rows.length;
  const batch = rows[0]?.batch;
  const list = n <= 6 ? names.join(', ') : `${names.slice(0, 5).join(', ')} and ${n - 5} more`;
  return { subject: n === 1 ? `${who} has asked for ${names[0]}` : `${who} has asked for ${n} animals`,
    text: [`${who} has asked for ${n === 1 ? names[0] : `${n} animals (${list})`} on your handover link.`, '',
      'Check their name and licence, then approve or decline in Clutchly' + (batch ? ':' : ' (it\'s on your Overview).'), '',
      batch ? `${site(siteUrl)}/app/handover?batch=${batch}` : `${site(siteUrl)}/app`].join('\n') };
}
