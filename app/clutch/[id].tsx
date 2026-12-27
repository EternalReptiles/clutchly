import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCollection } from '../../lib/derived';
import { fmt, today } from '../../lib/logic';
import { insertMany, update } from '../../lib/store';
import { useMorphs } from '../../lib/useGenes';
import { Btn, C, DateField, Input, notify, s } from '../../lib/ui';

const SEXES = ['Female', 'Male', 'Unknown'];
type Row = { sex: string; grams: string };

/** Clutch sheet: every hatchling from one pairing on one screen, to set sex and log a weight for all of them at once. */
export default function Clutch() {
  const { id } = useLocalSearchParams<{ id: string }>(); const r = useRouter();
  const { ready, animals, pairings } = useCollection(); const morphs = useMorphs();
  const p = pairings.find(x => x.id === id);
  const young = useMemo(() => animals.filter(a => a.pairing_id === id)
    .sort((x, y) => String(x.name).localeCompare(String(y.name), undefined, { numeric: true })), [animals, id]);
  const [rows, setRows] = useState<Record<string, Row>>({}); const [day, setDay] = useState(today());
  const row = (aid: string, sex: string): Row => rows[aid] ?? { sex, grams: '' };
  const set = (aid: string, sex: string, patch: Partial<Row>) => setRows(x => ({ ...x, [aid]: { ...row(aid, sex), ...patch } }));
  if (!ready) return null;
  if (!p) return <View style={s.page}><Text style={s.mu}>Pairing not found.</Text></View>;
  const mother = animals.find(a => a.id === p.female_id), father = animals.find(a => a.id === p.male_id);
  const save = () => {
    const bad = young.find(a => { const g = row(a.id, a.sex).grams.trim(); return g && !(Number(g.replace(',', '.')) > 0 && Number(g.replace(',', '.')) < 100000); });
    if (bad) return notify('Check the weights', `${bad.name}: enter grams, e.g. 32.5`);
    let sexes = 0;
    for (const a of young) { const x = rows[a.id]; if (x && x.sex !== a.sex) { update('animals', a.id, { sex: x.sex }); sexes++; } }
    const w = young.flatMap(a => { const g = rows[a.id]?.grams.trim(); return g ? [{ animal_id: a.id, kind: 'weight', on_date: day, grams: Number(g.replace(',', '.')) }] : []; });
    if (w.length) insertMany('events', w);
    if (!sexes && !w.length) return notify('Nothing to save', 'Change a sex or enter a weight first.');
    setRows({}); notify('Saved', [sexes && `${sexes} sex${sexes === 1 ? '' : 'es'} set`, w.length && `${w.length} weight${w.length === 1 ? '' : 's'} logged`].filter(Boolean).join(', '));
  };
  const counts = SEXES.map(x => `${young.filter(a => row(a.id, a.sex).sex === x).length} ${x.toLowerCase()}`).join(' · ');
  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    <Text style={s.h}>{mother?.name ?? '?'} × {father?.name ?? '?'}</Text>
    <Text style={s.mu}>{p.hatched ? `Hatched ${fmt(p.hatched)} · ` : p.laid ? `Laid ${fmt(p.laid)} · ` : ''}{young.length} hatchling{young.length === 1 ? '' : 's'} · {counts}</Text>
    {young.length === 0 ? <Text style={[s.mu, { marginTop: 10 }]}>No hatchlings yet. Use Create hatchlings on the pairing first.</Text> : <>
      <DateField label="Weighed on" value={day} onChange={v => setDay(v || today())} />
      {young.map(a => { const x = row(a.id, a.sex); return (
        <View key={a.id} style={[s.card, { marginTop: 8 }]}>
          <View style={[s.row, { alignItems: 'center' }]}>
            <Text style={[s.h, { flex: 1, textDecorationLine: 'underline' }]} onPress={() => r.push(`/animal/${a.id}`)} accessibilityRole="link">{a.name}</Text>
            {a.last_weight != null && <Text style={s.mu}>last {a.last_weight} g</Text>}</View>
          {morphs[a.id] ? <Text style={s.mu}>{morphs[a.id]}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {SEXES.map(sx => <Btn key={sx} solid={x.sex === sx} t={sx} onPress={() => set(a.id, a.sex, { sex: sx })} />)}
            <View style={{ width: 110 }}><Input label={`${a.name} weight (g)`} keyboardType="decimal-pad" value={x.grams} onChangeText={v => set(a.id, a.sex, { grams: v })} placeholder="g" /></View>
          </View>
        </View>); })}
      <View style={{ marginTop: 14 }}><Btn solid t="Save all" onPress={save} /></View>
      <Text style={[s.mu, { marginTop: 8 }]}>Genes: open a hatchling to set its visual genes once they show.</Text>
    </>}
    <View style={{ height: 60 }} />
  </ScrollView>);
}
