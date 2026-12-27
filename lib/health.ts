// Health log (migration 038): vet visits, medications and treatments, with courses ("every 7 days, 3 more doses")
// whose next dose shows on Overview when due. Online only.
import { supabase } from './supabase';
import { addDays } from './logic';

export const HEALTH_KINDS = ['Treatment', 'Medication', 'Vet visit', 'Other'] as const;
export type Health = { id: string; animal_id: string; on_date: string; kind: typeof HEALTH_KINDS[number]; title: string; note: string | null;
  every_days: number | null; doses_left: number | null; due_on: string | null; created_at: string };

/** The next dose's date: on_date + every_days while doses remain (doses_left null: keeps going until stopped). */
export const nextDue = (onDate: string, every: number | null, left: number | null) => every && (left == null || left > 0) ? addDays(onDate, every) : null;
/** The latest record of each animal's course (same title): only it carries the course's next due date. */
export function latestOfCourses(list: Health[]) {
  const latest = new Map<string, Health>();
  for (const h of list) { const k = `${h.animal_id}|${h.title.trim().toLowerCase()}`; const cur = latest.get(k);
    if (!cur || h.on_date > cur.on_date || (h.on_date === cur.on_date && h.created_at > cur.created_at)) latest.set(k, h); }
  return new Set([...latest.values()].map(h => h.id));
}
/** Courses with a dose due on or before `day`: the latest record of each animal and title, if it has a due date. */
export function dueDoses(list: Health[], day: string, owned?: Set<string>) {
  const latest = latestOfCourses(list);
  return list.filter(h => latest.has(h.id)).filter(h => h.due_on && h.due_on <= day && (!owned || owned.has(h.animal_id))).sort((a, b) => a.due_on!.localeCompare(b.due_on!));
}
export const courseText = (h: Pick<Health, 'every_days' | 'doses_left' | 'due_on'>) => !h.every_days ? ''
  : `every ${h.every_days} day${h.every_days === 1 ? '' : 's'}${h.doses_left != null ? `, ${h.doses_left} more dose${h.doses_left === 1 ? '' : 's'}` : ''}`;

export async function listHealth(animalId?: string): Promise<Health[]> {
  let q = supabase.from('health_records').select('*').order('on_date', { ascending: false }).order('created_at', { ascending: false });
  if (animalId) q = q.eq('animal_id', animalId);
  const r = await q; if (r.error) throw new Error(r.error.message);
  return r.data as Health[];
}
export async function addHealth(h: Omit<Health, 'id' | 'created_at' | 'due_on'>) {
  const r = await supabase.from('health_records').insert({ ...h, due_on: nextDue(h.on_date, h.every_days, h.doses_left) });
  if (r.error) throw new Error(r.error.message);
}
/** Record the next dose of a course as given on `day` (one fewer left), which moves its due date on. */
export const giveDose = (h: Health, day: string) => addHealth({ animal_id: h.animal_id, on_date: day, kind: h.kind, title: h.title, note: null,
  every_days: h.every_days, doses_left: h.doses_left != null ? Math.max(0, h.doses_left - 1) : null });
/** Stop reminding about a course (keeps the record). */
export async function stopCourse(id: string) {
  const r = await supabase.from('health_records').update({ due_on: null, doses_left: 0 }).eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
export async function deleteHealth(id: string) {
  const r = await supabase.from('health_records').delete().eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
