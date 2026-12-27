// On an animal's page: its health log (vet visits, medications, treatments), and adding one, optionally as a course
// with reminders for the next doses (lib/health.ts).
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fmt, today } from './logic';
import { Btn, C, Chips, DateField, Input, Label, confirm, notify, s } from './ui';
import { HEALTH_KINDS, addHealth, courseText, deleteHealth, giveDose, latestOfCourses, listHealth, stopCourse, type Health } from './health';

const REPEAT = ['Once', 'Course'];
export function HealthCard({ animalId }: { animalId: string }) {
  const [list, setList] = useState<Health[] | null | 'error'>(null); const [adding, setAdding] = useState(false); const [all, setAll] = useState(false);
  const [kind, setKind] = useState<string>('Treatment'); const [title, setTitle] = useState(''); const [day, setDay] = useState(today()); const [note, setNote] = useState('');
  const [rep, setRep] = useState('Once'); const [every, setEvery] = useState('7'); const [left, setLeft] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => listHealth(animalId).then(setList, () => setList('error')), [animalId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const save = async () => {
    if (!title.trim()) return notify('Add what it was', 'For example: Ivermectin spray, vet check, mite treatment.');
    const ev = rep === 'Course' ? parseInt(every, 10) : null, lf = rep === 'Course' && left.trim() ? parseInt(left, 10) : null;
    if (rep === 'Course' && (!ev || ev < 1 || ev > 365)) return notify('Repeat every 1 to 365 days');
    if (lf != null && (isNaN(lf) || lf < 0 || lf > 100)) return notify('Doses left: 0 to 100, or blank to keep going');
    setBusy(true);
    try { await addHealth({ animal_id: animalId, on_date: day, kind: kind as any, title: title.trim(), note: note.trim() || null, every_days: ev, doses_left: lf });
      setTitle(''); setNote(''); setRep('Once'); setLeft(''); setAdding(false); load(); }
    catch (e: any) { notify('Couldn\'t save', e.message); }
    setBusy(false);
  };
  const act = (p: Promise<unknown>) => p.then(load, e => notify('Couldn\'t save', e.message));
  if (list === null) return null;
  const rows = list === 'error' ? [] : list; const shown = all ? rows : rows.slice(0, 5); const current = latestOfCourses(rows);
  return (<View style={[s.card, { marginTop: 14 }]} accessibilityLabel="Health">
    <Text style={s.h}>Health</Text>
    {list === 'error' && <Text style={s.mu}>The health log needs the internet.</Text>}
    {list !== 'error' && !rows.length && !adding && <Text style={s.mu}>No vet visits, medications or treatments recorded.</Text>}
    {shown.map(h => <View key={h.id} style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: C.bd, paddingTop: 6 }}>
      <Text style={s.mu}>{fmt(h.on_date)} · {h.kind}</Text>
      <Text style={{ color: C.ink, fontWeight: '700' }}>{h.title}{h.every_days ? <Text style={{ fontWeight: '400' }}> · {courseText(h)}</Text> : null}</Text>
      {h.note ? <Text style={{ color: C.ink }}>{h.note}</Text> : null}
      {h.due_on && current.has(h.id) ? <Text style={{ color: h.due_on <= today() ? C.bad : C.ink, marginTop: 2 }}>Next dose {h.due_on < today() ? 'was due' : 'due'} {fmt(h.due_on)}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
        {h.due_on && current.has(h.id) ? <><Btn solid t="Given today" onPress={() => act(giveDose(h, today()))} /><Btn t="Stop course" onPress={() => act(stopCourse(h.id))} /></> : null}
        <Btn t="Delete" onPress={() => confirm('Delete this record?', `${h.title} on ${fmt(h.on_date)}`, 'Delete', () => act(deleteHealth(h.id)))} /></View>
    </View>)}
    {rows.length > shown.length && <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn t={`Show all (${rows.length})`} onPress={() => setAll(true)} /></View>}
    {list !== 'error' && (adding ? <View style={{ marginTop: 10 }}>
      <Label t="Type" /><Chips opts={[...HEALTH_KINDS]} v={kind} on={setKind} />
      <Input label="What" value={title} onChangeText={setTitle} placeholder="e.g. Mite spray, vet check, antibiotic injection" />
      <DateField label="Date" value={day} onChange={v => setDay(v || today())} />
      <Input label="Notes (optional)" value={note} onChangeText={setNote} multiline placeholder="e.g. dose, vet's advice, cost" />
      <Label t="Repeat" /><Chips opts={REPEAT} v={rep} on={setRep} />
      {rep === 'Course' && <><Input label="Every (days)" value={every} onChangeText={setEvery} keyboardType="number-pad" />
        <Input label="More doses after this one (blank: until you stop it)" value={left} onChangeText={setLeft} keyboardType="number-pad" placeholder="e.g. 2" />
        <Text style={s.mu}>The next dose shows on your Overview when it's due.</Text></>}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}><Btn solid disabled={busy} t={busy ? 'Saving…' : 'Save health record'} onPress={save} /><Btn t="Cancel" onPress={() => setAdding(false)} /></View></View>
      : <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn t="+ Add health record" onPress={() => setAdding(true)} /></View>)}
  </View>);
}
