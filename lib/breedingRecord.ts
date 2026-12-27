// An animal's breeding record (its page): every pairing it was in, newest first, with clutch, fertile eggs, babies
// (hatchlings recorded from that pairing) and totals. For a female, also the time between clutches. Pure; unit-tested
// in tests/breedingRecord.test.mjs.
type P = { id?: string; female_id?: string | null; male_id?: string | null; intro?: string | null; laid?: string | null; hatched?: string | null;
  clutch?: number | null; fertile?: number | null; created_at?: string | null };
type A = { id: string; name: string; pairing_id?: string | null };

export type BreedRow = { id: string; mate: string; mateId?: string; year: string; laid: string | null; hatched: string | null;
  eggs: number | null; fertile: number | null; babies: number };
export type BreedRecord = { rows: BreedRow[]; clutches: number; eggs: number; fertile: number; babies: number;
  fertileRate: number | null; hatchRate: number | null; avgClutch: number | null; gapDays: number | null };

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function breedingRecord(animalId: string, pairings: P[], animals: A[]): BreedRecord | null {
  const mine = pairings.filter(p => p.female_id === animalId || p.male_id === animalId);
  if (!mine.length) return null;
  const names = new Map(animals.map(a => [a.id, a.name]));
  const rows: BreedRow[] = mine.map(p => {
    const mateId = (p.female_id === animalId ? p.male_id : p.female_id) ?? undefined;
    const when = p.laid ?? p.intro ?? p.created_at ?? '';
    return { id: p.id ?? '', mate: (mateId && names.get(mateId)) || '?', mateId, year: when.slice(0, 4), laid: p.laid ?? null, hatched: p.hatched ?? null,
      eggs: p.clutch ?? null, fertile: p.fertile ?? null, babies: animals.filter(a => a.pairing_id && a.pairing_id === p.id).length };
  }).sort((x, y) => (y.laid ?? y.year).localeCompare(x.laid ?? x.year));
  const sum = (k: 'eggs' | 'fertile' | 'babies') => rows.reduce((n, r) => n + (r[k] ?? 0), 0);
  const withEggs = rows.filter(r => r.eggs);
  const fr = rows.filter(r => r.eggs && r.fertile != null), hr = rows.filter(r => r.fertile && r.babies);
  const lays = rows.map(r => r.laid).filter((d): d is string => !!d).sort();
  const gaps = lays.slice(1).map((d, i) => days(lays[i], d));
  return { rows, clutches: rows.filter(r => r.laid || r.eggs).length, eggs: sum('eggs'), fertile: sum('fertile'), babies: sum('babies'),
    fertileRate: fr.length ? Math.round(100 * fr.reduce((n, r) => n + r.fertile!, 0) / fr.reduce((n, r) => n + r.eggs!, 0)) : null,
    hatchRate: hr.length ? Math.min(100, Math.round(100 * hr.reduce((n, r) => n + r.babies, 0) / hr.reduce((n, r) => n + r.fertile!, 0))) : null,
    avgClutch: withEggs.length ? Math.round(10 * sum('eggs') / withEggs.length) / 10 : null,
    gapDays: gaps.length ? Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length) : null };
}
