import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { dayText, estimates, fmt, incubationDay, pairStatus, seasonFor, today } from '../../lib/logic';
import { speciesInfo, words } from '../../lib/species';
import { useCollection } from '../../lib/derived';
import { EmptyState } from '../../lib/Brand';
import { sync } from '../../lib/store';
import { Btn, C, Card, s } from '../../lib/ui';
export default function Pairings() {
  const { ready, animals: list, pairings, seasons: cfg } = useCollection(); const r = useRouter();
  const animals = useMemo(() => Object.fromEntries(list.map(a => [a.id, a])), [list]);
  const rows = useMemo(() => [...pairings].sort((a, b) => (b.intro ?? '').localeCompare(a.intro ?? '')), [pairings]);
  const [refreshing, setRefreshing] = useState(false); const t = today();
  const refresh = async () => { setRefreshing(true); await sync(); setRefreshing(false); };
  return (<View style={s.page}><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Btn solid t="+ New pairing" onPress={() => r.push('/pairing/new')} /></View>
    <Btn t="Morph calculator" onPress={() => r.push('/calculator')} /></View>
    <View style={{ marginTop: 6 }}><Btn t="Season summary" onPress={() => r.push('/season-summary')} /></View>
    <FlatList data={rows} keyExtractor={p => p.id!}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.ink} />}
      ListEmptyComponent={ready ? <EmptyState title="No pairings yet" text="Start one when a pair goes in together, and follow it through to hatchlings." /> : <Text style={[s.mu, { marginTop: 12 }]}>Loading…</Text>}
      renderItem={({ item: p }) => {
        const f = animals[p.female_id!]; const sc = seasonFor(cfg, f?.species || 'Other'); const e = estimates(p, sc); const inc = incubationDay(p, sc, t);
        const rp = speciesInfo(f?.species).repro; const w = words(rp);
        const when = e.prelay ? ` · pre-lay shed ~ ${fmt(e.prelay)}` : p.laid ? (!p.hatched && e.hatch ? ` · hatch ~ ${fmt(e.hatch)}` : '') : e.lay ? ` · ${rp === 'live' ? 'birth' : 'lay'} ~ ${fmt(e.lay)}` : '';
        return (<Card onPress={() => r.push(`/pairing/${p.id}`)}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Text style={[s.h, { flex: 1 }]}>{f?.name ?? '?'} × {animals[p.male_id!]?.name ?? '?'}</Text>
            {inc && <Text style={{ fontWeight: '700', color: C.ink }} accessibilityLabel="Incubation day">{dayText(inc)}</Text>}</View>
          <Text style={s.mu}>{pairStatus(p, f?.species)} · {p.locks?.length || 0} {(p.locks?.length || 0) === 1 ? w.lock : w.locks.toLowerCase()}{when}</Text></Card>);
      }} /></View>);
}
