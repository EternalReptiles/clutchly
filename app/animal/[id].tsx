import { useEffect, useMemo, useState } from 'react';
import { morphName, type AnimalGene } from '../../lib/genetics';
import { useAnimalGenes, useGeneLib } from '../../lib/useGenes';
import { GeneEditor } from '../../lib/GeneEditor';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { insert, insertMany, remove, update, useStore } from '../../lib/store';
import { LOST, SEXES, YOUNG_EVERY, addDays, diffDays, feedHold, fmt, interval, isOwned, isPaused, isYoung, nextFeed, seasonFor, today } from '../../lib/logic';
import { withStatus } from '../../lib/derived';
import { SpeciesPicker } from '../../lib/SpeciesPicker';
import { PhotoGallery } from '../../lib/PhotoGallery';
import { AnimalAvatar } from '../../lib/Brand';
import { coverOf, useSignedUrls } from '../../lib/photos';
import { usePlan } from '../../lib/plan';
import { goPro } from '../../lib/goPro';
import { WeightChart } from '../../lib/WeightChart';
import { EventEditor } from '../../lib/EventEditor';
import { eventLabel, newestFirst, refusalStats, shedStats, weightSeries, type Ev } from '../../lib/history';
import { Btn, Chips, DateField, Input, Label, confirm, notify, s, C } from '../../lib/ui';
import { Handover } from '../../lib/Handover';
import { SaleRecordCard } from '../../lib/SaleRecordCard';
import { WaitlistMatches } from '../../lib/WaitlistMatches';
import { HealthCard } from '../../lib/HealthCard';
import { FamilyTree } from '../../lib/FamilyTree';
import { PreyGuide } from '../../lib/PreyGuide';
import { ParentPicker } from '../../lib/ParentPicker';
import { BreedingRecord } from '../../lib/BreedingRecord';
import { ProvenHets } from '../../lib/ProvenHets';
import { useMorphs } from '../../lib/useGenes';
import { FoodChips } from '../../lib/FoodChips';

type Form = { name: string; species: string; sex: string; status: string; dob: string | null; feed_every: string; notes: string; lost_on: string | null; lost_cause: string; clean_every: string; mother_id: string | null; father_id: string | null };
const blank: Form = { name: '', species: '', sex: 'Female', status: 'Active', dob: null, feed_every: '', notes: '', lost_on: null, lost_cause: '', clean_every: '', mother_id: null, father_id: null };

