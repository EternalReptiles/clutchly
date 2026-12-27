// Pairings > Season summary: for one breeding season, each pairing's clutch (eggs, fertile, hatched) and its babies
// (sold or still here), with totals. Babies are the animals added from that pairing's clutch.
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { fmt, today } from '../lib/logic';
import { useCollection } from '../lib/derived';
import { Card, Chips, C, s } from '../lib/ui';
import { seasonOf, seasonSummary, seasonsOf } from '../lib/seasonSummary';

export default function SeasonSummary() {
  const r = useRouter(); const { ready, animals, pairings } = useCollection();
  const seasons = useMemo(() => { const x = seasonsOf(pairings as any); const now = seasonOf(today()); return x.includes(now) ? x : [now, ...x]; }, [pairings]);
  const [season, setSeason] = useState(seasonOf(today()));
  const x = useMemo(() => seasonSummary(pairings as any, animals as any, season), [pairings, animals, season]);
  if (!ready) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  const stat = (n: number | string, label: string) => <View style={{ minWidth: 96, marginTop: 6 }}><Text style={{ color: C.ink, fontSize: 22, fontWeight: '700' }}>{n}</Text><Text style={s.mu}>{label}</Text></View>;
  return (<ScrollView style={s.page}>
    <Text style={s.mu}>A season runs 1 April to 31 March. Pairings count in the season they were put together.</Text>
    {seasons.length > 1 && <Chips opts={seasons} v={season} on={setSeason} />}
    <Card><Text style={s.h}>Season {season}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {stat(x.pairings, x.pairings === 1 ? 'pairing' : 'pairings')}{stat(x.clutches, x.clutches === 1 ? 'clutch or litter' : 'clutches or litters')}
        {stat(x.eggs, 'eggs or babies born')}{stat(x.fertile, 'fertile eggs')}{stat(x.babies, 'babies added')}
        {stat(x.hatchRate == null ? '–' : `${x.hatchRate}%`, 'hatch rate')}{stat(x.sold, 'sold')}{x.lost > 0 && stat(x.lost, 'died or escaped')}{stat(x.here, 'still here')}</View>
      {x.hatchRate != null && <Text style={[s.mu, { marginTop: 6 }]}>Hatch rate: babies added out of fertile eggs, for clutches with both entered.</Text>}</Card>
    {!x.rows.length && <Text style={[s.mu, { marginTop: 12 }]}>No pairings this season.</Text>}
    {x.rows.map(p => <Card key={p.id} onPress={() => r.push(`/pairing/${p.id}`)}>
      <Text style={s.h}>{p.female} × {p.male}</Text>
      <Text style={{ color: C.ink }}>{p.laid ? `Laid or born ${fmt(p.laid)}` : 'Not laid yet'}{p.hatched ? ` · hatched ${fmt(p.hatched)}` : ''}</Text>
      <Text style={{ color: C.ink }}>{[p.eggs != null && `${p.eggs} eggs or babies`, p.fertile != null && `${p.fertile} fertile`, `${p.babies} added`].filter(Boolean).join(' · ')}</Text>
      {p.babies > 0 && <Text style={s.mu}>{p.sold} sold{p.lost ? ` · ${p.lost} died or escaped` : ''} · {p.here} still here</Text>}
    </Card>)}
    <View style={{ height: 60 }} /></ScrollView>);
}
