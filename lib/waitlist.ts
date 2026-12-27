// Buyer waitlist (migration 033): who wants what. An entry matches an animal you still own of its species and sex
// whose ID, species or genes contain every word it wants (the Animals search). Online only.
import { supabase } from './supabase';
import { matches } from './animalFilter';

export type Wait = { id: string; name: string; contact: string | null; species: string | null; sex: 'Any' | 'Female' | 'Male';
  wants: string | null; notes: string | null; created_at: string; done_at: string | null };
type A = { id: string; name: string; species: string; sex: string; status: string };

export const wantMatches = (w: Pick<Wait, 'species' | 'sex' | 'wants'>, a: A, morph = '') =>
  a.status !== 'Sold' && (!w.species || a.species === w.species) && (w.sex === 'Any' || a.sex === w.sex) && matches(a as any, w.wants ?? '', morph);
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
