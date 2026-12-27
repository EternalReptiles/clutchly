import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { offspringOf, pedigree, siblings } from './lineage';
import { C, s } from './ui';

type A = { id: string; name: string; sex?: string; mother_id?: string | null; father_id?: string | null; pairing_id?: string | null };

/** Family on an animal's page: grandparents, parents, the animal, its clutchmates and offspring; tap one to open it. */
export function FamilyTree({ animal, animals, morphs }: { animal: A; animals: A[]; morphs?: Record<string, string> }) {
  const r = useRouter();
  const t = useMemo(() => pedigree(animals, animal), [animals, animal]);
  const sibs = useMemo(() => siblings(animals, animal), [animals, animal]);
  const kids = useMemo(() => offspringOf(animals, animal.id), [animals, animal.id]);
  if (!t.mother && !t.father && !sibs.length && !kids.length) return null;
  const Box = ({ x, role, label, self }: { x?: A; role: string; label?: string; self?: boolean }) => (
    <Pressable disabled={!x || self} onPress={() => x && r.push(`/animal/${x.id}`)} accessibilityRole={x && !self ? 'link' : undefined}
      accessibilityLabel={`${label ?? role}: ${x?.name ?? 'unknown'}`}
      style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: self ? C.ink : C.bd, borderRadius: 8, padding: 6, backgroundColor: self ? C.bg : C.card }}>
      <Text style={[s.mu, { fontSize: 11 }]} numberOfLines={1}>{role}</Text>
      <Text style={{ color: x ? C.ink : C.mu, fontWeight: self ? '700' : '400', textDecorationLine: x && !self ? 'underline' : 'none' }} numberOfLines={1}>{x?.name ?? '?'}</Text>
      {x && morphs?.[x.id] ? <Text style={[s.mu, { fontSize: 11 }]} numberOfLines={2}>{morphs[x.id]}</Text> : null}
    </Pressable>);
  const chips = (list: A[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
    {list.map(o => <Pressable key={o.id} onPress={() => r.push(`/animal/${o.id}`)} accessibilityRole="link" style={s.btn}>
      <Text style={{ color: C.ink }}>{o.name}</Text></Pressable>)}</View>;
  const gp = t.mm || t.mf || t.fm || t.ff;
  return (<View style={{ marginTop: 14 }}>
    <Text style={s.h}>Family tree</Text>
    {(t.mother || t.father) && <View style={{ gap: 6, marginTop: 6 }}>
      {gp && <View style={{ flexDirection: 'row', gap: 6 }}>
        {([['Mother\'s parents', t.mm, t.mf, 'Mother\'s'], ['Father\'s parents', t.fm, t.ff, 'Father\'s']] as const).map(([cap, f, m, who]) =>
          <View key={cap} style={{ flex: 1, minWidth: 0 }}><Text style={[s.mu, { fontSize: 11, marginBottom: 2 }]} numberOfLines={1}>{cap}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}><Box x={f} role="Female" label={`${who} mother`} /><Box x={m} role="Male" label={`${who} father`} /></View></View>)}</View>}
      <View style={{ flexDirection: 'row', gap: 6 }}><Box x={t.mother} role="Mother" /><Box x={t.father} role="Father" /></View>
      <View style={{ flexDirection: 'row' }}><Box x={animal} role="This animal" self /></View>
    </View>}
    {sibs.length > 0 && <><Text style={[s.mu, { marginTop: 8 }]}>Clutchmates ({sibs.length})</Text>{chips(sibs)}</>}
    {kids.length > 0 && <><Text style={[s.mu, { marginTop: 8 }]}>Offspring ({kids.length})</Text>{chips(kids)}</>}
  </View>);
}
