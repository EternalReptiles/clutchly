// Pairings > Season summary (pure; tests/seasonSummary.test.mjs). A breeding season runs 1 April to 31 March, so an
// Australian season (pairing in winter, hatching over summer) stays together: "2026–27". A pairing belongs to the
// season of its intro date (or lay date, or when it was entered).
type P = { id?: string; female_id?: string; male_id?: string; intro?: string | null; laid?: string | null; hatched?: string | null;
  clutch?: number | null; fertile?: number | null; created_at?: string };
type A = { id: string; name: string; status: string; pairing_id?: string | null };

export const seasonOf = (day: string) => { const y = +day.slice(0, 4), start = +day.slice(5, 7) >= 4 ? y : y - 1; return `${start}–${String(start + 1).slice(2)}`; };
const dayOf = (p: P) => p.intro || p.laid || String(p.created_at ?? '').slice(0, 10) || null;

export type Row = { id: string; female: string; male: string; laid: string | null; hatched: string | null; eggs: number | null; fertile: number | null;
  babies: number; sold: number; lost: number; here: number };
export function seasonSummary(pairings: P[], animals: A[], season: string) {
  const name = new Map(animals.map(a => [a.id, a.name]));
  const rows: Row[] = pairings.filter(p => p.id && dayOf(p) && seasonOf(dayOf(p)!) === season).map(p => {
    const kids = animals.filter(a => a.pairing_id === p.id); const sold = kids.filter(a => a.status === 'Sold').length;
    const lost = kids.filter(a => a.status === 'Died' || a.status === 'Escaped').length;
    return { id: p.id!, female: name.get(p.female_id ?? '') ?? '?', male: name.get(p.male_id ?? '') ?? '?', laid: p.laid ?? null, hatched: p.hatched ?? null,
      eggs: p.clutch ?? null, fertile: p.fertile ?? null, babies: kids.length, sold, lost, here: kids.length - sold - lost };
  }).sort((a, b) => a.female.localeCompare(b.female, undefined, { numeric: true }));
  const sum = (k: 'eggs' | 'fertile' | 'babies' | 'sold' | 'lost' | 'here') => rows.reduce((n, r) => n + (r[k] ?? 0), 0);
  const laidRows = rows.filter(r => r.laid || r.eggs);
  // Hatch rate: babies out of fertile eggs, counting only clutches with a fertile count and at least one baby entered.
  const rated = rows.filter(r => r.fertile && r.babies);
  return { rows, pairings: rows.length, clutches: laidRows.length, eggs: sum('eggs'), fertile: sum('fertile'), babies: sum('babies'),
    sold: sum('sold'), lost: sum('lost'), here: sum('here'),
    hatchRate: rated.length ? Math.round(100 * rated.reduce((n, r) => n + r.babies, 0) / rated.reduce((n, r) => n + r.fertile!, 0)) : null };
}
/** Seasons with pairings, newest first. */
export const seasonsOf = (pairings: P[]) => [...new Set(pairings.map(dayOf).filter(Boolean).map(d => seasonOf(d!)))].sort().reverse();