export default function AnimalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const isNew = id === 'new'; const r = useRouter();
  const st = useStore(); const plan = usePlan();
  const animal = isNew ? null : st.animals.find(x => x.id === id);
  const [a, setA] = useState<Form>(blank); const [loaded, setLoaded] = useState(isNew);
  const [food, setFood] = useState(''); const [g, setG] = useState(''); const [day, setDay] = useState(today()); const [logNote, setLogNote] = useState('');
  // Fill the form once from the local store.
  useEffect(() => {
    if (isNew) {
      // Default to the species of the most recently added animal, which suits entering a batch.
      const last = [...st.animals].sort((x, y) => String(y.created_at ?? '').localeCompare(String(x.created_at ?? '')))[0];
      if (last?.species) setA(f => f.species ? f : { ...f, species: last.species });
      return;
    }
    if (animal && !loaded) {
      setA({ name: animal.name, species: animal.species, sex: animal.sex, status: animal.status, dob: animal.dob ?? null,
        feed_every: animal.feed_every ? String(animal.feed_every) : '', notes: animal.notes ?? '', lost_on: animal.lost_on ?? null, lost_cause: animal.lost_cause ?? '', clean_every: animal.clean_every ? String(animal.clean_every) : '',
        mother_id: animal.mother_id ?? null, father_id: animal.father_id ?? null });
      setLoaded(true);
    }
  }, [animal, isNew, loaded, st.animals]);
  const allEv = useMemo(() => (st.events as Ev[]).filter(e => e.animal_id === id).sort(newestFirst), [st.events, id]);
  const ev = allEv;
  // When the next feed is due, and where the interval comes from (this animal, the species routine, or the default).
  const feedInfo = useMemo(() => {
    if (isNew || !animal) return null;
    const sc = seasonFor(st.season_settings as any, animal.species);
    const every = interval(animal as any, sc);
    const young = !animal.feed_every && isYoung(animal as any) && every === YOUNG_EVERY;
    const from = animal.feed_every ? 'this animal\'s own interval' : young ? 'the hatchling rule: at least once a week while unsexed or under 6 months old'
      : (animal.sex === 'Male' ? sc.male_every : sc.female_every) ? `your ${animal.species} routine` : 'the default';
    const last = allEv.find(e => e.kind === 'feed')?.on_date;
    const next = nextFeed({ ...(animal as any), last_feed: last ?? null }, sc);
    // In shed, or the male still in with the female: no feeds due until that ends.
    const names = new Map(st.animals.map(x => [x.id as string, x.name as string]));
    const hold = feedHold(withStatus([animal], allEv)[0], st.pairings as any, today(), names);
    const blueEv = hold?.kind === 'shed' ? allEv.find(e => e.kind === 'in_shed') : undefined;
    return { every, from, next, paused: isPaused(sc, today()), hold, blueEv };
  }, [isNew, animal, st.season_settings, st.pairings, st.animals, allEv]);
  const weights = useMemo(() => weightSeries(allEv), [allEv]);
  const sheds = useMemo(() => shedStats(allEv), [allEv]);
  const refusals = useMemo(() => refusalStats(allEv, today()), [allEv]);
  const [editing, setEditing] = useState<Ev | null>(null);
  const geneLib = useGeneLib(); const savedGenes = useAnimalGenes(isNew ? null : id);
  // A new animal's genes are held here and saved with it.
  const [draftGenes, setDraftGenes] = useState<Map<string, AnimalGene>>(new Map());
  const myGenes = useMemo(() => isNew ? [...draftGenes.values()] : savedGenes, [isNew, draftGenes, savedGenes]);
  const morph = morphName(geneLib, myGenes);
  const [genesOpen, setGenesOpen] = useState(false);
  const cover = isNew ? null : coverOf(st.animal_photos, id);
  const coverUrl = useSignedUrls(cover ? [cover.path as string] : [])[cover?.path as string] ?? null;
  const mother = animal?.mother_id ? st.animals.find(x => x.id === animal.mother_id) : undefined;
  const father = animal?.father_id ? st.animals.find(x => x.id === animal.father_id) : undefined;
  const morphs = useMorphs();
  const offspring = useMemo(() => st.animals.filter(x => x.mother_id === id || x.father_id === id)
    .sort((x, y) => String(x.name).localeCompare(String(y.name), undefined, { numeric: true })), [st.animals, id]);

  // Each ID is used once in a collection (ignoring capitals and spaces at the ends).
  const idTaken = !!a.name.trim() && st.animals.some(x => x.id !== id && String(x.name).trim().toLowerCase() === a.name.trim().toLowerCase());
  const save = () => {
    const takesPlace = isOwned(a) && (isNew || !isOwned(animal ?? { status: 'Sold' })); // adding an owned animal, or bringing one back
    if (takesPlace && !plan.isPro && plan.remaining <= 0) return goPro(`Free accounts can have up to ${plan.freeAnimals} owned animals (animals marked Sold don't count), and you have ${plan.count}. Mark an animal as Sold or delete one, or go Pro for unlimited animals.`);
    const name = a.name.trim(); if (!name) return notify('Give the animal a name or ID');
    if (idTaken) return notify('This ID already exists', `You already have an animal called ${name}. Choose another ID.`);
    if (!a.species) return notify('Choose a species');
    const every = a.feed_every.trim() ? parseInt(a.feed_every, 10) : null;
    if (every !== null && (isNaN(every) || every < 1 || every > 365)) return notify('Feed interval must be 1 to 365 days, or blank');
    const cleanEvery = a.clean_every.trim() ? parseInt(a.clean_every, 10) : null;
    if (cleanEvery !== null && (isNaN(cleanEvery) || cleanEvery < 1 || cleanEvery > 365)) return notify('Clean every 1 to 365 days, or blank');
    const lost = LOST.includes(a.status);
    const body = { name, species: a.species, sex: a.sex, status: a.status, dob: a.dob, feed_every: every, notes: a.notes.trim() || null,
      lost_on: lost ? a.lost_on ?? today() : null, lost_cause: lost ? a.lost_cause.trim() || null : null, clean_every: cleanEvery,
      mother_id: a.mother_id, father_id: a.father_id,
      // Still from its pairing only while the parents match that pairing's female and male.
      pairing_id: animal?.pairing_id && (st.pairings as any[]).some(p => p.id === animal.pairing_id && p.female_id === a.mother_id && p.male_id === a.father_id) ? animal.pairing_id : null };
    if (isNew) { const row = insert('animals', body);
      insertMany('animal_genes', [...draftGenes.values()].map(x => ({ animal_id: row.id, gene_key: x.gene_key, state: x.state, het_pct: x.het_pct ?? null }))); }
    else update('animals', id, body);
    r.back();
  };
  const log = (kind: Ev['kind'], extra: Partial<Ev> = {}) => {
    insert('events', { animal_id: id, kind, on_date: day, ok: null, food: null, grams: null, note: logNote.trim() || null, ...extra });
    if (kind === 'weight') setG('');
    setLogNote('');   // a note goes with the one entry it was written for
  };
  const logWeight = () => { const n = parseFloat(g.replace(',', '.')); if (!(n > 0)) return notify('Enter a weight in grams'); log('weight', { grams: n }); };
  const del = () => confirm('Delete animal?', 'Its history and pairings are deleted too.', 'Delete', () => { remove('animals', id); r.back(); });

  const genesSection = (
    <View style={{ marginTop: 14 }}>
      <Text style={s.h}>Genes</Text>
      <Text style={{ color: morph ? C.ink : C.mu, marginTop: 2 }}>{morph || (isNew ? 'None yet. Add any genes it has or carries.' : 'No genes recorded.')}</Text>
      <View style={{ marginTop: 8 }}><Btn t={isNew ? (draftGenes.size ? 'Edit genes' : 'Add genes') : 'Edit genes'} onPress={() => setGenesOpen(true)} /></View>
      <GeneEditor open={genesOpen} onClose={() => setGenesOpen(false)} animalId={isNew ? undefined : id} species={a.species || animal?.species || 'Other'}
        draft={isNew ? draftGenes : undefined} onDraft={setDraftGenes} />
    </View>);

  if (!isNew && !animal && st.ready) return <View style={s.page}><Stack.Screen options={{ title: 'Not found' }} /><Text style={s.mu}>This animal has been deleted.</Text></View>;
  if (!loaded) return <View style={s.page} />;
  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"><Stack.Screen options={{ title: isNew ? 'New animal' : a.name }} />
    {!isNew && animal && <View style={[s.row, { marginBottom: 8 }]}>
      <AnimalAvatar uri={coverUrl} size={72} label={animal.name} />
      <View style={{ flex: 1, marginLeft: 10 }}><Text style={[s.h, { fontSize: 22 }]}>{animal.name}</Text>
        <Text style={{ color: morph ? C.ink : C.mu }}>{morph || animal.species}</Text>
        {morph ? <Text style={s.mu}>{animal.species} · {animal.sex}</Text> : <Text style={s.mu}>{animal.sex}</Text>}</View></View>}
    <Input label="Name / ID" value={a.name} onChangeText={v => setA({ ...a, name: v })} />
    {idTaken && <Text style={{ color: C.bad, marginTop: 4 }} accessibilityLiveRegion="polite">This ID already exists. Choose another.</Text>}
    <SpeciesPicker value={a.species} onChange={v => setA({ ...a, species: v })} />
    <Label t="Sex" /><Chips opts={SEXES} v={a.sex} on={v => setA({ ...a, sex: v })} />
    <Label t="Status" /><Chips opts={['Active', 'Breeding', 'Resting', 'Sold', 'Died', 'Escaped']} v={a.status} on={v => setA({ ...a, status: v, lost_on: LOST.includes(v) ? a.lost_on ?? today() : a.lost_on })} />
    {LOST.includes(a.status) && <>
      <DateField label={a.status === 'Died' ? 'Date it died' : 'Date it escaped'} value={a.lost_on ?? today()} onChange={v => setA({ ...a, lost_on: v || today() })} />
      <Input label={a.status === 'Died' ? 'Cause (optional)' : 'What happened (optional)'} value={a.lost_cause} onChangeText={v => setA({ ...a, lost_cause: v })} placeholder={a.status === 'Died' ? 'e.g. respiratory infection' : 'e.g. lid left open'} />
      <Text style={s.mu}>It comes off your animals list and feeds, and shows in the licence record report. Find it again under Died or escaped on the Animals tab.</Text></>}
    <DateField optional label="Hatch date" value={a.dob} onChange={v => setA({ ...a, dob: v })} />
    <ParentPicker label="Mother" sex="Female" animals={st.animals as any} value={a.mother_id} onChange={v => setA(f => ({ ...f, mother_id: v }))} morphs={morphs} exclude={isNew ? [] : [id]} />
    <ParentPicker label="Father" sex="Male" animals={st.animals as any} value={a.father_id} onChange={v => setA(f => ({ ...f, father_id: v }))} morphs={morphs} exclude={isNew ? [] : [id]} />
    <Input label="Feed every N days (blank = species default from the Season tab)" keyboardType="number-pad" value={a.feed_every} onChangeText={v => setA({ ...a, feed_every: v })} />
    <Input label="Full clean every N days (blank = species routine from the Season tab)" keyboardType="number-pad" value={a.clean_every} onChangeText={v => setA({ ...a, clean_every: v })} />
    <Input label="Notes" multiline value={a.notes} onChangeText={v => setA({ ...a, notes: v })} />
    {isNew && genesSection}
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}><Btn solid t="Save" onPress={save} />{!isNew && <Btn t="Print label" onPress={() => r.push(`/labels?ids=${id}`)} />}{!isNew && <Btn danger t="Delete" onPress={del} />}</View>
    {isNew && <Text style={[s.mu, { marginTop: 14 }]}>Bought it from a breeder who uses Clutchly? <Text style={{ textDecorationLine: 'underline', color: C.ink }} accessibilityRole="link" onPress={() => r.push('/claim')}>Enter their handover code</Text> to get its records.</Text>}
    {!isNew && animal && <FamilyTree animal={animal as any} animals={st.animals as any} morphs={morphs} />}
      {!isNew && animal && <ProvenHets animal={animal as any} />}
      {!isNew && animal && <BreedingRecord animalId={id} pairings={st.pairings as any} animals={st.animals as any} />}
    {!isNew && genesSection}
    {!isNew && <PhotoGallery animalId={id} dob={animal?.dob} weights={weights} />}
    {!isNew && animal && <HealthCard animalId={id} />}
    {!isNew && animal && <WaitlistMatches animal={animal as any} morph={morph} />}
    {!isNew && animal && <Handover animalId={id} name={animal.name} onAccepted={() => setA(f => ({ ...f, status: 'Sold' }))} />}
    {!isNew && animal && <SaleRecordCard animalId={id} />}
    {feedInfo && <View style={[s.card, { marginTop: 14 }]} accessibilityLabel="Next feed">
      <Text style={s.h}>{feedInfo.paused ? 'Feeding pause' : feedInfo.hold ? (feedInfo.hold.kind === 'shed' ? 'In shed: feeds paused' : 'Paired: feeds paused')
        : feedInfo.next <= today() ? (feedInfo.next < today() ? `Feed overdue by ${diffDays(today(), feedInfo.next)} days` : 'Feed due today') : `Next feed ${fmt(feedInfo.next)}`}</Text>
      <Text style={s.mu}>{feedInfo.paused ? 'The feeding pause for this species is on (Season tab).'
        : feedInfo.hold?.kind === 'shed' ? `In shed since ${fmt(feedInfo.hold.since)}. Feeds are due again once you log the shed (every ${feedInfo.every} days).`
        : feedInfo.hold ? `In with ${feedInfo.hold.with ?? 'its mate'} since ${fmt(feedInfo.hold.since)}. Feeds are due again once the pairing has a Male removed date.`
        : `Every ${feedInfo.every} days, from ${feedInfo.from}.`}</Text>
      {feedInfo.hold?.kind === 'pairing' && feedInfo.hold.pairingId && <View style={{ marginTop: 8 }}><Btn t="Open the pairing" onPress={() => { const h = feedInfo.hold; if (h?.kind === 'pairing') r.push(`/pairing/${h.pairingId}`); }} /></View>}
      {feedInfo.blueEv && <View style={{ marginTop: 8 }}><Btn t="Not in shed after all" onPress={() => remove('events', feedInfo.blueEv!.id)} /></View>}</View>}
    {!isNew && <><Text style={[s.h, { marginTop: 22 }]}>Log</Text>
      <DateField label="Date" value={day} onChange={v => setDay(v || today())} />
      <Input label="Food" value={food} onChangeText={setFood} placeholder="e.g. medium rat" />
      <FoodChips value={food} onChange={setFood} />
      <Input label="Weight (g)" keyboardType="decimal-pad" value={g} onChangeText={setG} />
      <Input label="Note (optional, saved with the next entry)" value={logNote} onChangeText={setLogNote} placeholder="e.g. regurgitated, bad shed on tail tip" />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <Btn solid t="Fed" onPress={() => log('feed', { ok: true, food: food.trim() || null })} />
        <Btn t="Refused" onPress={() => log('feed', { ok: false, food: food.trim() || null })} />
        <Btn t="Not offered" onPress={() => log('feed', { ok: null })} />
        {feedInfo?.hold?.kind !== 'shed' && <Btn t="In shed" onPress={() => log('in_shed')} />}
        <Btn t="Shed" onPress={() => log('shed')} /><Btn t="Weight" onPress={logWeight} /><Btn t="Cleaned" onPress={() => log('clean')} /></View>
      <Text style={[s.h, { marginTop: 22 }]}>Growth</Text>
      <WeightChart points={weights} />
      {animal && <PreyGuide species={animal.species} grams={weights.length ? weights[weights.length - 1].grams : null} lastFood={allEv.find(e => e.kind === 'feed' && e.ok && e.food)?.food} />}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <View style={[s.card, { flex: 1 }]}><Text style={s.mu}>Days between sheds</Text>
          <Text style={s.h}>{sheds.avgDays != null ? `${sheds.avgDays} avg` : '–'}</Text>
          <Text style={s.mu}>{sheds.count} shed{sheds.count === 1 ? '' : 's'} logged</Text></View>
        <View style={[s.card, { flex: 1 }]}><Text style={s.mu}>Refused, last 90 days</Text>
          <Text style={s.h}>{refusals.rate != null ? `${Math.round(refusals.rate * 100)}%` : '–'}</Text>
          <Text style={s.mu}>{refusals.refused} of {refusals.offered} feed{refusals.offered === 1 ? '' : 's'}</Text></View></View>
      <Text style={[s.h, { marginTop: 18 }]}>Recent</Text>
      {!ev.length && <Text style={s.mu}>Nothing logged yet.</Text>}
      {ev.length > 0 && <Text style={s.mu}>Tap an entry to edit or delete it.</Text>}
      {ev.slice(0, 5).map(e => <Pressable key={e.id} onPress={() => setEditing(e)} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.bd }}>
        <Text style={{ color: C.ink }}>{fmt(e.on_date)} · {label(e)}{e.note ? <Text style={{ color: C.mu }}> · {e.note}</Text> : null}</Text></Pressable>)}
      {ev.length > 0 && <View style={{ marginTop: 10 }}><Btn t={`Full history (${allEv.length})`} onPress={() => r.push(`/history/${id}`)} /></View>}
      <EventEditor ev={editing} onClose={() => setEditing(null)} /></>}
    <View style={{ height: 60 }} /></ScrollView>);
}
const label = eventLabel;
