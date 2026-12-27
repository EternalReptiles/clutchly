// Animals > Waitlist: people who want an animal (species, sex, genes), with the animals you own that match each one.
// Matching animals also show the waiting people on their own page (lib/WaitlistMatches.tsx).
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { fmt } from '../lib/logic';
import { useCollection } from '../lib/derived';
import { useMorphs } from '../lib/useGenes';
import { Btn, C, Card, Chips, Input, confirm, notify, s } from '../lib/ui';
import { SpeciesPicker } from '../lib/SpeciesPicker';
import { WaitlistLinkCard } from '../lib/WaitlistLinkCard';
import { messageWaiter } from '../lib/messageWaiter';
import { addWait, deleteWait, listWaitlist, setWaitDone, wantMatches, wantText, type Wait } from '../lib/waitlist';

const ANY = 'Any species';
export default function Waitlist() {
  const r = useRouter(); const { animals } = useCollection(); const morphs = useMorphs();
  const [list, setList] = useState<Wait[] | null | 'error'>(null); const [adding, setAdding] = useState(false); const [showDone, setShowDone] = useState(false);
  const [name, setName] = useState(''); const [contact, setContact] = useState(''); const [species, setSpecies] = useState<string | null>(null);
  const [sex, setSex] = useState<'Any' | 'Female' | 'Male'>('Any'); const [wants, setWants] = useState(''); const [notes, setNotes] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => listWaitlist().then(setList, () => setList('error')), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const mine = useMemo(() => [...new Set(animals.filter(a => a.status !== 'Sold').map(a => a.species))].sort(), [animals]);
  const save = async () => {
    if (!name.trim()) return notify('Add their name');
    setBusy(true);
    try { await addWait({ name: name.trim(), contact: contact.trim() || null, species, sex, wants: wants.trim() || null, notes: notes.trim() || null });
      setName(''); setContact(''); setSpecies(null); setSex('Any'); setWants(''); setNotes(''); setAdding(false); load(); }
    catch (e: any) { notify('Couldn\'t save', e.message); }
    setBusy(false);
  };
  if (list === null) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  if (list === 'error') return <View style={s.page}><Text style={s.mu}>The waitlist needs the internet. Try again when you're online.</Text></View>;
  const open = list.filter(w => !w.done_at), done = list.filter(w => w.done_at);
  const card = (w: Wait) => { const m = animals.filter(a => wantMatches(w, a, morphs[a.id]));
    return <Card key={w.id}>
      <Text style={s.h}>{w.name}</Text>
      {w.contact ? <Text selectable style={{ color: C.ink }}>{w.contact}</Text> : null}
      <Text style={{ color: C.ink, marginTop: 4 }}>Wants: {wantText(w)}</Text>
      {w.notes ? <Text style={s.mu}>{w.notes}</Text> : null}
      <Text style={s.mu}>{w.from_link ? 'Joined with your link' : 'Added'} {fmt(w.created_at.slice(0, 10))}{w.done_at ? ` · done ${fmt(w.done_at.slice(0, 10))}` : ''}</Text>
      {!w.done_at && <Text style={{ color: m.length ? C.ink : C.mu, fontWeight: m.length ? '700' : '400', marginTop: 6 }}>
        {m.length ? `${m.length} of your animals match` : 'Nothing matching yet'}</Text>}
      {!w.done_at && m.slice(0, 10).map(a => <Text key={a.id} onPress={() => r.push(`/animal/${a.id}`)} accessibilityRole="link" style={{ color: C.ink, textDecorationLine: 'underline', marginTop: 2 }}>
        {a.name} · {a.sex}{morphs[a.id] ? ` · ${morphs[a.id]}` : ''}</Text>)}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        {!w.done_at && m.length > 0 && <Btn solid t="Message" onPress={() => messageWaiter(w, m.slice(0, 10).map(a => ({ ...a, morph: morphs[a.id] })))} />}
        <Btn t={w.done_at ? 'Back on the list' : 'Done'} onPress={() => setWaitDone(w.id, !w.done_at).then(load, e => notify('Couldn\'t save', e.message))} />
        <Btn t="Delete" onPress={() => confirm('Delete this entry?', `${w.name} comes off the waitlist.`, 'Delete', () => deleteWait(w.id).then(load, e => notify('Couldn\'t delete', e.message)))} /></View>
    </Card>; };
  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    <Text style={s.mu}>People after an animal you might have later. Each shows the animals you own that match; matching animals show them too, on their page.</Text>
    <WaitlistLinkCard />
    {!adding ? <View style={{ marginTop: 8 }}><Btn solid t="+ Add someone" onPress={() => setAdding(true)} /></View>
    : <Card><Text style={s.h}>Add someone</Text>
      <Input label="Name" value={name} onChangeText={setName} />
      <Input label="Phone, email or social (optional)" value={contact} onChangeText={setContact} />
      <Text style={[s.mu, { marginTop: 10 }]}>Species</Text>
      <Chips opts={[ANY, ...mine]} v={species ?? ANY} on={v => setSpecies(v === ANY ? null : v)} />
      <SpeciesPicker label="Or another species" value={species && !mine.includes(species) ? species : null} onChange={setSpecies} />
      <Text style={[s.mu, { marginTop: 10 }]}>Sex</Text><Chips opts={['Any', 'Female', 'Male']} v={sex} on={v => setSex(v as any)} />
      <Input label="Genes or words (optional)" value={wants} onChangeText={setWants} placeholder="e.g. jaguar het albino" />
      <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="e.g. budget, deposit paid" multiline />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}><Btn solid disabled={busy} t={busy ? 'Saving…' : 'Save'} onPress={save} /><Btn t="Cancel" onPress={() => setAdding(false)} /></View></Card>}
    {!open.length && !adding && <Text style={[s.mu, { marginTop: 12 }]}>Nobody on the waitlist.</Text>}
    {open.map(card)}
    {done.length > 0 && <View style={{ marginTop: 10 }}><Btn t={showDone ? 'Hide done' : `Done (${done.length})`} onPress={() => setShowDone(v => !v)} /></View>}
    {showDone && done.map(card)}
    <View style={{ height: 60 }} /></ScrollView>);
}
