// After scanning a label: log a feed, refusal, shed or weight for that animal in one tap, then scan the next one.
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useStore, insert } from './store';
import { fmt, interval, nextFeed, seasonFor, today } from './logic';
import { useMorphs } from './useGenes';
import { Btn, C, Input, s } from './ui';

export function QuickLog({ id, onNext, onOpen }: { id: string; onNext: () => void; onOpen: () => void }) {
  const st = useStore(); const morphs = useMorphs();
  const a = (st.animals as any[]).find(x => x.id === id);
  const ev = useMemo(() => (st.events as any[]).filter(e => e.animal_id === id).sort((x, y) => y.on_date.localeCompare(x.on_date) || String(y.created_at ?? '').localeCompare(String(x.created_at ?? ''))), [st.events, id]);
  const lastFeed = ev.find(e => e.kind === 'feed' && e.ok !== null);
  const lastFood = ev.find(e => e.kind === 'feed' && e.ok && e.food)?.food ?? '';
  const [food, setFood] = useState(lastFood); const [g, setG] = useState(''); const [done, setDone] = useState<string[]>([]);
  if (!a) return null;
  const sc = seasonFor(st.season_settings as any, a.species);
  const due = nextFeed({ ...a, last_feed: ev.find(e => e.kind === 'feed')?.on_date ?? null }, sc);
  const log = (kind: string, extra: Record<string, unknown>, what: string) => {
    insert('events', { animal_id: id, kind, on_date: today(), ok: null, food: null, grams: null, note: null, ...extra }); setDone(d => [...d, what]);
  };
  const weigh = () => { const n = parseFloat(g.replace(',', '.')); if (n > 0) { log('weight', { grams: n }, `${n} g`); setG(''); } };
  return (<View style={[s.page, { gap: 0 }]}>
    <Text style={[s.h, { fontSize: 24 }]}>{a.name}</Text>
    <Text style={s.mu}>{[a.species, morphs[a.id], a.sex].filter(Boolean).join(' · ')}</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>
      {lastFeed ? `Last ${lastFeed.ok ? 'fed' : 'refused'} ${fmt(lastFeed.on_date)}${lastFeed.food ? ` (${lastFeed.food})` : ''}. ` : 'No feeds logged. '}
      {due <= today() ? 'Due now.' : `Next due ${fmt(due)} (every ${interval(a, sc)} days).`}</Text>
    <Input label="Food" value={food} onChangeText={setFood} placeholder="e.g. medium rat" />
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
      <Btn solid t="Fed" onPress={() => log('feed', { ok: true, food: food.trim() || null }, 'Fed')} />
      <Btn t="Refused" onPress={() => log('feed', { ok: false, food: food.trim() || null }, 'Refused')} />
      <Btn t="In shed" onPress={() => log('in_shed', {}, 'In shed')} />
      <Btn t="Shed" onPress={() => log('shed', {}, 'Shed')} />
      <Btn t="Cleaned" onPress={() => log('clean', {}, 'Cleaned')} /></View>
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end', marginTop: 4 }}>
      <View style={{ flex: 1 }}><Input label="Weight (g)" keyboardType="decimal-pad" value={g} onChangeText={setG} placeholder="g" /></View>
      <Btn t="Save weight" onPress={weigh} /></View>
    {done.length > 0 && <Text style={{ color: C.ink, marginTop: 10, fontWeight: '600' }} accessibilityLiveRegion="polite">Logged today: {done.join(', ')}</Text>}
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
      <View style={{ flex: 1 }}><Btn solid t="Scan next label" onPress={onNext} /></View>
      <Btn t="Open page" onPress={onOpen} /></View>
  </View>);
}
