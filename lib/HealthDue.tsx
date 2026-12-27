// Overview: treatment doses due today or overdue (lib/health.ts), with Given to record the dose.
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { fmt, today } from './logic';
import { Btn, C, Card, notify, s } from './ui';
import { dueDoses, giveDose, listHealth, type Health } from './health';

export function HealthDue({ animals }: { animals: { id: string; name: string }[] }) {
  const r = useRouter(); const [list, setList] = useState<Health[]>([]);
  const load = useCallback(() => listHealth().then(setList, () => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const names = new Map(animals.map(a => [a.id, a.name]));
  const due = dueDoses(list, today(), new Set(names.keys()));
  if (!due.length) return null;
  return (<Card><Text style={s.h}>Treatments due</Text>
    {due.map(h => <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
      <Text style={{ color: C.ink, flex: 1, minWidth: 180 }} onPress={() => r.push(`/animal/${h.animal_id}`)} accessibilityRole="link">
        <Text style={{ fontWeight: '700', textDecorationLine: 'underline' }}>{names.get(h.animal_id)}</Text> · {h.title}
        <Text style={{ color: h.due_on! < today() ? C.bad : C.mu }}> · {h.due_on! < today() ? `due ${fmt(h.due_on!)}` : 'due today'}</Text></Text>
      <Btn t="Given" onPress={() => giveDose(h, today()).then(load, e => notify('Couldn\'t save', e.message))} /></View>)}
  </Card>);
}
