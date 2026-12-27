// Buyer waitlist (migration 033): who wants what. An entry matches an animal you still own of its species and sex
// whose ID, species or genes contain every word it wants (the Animals search). Online only.
import { supabase } from './supabase';
import { matches } from './animalFilter';
import brand from '../brand.json';
import { cleanCode, shareText, showCode } from './transfers';
import { isOwned } from './logic';

export type Wait = { id: string; name: string; contact: string | null; species: string | null; sex: 'Any' | 'Female' | 'Male';
  wants: string | null; notes: string | null; created_at: string; done_at: string | null; from_link?: boolean };
type A = { id: string; name: string; species: string; sex: string; status: string };

export const wantMatches = (w: Pick<Wait, 'species' | 'sex' | 'wants'>, a: A, morph = '') =>
  isOwned(a) && (!w.species || a.species === w.species) && (w.sex === 'Any' || a.sex === w.sex) && matches(a as any, w.wants ?? '', morph);
/** What an entry is after, in words: "Female Jungle carpet python · jaguar het albino". */
export const wantText = (w: Pick<Wait, 'species' | 'sex' | 'wants'>) =>
  [[w.sex !== 'Any' ? w.sex : '', w.species ?? 'Any species'].filter(Boolean).join(' '), w.wants?.trim()].filter(Boolean).join(' · ');

export async function listWaitlist(): Promise<Wait[]> {
  const r = await supabase.from('waitlist').select('*').order('created_at');
  if (r.error) throw new Error(r.error.message);
  return r.data as Wait[];
}
export async function addWait(w: Omit<Wait, 'id' | 'created_at' | 'done_at'>) {
  const r = await supabase.from('waitlist').insert(w);
  if (r.error) throw new Error(r.error.message);
}
export async function setWaitDone(id: string, done: boolean) {
  const r = await supabase.from('waitlist').update({ done_at: done ? new Date().toISOString() : null }).eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
export async function deleteWait(id: string) {
  const r = await supabase.from('waitlist').delete().eq('id', id);
  if (r.error) throw new Error(r.error.message);
}

// The public waitlist link (migration 035): people add themselves without an account at /app/join/CODE.
export type JoinInfo = { from_name: string | null; mine: boolean; species: string[] };
export const joinLink = (c: string) => `${brand.siteUrl.replace(/\/+$/, '')}/app/join/${showCode(c)}`;
function friendlyJoin(m: string) {
  if (/waitlist_link|join_waitlist|Could not find the function|schema cache/.test(m) && /does not exist|Could not find|schema cache/.test(m)) return 'Waitlist links aren\'t switched on yet.';
  if (/link_not_found/.test(m)) return 'This link has been turned off. Ask the breeder for a new one.';
  if (/join_incomplete/.test(m)) return 'Add your name and a way to contact you.';
  if (/too_many_joins/.test(m)) return 'This waitlist is very busy today. Try again tomorrow.';
  if (/Failed to fetch|Network|network/.test(m)) return 'No connection. Try again when you\'re online.';
  return m;
}
/** Your link's code, making one the first time. `fresh` replaces it, so the old link stops working. */
export async function myJoinCode(fromName: string, fresh = false): Promise<string> {
  const r = await supabase.rpc('waitlist_link', { p_from_name: fromName, p_new: fresh });
  if (r.error) throw new Error(friendlyJoin(r.error.message));
  return r.data as string;
}
/** Your link's code if you've made one (doesn't make one). */
export async function currentJoinCode(): Promise<string | null> {
  const r = await supabase.from('waitlist_links').select('code').maybeSingle();
  if (r.error) throw new Error(friendlyJoin(r.error.message));
  return r.data?.code ?? null;
}
export async function turnOffJoinLink() {
  const r = await supabase.from('waitlist_links').delete().neq('code', '');
  if (r.error) throw new Error(friendlyJoin(r.error.message));
}
export async function joinInfo(code: string): Promise<JoinInfo | null> {
  const r = await supabase.rpc('waitlist_link_info', { p_code: cleanCode(code) });
  if (r.error) throw new Error(friendlyJoin(r.error.message));
  return r.data as JoinInfo | null;
}
export async function joinWaitlist(code: string, a: { name: string; contact: string; species: string | null; sex: string; wants: string; notes: string }) {
  const r = await supabase.rpc('join_waitlist', { p_code: cleanCode(code), p_name: a.name, p_contact: a.contact, p_species: a.species,
    p_sex: a.sex, p_wants: a.wants || null, p_notes: a.notes || null });
  if (r.error) throw new Error(friendlyJoin(r.error.message));
}
export const shareJoinLink = (code: string, who: string) => shareText(joinLink(code),
  `Want to be first to hear when I have an animal you're after? Join my waitlist (takes a minute, no account needed): ${joinLink(code)}`);

/** How to reach someone from their contact: an email, a phone number (text message), or something else (copy). */
export function contactKind(c: string | null): { kind: 'email' | 'sms' | 'other'; to: string } {
  const t = (c ?? '').trim(); const email = t.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  if (email) return { kind: 'email', to: email[0] };
  const digits = t.replace(/[^\d+]/g, '');
  if (/^\+?\d{8,15}$/.test(digits) && !/[a-z]/i.test(t.replace(/ph(one)?|mob(ile)?|:/gi, ''))) return { kind: 'sms', to: digits };
  return { kind: 'other', to: t };
}
/** A message offering someone on the waitlist an animal (or animals) that matches what they're after. */
export function offerText(w: Pick<Wait, 'name' | 'species' | 'sex' | 'wants'>, animals: { name: string; sex: string; species: string; morph?: string }[]) {
  const first = w.name.trim().split(/\s+/)[0];
  const one = (a: typeof animals[number]) => [a.sex !== 'Unknown' ? a.sex.toLowerCase() : '', a.morph || '', a.species].filter(Boolean).join(' ');
  const what = animals.length === 1 ? `a ${one(animals[0])} (${animals[0].name})` : `${animals.length} animals (${animals.map(a => a.name).join(', ')})`;
  return `Hi ${first}, you're on my waitlist for ${wantText(w).replace(/^Female |^Male /, s => s.toLowerCase())}. I've got ${what} that ${animals.length === 1 ? 'matches' : 'match'}. Are you still interested?`;
}
