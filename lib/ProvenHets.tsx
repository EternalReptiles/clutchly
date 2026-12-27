import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { provenHets, type GeneRow } from './provenHets';
import { useGeneLib } from './useGenes';
import { insert, update, useStore } from './store';
import { Btn, notify, s } from './ui';

/** On a hatchling's page: "Shows Albino, so MUM1 and DAD1 are proven het" with one button to record it. */
export function ProvenHets({ animal }: { animal: { id: string; mother_id?: string | null; father_id?: string | null; pairing_id?: string | null } }) {
  const st = useStore(); const lib = useGeneLib();
  const changes = useMemo(() => {
    const clutch = animal.pairing_id ? (st.animals as any[]).filter(a => a.pairing_id === animal.pairing_id).map(a => a.id) : [];
    return provenHets(lib, animal.id, animal.mother_id, animal.father_id, clutch, st.animal_genes as unknown as GeneRow[]);
  }, [lib, animal, st.animals, st.animal_genes]);
  if (!changes.length) return null;
  const name = (id: string) => (st.animals as any[]).find(a => a.id === id)?.name ?? '?';
  const gene = (k: string) => lib.genes.get(k)?.name ?? k;
  const parents = changes.filter(c => c.why === 'parent'), mates = changes.filter(c => c.why === 'clutchmate');
  const genes = [...new Set(parents.map(c => gene(c.gene_key)))].join(' and ');
  const apply = () => {
    for (const c of changes) {
      if (c.row?.id) update('animal_genes', c.row.id, { state: c.state, het_pct: c.het_pct });
      else insert('animal_genes', { animal_id: c.animal_id, gene_key: c.gene_key, state: c.state, het_pct: c.het_pct });
    }
    notify('Genes updated', `${parents.length} parent record${parents.length === 1 ? '' : 's'}${mates.length ? ` and ${mates.length} clutchmate${mates.length === 1 ? '' : 's'}` : ''} updated.`);
  };
  return (<View style={[s.card, { marginTop: 14 }]}>
    <Text style={s.h}>Proves a het</Text>
    <Text style={{ marginTop: 2 }}>This animal shows {genes}, so both parents carry it.</Text>
    {parents.map((c, i) => <Text key={'p' + i} style={s.mu}>{name(c.animal_id)}: {c.row ? `${c.row.state === 'possible_het' ? `${c.row.het_pct ?? 50}% possible het` : c.row.state}` : 'not recorded'} → het {gene(c.gene_key)}</Text>)}
    {mates.length > 0 && <Text style={[s.mu, { marginTop: 4 }]}>Clutchmates that don't show it: {mates.map(c => name(c.animal_id)).join(', ')} → {mates[0].het_pct ? `${mates[0].het_pct}% possible het` : 'het'} {gene(mates[0].gene_key)}</Text>}
    <View style={{ alignSelf: 'flex-start', marginTop: 8 }}><Btn solid t="Update parents and clutchmates" onPress={apply} /></View>
  </View>);
}
