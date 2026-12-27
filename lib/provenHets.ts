// Proving out hets: a hatchling that shows a recessive gene (visual Albino) proves both its parents carry it. Suggest
// recording each parent as het (when it was possible het or had nothing recorded), and updating its clutchmates'
// possible-het odds from the now-proven parents. Pure; unit-tested in tests/provenHets.test.mjs.
import { canonical, hatchlingGenes, type AnimalGene, type Lib } from './genetics';

export type GeneRow = AnimalGene & { id?: string; animal_id: string };
export type Change = { animal_id: string; gene_key: string; state: 'het' | 'possible_het'; het_pct: number | null; row?: GeneRow; why: 'parent' | 'clutchmate' };

/**
 * Changes that follow from `kidId`'s visual recessive genes. `rows` is every animal_genes row; `clutch` the ids of the
 * kid's clutchmates (same pairing). Parents already het or visual for the gene stay as they are.
 */
export function provenHets(lib: Lib, kidId: string, motherId: string | null | undefined, fatherId: string | null | undefined,
  clutch: string[], rows: GeneRow[]): Change[] {
  if (!motherId || !fatherId) return [];
  const c = canonical(lib);
  const of = (id: string) => rows.filter(r => r.animal_id === id);
  const find = (id: string, key: string) => of(id).find(r => c(r.gene_key) === key);
  const proven = of(kidId).filter(r => r.state === 'visual' && lib.genes.get(r.gene_key)?.inheritance === 'recessive').map(r => c(r.gene_key));
  const out: Change[] = [];
  for (const key of new Set(proven)) {
    const parentsAfter: Record<string, AnimalGene[]> = {};
    let changed = false;
    for (const pid of [motherId, fatherId]) {
      const cur = find(pid, key);
      const after: AnimalGene[] = of(pid).filter(r => c(r.gene_key) !== key).map(r => ({ gene_key: c(r.gene_key), state: r.state, het_pct: r.het_pct }));
      if (cur && (cur.state === 'het' || cur.state === 'visual')) after.push({ gene_key: key, state: cur.state });
      else { after.push({ gene_key: key, state: 'het' }); out.push({ animal_id: pid, gene_key: cur?.gene_key ?? key, state: 'het', het_pct: null, row: cur, why: 'parent' }); changed = true; }
      parentsAfter[pid] = after;
    }
    if (!changed) continue;
    // Clutchmates not showing the gene: their odds of carrying it, from the parents as now recorded.
    const odds = hatchlingGenes(lib, parentsAfter[motherId], parentsAfter[fatherId]).find(g => g.gene_key === key);
    if (!odds || odds.state === 'visual') continue;
    for (const sib of clutch) {
      if (sib === kidId) continue;
      const cur = find(sib, key);
      if (cur && (cur.state === 'visual' || cur.state === 'het' || cur.state === 'super')) continue;
      const pct = odds.state === 'het' ? null : odds.het_pct ?? 50;
      if (cur && cur.state === odds.state && (cur.het_pct ?? null) === pct) continue;
      out.push({ animal_id: sib, gene_key: cur?.gene_key ?? key, state: odds.state as 'het' | 'possible_het', het_pct: pct, row: cur, why: 'clutchmate' });
    }
  }
  return out;
}
