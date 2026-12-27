// Animals > Cleaning: enclosures due a full clean (how often is set per species on the Season tab, or on an animal's
// page), and ticking them off as cleaned today.
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { fmt, today } from '../lib/logic';
import { useCollection } from '../lib/derived';
import { insertMany } from '../lib/store';
import { Btn, C, Card, notify, s } from '../lib/ui';
import { cleans } from '../lib/cleaning';

export default function Cleaning() {
  const r = useRouter(); const { ready, animals, events, seasons } = useCollection(); const t = today();
  const [done, setDone] = useState<Set<string>>(new Set());
  const list = useMemo(() => cleans(animals as any, events as any, seasons, t), [animals, events, seasons, t]);
  if (!ready) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  const due = list.filter(x => x.isDue), later = list.filter(x => !x.isDue);
  const clean = (ids: string[]) => { insertMany('events', ids.map(animal_id => ({ animal_id, kind: 'clean', on_date: t, ok: null, food: null, grams: null })));
    setDone(d => new Set([...d, ...ids])); if (ids.length > 1) notify('Marked cleaned', `${ids.length} enclosures cleaned today.`); };
  const row = (x: typeof list[number]) => <View key={x.animal.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
    <Text style={{ color: C.ink, flex: 1, minWidth: 160 }}><Text onPress={() => r.push(`/animal/${x.animal.id}`)} accessibilityRole="link" style={{ fontWeight: '700', textDecorationLine: 'underline' }}>{x.animal.name}</Text>
      <Text style={s.mu}> · every {x.every} days · {x.last ? `last ${fmt(x.last)}` : 'never logged'}{!x.isDue ? ` · due ${fmt(x.due)}` : ''}</Text></Text>
    {done.has(x.animal.id) ? <Text style={{ color: C.ink, fontWeight: '700' }}>Cleaned ✓</Text> : <Btn t="Cleaned" onPress={() => clean([x.animal.id])} />}</View>;
  return (<ScrollView style={s.page}>
    <Text style={s.mu}>Set how often enclosures get a full clean for each species on the Season tab, or for one animal on its page.</Text>
    {!list.length && <Card><Text style={s.h}>No cleaning schedule yet</Text>
      <Text style={{ color: C.ink }}>On the Season tab, open a species and fill in "Full clean every (days)". Its animals then show here when they're due.</Text>
      <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn t="Open the Season tab" onPress={() => r.navigate('/settings')} /></View></Card>}
    {due.length > 0 && <Card><Text style={s.h}>Due now ({due.length})</Text>
      {due.filter(x => !done.has(x.animal.id)).length > 1 && <View style={{ marginTop: 6, alignSelf: 'flex-start' }}>
        <Btn solid t="Mark all cleaned today" onPress={() => clean(due.filter(x => !done.has(x.animal.id)).map(x => x.animal.id))} /></View>}
      {due.map(row)}</Card>}
    {later.length > 0 && <Card><Text style={s.h}>Coming up</Text>{later.slice(0, 50).map(row)}</Card>}
    <View style={{ height: 60 }} /></ScrollView>);
}
