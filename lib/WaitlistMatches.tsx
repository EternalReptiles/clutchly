// On an animal's page: people on the waitlist who'd want it (lib/waitlist.ts). Shows nothing when nobody matches,
// when it's sold, or offline.
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Btn, C, Card, s } from './ui';
import { listWaitlist, wantMatches, wantText, type Wait } from './waitlist';

export function WaitlistMatches({ animal, morph }: { animal: { id: string; name: string; species: string; sex: string; status: string }; morph: string }) {
  const r = useRouter(); const [list, setList] = useState<Wait[]>([]);
  useFocusEffect(useCallback(() => { listWaitlist().then(setList, () => setList([])); }, []));
  const m = list.filter(w => !w.done_at && wantMatches(w, animal, morph));
  if (!m.length) return null;
  return (<Card><Text style={s.h}>On your waitlist</Text>
    {m.map(w => <Text key={w.id} style={{ color: C.ink, marginTop: 4 }}>{w.name}{w.contact ? ` · ${w.contact}` : ''}<Text style={s.mu}> · wants {wantText(w)}</Text></Text>)}
    <Btn t="Open waitlist" onPress={() => r.push('/waitlist')} /></Card>);
}
