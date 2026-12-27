// Set the mother and father of several animals at once (e.g. a clutch added before pairings were recorded), so their
// family trees fill in. Opened from Animals > Set parents, or an animal's family tree (that animal ticked).
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isOwned } from '../lib/logic';
import { useStore, update } from '../lib/store';
import { useMorphs } from '../lib/useGenes';
import { ParentPicker } from '../lib/ParentPicker';
import { Btn, C, Check, Input, notify, s } from '../lib/ui';

export default function SetParents() {
  const { pick } = useLocalSearchParams<{ pick?: string }>(); const r = useRouter();
  const st = useStore(); const morphs = useMorphs();
  const [mother, setMother] = useState<string | null>(null); const [father, setFather] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set(pick ? [pick] : [])); const [q, setQ] = useState(''); const [sold, setSold] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => (st.animals as any[])
    .filter(a => a.id !== mother && a.id !== father && (sold || isOwned(a) || picked.has(a.id)))
    .filter(a => words.every(w => `${a.name} ${a.species} ${morphs[a.id] ?? ''}`.toLowerCase().includes(w)))
    .sort((x, y) => String(x.name).localeCompare(String(y.name), undefined, { numeric: true })), [st.animals, mother, father, sold, q, morphs, picked]);
  const chosen = [...picked].filter(id => id !== mother && id !== father);
  const toggle = (id: string) => { const n = new Set(picked); n.has(id) ? n.delete(id) : n.add(id); setPicked(n); };
  const save = () => {
    if (!mother && !father) return notify('Choose a mother or a father');
    for (const id of chosen) {
      const a = (st.animals as any[]).find(x => x.id === id); if (!a) continue;
      const m = mother ?? a.mother_id ?? null, f = father ?? a.father_id ?? null;
      const keep = a.pairing_id && (st.pairings as any[]).some(p => p.id === a.pairing_id && p.female_id === m && p.male_id === f);
      update('animals', id, { mother_id: m, father_id: f, pairing_id: keep ? a.pairing_id : null });
    }
    notify(`Parents set for ${chosen.length} animal${chosen.length === 1 ? '' : 's'}`); r.back();
  };
  return (<View style={{ flex: 1, backgroundColor: C.bg }}><ScrollView contentContainerStyle={s.page}>
    <Text style={s.mu}>Choose the parents, tick their offspring, then save. Leave one parent unset to keep each animal's existing one.</Text>
    <ParentPicker label="Mother" sex="Female" animals={st.animals as any} value={mother} onChange={setMother} morphs={morphs} exclude={[]} />
    <ParentPicker label="Father" sex="Male" animals={st.animals as any} value={father} onChange={setFather} morphs={morphs} exclude={[]} />
    <Text style={[s.h, { marginTop: 14 }]}>Offspring ({chosen.length} ticked)</Text>
    <Input placeholder="Search by ID, species or gene" value={q} onChangeText={setQ} accessibilityLabel="Search animals" />
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
      <Btn t="Tick all shown" onPress={() => setPicked(new Set([...picked, ...shown.map(a => a.id)]))} />
      <Btn t="Clear" onPress={() => setPicked(new Set())} /></View>
    <Check on={sold} set={setSold} t="Show sold, died and escaped animals" />
    {shown.map(a => <Check key={a.id} on={picked.has(a.id)} set={() => toggle(a.id)} t={[a.name, a.species, morphs[a.id], a.sex].filter(Boolean).join(' · ')} />)}
    <View style={{ height: 100 }} />
  </ScrollView>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 24, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.bd }}>
      <Btn solid disabled={!chosen.length || (!mother && !father)} onPress={save}
        t={!mother && !father ? 'Choose a parent' : chosen.length ? `Set parents for ${chosen.length} animal${chosen.length === 1 ? '' : 's'}` : 'Tick the offspring'} /></View>
  </View>);
}
