// Licence record report (pure; tests/recordReport.test.mjs): every animal that came in (hatched, bought) or went out
// (sold, died, escaped) between two dates, by species, from the Sales and purchases list and your animals. A summary to
// help fill in official wildlife records.
import type { Entry } from './records';
import { GONE } from './logic';

type A = { id: string; name: string; species: string; sex?: string; status: string; dob?: string | null; pairing_id?: string | null; lost_on?: string | null; lost_cause?: string | null;
  mother_id?: string | null; father_id?: string | null; created_at?: string };
export type Move = { day: string; species: string; animal: string; sex: string; move: 'Hatched or born' | 'Bought' | 'Sold' | 'Died' | 'Escaped'; person: string; details: string };

export function recordReport(list: Entry[], animals: A[], from: string, to: string) {
  const byId = new Map(animals.map(a => [a.id, a]));
  const moves: Move[] = [];
  for (const a of animals) {
    const day = a.dob || String(a.created_at ?? '').slice(0, 10);
    if (!a.pairing_id || !day || day < from || day > to) continue;
    const parents = [byId.get(a.mother_id ?? '')?.name, byId.get(a.father_id ?? '')?.name];
    moves.push({ day, species: a.species, animal: a.name, sex: a.sex ?? '', move: 'Hatched or born', person: '',
      details: parents[0] || parents[1] ? `Parents ${parents[0] ?? '?'} × ${parents[1] ?? '?'}` : '' });
  }
  for (const a of animals) {
    if ((a.status !== 'Died' && a.status !== 'Escaped') || !a.lost_on || a.lost_on < from || a.lost_on > to) continue;
    moves.push({ day: a.lost_on, species: a.species, animal: a.name, sex: a.sex ?? '', move: a.status, person: '', details: a.lost_cause ?? '' });
  }
  for (const e of list) {
    if (e.day < from || e.day > to) continue;
    for (const x of e.animals) {
      const a = x.id ? byId.get(x.id) : undefined;
      moves.push({ day: e.day, species: x.species || a?.species || 'Unknown species', animal: x.name, sex: a?.sex ?? '', move: e.dir,
        person: e.other[0] ?? '', details: e.other.slice(1).join(', ') });
    }
  }
  moves.sort((a, b) => a.species.localeCompare(b.species) || a.day.localeCompare(b.day) || a.animal.localeCompare(b.animal, undefined, { numeric: true }));
  const species = [...new Set(moves.map(m => m.species))].map(sp => {
    const m = moves.filter(x => x.species === sp);
    return { species: sp, moves: m, hatched: m.filter(x => x.move === 'Hatched or born').length, bought: m.filter(x => x.move === 'Bought').length,
      sold: m.filter(x => x.move === 'Sold').length, died: m.filter(x => x.move === 'Died').length, escaped: m.filter(x => x.move === 'Escaped').length, keptNow: animals.filter(a => a.species === sp && !GONE.includes(a.status)).length };
  });
  return { moves, species };
}
