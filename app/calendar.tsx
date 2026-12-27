import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCollection } from '../lib/derived';
import { calendar, type CalItem } from '../lib/calendar';
import { listHealth, type Health } from '../lib/health';
import { fmt, fmtDay, today } from '../lib/logic';
import { Btn, C, s } from '../lib/ui';

const ICON: Record<CalItem['kind'], string> = { feed: 'Feed', prelay: 'Shed', lay: 'Lay', hatch: 'Hatch', season: 'Season', clean: 'Clean', dose: 'Treatment' };

/** Calendar: the next weeks day by day; tap an entry to open it. */
export default function Calendar() {
  const { ready, animals, events, pairings, seasons } = useCollection(); const r = useRouter();
  const [weeks, setWeeks] = useState(8); const [doses, setDoses] = useState<Health[]>([]); const t = today();
  useFocusEffect(useCallback(() => { listHealth().then(setDoses, () => setDoses([])); }, []));
  const days = useMemo(() => calendar(animals as any, events as any, pairings, seasons, t, weeks * 7, doses), [animals, events, pairings, seasons, t, weeks, doses]);
  if (!ready) return null;
  return (<ScrollView style={s.page}>
    <Text style={s.mu}>The next {weeks} weeks. Feeds, cleans and treatments show the next one due; past-due ones are under today.</Text>
    {days.length === 0 && <Text style={[s.mu, { marginTop: 12 }]}>Nothing coming up. Pairing and cleaning dates appear once they're set on the Season tab.</Text>}
    {days.map(d => <View key={d.date} style={[s.card, { marginTop: 10 }]}>
      <Text style={s.h}>{d.date === t ? `Today · ${fmtDay(d.date)}` : fmtDay(d.date)}</Text>
      {d.items.map((it, i) => <View key={i} style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        <Text style={[s.mu, { width: 74 }]}>{ICON[it.kind]}</Text>
        <Text style={{ flex: 1, color: it.since ? C.bad : C.ink, textDecorationLine: it.href ? 'underline' : 'none' }}
          onPress={it.href ? () => r.push(it.href as any) : undefined} accessibilityRole={it.href ? 'link' : undefined}>
          {it.text}{it.since ? ` (due ${fmt(it.since)})` : ''}</Text></View>)}
    </View>)}
    {weeks < 52 && <View style={{ marginTop: 12 }}><Btn t="Show more weeks" onPress={() => setWeeks(w => Math.min(52, w + 8))} /></View>}
    <View style={{ height: 60 }} />
  </ScrollView>);
}
