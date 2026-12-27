// Account > Your data > Download animals (CSV): the collection as a spreadsheet, one row per animal (owned and sold).
import { toCsv } from './saveFile';
import { isOwned } from './logic';

type A = { id: string; name: string; species: string; sex: string; status: string; dob?: string | null; mother_id?: string | null;
  father_id?: string | null; notes?: string | null; last_feed?: string | null; last_shed?: string | null; last_weight?: number | null; created_at?: string | null };

export function collectionCsv(animals: A[], morphs: Record<string, string>) {
  const name = new Map(animals.map(a => [a.id, a.name]));
  const rows = [...animals].sort((a, b) => (isOwned(a) ? 0 : 1) - (isOwned(b) ? 0 : 1) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  return toCsv(['ID', 'Species', 'Sex', 'Genes', 'Hatched or born', 'Status', 'Last weight (g)', 'Last fed', 'Last shed', 'Mother', 'Father', 'Notes', 'Added'],
    rows.map(a => [a.name, a.species, a.sex, morphs[a.id] ?? '', a.dob ?? '', a.status, a.last_weight ?? '', a.last_feed ?? '', a.last_shed ?? '',
      a.mother_id ? name.get(a.mother_id) ?? '' : '', a.father_id ? name.get(a.father_id) ?? '' : '', a.notes ?? '', String(a.created_at ?? '').slice(0, 10)]));
}
