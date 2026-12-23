// Handing an animal over to its buyer (migrations 015-020). The seller makes a one-time link; the buyer opens it,
// signs in and asks for the animal; the seller approves, and the buyer gets their own copy of the animal, its history,
// genes and photos, and the two swap licence details. These need a connection: the copy is made on the server.
import { Platform, Share } from 'react-native';
import brand from '../brand.json';
import { supabase } from './supabase';
import { getState } from './store';
import { fmt } from './logic';

export type Licence = { full_name?: string | null; licence_no?: string | null; region?: string | null; licence_class?: string | null;
  expires?: string | null; address?: string | null; phone?: string | null };
export type Transfer = { code: string; animal_id: string | null; new_animal_id: string | null; seller_id: string | null; accepted_by: string | null;
  requested_by: string | null; requested_at: string | null;
  from_name: string | null; include_notes: boolean; share_seller_licence: boolean; animal_name: string | null; species: string | null;
  created_at: string; expires_at: string; accepted_at: string | null; seller_licence: Licence | null; buyer_licence: Licence | null; batch?: string | null };
export type Preview = { code: string; from_name: string | null; expires_at: string; accepted: boolean; mine: boolean;
  name: string; species: string; sex: string; dob: string | null; feeds: number; sheds: number; weights: number;
  genes: { name: string; state: string; het_pct: number | null }[]; seller_licence: boolean;
  requested: boolean; requested_by_me: boolean; new_animal_id: string | null; photos: number };

export const PENDING_KEY = 'clutchly.pendingClaim';
export const FROM_KEY = 'clutchly.handoverFrom';

