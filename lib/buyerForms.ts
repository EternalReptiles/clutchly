// Buyer details forms (migration 029): the seller sends a buyer who doesn't use the app a link to a form for their
// wildlife licence details; the buyer fills it in without an account, and the seller puts the answers on a buyer PDF.
import brand from '../brand.json';
import { supabase } from './supabase';
import { cleanCode, shareText, showCode } from './transfers';

export type BuyerForm = { code: string; from_name: string | null; created_at: string; expires_at: string; submitted_at: string | null;
  full_name: string | null; licence_no: string | null; region: string | null; licence_class: string | null; expires: string | null;
  address: string | null; phone: string | null; email: string | null };
export type FormInfo = { from_name: string | null; submitted: boolean; expires_at: string; mine: boolean };
export type FormAnswers = { full_name: string; licence_no: string; address: string; region?: string | null; licence_class?: string;
  expires?: string | null; phone?: string; email?: string };

export const formLink = (c: string) => `${brand.siteUrl.replace(/\/+$/, '')}/app/details/${showCode(c)}`;

function friendlyForm(m: string) {
  if (/buyer_form|Could not find the function|schema cache/.test(m) && /does not exist|Could not find|schema cache/.test(m)) return 'Buyer forms aren\'t switched on yet.';
  if (/form_not_found/.test(m)) return 'This form has expired or was deleted. Ask the seller for a new link.';
  if (/form_submitted/.test(m)) return 'This form has already been filled in. To change your details, ask the seller for a new link.';
  if (/form_incomplete/.test(m)) return 'Fill in your full name, licence number and address.';
  if (/too_many_forms/.test(m)) return 'That\'s a lot of forms today. Try again tomorrow.';
  if (/Failed to fetch|Network|network/.test(m)) return 'No connection. Try again when you\'re online.';
  return m;
}

export async function createBuyerForm(fromName: string): Promise<string> {
  const r = await supabase.rpc('create_buyer_form', { p_from_name: fromName });
  if (r.error) throw new Error(friendlyForm(r.error.message));
  return r.data as string;
}
/** The seller's forms from the last 30 days, newest first. */
export async function myBuyerForms(): Promise<BuyerForm[]> {
  const r = await supabase.from('buyer_forms').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(20);
  if (r.error) throw new Error(friendlyForm(r.error.message));
  return r.data as BuyerForm[];
}
export async function deleteBuyerForm(code: string) {
  const r = await supabase.from('buyer_forms').delete().eq('code', code);
  if (r.error) throw new Error(friendlyForm(r.error.message));
}
export async function formInfo(code: string): Promise<FormInfo | null> {
  const r = await supabase.rpc('buyer_form_info', { p_code: cleanCode(code) });
  if (r.error) throw new Error(friendlyForm(r.error.message));
  return r.data as FormInfo | null;
}
export async function submitForm(code: string, a: FormAnswers) {
  const r = await supabase.rpc('submit_buyer_form', { p_code: cleanCode(code), p_full_name: a.full_name, p_licence_no: a.licence_no,
    p_address: a.address, p_region: a.region ?? null, p_licence_class: a.licence_class ?? null, p_expires: a.expires || null,
    p_phone: a.phone ?? null, p_email: a.email ?? null });
  if (r.error) throw new Error(friendlyForm(r.error.message));
}
export const shareFormLink = (code: string) => shareText(formLink(code),
  `Please fill in your wildlife licence details for my records of the sale (takes a minute, no account needed): ${formLink(code)}`);
/** The buyer's lines for the PDF: licence number with state, class and expiry; address with phone. */
export function pdfFields(f: BuyerForm, fmtDate: (d: string) => string) {
  const extra = [f.region, f.licence_class, f.expires && `expires ${fmtDate(f.expires)}`].filter(Boolean).join(', ');
  return { name: f.full_name ?? '', licence: (f.licence_no ?? '') + (extra ? ` (${extra})` : ''),
    address: [f.address, f.phone && `Ph ${f.phone}`].filter(Boolean).join(' · ') };
}
