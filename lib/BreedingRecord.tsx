import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { breedingRecord } from './breedingRecord';
import { fmt } from './logic';
import { C, s } from './ui';

export function BreedingRecord({ animalId, pairings, animals }: { animalId: string; pairings: any[]; animals: any[] }) {
  const r = useRouter(); const b = breedingRecord(animalId, pairings, animals);
  if (!b) return null;
  const stats = [b.clutches ? `${b.clutches} clutch${b.clutches === 1 ? '' : 'es'}` : null, b.eggs ? `${b.eggs} eggs` : null,
    b.avgClutch ? `avg ${b.avgClutch} a clutch` : null, b.fertileRate != null ? `${b.fertileRate}% fertile` : null,
    b.hatchRate != null ? `${b.hatchRate}% hatched` : null, `${b.babies} hatchling${b.babies === 1 ? '' : 's'} recorded`,
    b.gapDays ? `about ${Math.round(b.gapDays / 30.4)} months between clutches` : null].filter(Boolean).join(' · ');
  return (<View style={[s.card, { marginTop: 14 }]}>
    <Text style={s.h}>Breeding record</Text>
    <Text style={[s.mu, { marginTop: 2 }]}>{b.rows.length} pairing{b.rows.length === 1 ? '' : 's'} · {stats}</Text>
    {b.rows.map(x => <Pressable key={x.id} onPress={() => r.push(`/pairing/${x.id}`)} accessibilityRole="link"
      accessibilityLabel={`Pairing with ${x.mate}${x.year ? `, ${x.year}` : ''}`} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.bd, marginTop: 6 }}>
      <Text style={{ color: C.ink, fontWeight: '600' }}>{x.year ? `${x.year} · ` : ''}with {x.mate}</Text>
      <Text style={s.mu}>{[x.laid ? `laid ${fmt(x.laid)}` : 'not laid', x.eggs != null ? `${x.eggs} eggs` : null, x.fertile != null ? `${x.fertile} fertile` : null,
        x.hatched ? `hatched ${fmt(x.hatched)}` : null, x.babies ? `${x.babies} hatchling${x.babies === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}</Text>
    </Pressable>)}
  </View>);
}