/** The code as typed or pasted (whole link, any case, with or without the dash) → 'K7QXM3PAZ9'. */
export const cleanCode = (s: string) => (s.trim().split('/').pop() ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
export const showCode = (c: string) => c.length === 10 ? `${c.slice(0, 5)}-${c.slice(5)}` : c;
export const claimLink = (c: string) => `${brand.siteUrl.replace(/\/+$/, '')}/app/claim/${showCode(c)}`;

/** An animal's handovers: the newest one out (as seller) and the one it arrived with (as buyer). Undefined when offline. */
export async function handoversOf(animalId: string): Promise<{ out: Transfer | null; in: Transfer | null } | undefined> {
  const r = await supabase.from('transfers').select('*').or(`animal_id.eq.${animalId},new_animal_id.eq.${animalId}`).order('created_at', { ascending: false });
  if (r.error) return undefined;
  const rows = r.data as Transfer[];
  return { out: rows.find(t => t.animal_id === animalId) ?? null, in: rows.find(t => t.new_animal_id === animalId) ?? null };
}
/** Every handover this user was part of, either side, newest first (accepted ones are the sales and purchases record). */
export async function allTransfers(): Promise<Transfer[]> {
  const r = await supabase.from('transfers').select('*').not('accepted_at', 'is', null).order('accepted_at', { ascending: false });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as Transfer[];
}
export async function createTransfer(animalId: string, fromName: string, includeNotes: boolean) {
  const r = await supabase.rpc('create_transfer', { p_animal: animalId, p_from_name: fromName, p_include_notes: includeNotes });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as string;
}
export async function cancelTransfer(code: string) { const r = await supabase.rpc('cancel_transfer', { p_code: code }); if (r.error) throw new Error(friendly(r.error.message)); }
export async function previewTransfer(code: string): Promise<Preview | null> {
  const r = await supabase.rpc('transfer_preview', { p_code: code });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as Preview | null;
}
/** Buyer: ask for the animal (the seller then approves or declines). */
export async function requestTransfer(code: string) {
  const r = await supabase.rpc('accept_transfer', { p_code: code });
  if (r.error) throw new Error(friendly(r.error.message));
}
export async function withdrawRequest(code: string) { const r = await supabase.rpc('withdraw_request', { p_code: code }); if (r.error) throw new Error(friendly(r.error.message)); }
export async function declineTransfer(code: string) { const r = await supabase.rpc('decline_transfer', { p_code: code }); if (r.error) throw new Error(friendly(r.error.message, 'seller')); }
/** Seller: approve. The Edge Function makes the copy and copies the photos. */
export async function approveTransfer(code: string): Promise<{ new_animal_id: string; photos: number; photos_failed: number }> {
  const r = await supabase.functions.invoke('handover-approve', { body: { code } });
  if (r.error) {
    let m = r.error.message;
    try { m = (await (r.error as any).context?.json())?.error ?? m; } catch { /* keep the generic message */ }
    throw new Error(friendly(m, 'seller'));
  }
  return r.data;
}
/** Seller: handovers waiting for their approval (for Overview). Empty when offline. */
export async function awaitingApproval(): Promise<Transfer[]> {
  const { data: s } = await supabase.auth.getSession(); const uid = s.session?.user.id; if (!uid) return [];
  const r = await supabase.from('transfers').select('*').eq('seller_id', uid).not('requested_by', 'is', null).is('accepted_at', null).gt('expires_at', new Date().toISOString());
  return r.error ? [] : r.data as Transfer[];
}

// Bulk handover (migration 027): one link for several animals. Each animal still has its own handover underneath;
// the link's code is the batch code. Approving approves each one (through the Edge Function, so photos copy too).
export type BatchItem = Preview & { code: string };
export type BatchPreview = { code: string; from_name: string | null; expires_at: string; mine: boolean; items: BatchItem[] };
export async function createBatch(animalIds: string[], fromName: string, includeNotes: boolean) {
  const r = await supabase.rpc('create_transfer_batch', { p_animals: animalIds, p_from_name: fromName, p_include_notes: includeNotes });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as string;
}
export async function batchPreview(code: string): Promise<BatchPreview | null> {
  const r = await supabase.rpc('batch_preview', { p_code: code });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as BatchPreview | null;
}
/** Buyer: ask for every animal still waiting in the batch. Returns how many. */
export async function requestBatch(code: string) {
  const r = await supabase.rpc('request_batch', { p_code: code });
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data as number;
}
const batchCall = (fn: string, who: 'buyer' | 'seller' = 'buyer') => async (code: string) => {
  const r = await supabase.rpc(fn, { p_code: code }); if (r.error) throw new Error(friendly(r.error.message, who));
};
export const withdrawBatch = batchCall('withdraw_batch');
export const declineBatch = batchCall('decline_batch', 'seller');
export const cancelBatch = batchCall('cancel_batch', 'seller');
/** Seller: the handovers in one of their batches (any state), by animal name. Undefined when offline. */
export async function batchTransfers(code: string): Promise<Transfer[] | undefined> {
  const r = await supabase.from('transfers').select('*').eq('batch', cleanCode(code)).order('animal_name');
  return r.error ? undefined : r.data as Transfer[];
}
/** Seller: their bulk links not yet fully handed over, newest first: { batch, items }. */
export async function openBatches(): Promise<{ batch: string; items: Transfer[] }[]> {
  const { data: s } = await supabase.auth.getSession(); const uid = s.session?.user.id; if (!uid) return [];
  const r = await supabase.from('transfers').select('*').eq('seller_id', uid).not('batch', 'is', null).gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (r.error) return [];
  const by = new Map<string, Transfer[]>();
  for (const t of r.data as Transfer[]) (by.get(t.batch!) ?? by.set(t.batch!, []).get(t.batch!)!).push(t);
  return [...by].filter(([, items]) => items.some(t => !t.accepted_at)).map(([batch, items]) => ({ batch, items }));
}
/** Seller: approve every requested handover in the batch, one by one. Stops at the first one the server refuses. */
export async function approveBatch(items: Transfer[], onProgress?: (done: number) => void) {
  let done = 0, photos = 0, photosFailed = 0; let error: string | null = null;
  for (const t of items.filter(x => x.requested_by && !x.accepted_at)) {
    try { const x = await approveTransfer(t.code); photos += x.photos; photosFailed += x.photos_failed; onProgress?.(++done); }
    catch (e: any) { error = `${t.animal_name ?? 'An animal'}: ${e.message}`; break; }
  }
  return { done, photos, photosFailed, error };
}
export async function shareBatchLink(count: number, code: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  return shareText(claimLink(code), `Here are the records for your ${count} animals: feeding, sheds, weights and genes. Open this link to add them to your free ${brand.name} account: ${claimLink(code)}`);
}

export function friendly(m: string, who: 'buyer' | 'seller' = 'buyer') {
  if (/(create_transfer_batch|batch_preview|request_batch|_batch)\b.*(schema cache|does not exist)|Could not find the function public\.\w*batch/.test(m)) return 'Links for several animals aren\'t switched on yet. Make a PDF for now, or a link from each animal\'s page.';
  if (/batch_has_request/.test(m)) return 'Someone has already asked for one of these animals on its own link. Approve or decline that first (on its page).';
  if (/batch_too_big/.test(m)) return 'Up to 100 animals per link.';
  if (/transfer_requested/.test(m)) return 'Someone else has already asked for this animal. If that wasn\'t you, contact the seller.';
  if (/transfer_no_request/.test(m)) return 'Nobody has asked for this animal yet.';
  if (/buyer_licence_missing/.test(m)) return 'The buyer\'s licence details are incomplete. Ask them to finish them (Account > Wildlife licence), then approve again.';
  if (who === 'seller' && /free_limit_reached/.test(m)) return 'The buyer\'s free plan is full. Ask them to go Pro or mark an animal Sold, then approve again.';
  if (/transfer_not_found/.test(m)) return 'This link has expired or was cancelled. Ask the seller for a new one.';
  if (/transfer_used/.test(m)) return 'This animal has already been added to a collection.';
  if (/transfer_own_animal/.test(m)) return 'This is your own animal. Send the link to the buyer.';
  if (/free_limit_reached/.test(m)) return `Free accounts can have up to ${getState().plan.freeAnimals} animals (Sold ones don't count). Go Pro, or mark an animal Sold, to add this one.`;
  if (/not_signed_in/.test(m)) return 'Sign in first.';
  if (/seller_licence_missing/.test(m)) return 'The seller\'s licence details are incomplete. Ask them to finish them (Account > Wildlife licence), then try again.';
  if (/licence_required/.test(m)) return 'Add your full name, wildlife licence number and address first (Account > Wildlife licence). They\'re swapped with the other person in every handover.';
  if (/fetch|network/i.test(m)) return 'No connection. Handovers need the internet; try again when you\'re online.';
  return m;
}

/** Share sheet on phones; the browser's share, or copy to the clipboard, on the web. 'cancelled' when the person
 * closed the share sheet; 'failed' when neither worked (the link is on screen to copy by hand). */
export async function shareLink(name: string, code: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const link = claimLink(code);
  return shareText(link, `Here are the records for ${name}: feeding, sheds, weights and genes. Open this link to add them to your free ${brand.name} account: ${link}`);
}
export async function shareText(link: string, message: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (Platform.OS !== 'web') { try { await Share.share({ message }); return 'shared'; } catch { return 'failed'; } }
  const nav = globalThis.navigator as any;
  if (nav?.share) {
    try { await nav.share({ text: message }); return 'shared'; } catch (e: any) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  try { await nav.clipboard.writeText(link); return 'copied'; } catch { return 'failed'; }
}

// Wildlife licence (table licences, one row per user; Account > Wildlife licence).
export const REGIONS = ['QLD', 'NSW', 'VIC', 'SA', 'WA', 'TAS', 'NT', 'ACT', 'Other'];
export async function getLicence(): Promise<Licence | null> {
  const r = await supabase.from('licences').select('full_name,licence_no,region,licence_class,expires,address,phone').maybeSingle();
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data;
}
export async function saveLicence(l: Licence) {
  const { data } = await supabase.auth.getSession(); const uid = data.session?.user.id; if (!uid) throw new Error('Sign in first.');
  const r = await supabase.from('licences').upsert({ user_id: uid, ...l, updated_at: new Date().toISOString() });
  if (r.error) throw new Error(friendly(r.error.message));
}
export const hasLicence = (l?: Licence | null) => !!(l && (l.licence_no?.trim() || l.full_name?.trim()));
/** What every handover needs from both people (the server checks the same). */
export const licenceComplete = (l?: Licence | null) => !!(l?.full_name?.trim() && l.licence_no?.trim() && l.address?.trim());
export const SWAP_TEXT = 'Your full name, wildlife licence number and address go to the other person, and theirs come to you, so you both have them for your records.';
export const BUYER_SWAP_TEXT = 'Your full name, wildlife licence number and address go to the seller with your request; theirs come to you when they approve.';
/** Licence details as lines of text, for showing and for sharing a record. */
export const licenceLines = (l: Licence) => [l.full_name, [l.licence_no && `Licence ${l.licence_no}`, l.region, l.licence_class].filter(Boolean).join(' · '),
  l.expires && `Expires ${fmt(l.expires)}`, l.address, l.phone].filter(Boolean) as string[];
