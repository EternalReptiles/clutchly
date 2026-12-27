// The Animals list's search, filters and sort (pure; tests/animalFilter.test.mjs). Search matches the ID, species and
// genes ("jaguar", "het albino"); filters: sex, species, owned/sold, and not fed for N days or more.
// Sold animals are left out unless asked for: the list is the collection you have now.
import { diffDays, LOST, isOwned } from './logic';

export type ListAnimal = { id: string; name: string; species: string; sex: string; status: string; dob?: string | null;
  last_feed?: string | null; created_at?: string | null };
export type ListFilter = { q: string; sex: string; species: string; status: string; notFed: number; sort: string };
export const ANY = 'Any';
export const SEXES_F = [ANY, 'Female', 'Male', 'Unknown'];
export const OWNED = 'Owned', ALL = 'All';
export const LOST_F = 'Died or escaped';
export const STATUSES_F = [OWNED, 'Sold', LOST_F, ALL];
export const NOT_FED = [0, 14, 30, 60];   // 0: any
export const SORTS = ['ID', 'Species', 'Longest unfed', 'Youngest', 'Newest added'];
export const DEFAULT_FILTER: ListFilter = { q: '', sex: ANY, species: ANY, status: OWNED, notFed: 0, sort: 'ID' };

const byId = (a: ListAnimal, b: ListAnimal) => a.name.localeCompare(b.name, undefined, { numeric: true });
/** Every word typed must appear in the ID, species or genes (any order, any case). */
export function matches(a: ListAnimal, q: string, morph = '') {
  const hay = `${a.name} ${a.species} ${morph}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}
/** A filter saved before sold animals were hidden by default ("Any") now means owned only. */
export const upgradeFilter = <T extends { status: string }>(f: T): T => f.status === ANY ? { ...f, status: OWNED } : f;
export function filterAnimals<T extends ListAnimal>(rows: T[], f: ListFilter, morphs: Record<string, string>, today: string): T[] {
  const out = rows.filter(a => matches(a, f.q, morphs[a.id])
    && (f.sex === ANY || a.sex === f.sex) && (f.species === ANY || a.species === f.species)
    && (f.status === ALL || (f.status === 'Sold' ? a.status === 'Sold' : f.status === LOST_F ? LOST.includes(a.status) : isOwned(a)))
    && (!f.notFed || (isOwned(a) && (!a.last_feed || diffDays(today, a.last_feed) >= f.notFed))));
  const s = f.sort;
  return out.sort(s === 'Species' ? (a, b) => a.species.localeCompare(b.species) || byId(a, b)
    : s === 'Longest unfed' ? (a, b) => (a.last_feed ?? '').localeCompare(b.last_feed ?? '') || byId(a, b)   // never fed first
    : s === 'Youngest' ? (a, b) => (b.dob ?? '').localeCompare(a.dob ?? '') || byId(a, b)
    : s === 'Newest added' ? (a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || byId(a, b)
    : byId);
}
/** How many filters differ from the defaults (search and sort aside), for the button's label. */
export const activeFilters = (f: ListFilter) => [f.sex !== ANY, f.species !== ANY, f.status !== OWNED, f.notFed > 0].filter(Boolean).length;
